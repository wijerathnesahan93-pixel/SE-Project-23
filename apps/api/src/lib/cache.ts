import Redis from 'ioredis';
import { CacheStorePort } from '../core/ports';

interface CacheEntry<T> {
  value: T;
  expiresAt: number;
}

export interface DistributedCacheBackend {
  readonly providerName: string;
  get<T>(key: string): Promise<T | null>;
  set<T>(key: string, value: T, ttlMs: number): Promise<void>;
  del(key: string): Promise<void>;
  deletePrefix(prefix: string): Promise<void>;
}

const DEFAULT_MAX_ENTRIES = 1000;

/**
 * Native Redis TCP distributed cache adapter (`ioredis`), activated via
 * `CACHE_PROVIDER=redis` and `REDIS_URL=redis://...`.
 */
export class RedisTcpCacheBackend implements DistributedCacheBackend {
  public readonly providerName = 'redis';
  private readonly client: Redis;
  private connectPromise: Promise<void> | null = null;

  constructor(redisUrl: string, clientOverride?: Redis) {
    this.client =
      clientOverride ||
      new Redis(redisUrl, {
        lazyConnect: true,
        maxRetriesPerRequest: 1,
        enableOfflineQueue: false,
        connectTimeout: 2500,
      });
    this.client.on('error', () => {
      // Non-fatal: L1 cache and PostgreSQL stay operational if Redis restarts transiently
    });
  }

  private async ensureReady(): Promise<boolean> {
    if (this.client.status === 'ready') return true;
    if (this.client.status === 'end') return false;
    try {
      if (!this.connectPromise) {
        this.connectPromise = this.client
          .connect()
          .catch(() => {})
          .finally(() => {
            this.connectPromise = null;
          });
      }
      await this.connectPromise;
      const currentStatus: string = this.client.status;
      return currentStatus === 'ready';
    } catch {
      return false;
    }
  }

  public async get<T>(key: string): Promise<T | null> {
    if (!(await this.ensureReady())) return null;
    try {
      const raw = await this.client.get(key);
      if (!raw) return null;
      return JSON.parse(raw) as T;
    } catch {
      return null;
    }
  }

  public async set<T>(key: string, value: T, ttlMs: number): Promise<void> {
    if (!(await this.ensureReady())) return;
    try {
      const safeTtlMs = Math.max(1000, Math.round(ttlMs));
      await this.client.set(key, JSON.stringify(value), 'PX', safeTtlMs);
    } catch {
      // Fail open on transient cache write failures
    }
  }

  public async del(key: string): Promise<void> {
    if (!(await this.ensureReady())) return;
    try {
      await this.client.del(key);
    } catch {}
  }

  public async deletePrefix(prefix: string): Promise<void> {
    if (!(await this.ensureReady())) return;
    try {
      let cursor = '0';
      do {
        const [nextCursor, keys] = await this.client.scan(
          cursor,
          'MATCH',
          `${prefix}*`,
          'COUNT',
          100
        );
        cursor = nextCursor;
        if (keys.length > 0) {
          await this.client.del(...keys);
        }
      } while (cursor !== '0');
    } catch {}
  }
}

/**
 * Redis REST-compatible distributed cache adapter (Upstash / Webdis / HTTP Redis),
 * activated via `CACHE_PROVIDER=redis-rest` and `REDIS_REST_URL` + `REDIS_REST_TOKEN`.
 */
export class RedisRestCacheBackend implements DistributedCacheBackend {
  public readonly providerName = 'redis-rest';
  private readonly url: string;
  private readonly token: string;

  constructor(url: string, token: string) {
    this.url = url.replace(/\/+$/, '');
    this.token = token;
  }

  private async runCommand<T = unknown>(command: Array<string | number>): Promise<T | null> {
    try {
      const res = await fetch(this.url, {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${this.token}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(command),
      });
      if (!res.ok) return null;
      const payload = (await res.json()) as { result?: T };
      return payload.result ?? null;
    } catch {
      return null;
    }
  }

  public async get<T>(key: string): Promise<T | null> {
    const raw = await this.runCommand<string | null>(['GET', key]);
    if (!raw || typeof raw !== 'string') return null;
    try {
      return JSON.parse(raw) as T;
    } catch {
      return null;
    }
  }

  public async set<T>(key: string, value: T, ttlMs: number): Promise<void> {
    const safeTtlMs = Math.max(1000, Math.round(ttlMs));
    await this.runCommand(['SET', key, JSON.stringify(value), 'PX', safeTtlMs]);
  }

  public async del(key: string): Promise<void> {
    await this.runCommand(['DEL', key]);
  }

