import { Request, Response, NextFunction } from 'express';
import jwt from 'jsonwebtoken';
import crypto from 'crypto';
import { UserRole, APIResponse } from '@lpf/shared';
import { query } from '../db/index';
import { createCacheStoreFromEnv } from '../lib/cache';
import { extractBearerOrCookieToken } from '../lib/cookies';

export interface AuthenticatedUser {
  id: string;
  email: string;
  role: UserRole;
  firstName: string;
  lastName: string;
}

declare global {
  namespace Express {
    interface Request {
      user?: AuthenticatedUser;
    }
  }
}

// Distributed-ready bounded session cache (L1 Map + optional Redis REST L2)
interface CachedSession {
  userId: string;
  role?: UserRole;
  isRevoked: boolean;
  isActive: boolean;
  expiresAt: number;
  cachedAt: number;
}

const SESSION_CACHE_TTL_MS = 60 * 1000; // 60-second bounded TTL limits cross-replica staleness
const MAX_SESSION_CACHE_ENTRIES = 2000;
const SESSION_KEY_PREFIX = 'session:';
const sessionCache = createCacheStoreFromEnv(MAX_SESSION_CACHE_ENTRIES);
const userSessionHashes = new Map<string, Set<string>>();
const userRevokedAt = new Map<string, number>();
const tokenRevokedAt = new Map<string, number>();

function pruneExpiredUserSessionHashes(): void {
  const now = Date.now();
  for (const [userId, hashes] of userSessionHashes.entries()) {
    for (const hash of hashes) {
      const cached = sessionCache.get<CachedSession>(`${SESSION_KEY_PREFIX}${hash}`);
      if (!cached || now - cached.cachedAt >= SESSION_CACHE_TTL_MS || cached.expiresAt < now) {
        hashes.delete(hash);
      }
    }
    if (hashes.size === 0) {
      userSessionHashes.delete(userId);
    }
  }
  for (const [userId, revokedTs] of userRevokedAt.entries()) {
    if (now - revokedTs > SESSION_CACHE_TTL_MS * 2) {
      userRevokedAt.delete(userId);
    }
  }
  for (const [tokenHash, revokedTs] of tokenRevokedAt.entries()) {
    if (now - revokedTs > SESSION_CACHE_TTL_MS * 2) {
      tokenRevokedAt.delete(tokenHash);
    }
  }
}

setInterval(pruneExpiredUserSessionHashes, SESSION_CACHE_TTL_MS * 5).unref();

export function invalidateSessionCache(token?: string) {
  if (token) {
    const tokenHash = crypto.createHash('sha256').update(token).digest('hex');
    tokenRevokedAt.set(tokenHash, Date.now());
    const cached = sessionCache.get<CachedSession>(`${SESSION_KEY_PREFIX}${tokenHash}`);
    if (cached?.userId) {
      userSessionHashes.get(cached.userId)?.delete(tokenHash);
    }
    sessionCache.del(`${SESSION_KEY_PREFIX}${tokenHash}`);
    void sessionCache.delAsync?.(`${SESSION_KEY_PREFIX}${tokenHash}`);
  } else {
    sessionCache.invalidatePrefix(SESSION_KEY_PREFIX);
    userSessionHashes.clear();
    userRevokedAt.clear();
    tokenRevokedAt.clear();
  }
}

export function invalidateUserSessionsCache(userId: string) {
  if (!userId) return;
  userRevokedAt.set(userId, Date.now());
  const hashes = userSessionHashes.get(userId);
  if (hashes) {
    for (const tokenHash of hashes) {
      tokenRevokedAt.set(tokenHash, Date.now());
      sessionCache.del(`${SESSION_KEY_PREFIX}${tokenHash}`);
      void sessionCache.delAsync?.(`${SESSION_KEY_PREFIX}${tokenHash}`);
    }
    userSessionHashes.delete(userId);
  }
}

function clearAuthCookie(res: Response): void {
  if (typeof res.clearCookie === 'function') {
    res.clearCookie('lpf_auth_token', {
      httpOnly: true,
      secure: process.env.NODE_ENV === 'production',
      sameSite: 'lax',
      path: '/',
    });
  }
}

