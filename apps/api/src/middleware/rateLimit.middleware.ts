import { Request, Response, NextFunction } from 'express';
import jwt from 'jsonwebtoken';
import Redis from 'ioredis';
import { APIResponse } from '@lpf/shared';
import { RateLimitDecision, RateLimitStorePort } from '../core/ports';
import { extractBearerOrCookieToken } from '../lib/cookies';

interface RateLimitRecord {
  count: number;
  resetTime: number;
}

const ATOMIC_INCR_WITH_TTL_LUA = `
local count = redis.call('INCR', KEYS[1])
local ttl = redis.call('PTTL', KEYS[1])
if count == 1 or ttl < 0 then
  redis.call('PEXPIRE', KEYS[1], tonumber(ARGV[1]))
  ttl = tonumber(ARGV[1])
end
return {count, ttl}
`;

/**
 * Bounded in-memory fixed-window rate-limit store for local dev & single-node runtime.
 */
export class InMemoryRateLimitStore implements RateLimitStorePort {
  public readonly providerName = 'memory';
  private readonly store = new Map<string, RateLimitRecord>();
  private readonly maxKeys: number;

  constructor(maxKeys = 20_000) {
    this.maxKeys = maxKeys;
    setInterval(() => this.pruneExpired(), 5 * 60 * 1000).unref();
  }

  public pruneExpired(): void {
    const now = Date.now();
    for (const [key, record] of this.store.entries()) {
      if (now > record.resetTime) {
        this.store.delete(key);
      }
    }
  }

  public async consume(
    key: string,
    maxRequests: number,
    windowMs: number
  ): Promise<RateLimitDecision> {
    const now = Date.now();
    let record = this.store.get(key);

    if (!record || now > record.resetTime) {
      if (this.store.size >= this.maxKeys) {
        const oldestKey = this.store.keys().next().value;
        if (oldestKey !== undefined) {
          this.store.delete(oldestKey);
        }
      }
      record = { count: 1, resetTime: now + windowMs };
      this.store.set(key, record);
      return {
        allowed: true,
        count: 1,
        retryAfterSeconds: Math.ceil(windowMs / 1000),
      };
    }

    if (record.count >= maxRequests) {
      return {
        allowed: false,
        count: record.count,
        retryAfterSeconds: Math.max(1, Math.ceil((record.resetTime - now) / 1000)),
      };
    }

    record.count += 1;
    return {
      allowed: true,
      count: record.count,
      retryAfterSeconds: Math.max(1, Math.ceil((record.resetTime - now) / 1000)),
    };
  }

  public async reset(key: string): Promise<void> {
    this.store.delete(key);
  }
}

/**
 * Native Redis TCP (`ioredis`) distributed rate-limit counter store for multi-replica
 * production API nodes, falling back cleanly to memory if Redis is unreachable.
 */
export class RedisTcpRateLimitStore implements RateLimitStorePort {
  public readonly providerName = 'redis';
  private readonly client: Redis;
  private readonly fallback = new InMemoryRateLimitStore();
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
    this.client.on('error', () => {});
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

  public async consume(
    key: string,
    maxRequests: number,
    windowMs: number
  ): Promise<RateLimitDecision> {
    if (!(await this.ensureReady())) {
      return this.fallback.consume(key, maxRequests, windowMs);
    }

    try {
      const raw = await this.client.eval(ATOMIC_INCR_WITH_TTL_LUA, 1, key, windowMs);
      if (!Array.isArray(raw) || raw.length < 2) {
        return this.fallback.consume(key, maxRequests, windowMs);
      }

      const count = Number(raw[0]);
      const ttlMs = Number(raw[1]);
      if (!Number.isFinite(count) || !Number.isFinite(ttlMs)) {
        return this.fallback.consume(key, maxRequests, windowMs);
      }

      return {
        allowed: count <= maxRequests,
        count,
        retryAfterSeconds: Math.max(1, Math.ceil(ttlMs / 1000)),
      };
    } catch {
      return this.fallback.consume(key, maxRequests, windowMs);
    }
  }

  public async reset(key: string): Promise<void> {
    if (await this.ensureReady()) {
      await this.client.del(key).catch(() => {});
    }
    await this.fallback.reset(key);
  }
}

/**
 * Redis REST-compatible distributed rate-limit counter store with automatic
 * in-memory fallback if the remote cache endpoint is unreachable.
 */
export class RedisRestRateLimitStore implements RateLimitStorePort {
  public readonly providerName = 'redis-rest';
  private readonly url: string;
  private readonly token: string;
  private readonly fallback = new InMemoryRateLimitStore();

  constructor(url: string, token: string) {
    this.url = url.replace(/\/+$/, '');
    this.token = token;
  }

