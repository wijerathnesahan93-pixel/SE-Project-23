import { Router, Request, Response, NextFunction } from 'express';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import crypto from 'crypto';
import { UserRole, USER_ROLES, APIResponse } from '@lpf/shared';
import { query } from '../db/index';
import { serverCache } from '../lib/cache';
import { requireAuth, AuthenticatedUser, invalidateSessionCache } from '../middleware/auth.middleware';
import { loginRateLimiter, resetLoginAttempts } from '../middleware/rateLimit.middleware';

export const authRouter = Router();

function getJwtSecret(): string {
  const secret = process.env.JWT_SECRET;
  if (!secret) {
    throw new Error('FATAL SECURITY ERROR: JWT_SECRET environment variable is missing.');
  }
  return secret;
}

// In-memory cache for institutional branding to prevent 200ms latency on every page load
let cachedInstitute: { data: any; cachedAt: number } | null = null;
const INSTITUTE_CACHE_TTL_MS = 60000;

export function clearInstituteCache() {
  cachedInstitute = null;
}

export function clearCurrentTermCache() {
  serverCache.invalidatePrefix('current-term:');
}

// POST /api/v1/auth/login (US-001, US-004, US-005)
authRouter.post('/login', loginRateLimiter, async (req: Request, res: Response<APIResponse>): Promise<void> => {
  try {
    const { email, password } = req.body;

    if (!email || !password) {
      res.status(400).json({
        success: false,
        error: {
          code: 'VALIDATION_ERROR',
          message: 'Please provide both email address and password.',
        },
      });
      return;
    }

    const cleanEmail = String(email).trim().toLowerCase();

    // Query live PostgreSQL database table 'users'
    const userRes = await query(
      `SELECT id, email, password_hash, first_name, last_name, role, is_active 
       FROM users 
       WHERE LOWER(email) = $1`,
      [cleanEmail]
    );

    if (userRes.rowCount === 0) {
      res.status(401).json({
        success: false,
        error: {
          code: 'INVALID_CREDENTIALS',
          message: 'Invalid email address or password.',
        },
      });
      return;
    }

    const user = userRes.rows[0];

    if (!user.is_active) {
      res.status(403).json({
        success: false,
        error: {
          code: 'ACCOUNT_DEACTIVATED',
          message: 'Your account has been deactivated. Please contact an Administrator.',
        },
      });
      return;
    }

    // Verify hashed password asynchronously (non-blocking)
    const isMatch = await bcrypt.compare(String(password), user.password_hash);
    if (!isMatch) {
      res.status(401).json({
        success: false,
        error: {
          code: 'INVALID_CREDENTIALS',
          message: 'Invalid email address or password.',
        },
      });
      return;
    }

    // Generate JWT payload with role
    const payload: AuthenticatedUser = {
      id: user.id,
      email: user.email,
      role: user.role as UserRole,
      firstName: user.first_name,
      lastName: user.last_name,
    };

    const token = jwt.sign(payload, getJwtSecret(), { expiresIn: '7d' });

    // Record session in user_sessions (US-002, US-004)
    const sessionId = `sess_${crypto.randomUUID()}`;
    const tokenHash = crypto.createHash('sha256').update(token).digest('hex');
    const expiresAt = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000); // 7 days

    await query(
      `INSERT INTO user_sessions (id, user_id, token_hash, ip_address, user_agent, is_revoked, expires_at)
       VALUES ($1, $2, $3, $4, $5, FALSE, $6)`,
      [
        sessionId,
        user.id,
        tokenHash,
        req.ip || '127.0.0.1',
        req.headers['user-agent'] || 'Unknown Browser',
        expiresAt,
      ]
    );

    // Reset rate limit failure counter on successful login
    resetLoginAttempts(req.ip || req.socket.remoteAddress || 'unknown');

    res.json({
      success: true,
      data: {
        token,
        user: {
          id: user.id,
          email: user.email,
          firstName: user.first_name,
          lastName: user.last_name,
          role: user.role,
        },
      },
    });
  } catch (error: any) {
    console.error('[Auth Login Error]:', error);
    res.status(500).json({
      success: false,
      error: {
        code: 'SERVER_ERROR',
        message: 'An error occurred during authentication. Please try again later.',
      },
    });
  }
});

// POST /api/v1/auth/logout (US-002: Terminates authenticated session and revokes token)
authRouter.post('/logout', requireAuth, async (req: Request, res: Response<APIResponse>): Promise<void> => {
  try {
    let token: string | undefined;
    const authHeader = req.headers.authorization;
    if (authHeader && authHeader.startsWith('Bearer ')) {
      token = authHeader.split(' ')[1];
    } else if (typeof req.query.token === 'string' && req.query.token.trim()) {
      token = req.query.token.trim();
    } else if (req.headers.cookie) {
      const match = req.headers.cookie.match(/(?:^|;\s*)lpf_auth_token=([^;]+)/);
      if (match) token = decodeURIComponent(match[1]);
    }

    if (token) {
      const tokenHash = crypto.createHash('sha256').update(token).digest('hex');

      invalidateSessionCache(token);

      // Revoke session in user_sessions
      await query(
        `UPDATE user_sessions 
         SET is_revoked = TRUE 
         WHERE token_hash = $1`,
        [tokenHash]
      );
    }

    res.json({
      success: true,
      data: {
        message: 'Signed out successfully. Session terminated.',
      },
    });
  } catch (error: any) {
    res.status(500).json({
      success: false,
      error: {
        code: 'SERVER_ERROR',
        message: 'Failed to terminate session.',
      },
    });
  }
});