export async function requireAuth(
  req: Request,
  res: Response<APIResponse>,
  next: NextFunction
): Promise<void> {
  const token = extractBearerOrCookieToken(req);

  if (!token) {
    res.status(401).json({
      success: false,
      error: {
        code: 'UNAUTHORIZED',
        message: 'Authentication token missing or invalid. Please sign in.',
      },
    });
    return;
  }
  const jwtSecret = process.env.JWT_SECRET;
  if (!jwtSecret) {
    console.error('[SECURITY ALERT]: JWT_SECRET environment variable is not defined!');
    res.status(500).json({
      success: false,
      error: {
        code: 'CONFIGURATION_ERROR',
        message: 'Internal authentication configuration error.',
      },
    });
    return;
  }

  try {
    const decoded = jwt.verify(token, jwtSecret, { algorithms: ['HS256'] }) as AuthenticatedUser;

    // Fast cache check (L1 memory / L2 Redis REST if configured) before PostgreSQL query
    const tokenHash = crypto.createHash('sha256').update(token).digest('hex');
    if (tokenRevokedAt.has(tokenHash)) {
      clearAuthCookie(res);
      res.status(401).json({
        success: false,
        error: {
          code: 'TOKEN_REVOKED',
          message: 'Session has been revoked. Please sign in again.',
        },
      });
      return;
    }

    const sessionKey = `${SESSION_KEY_PREFIX}${tokenHash}`;
    const lookupStartedAt = Date.now();
    const cached = await sessionCache.getAsync<CachedSession>(sessionKey);
    const revokedBeforeLookup = userRevokedAt.get(decoded.id) ?? 0;

    let resolvedRole: UserRole = decoded.role;
    if (
      cached &&
      lookupStartedAt - cached.cachedAt < SESSION_CACHE_TTL_MS &&
      cached.cachedAt > revokedBeforeLookup &&
      !tokenRevokedAt.has(tokenHash)
    ) {
      if (cached.isRevoked) {
        clearAuthCookie(res);
        res.status(401).json({
          success: false,
          error: {
            code: 'TOKEN_REVOKED',
            message: 'Session has been revoked. Please sign in again.',
          },
        });
        return;
      }
      if (!cached.isActive) {
        clearAuthCookie(res);
        res.status(403).json({
          success: false,
          error: {
            code: 'ACCOUNT_DEACTIVATED',
            message: 'Your account has been deactivated. Please contact an Administrator.',
          },
        });
        return;
      }
      if (cached.expiresAt < lookupStartedAt) {
        clearAuthCookie(res);
        res.status(401).json({
          success: false,
          error: {
            code: 'SESSION_EXPIRED',
            message: 'Your session has expired. Please sign in again.',
          },
        });
        return;
      }
      if (cached.role) {
        resolvedRole = cached.role;
      }
    } else {
      // Check token revocation, active status, and authoritative role against PostgreSQL (SEC-08)
      const sessionRes = await query(
        `SELECT us.is_revoked, us.expires_at, u.is_active, u.role 
         FROM user_sessions us
         JOIN users u ON us.user_id = u.id
         WHERE us.token_hash = $1 
         LIMIT 1`,
        [tokenHash]
      );

      // Enforce fail-closed session existence check
      if (sessionRes.rows.length === 0) {
        clearAuthCookie(res);
        res.status(401).json({
          success: false,
          error: {
            code: 'TOKEN_REVOKED',
            message: 'Session record not found or has expired. Please sign in.',
          },
        });
        return;
      }

      const session = sessionRes.rows[0];
      const nowAfterQuery = Date.now();
      const expTime = new Date(session.expires_at).getTime();
      if (session.role) {
        resolvedRole = session.role as UserRole;
      }

      // Guard against deactivation/logout revocation race: if user sessions or this token were
      // invalidated while this DB query was in flight, never repopulate the cache with pre-commit state.
      const revokedAfterQuery = userRevokedAt.get(decoded.id) ?? 0;
      const invalidatedMidFlight =
        revokedAfterQuery >= lookupStartedAt || tokenRevokedAt.has(tokenHash);

      if (!invalidatedMidFlight) {
        sessionCache.set(
          sessionKey,
          {
            userId: decoded.id,
            role: resolvedRole,
            isRevoked: session.is_revoked,
            isActive: session.is_active,
            expiresAt: expTime,
            cachedAt: nowAfterQuery,
          },
          SESSION_CACHE_TTL_MS
        );

        let hashes = userSessionHashes.get(decoded.id);
        if (!hashes) {
          hashes = new Set<string>();
          userSessionHashes.set(decoded.id, hashes);
        }
        hashes.add(tokenHash);
      }

      if (session.is_revoked) {
        clearAuthCookie(res);
        res.status(401).json({
          success: false,
          error: {
            code: 'TOKEN_REVOKED',
            message: 'Session has been revoked. Please sign in again.',
          },
        });
        return;
      }

      if (!session.is_active) {
        clearAuthCookie(res);
        res.status(403).json({
          success: false,
          error: {
            code: 'ACCOUNT_DEACTIVATED',
            message: 'Your account has been deactivated. Please contact an Administrator.',
          },
        });
        return;
      }

      if (invalidatedMidFlight) {
        clearAuthCookie(res);
        res.status(401).json({
          success: false,
          error: {
            code: 'TOKEN_REVOKED',
            message: 'Session has been invalidated due to an account update. Please sign in again.',
          },
        });
        return;
      }

      if (expTime < nowAfterQuery) {
        clearAuthCookie(res);
        res.status(401).json({
          success: false,
          error: {
            code: 'SESSION_EXPIRED',
            message: 'Your session has expired. Please sign in again.',
          },
        });
        return;
      }
    }

    req.user = { ...decoded, role: resolvedRole };
    next();
  } catch (err: unknown) {
    const errName = err instanceof Error ? err.name : undefined;
    if (
      errName === 'JsonWebTokenError' ||
      errName === 'TokenExpiredError' ||
      errName === 'NotBeforeError'
    ) {
      clearAuthCookie(res);
      res.status(401).json({
        success: false,
        error: {
          code: 'INVALID_TOKEN',
          message: 'Authentication token is invalid or expired. Please sign in.',
        },
      });
      return;
    }
    next(err);
  }
}

export function requireRole(allowedRoles: UserRole[]) {
  return (req: Request, res: Response<APIResponse>, next: NextFunction): void => {
    if (!req.user) {
      res.status(401).json({
        success: false,
        error: {
          code: 'UNAUTHORIZED',
          message: 'Authentication required to access this resource.',
        },
      });
      return;
    }

    if (!allowedRoles.includes(req.user.role)) {
      res.status(403).json({
        success: false,
        error: {
          code: 'FORBIDDEN',
          message: `Access denied. Permitted role(s): ${allowedRoles.join(', ')}.`,
        },
      });
      return;
    }

    next();
  };
}