  private async runPipeline(
    commands: Array<Array<string | number>>
  ): Promise<Array<{ result?: unknown; error?: string }> | null> {
    try {
      const res = await fetch(`${this.url}/pipeline`, {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${this.token}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(commands),
      });
      if (!res.ok) return null;
      return (await res.json()) as Array<{ result?: unknown; error?: string }>;
    } catch {
      return null;
    }
  }

  public async consume(
    key: string,
    maxRequests: number,
    windowMs: number
  ): Promise<RateLimitDecision> {
    const evalRes = await this.runPipeline([
      ['EVAL', ATOMIC_INCR_WITH_TTL_LUA, 1, key, windowMs],
    ]);
    if (!evalRes || !Array.isArray(evalRes)) {
      return this.fallback.consume(key, maxRequests, windowMs);
    }

    if (!evalRes[0]?.error && Array.isArray(evalRes[0]?.result) && evalRes[0].result.length >= 2) {
      const count = Number(evalRes[0].result[0]);
      const ttlMs = Number(evalRes[0].result[1]);
      if (Number.isFinite(count) && Number.isFinite(ttlMs)) {
        return {
          allowed: count <= maxRequests,
          count,
          retryAfterSeconds: Math.max(1, Math.ceil(ttlMs / 1000)),
        };
      }
    }

    // Fallback when a restricted Redis REST proxy disables EVAL: check pipeline errors
    // and delete the key if PEXPIRE fails repeatedly so counters cannot become immortal.
    const res = await this.runPipeline([
      ['INCR', key],
      ['PTTL', key],
    ]);
    if (!res || !Array.isArray(res) || res[0]?.error || typeof res[0]?.result !== 'number') {
      return this.fallback.consume(key, maxRequests, windowMs);
    }

    const count = Number(res[0].result);
    let ttlMs = Number(res[1]?.result ?? -1);
    if (count === 1 || ttlMs < 0) {
      let expireOk = false;
      for (let attempt = 0; attempt < 2; attempt += 1) {
        const expRes = await this.runPipeline([['PEXPIRE', key, windowMs]]);
        if (expRes && !expRes[0]?.error && Number(expRes[0]?.result) === 1) {
          expireOk = true;
          break;
        }
      }
      if (!expireOk) {
        await this.runPipeline([['DEL', key]]);
        return this.fallback.consume(key, maxRequests, windowMs);
      }
      ttlMs = windowMs;
    }

    const retryAfterSeconds = Math.max(1, Math.ceil(ttlMs / 1000));
    return {
      allowed: count <= maxRequests,
      count,
      retryAfterSeconds,
    };
  }

  public async reset(key: string): Promise<void> {
    await this.runPipeline([['DEL', key]]);
    await this.fallback.reset(key);
  }
}

export function createRateLimitStoreFromEnv(): RateLimitStorePort {
  const provider = String(process.env.CACHE_PROVIDER || 'memory').toLowerCase();
  const redisUrl = String(process.env.REDIS_URL || '').trim();
  if ((provider === 'redis' || provider === 'ioredis') && redisUrl) {
    return new RedisTcpRateLimitStore(redisUrl);
  }

  const restUrl = String(process.env.REDIS_REST_URL || '').trim();
  const restToken = String(process.env.REDIS_REST_TOKEN || '').trim();
  if (provider === 'redis-rest' && restUrl && restToken) {
    return new RedisRestRateLimitStore(restUrl, restToken);
  }

  return new InMemoryRateLimitStore();
}

let activeRateLimitStore: RateLimitStorePort = createRateLimitStoreFromEnv();

export function setRateLimitStore(store: RateLimitStorePort): void {
  activeRateLimitStore = store;
}

export function getRateLimitStore(): RateLimitStorePort {
  return activeRateLimitStore;
}

/**
 * Extracts and verifies the authenticated `userId` from Bearer header or `lpf_auth_token`
 * HttpOnly cookie so rate limiters running before `requireAuth` can isolate Campus NAT
 * traffic per user (`user:<id>`) instead of throttling an entire school Wi-Fi IP.
 */
export function resolveAuthenticatedRateLimitUserId(req: Request): string | null {
  if (req.user?.id) return req.user.id;

  const token = extractBearerOrCookieToken(req);

  const jwtSecret = process.env.JWT_SECRET;
  if (!token || !jwtSecret) return null;

  try {
    const decoded = jwt.verify(token, jwtSecret, { algorithms: ['HS256'] }) as { id?: unknown };
    return typeof decoded?.id === 'string' && decoded.id ? decoded.id : null;
  } catch {
    return null;
  }
}

function getClientIp(req: Request): string {
  return req.ip || req.socket.remoteAddress || 'unknown';
}

function sendRateLimitExceeded(
  res: Response<APIResponse>,
  retryAfterSeconds: number,
  code: string,
  message: string
): void {
  res.set('Retry-After', String(retryAfterSeconds));
  res.status(429).json({
    success: false,
    error: { code, message },
  });
}

