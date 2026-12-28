import type { Request } from 'express';

/**
 * Extracts the `lpf_auth_token` cookie value safely using a start/delimiter-anchored regex.
 */
export function extractAuthCookieToken(req: Request): string {
  const reqWithCookies = req as Request & { cookies?: { lpf_auth_token?: string } };
  if (reqWithCookies.cookies?.lpf_auth_token) {
    return reqWithCookies.cookies.lpf_auth_token;
  }
  if (!req.headers.cookie) {
    return '';
  }
  const match = req.headers.cookie.match(/(?:^|;\s*)lpf_auth_token=([^;]+)/);
  if (!match) {
    return '';
  }
  try {
    return decodeURIComponent(match[1]);
  } catch {
    return '';
  }
}

/**
 * Extracts a JWT from either the `Authorization: Bearer <token>` header or the HttpOnly cookie.
 */
export function extractBearerOrCookieToken(req: Request): string {
  const authHeader = req.headers.authorization;
  if (authHeader && authHeader.startsWith('Bearer ')) {
    return authHeader.slice(7).trim();
  }
  return extractAuthCookieToken(req);
}
