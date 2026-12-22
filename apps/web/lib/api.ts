import { APIResponse } from '@lpf/shared';
import { resolveApiBaseUrl } from './api-config';

function getApiBaseUrl(): string {
  return resolveApiBaseUrl(typeof window !== 'undefined');
}

// Dual-Tier Client Cache: In-memory RAM cache + Persistent LocalStorage cache (SWR)
// Enables 0ms instantaneous navigation AND 0ms instantaneous page refresh with zero data flickering
const apiCache = new Map<string, { data: APIResponse<unknown>; timestamp: number }>();
const inFlightRequests = new Map<string, Promise<APIResponse<unknown>>>();
let isRedirectingOn401 = false;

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

function matchesEndpointPrefix(scopedCacheKey: string, cleanPrefix: string): boolean {
  const sepIdx = scopedCacheKey.indexOf('::');
  const rawEndpoint = sepIdx >= 0 ? scopedCacheKey.slice(sepIdx + 2) : scopedCacheKey;
  const ep = rawEndpoint.replace(/^\/+/, '');
  const cp = cleanPrefix.replace(/^\/+/, '');
  return cp !== '' && (ep === cp || ep.startsWith(`${cp}/`) || ep.startsWith(`${cp}?`));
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
      } catch (err) {
        console.warn('[apiCache] Failed to clear persistent cache:', err);
      }
    }
    return;
  }

  for (const key of apiCache.keys()) {
    if (matchesEndpointPrefix(key, prefix)) {
      apiCache.delete(key);
    }
  }

  if (typeof window !== 'undefined') {
    try {
      const keysToRemove: string[] = [];
      for (let i = 0; i < localStorage.length; i++) {
        const k = localStorage.key(i);
        if (
          k &&
          k.startsWith(PERSISTENT_CACHE_PREFIX) &&
          matchesEndpointPrefix(k.slice(PERSISTENT_CACHE_PREFIX.length), prefix)
        ) {
          keysToRemove.push(k);
        }
      }
      keysToRemove.forEach((k) => localStorage.removeItem(k));
    } catch (err) {
      console.warn('[apiCache] Failed to invalidate prefixed persistent cache:', err);
    }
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
    } catch (err) {
      console.warn('[apiCache] Failed to read persistent cache entry:', err);
    }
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
    } catch (err) {
      console.warn('[apiCache] Failed to persist API response:', err);
    }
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
    if (
      featurePrefix.includes('classes') ||
      featurePrefix.includes('users') ||
      featurePrefix.includes('enrollments') ||
      endpoint.includes('classes') ||
      endpoint.includes('enrollments') ||
      endpoint.includes('subjects')
    ) {
      invalidateApiCache('admin/dashboard-overview');
      invalidateApiCache('admin/users-init-data');
      invalidateApiCache('admin/classes');
      invalidateApiCache('admin/enrollments');
      invalidateApiCache('academics/');
      invalidateApiCache('student/');
      invalidateApiCache('teacher/');
      invalidateApiCache('parent/');
    }
    if (endpoint.includes('parent-student-links')) {
      invalidateApiCache('parent/children');
      invalidateApiCache('admin/dashboard-overview');
    }
    if (endpoint.includes('academic-terms') || endpoint.includes('academic-years') || endpoint.includes('classes')) {
      invalidateApiCache('auth/current-term');
      invalidateApiCache('admin/academic-calendar');
      invalidateApiCache('admin/classes');
      invalidateApiCache('admin/dashboard-overview');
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

  // Deduplicate in-flight GET requests (skip shared promise when caller attaches an AbortSignal)
  if (isGet && !options.signal && inFlightRequests.has(cacheKey)) {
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

  // Authentication relies on HttpOnly cookie via credentials: 'include'

  const fetchPromise = (async () => {
    try {
      const res = await fetch(url, {
        ...options,
        headers,
        credentials: options.credentials || 'include',
      });
      if (
        typeof window !== 'undefined' &&
        res.status === 401 &&
        !endpoint.startsWith('/auth/login') &&
        !endpoint.startsWith('/auth/logout') &&
        !endpoint.startsWith('/auth/forgot-password') &&
        !endpoint.startsWith('/auth/reset-password') &&
        !endpoint.startsWith('/auth/institute')
      ) {
        try {
          localStorage.removeItem('lpf_auth_token');
          localStorage.removeItem('lpf_auth_user');
          localStorage.removeItem('lpf_parent_selected_child_id');
          localStorage.removeItem('lms_classes_cohorts_v1');
          localStorage.removeItem('lpf_parent_student_relationships_cache');
        } catch (err) {
          console.warn('[auth] Failed to clear session keys on 401:', err);
        }
        invalidateApiCache();
        if (!isRedirectingOn401 && !window.location.pathname.startsWith('/login')) {
          isRedirectingOn401 = true;
          const baseUrl = getApiBaseUrl();
          void fetch(`${baseUrl}/auth/logout`, {
            method: 'POST',
            credentials: 'include',
          })
            .catch(() => {})
            .finally(() => {
              window.location.replace('/login');
            });
        }
      }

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
    } catch (error: unknown) {
      if (error instanceof Error && error.name === 'AbortError') {
        return {
          success: false,
          error: {
            code: 'ABORTED',
            message: 'Request cancelled.',
          },
        };
      }
      return {
        success: false,
        error: {
          code: 'NETWORK_ERROR',
          message:
            error instanceof Error
              ? error.message
              : 'Failed to connect to LPF IntelliLearn backend server.',
        },
      };
    } finally {
      if (!options.signal) {
        inFlightRequests.delete(cacheKey);
      }
    }
  })();

  if (isGet && !options.signal) {
    inFlightRequests.set(cacheKey, fetchPromise);
  }

  return fetchPromise;
}

export async function downloadBinaryAPI(
  endpoint: string,
  fallbackFileName: string
): Promise<boolean> {
  if (typeof window === 'undefined') return false;
  const baseUrl = getApiBaseUrl();
  const url = `${baseUrl}${endpoint.startsWith('/') ? endpoint : `/${endpoint}`}`;
  const res = await fetch(url, { credentials: 'include' });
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

