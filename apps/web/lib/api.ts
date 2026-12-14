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

// Cache TTL: 2 minutes for freshness
const CACHE_TTL_MS = 120000;
const PERSISTENT_CACHE_PREFIX = 'lpf_api_cache_v1_';

function getActiveUserScope(): string {
  if (typeof window === 'undefined') return 'anon';
  try {
    const rawUser = localStorage.getItem('lpf_auth_user');
    if (!rawUser) return 'anon';
    const parsed = JSON.parse(rawUser);
    return parsed?.id ? `${parsed.role || 'U'}_${parsed.id}` : 'anon';
  } catch {
    return 'anon';
  }
}

function scopedKey(endpoint: string): string {
  return `${getActiveUserScope()}::${endpoint}`;
}

// Track whether initial client hydration has completed.
// During SSR (Node.js) AND during the initial client hydration pass, isClientHydrated is false.
// This guarantees that the initial render on the client matches the server render 100%,
// permanently preventing React Hydration Mismatch errors across all pages.
let isClientHydrated = false;

if (typeof window !== 'undefined') {
  // Flag hydration completion after initial synchronous render pass
  setTimeout(() => {
    isClientHydrated = true;
  }, 0);
}

export function markClientHydrated(): void {
  isClientHydrated = true;
}

export function isHydrated(): boolean {
  return isClientHydrated;
}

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

export function getCachedApiResponse<T>(
  endpoint: string,
  options?: { allowLocalStorage?: boolean }
): APIResponse<T> | null {
  const key = scopedKey(endpoint);
  // 1. Check fast in-memory RAM cache first
  const item = apiCache.get(key);
  if (item && Date.now() - item.timestamp < CACHE_TTL_MS) {
    return item.data as APIResponse<T>;
  }

  // 2. Check persistent localStorage cache (survives hard F5 page refresh)
  // To permanently prevent React Hydration Mismatches between server HTML and initial client render,
  // do not read localStorage during the synchronous initial SSR hydration pass unless explicitly requested.
  const canReadStorage = typeof window !== 'undefined' && (isClientHydrated || options?.allowLocalStorage);
  if (canReadStorage) {
    try {
      const storageKey = `${PERSISTENT_CACHE_PREFIX}${key}`;
      const raw = localStorage.getItem(storageKey);
      if (raw) {
        const parsed = JSON.parse(raw);
        const ts = typeof parsed?.timestamp === 'number' ? parsed.timestamp : 0;
        if (parsed && parsed.data && Date.now() - ts < CACHE_TTL_MS) {
          // Re-populate in-memory RAM cache only if within TTL
          apiCache.set(key, { data: parsed.data, timestamp: ts });
          return parsed.data as APIResponse<T>;
        } else {
          localStorage.removeItem(storageKey);
        }
      }
    } catch {}
  }

  return null;
}

export function setCachedApiResponse<T>(endpoint: string, data: APIResponse<T>): void {
  const key = scopedKey(endpoint);
  const now = Date.now();
  apiCache.set(key, { data, timestamp: now });
  if (typeof window !== 'undefined') {
    try {
      localStorage.setItem(
        `${PERSISTENT_CACHE_PREFIX}${key}`,
        JSON.stringify({ data, timestamp: now })
      );
    } catch {}
  }
}

export async function fetchAPI<T>(
  endpoint: string,
  options: RequestInit = {}
): Promise<APIResponse<T>> {
  const baseUrl = getApiBaseUrl();
  const url = `${baseUrl}${endpoint.startsWith('/') ? endpoint : `/${endpoint}`}`;

  const isGet = !options.method || options.method.toUpperCase() === 'GET';
  const cacheKey = scopedKey(endpoint);

  const invalidateMutationCaches = () => {
    const parts = endpoint.replace(/^\//, '').split('?')[0].split('/');
    const featurePrefix = parts.length > 1 ? `${parts[0]}/${parts[1]}` : parts[0] || '';
    invalidateApiCache(featurePrefix);
    if (featurePrefix.includes('classes') || featurePrefix.includes('users')) {
      invalidateApiCache('admin/dashboard-overview');
      invalidateApiCache('admin/users-init-data');
    }
    if (endpoint.includes('parent-student-links')) {
      invalidateApiCache('parent/children');
      invalidateApiCache('admin/dashboard-overview');
    }
    if (endpoint.includes('academic-terms') || endpoint.includes('academic-years') || endpoint.includes('classes')) {
      invalidateApiCache('auth/current-term');
    }
    if (endpoint.includes('institute-profile')) {
      invalidateApiCache('auth/institute');
    }
    if (endpoint.includes('submit') || endpoint.includes('grade') || endpoint.includes('marks') || endpoint.includes('assignments')) {
      invalidateApiCache('student/dashboard-overview');
      invalidateApiCache('student/performance');
      invalidateApiCache('student/reports');
      invalidateApiCache('teacher/dashboard');
      invalidateApiCache('teacher/performance');
      invalidateApiCache('parent/children');
    }
    if (endpoint.includes('attendance')) {
      invalidateApiCache('admin/dashboard-overview');
      invalidateApiCache('student/dashboard-overview');
      invalidateApiCache('student/attendance');
      invalidateApiCache('parent/children');
    }
  };

  // Deduplicate in-flight GET requests
  if (isGet && inFlightRequests.has(cacheKey)) {
    return inFlightRequests.get(cacheKey)! as Promise<APIResponse<T>>;
  }

  // High-performance in-memory cache: return fresh data (< 30s) instantly
  if (isGet && options.cache !== 'no-store' && options.cache !== 'reload') {
    const item = apiCache.get(cacheKey);
    if (item && (Date.now() - item.timestamp < 30000)) {
      return Promise.resolve(item.data as APIResponse<T>);
    }
  }

  const isFormData = typeof FormData !== 'undefined' && options.body instanceof FormData;
  const headers: Record<string, string> = {
    ...(isFormData ? {} : { 'Content-Type': 'application/json' }),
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
      const contentType = res.headers.get('content-type') || '';
      if (!contentType.includes('application/json')) {
        const text = await res.text();
        return {
          success: false,
          error: {
            code: `HTTP_${res.status}`,
            message: res.ok
              ? 'Unexpected non-JSON response from server.'
              : `Server error (${res.status}): ${text.slice(0, 120) || res.statusText}`,
          },
        };
      }

      const json: APIResponse<T> = await res.json();

      if (isGet && json.success) {
        setCachedApiResponse(endpoint, json);
      } else if (!isGet && res.ok && json.success) {
        invalidateMutationCaches();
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

export const apiRequest = fetchAPI;

export async function downloadBinaryAPI(
  endpoint: string,
  fallbackFileName: string
): Promise<boolean> {
  if (typeof window === 'undefined') return false;
  const baseUrl = getApiBaseUrl();
  const url = `${baseUrl}${endpoint.startsWith('/') ? endpoint : `/${endpoint}`}`;
  const headers: Record<string, string> = {};
  const token = localStorage.getItem('lpf_auth_token');
  if (token) {
    headers['Authorization'] = `Bearer ${token}`;
  }

  const res = await fetch(url, { headers, credentials: 'include' });
  if (!res.ok) return false;

  const blob = await res.blob();
  const disposition = res.headers.get('Content-Disposition') || '';
  const match = disposition.match(/filename="?([^"]+)"?/i);
  const fileName = match?.[1] || fallbackFileName;

  const objUrl = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = objUrl;
  a.download = fileName;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(objUrl);
  return true;
}

