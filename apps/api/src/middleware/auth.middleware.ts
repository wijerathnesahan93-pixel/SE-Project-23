import { Request, Response, NextFunction } from 'express';
import jwt from 'jsonwebtoken';
import crypto from 'crypto';
import { UserRole, APIResponse } from '@lpf/shared';
import { query } from '../db/index';
import { createCacheStoreFromEnv } from '../lib/cache';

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
  isRevoked: boolean;
  isActive: boolean;
  expiresAt: number;
  cachedAt: number;
}

const SESSION_CACHE_TTL_MS = 15 * 60 * 1000; // 15-minute session validation cache
const MAX_SESSION_CACHE_ENTRIES = 2000;
const SESSION_KEY_PREFIX = 'session:';
const sessionCache = createCacheStoreFromEnv(MAX_SESSION_CACHE_ENTRIES);
const userSessionHashes = new Map<string, Set<string>>();

export function invalidateSessionCache(token?: string) {
  if (token) {
    const tokenHash = crypto.createHash('sha256').update(token).digest('hex');
    const cached = sessionCache.get<CachedSession>(`${SESSION_KEY_PREFIX}${tokenHash}`);
    if (cached?.userId) {
      userSessionHashes.get(cached.userId)?.delete(tokenHash);
    }
    sessionCache.del(`${SESSION_KEY_PREFIX}${tokenHash}`);
  } else {
    sessionCache.invalidatePrefix(SESSION_KEY_PREFIX);
    userSessionHashes.clear();
  }
}

export function invalidateUserSessionsCache(userId: string) {
  if (!userId) return;
  const hashes = userSessionHashes.get(userId);
  if (hashes) {
    for (const tokenHash of hashes) {
      sessionCache.del(`${SESSION_KEY_PREFIX}${tokenHash}`);
    }
    userSessionHashes.delete(userId);
  }
}

export async function requireAuth(
  req: Request,
  res: Response<APIResponse>,
  next: NextFunction
): Promise<void> {
  let token = '';
  const authHeader = req.headers.authorization;
  const reqWithCookies = req as Request & { cookies?: { lpf_auth_token?: string } };
  if (authHeader && authHeader.startsWith('Bearer ')) {
    token = authHeader.split(' ')[1];
  } else if (reqWithCookies.cookies?.lpf_auth_token) {
    token = reqWithCookies.cookies.lpf_auth_token;
  } else if (req.headers.cookie) {
    const match = req.headers.cookie.match(/lpf_auth_token=([^;]+)/);
    if (match) {
      token = decodeURIComponent(match[1]);
    }
  }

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
    const decoded = jwt.verify(token, jwtSecret) as AuthenticatedUser;

    // Fast cache check (L1 memory / L2 Redis REST if configured) before PostgreSQL query
    const tokenHash = crypto.createHash('sha256').update(token).digest('hex');
    const sessionKey = `${SESSION_KEY_PREFIX}${tokenHash}`;
    const now = Date.now();
    const cached = await sessionCache.getAsync<CachedSession>(sessionKey);

    if (cached && now - cached.cachedAt < SESSION_CACHE_TTL_MS) {
      if (cached.isRevoked) {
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
        res.status(403).json({
          success: false,
          error: {
            code: 'ACCOUNT_DEACTIVATED',
            message: 'Your account has been deactivated. Please contact an Administrator.',
          },
        });
        return;
      }
      if (cached.expiresAt < now) {
        res.status(401).json({
          success: false,
          error: {
            code: 'SESSION_EXPIRED',
            message: 'Your session has expired. Please sign in again.',
          },
        });
        return;
      }
    } else {
      // Check token revocation and account status against PostgreSQL (SEC-08)
      const sessionRes = await query(
        `SELECT us.is_revoked, us.expires_at, u.is_active 
         FROM user_sessions us
         JOIN users u ON us.user_id = u.id
         WHERE us.token_hash = $1 
         LIMIT 1`,
        [tokenHash]
      );

      // Enforce fail-closed session existence check
      if (sessionRes.rows.length === 0) {
        res.clearCookie('lpf_auth_token', {
          httpOnly: true,
          secure: process.env.NODE_ENV === 'production',
          sameSite: 'lax',
          path: '/',
        });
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
      const expTime = new Date(session.expires_at).getTime();

      sessionCache.set(
        sessionKey,
        {
          userId: decoded.id,
          isRevoked: session.is_revoked,
          isActive: session.is_active,
          expiresAt: expTime,
          cachedAt: now,
        },
        SESSION_CACHE_TTL_MS
      );

      let hashes = userSessionHashes.get(decoded.id);
      if (!hashes) {
        hashes = new Set<string>();
        userSessionHashes.set(decoded.id, hashes);
      }
      hashes.add(tokenHash);

      if (session.is_revoked) {
        res.clearCookie('lpf_auth_token', {
          httpOnly: true,
          secure: process.env.NODE_ENV === 'production',
          sameSite: 'lax',
          path: '/',
        });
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
        res.status(403).json({
          success: false,
          error: {
            code: 'ACCOUNT_DEACTIVATED',
            message: 'Your account has been deactivated. Please contact an Administrator.',
          },
        });
        return;
      }

      if (expTime < now) {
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

    req.user = decoded;
    next();
  } catch (err: unknown) {
    const errName = err instanceof Error ? err.name : undefined;
    if (
      errName === 'JsonWebTokenError' ||
      errName === 'TokenExpiredError' ||
      errName === 'NotBeforeError'
    ) {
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
