import { Request, Response, NextFunction } from 'express';
import jwt from 'jsonwebtoken';
import crypto from 'crypto';
import { UserRole, APIResponse } from '@lpf/shared';
import { query } from '../db/index';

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

// In-memory cache for verified session tokens to prevent 200ms network round-trip on every single API request
interface CachedSession {
  isRevoked: boolean;
  expiresAt: number;
  cachedAt: number;
}
const sessionCache = new Map<string, CachedSession>();
const SESSION_CACHE_TTL_MS = 3600000; // 1 hour in-memory cache to eliminate redundant WAN queries on every API call

export function invalidateSessionCache(token?: string) {
  if (token) {
    const tokenHash = crypto.createHash('sha256').update(token).digest('hex');
    sessionCache.delete(tokenHash);
  } else {
    sessionCache.clear();
  }
}

export async function requireAuth(
  req: Request,
  res: Response<APIResponse>,
  next: NextFunction
): Promise<void> {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    res.status(401).json({
      success: false,
      error: {
        code: 'UNAUTHORIZED',
        message: 'Authentication token missing or invalid. Please sign in.',
      },
    });
    return;
  }

  const token = authHeader.split(' ')[1];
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

    // Fast In-Memory Check before remote DB query
    const tokenHash = crypto.createHash('sha256').update(token).digest('hex');
    const now = Date.now();
    const cached = sessionCache.get(tokenHash);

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
      // Check token revocation against PostgreSQL user_sessions
      const sessionRes = await query(
        'SELECT is_revoked, expires_at FROM user_sessions WHERE token_hash = $1 LIMIT 1',
        [tokenHash]
      );

      if (sessionRes.rows.length > 0) {
        const session = sessionRes.rows[0];
        const expTime = new Date(session.expires_at).getTime();

        sessionCache.set(tokenHash, {
          isRevoked: session.is_revoked,
          expiresAt: expTime,
          cachedAt: now,
        });

        if (session.is_revoked) {
          res.status(401).json({
            success: false,
            error: {
              code: 'TOKEN_REVOKED',
              message: 'Session has been revoked. Please sign in again.',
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
    }

    req.user = decoded;
    next();
  } catch (err: any) {
    res.status(401).json({
      success: false,
      error: {
        code: 'INVALID_TOKEN',
        message: 'Authentication token is invalid or expired. Please sign in.',
      },
    });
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
