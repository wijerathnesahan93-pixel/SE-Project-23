const DEFAULT_LOCAL_API_ORIGIN = 'http://localhost:4000';

type EnvMap = Record<string, string | undefined>;

function stripTrailingSlash(url: string): string {
  return url.trim().replace(/\/+$/, '');
}

function tryExtractOrigin(urlOrOrigin: string | undefined): string | null {
  if (!urlOrOrigin || !urlOrOrigin.trim()) return null;
  const trimmed = stripTrailingSlash(urlOrOrigin);
  try {
    return new URL(trimmed).origin;
  } catch {
    return trimmed;
  }
}

/**
 * Resolves the backend API origin for Next.js rewrites and server-side requests.
 * Priority: `API_PROXY_TARGET` -> `NEXT_PUBLIC_API_ORIGIN` -> origin of `NEXT_PUBLIC_API_URL` -> local default.
 */
export function resolveApiOrigin(env: EnvMap = process.env): string {
  return (
    tryExtractOrigin(env.API_PROXY_TARGET) ||
    tryExtractOrigin(env.NEXT_PUBLIC_API_ORIGIN) ||
    tryExtractOrigin(env.NEXT_PUBLIC_API_URL) ||
    DEFAULT_LOCAL_API_ORIGIN
  );
}

/**
 * Resolves the API base URL (including `/api/v1` prefix) for SSR or browser calls.
 */
export function resolveApiBaseUrl(isBrowser: boolean, env: EnvMap = process.env): string {
  if (isBrowser) {
    return '/api/v1';
  }
  if (env.NEXT_PUBLIC_API_URL && env.NEXT_PUBLIC_API_URL.trim()) {
    return stripTrailingSlash(env.NEXT_PUBLIC_API_URL);
  }
  return `${resolveApiOrigin(env)}/api/v1`;
}

/**
 * Builds the Next.js Content-Security-Policy header using the configured API origin.
 */
export function buildCspPolicy(apiOrigin: string): string {
  const isLocalOrigin =
    apiOrigin === 'http://localhost:4000' || apiOrigin === 'http://127.0.0.1:4000';
  const connectSources = isLocalOrigin
    ? "'self' http://localhost:4000 http://127.0.0.1:4000"
    : `'self' ${apiOrigin}`;

  return [
    "default-src 'self'",
    "script-src 'self' 'unsafe-inline' 'unsafe-eval'",
    "style-src 'self' 'unsafe-inline'",
    `img-src 'self' data: blob: ${isLocalOrigin ? 'http://localhost:4000 http://127.0.0.1:4000' : apiOrigin}`,
    `connect-src ${connectSources}`,
    "font-src 'self' data:",
    "frame-ancestors 'none'",
    "base-uri 'self'",
    "form-action 'self'",
  ].join('; ');
}