  public async deletePrefix(prefix: string): Promise<void> {
    let cursor = '0';
    do {
      const res = await this.runCommand<[string, string[]]>([
        'SCAN',
        cursor,
        'MATCH',
        `${prefix}*`,
        'COUNT',
        100,
      ]);
      if (!Array.isArray(res) || res.length < 2) break;
      cursor = String(res[0] || '0');
      const keys = Array.isArray(res[1]) ? res[1] : [];
      if (keys.length > 0) {
        await this.runCommand(['DEL', ...keys]);
      }
    } while (cursor !== '0');
  }
}

/**
 * Bounded L1 TTL cache implementing `CacheStorePort`, with optional L2 distributed
 * Redis TCP (`ioredis`) or Redis REST synchronization when configured.
 */
export class ScopedTtlCache implements CacheStorePort {
  public readonly providerName: string;
  private store = new Map<string, CacheEntry<unknown>>();
  private readonly maxEntries: number;
  private readonly l2Backend: DistributedCacheBackend | null;

  constructor(maxEntries = DEFAULT_MAX_ENTRIES, l2Backend?: DistributedCacheBackend | null) {
    this.maxEntries = maxEntries;
    this.l2Backend = l2Backend ?? null;
    this.providerName = this.l2Backend ? `${this.l2Backend.providerName}+memory-l1` : 'memory';
  }

  public get<T>(key: string): T | null {
    const entry = this.store.get(key);
    if (!entry) return null;
    if (Date.now() > entry.expiresAt) {
      this.store.delete(key);
      return null;
    }
    return entry.value as T;
  }

  public async getAsync<T>(key: string): Promise<T | null> {
    const l1 = this.get<T>(key);
    if (l1 !== null) return l1;
    if (!this.l2Backend) return null;

    const l2 = await this.l2Backend.get<T>(key);
    if (l2 !== null) {
      this.setLocal(key, l2, 60_000);
    }
    return l2;
  }

  private setLocal<T>(key: string, value: T, ttlMs: number): void {
    if (this.store.size >= this.maxEntries) {
      const oldestKey = this.store.keys().next().value;
      if (oldestKey !== undefined) {
        this.store.delete(oldestKey);
      }
    }
    this.store.set(key, { value, expiresAt: Date.now() + ttlMs });
  }

  public set<T>(key: string, value: T, ttlMs: number): void {
    this.setLocal(key, value, ttlMs);
    if (this.l2Backend) {
      void this.l2Backend.set(key, value, ttlMs);
    }
  }

  public async setAsync<T>(key: string, value: T, ttlMs: number): Promise<void> {
    this.setLocal(key, value, ttlMs);
    if (this.l2Backend) {
      await this.l2Backend.set(key, value, ttlMs);
    }
  }

  public del(key: string): void {
    this.store.delete(key);
    if (this.l2Backend) {
      void this.l2Backend.del(key);
    }
  }

  public async delAsync(key: string): Promise<void> {
    this.store.delete(key);
    if (this.l2Backend) {
      await this.l2Backend.del(key);
    }
  }

  public invalidatePrefix(prefix: string): void {
    for (const key of this.store.keys()) {
      if (key.startsWith(prefix)) {
        this.store.delete(key);
      }
    }
    if (this.l2Backend) {
      void this.l2Backend.deletePrefix(prefix);
    }
  }

  public clear(): void {
    this.store.clear();
  }
}

export function createCacheBackendFromEnv(): DistributedCacheBackend | null {
  const provider = String(process.env.CACHE_PROVIDER || 'memory').toLowerCase();
  const redisUrl = String(process.env.REDIS_URL || '').trim();
  if ((provider === 'redis' || provider === 'ioredis') && redisUrl) {
    return new RedisTcpCacheBackend(redisUrl);
  }
  const restUrl = String(process.env.REDIS_REST_URL || '').trim();
  const restToken = String(process.env.REDIS_REST_TOKEN || '').trim();
  if (provider === 'redis-rest' && restUrl && restToken) {
    return new RedisRestCacheBackend(restUrl, restToken);
  }
  return null;
}

export function createCacheStoreFromEnv(maxEntries = DEFAULT_MAX_ENTRIES): ScopedTtlCache {
  return new ScopedTtlCache(maxEntries, createCacheBackendFromEnv());
}

export const serverCache = createCacheStoreFromEnv(DEFAULT_MAX_ENTRIES);

export const INSTITUTE_CACHE_PREFIX = 'auth:institute-branding';
export const CURRENT_TERM_CACHE_PREFIX = 'current-term:';

export function clearInstituteCache(): void {
  serverCache.invalidatePrefix(INSTITUTE_CACHE_PREFIX);
}

export function clearCurrentTermCache(): void {
  serverCache.invalidatePrefix(CURRENT_TERM_CACHE_PREFIX);
}