// GET /api/v1/auth/me (Returns authenticated user profile)
authRouter.get('/me', requireAuth, (req: Request, res: Response<APIResponse>): void => {
  res.json({
    success: true,
    data: {
      user: req.user,
    },
  });
});

// GET /api/v1/auth/current-term (the current term selected by an administrator)
authRouter.get('/current-term', requireAuth, async (req: Request, res: Response<APIResponse>, next: NextFunction) => {
  try {
    const cacheKey = `current-term:${req.user?.role || 'NONE'}:${req.user?.id || 'NONE'}`;
    const cachedTerm = serverCache.get<any>(cacheKey);
    if (cachedTerm !== null) {
      res.json({ success: true, data: cachedTerm });
      return;
    }

    let termSql: string;
    let params: string[] = [];

    if (req.user?.role === USER_ROLES.STUDENT) {
      termSql = `
        SELECT t.id, t.name, EXTRACT(YEAR FROM t.start_date)::int AS year, t.start_date, t.created_at
        FROM academic_terms t
        WHERE t.academic_group_id IN (
          SELECT sga.academic_group_id
          FROM student_group_assignments sga
          WHERE sga.student_id = $1 AND sga.is_active = true
        )
          AND COALESCE(t.status, 'in-progress') <> 'completed'
        ORDER BY 
          t.is_current_session DESC,
          (CURRENT_DATE BETWEEN t.start_date AND t.end_date) DESC,
          CASE COALESCE(t.status, 'in-progress')
            WHEN 'in-progress' THEN 0
            WHEN 'upcoming' THEN 1
            ELSE 2
          END ASC,
          t.start_date DESC,
          t.created_at DESC
        LIMIT 1
      `;
      params = [req.user.id];
    } else if (req.user?.role === USER_ROLES.TEACHER) {
      termSql = `
        SELECT t.id, t.name, EXTRACT(YEAR FROM t.start_date)::int AS year, t.start_date, t.created_at
        FROM academic_terms t
        WHERE t.academic_group_id IN (
          SELECT ta.academic_group_id
          FROM teacher_assignments ta
          WHERE ta.teacher_id = $1
        )
          AND COALESCE(t.status, 'in-progress') <> 'completed'
        ORDER BY 
          t.is_current_session DESC,
          (CURRENT_DATE BETWEEN t.start_date AND t.end_date) DESC,
          CASE COALESCE(t.status, 'in-progress')
            WHEN 'in-progress' THEN 0
            WHEN 'upcoming' THEN 1
            ELSE 2
          END ASC,
          t.start_date DESC,
          t.created_at DESC
        LIMIT 1
      `;
      params = [req.user.id];
    } else if (req.user?.role === USER_ROLES.ADMIN) {
      termSql = `
        SELECT id, name, EXTRACT(YEAR FROM start_date)::int AS year, start_date, created_at
        FROM academic_terms
        WHERE COALESCE(status, 'in-progress') <> 'completed'
        ORDER BY 
          is_current_session DESC,
          (CURRENT_DATE BETWEEN start_date AND end_date) DESC,
          CASE COALESCE(status, 'in-progress')
            WHEN 'in-progress' THEN 0
            WHEN 'upcoming' THEN 1
            ELSE 2
          END ASC,
          start_date DESC,
          created_at DESC
        LIMIT 1
      `;
    } else {
      res.status(403).json({
        success: false,
        error: { code: 'FORBIDDEN', message: 'You do not have access to the current academic term.' },
      });
      return;
    }

    const termRes = await query(termSql, params);
    const term = termRes.rows[0];
    const data = term
      ? { id: term.id, name: term.name, year: term.year, label: `${term.name} - ${term.year}` }
      : { id: null, name: null, year: null, label: null };

    serverCache.set(cacheKey, data, 60000);

    res.json({
      success: true,
      data,
    });
  } catch (error) {
    next(error);
  }
});

// GET /api/v1/auth/institute (Public endpoint for global institutional branding & login screen)
authRouter.get('/institute', async (_req: Request, res: Response<APIResponse>): Promise<void> => {
  try {
    const now = Date.now();
    if (cachedInstitute && now - cachedInstitute.cachedAt < INSTITUTE_CACHE_TTL_MS) {
      res.json({
        success: true,
        data: cachedInstitute.data,
      });
      return;
    }

    const instRes = await query(`
      SELECT id, name, logo_url, primary_color, address, telephone, hotline, email, website, motto
      FROM institute_settings
      LIMIT 1;
    `);

    const inst = instRes.rows[0] || {
      id: 'inst_lpf_01',
      name: 'LPF Academy',
      logo_url: null,
      primary_color: '#7655C9',
      motto: 'Inspiring Academic Excellence, Fostering Global Competence',
    };

    const data = {
      id: inst.id,
      name: inst.name,
      logoUrl: inst.logo_url,
      primaryColor: inst.primary_color || '#7655C9',
      address: inst.address,
      telephone: inst.telephone,
      hotline: inst.hotline,
      email: inst.email,
      website: inst.website,
      motto: inst.motto,
    };

    cachedInstitute = { data, cachedAt: now };

    res.json({
      success: true,
      data,
    });
  } catch (error: any) {
    res.status(500).json({
      success: false,
      error: {
        code: 'SERVER_ERROR',
        message: 'Failed to fetch institutional branding.',
      },
    });
  }
});
