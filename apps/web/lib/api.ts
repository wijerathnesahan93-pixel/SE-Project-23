import { APIResponse } from '@lpf/shared';

function getApiBaseUrl(): string {
  if (process.env.NEXT_PUBLIC_API_URL) {
    return process.env.NEXT_PUBLIC_API_URL;
  }
  if (typeof window !== 'undefined') {
    const host = window.location.hostname || 'localhost';
    return `http://${host}:4000/api/v1`;
  }
  return 'http://localhost:4000/api/v1';
}

// Dual-Tier Client Cache: In-memory RAM cache + Persistent LocalStorage cache (SWR)
// Enables 0ms instantaneous navigation AND 0ms instantaneous page refresh with zero data flickering
const apiCache = new Map<string, { data: APIResponse<any>; timestamp: number }>();
const inFlightRequests = new Map<string, Promise<APIResponse<any>>>();

// Cache TTL: 2 minutes for freshness, with stale-while-revalidate for instant hydration
const CACHE_TTL_MS = 120000;
const PERSISTENT_CACHE_PREFIX = 'lpf_api_cache_v1_';

export function invalidateApiCache(prefix?: string): void {
  if (!prefix) {
    apiCache.clear();
    if (typeof window !== 'undefined') {
      try {
        const keysToRemove: string[] = [];
        for (let i = 0; i < localStorage.length; i++) {
          const k = localStorage.key(i);
          if (k && k.startsWith(PERSISTENT_CACHE_PREFIX)) {
            keysToRemove.push(k);
          }
        }
        keysToRemove.forEach((k) => localStorage.removeItem(k));
      } catch {}
    }
    return;
  }

  for (const key of apiCache.keys()) {
    if (key.includes(prefix)) {
      apiCache.delete(key);
    }
  }

  if (typeof window !== 'undefined') {
    try {
      const keysToRemove: string[] = [];
      for (let i = 0; i < localStorage.length; i++) {
        const k = localStorage.key(i);
        if (k && k.startsWith(PERSISTENT_CACHE_PREFIX) && k.includes(prefix)) {
          keysToRemove.push(k);
        }
      }
      keysToRemove.forEach((k) => localStorage.removeItem(k));
    } catch {}
  }
}

export function getCachedApiResponse<T>(endpoint: string): APIResponse<T> | null {
  // 1. Check fast in-memory RAM cache first
  const item = apiCache.get(endpoint);
  if (item && Date.now() - item.timestamp < CACHE_TTL_MS) {
    return item.data as APIResponse<T>;
  }

  // 2. Check persistent localStorage cache (survives hard F5 page refresh)
  if (typeof window !== 'undefined') {
    try {
      const raw = localStorage.getItem(`${PERSISTENT_CACHE_PREFIX}${endpoint}`);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (parsed && parsed.data) {
          // Re-populate in-memory RAM cache
          apiCache.set(endpoint, { data: parsed.data, timestamp: parsed.timestamp || Date.now() });
          return parsed.data as APIResponse<T>;
        }
      }
    } catch {}
  }

  // 3. Fallback to stale RAM item if available (stale-while-revalidate)
  if (item) {
    return item.data as APIResponse<T>;
  }

  return null;
}

export function setCachedApiResponse<T>(endpoint: string, data: APIResponse<T>): void {
  apiCache.set(endpoint, { data, timestamp: Date.now() });
  if (typeof window !== 'undefined') {
    try {
      localStorage.setItem(
        `${PERSISTENT_CACHE_PREFIX}${endpoint}`,
        JSON.stringify({ data, timestamp: Date.now() })
      );
    } catch {}
  }
}

export async function fetchAPI<T>(
  endpoint: string,
  options: RequestInit = {}
): Promise<APIResponse<T>> {
  const baseUrl = getApiBaseUrl();
  let url = `${baseUrl}${endpoint.startsWith('/') ? endpoint : `/${endpoint}`}`;

  // Forward preview query param during development preview testing if authenticated token is not stored
  if (typeof window !== 'undefined' && window.location.search.includes('preview=true') && !url.includes('preview=true')) {
    url += (url.includes('?') ? '&' : '?') + 'preview=true';
  }

  const isGet = !options.method || options.method.toUpperCase() === 'GET';
  const cacheKey = endpoint;

  // Invalidate cache on mutations (POST, PUT, DELETE, PATCH)
  if (!isGet) {
    const rootSegment = endpoint.replace(/^\//, '').split('/')[0] || '';
    invalidateApiCache(rootSegment);
  }

  // Deduplicate in-flight GET requests
  if (isGet && inFlightRequests.has(cacheKey)) {
    return inFlightRequests.get(cacheKey)! as Promise<APIResponse<T>>;
  }

  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    ...((options.headers as Record<string, string>) || {}),
  };

  // Automatically attach Bearer token if present in browser storage
  if (typeof window !== 'undefined' && !headers['Authorization']) {
    const token = localStorage.getItem('lpf_auth_token');
    if (token) {
      headers['Authorization'] = `Bearer ${token}`;
    }
  }

  const fetchPromise = (async () => {
    try {
      const res = await fetch(url, {
        ...options,
        headers,
        credentials: options.credentials || 'include',
      });
      const json: APIResponse<T> = await res.json();
      
      if (isGet && json.success) {
        setCachedApiResponse(cacheKey, json);
      }

      return json;
    } catch (error: any) {
      return {
        success: false,
        error: {
          code: 'NETWORK_ERROR',
          message: error.message || 'Failed to connect to LPF IntelliLearn backend server.',
        },
      };
    } finally {
      inFlightRequests.delete(cacheKey);
    }
  })();

  if (isGet) {
    inFlightRequests.set(cacheKey, fetchPromise);
  }

  return fetchPromise;
}