function parseLimitEnv(envName: string, fallback: number): number {
  const parsed = Number.parseInt(String(process.env[envName] || ''), 10);
  return Number.isFinite(parsed) && parsed > 0 ? parsed : fallback;
}

async function enforceSingleLimit(
  res: Response<APIResponse>,
  key: string,
  maxRequests: number,
  windowMs: number,
  code: string,
  buildMessage: (retryAfterSeconds: number) => string
): Promise<boolean> {
  const decision = await activeRateLimitStore.consume(key, maxRequests, windowMs);
  if (!decision.allowed) {
    sendRateLimitExceeded(res, decision.retryAfterSeconds, code, buildMessage(decision.retryAfterSeconds));
    return false;
  }
  return true;
}

/**
 * Campus-NAT-safe authentication rate limiter:
 * - Enforces per-(account + IP) brute-force cap (15 attempts / 15m) so Student A's wrong
 *   passwords never lock out Student B on shared school Wi-Fi.
 * - Also enforces a high per-IP flood ceiling (default 2,500 / 15m) for concurrent logins.
 */
export async function loginRateLimiter(
  req: Request,
  res: Response<APIResponse>,
  next: NextFunction
): Promise<void> {
  try {
    const ip = getClientIp(req);
    const windowMs = 15 * 60 * 1000;
    const accountMax = parseLimitEnv('LOGIN_ACCOUNT_MAX_ATTEMPTS', 15);
    const campusIpMax = parseLimitEnv('LOGIN_IP_MAX_ATTEMPTS', 2500);
    const buildMsg = (sec: number) =>
      `Too many authentication attempts. Please try again in ${Math.ceil(sec / 60)} minutes.`;

    const rawEmail = typeof req.body?.email === 'string' ? req.body.email.trim().toLowerCase() : '';
    const accountGlobalMax = parseLimitEnv('LOGIN_ACCOUNT_GLOBAL_MAX_ATTEMPTS', 40);
    if (
      rawEmail &&
      !(await enforceSingleLimit(
        res,
        `rl:login:acct:${rawEmail}:${ip}`,
        accountMax,
        windowMs,
        'RATE_LIMIT_EXCEEDED',
        buildMsg
      ))
    ) {
      return;
    }

    if (
      rawEmail &&
      !(await enforceSingleLimit(
        res,
        `rl:login:acct_global:${rawEmail}`,
        accountGlobalMax,
        windowMs,
        'RATE_LIMIT_EXCEEDED',
        buildMsg
      ))
    ) {
      return;
    }

    if (
      !(await enforceSingleLimit(
        res,
        `rl:login:ip:${ip}`,
        campusIpMax,
        windowMs,
        'RATE_LIMIT_EXCEEDED',
        buildMsg
      ))
    ) {
      return;
    }

    next();
  } catch (err) {
    next(err);
  }
}

/**
 * User-scoped API rate limiter (`user:<id>` for authenticated sessions, `ip:<addr>` for
 * unauthenticated endpoints) so 1,000+ learners behind one Campus NAT IP are never locked out.
 */
export async function generalApiRateLimiter(
  req: Request,
  res: Response<APIResponse>,
  next: NextFunction
): Promise<void> {
  try {
    const userId = resolveAuthenticatedRateLimitUserId(req);
    const key = userId ? `rl:api:user:${userId}` : `rl:api:ip:${getClientIp(req)}`;
    const maxRequests = userId
      ? parseLimitEnv('API_RATE_LIMIT_USER_MAX', 300)
      : parseLimitEnv('API_RATE_LIMIT_ANON_IP_MAX', 1500);

    if (
      !(await enforceSingleLimit(
        res,
        key,
        maxRequests,
        60 * 1000,
        'API_RATE_LIMIT_EXCEEDED',
        () => 'Too many API requests. Please wait a moment before trying again.'
      ))
    ) {
      return;
    }

    next();
  } catch (err) {
    next(err);
  }
}

export function resetLoginAttempts(ip: string, email?: string): void {
  if (email) {
    void activeRateLimitStore.reset(`rl:login:acct:${email.trim().toLowerCase()}:${ip}`);
    return;
  }
  void activeRateLimitStore.reset(`rl:login:ip:${ip}`);
}

export async function aiRateLimiter(
  req: Request,
  res: Response<APIResponse>,
  next: NextFunction
): Promise<void> {
  try {
    const maxRequests = parseLimitEnv('AI_RATE_LIMIT_USER_MAX', 20);
    const userId = resolveAuthenticatedRateLimitUserId(req);
    const subjectKey = userId ? `user:${userId}` : `ip:${getClientIp(req)}`;

    if (
      !(await enforceSingleLimit(
        res,
        `rl:ai:${subjectKey}`,
        maxRequests,
        60 * 1000,
        'AI_RATE_LIMIT_EXCEEDED',
        () => 'Too many AI assistant requests. Please wait a minute before sending another message.'
      ))
    ) {
      return;
    }

    next();
  } catch (err) {
    next(err);
  }
}
