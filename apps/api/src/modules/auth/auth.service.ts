import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import crypto from 'node:crypto';
import { UserRole, USER_ROLES } from '@lpf/shared';
import {
  BadRequestError,
  ForbiddenError,
  UnauthorizedError,
} from '../../core/AppError';
import { serverCache } from '../../lib/cache';
import {
  AuthenticatedUser,
  invalidateSessionCache,
  invalidateUserSessionsCache,
} from '../../middleware/auth.middleware';
import { resetLoginAttempts } from '../../middleware/rateLimit.middleware';
import { AuthRepository, authRepository } from './auth.repository';

const INSTITUTE_CACHE_KEY = 'auth:institute-branding';
const INSTITUTE_CACHE_TTL_MS = 60000;

export function clearInstituteCache(): void {
  serverCache.invalidatePrefix(INSTITUTE_CACHE_KEY);
}

export function clearCurrentTermCache(): void {
  serverCache.invalidatePrefix('current-term:');
}

/**
 * Business Logic Layer for Authentication, Session Lifecycle, and Portal Context.
 */
export class AuthService {
  constructor(private readonly repository: AuthRepository) {}

  private getJwtSecret(): string {
    const secret = process.env.JWT_SECRET;
    if (!secret) {
      throw new Error('FATAL SECURITY ERROR: JWT_SECRET environment variable is missing.');
    }
    return secret;
  }

  async login(params: {
    email?: string;
    password?: string;
    ipAddress: string;
    userAgent: string;
    rateLimitKey: string;
  }) {
    if (!params.email || !params.password) {
      throw new BadRequestError(
        'Please provide both email address and password.',
        'VALIDATION_ERROR'
      );
    }

    const cleanEmail = String(params.email).trim().toLowerCase();
    const user = await this.repository.findUserByEmail(cleanEmail);

    if (!user) {
      throw new UnauthorizedError('Invalid email address or password.', 'INVALID_CREDENTIALS');
    }

    if (!user.is_active) {
      throw new ForbiddenError(
        'Your account has been deactivated. Please contact an Administrator.',
        'ACCOUNT_DEACTIVATED'
      );
    }

    const isMatch = await bcrypt.compare(String(params.password), user.password_hash);
    if (!isMatch) {
      throw new UnauthorizedError('Invalid email address or password.', 'INVALID_CREDENTIALS');
    }

    const payload: AuthenticatedUser = {
      id: user.id,
      email: user.email,
      role: user.role as UserRole,
      firstName: user.first_name,
      lastName: user.last_name,
    };

    const token = jwt.sign(payload, this.getJwtSecret(), { expiresIn: '7d' });

    const sessionId = `sess_${crypto.randomUUID()}`;
    const tokenHash = crypto.createHash('sha256').update(token).digest('hex');
    const expiresAt = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000);

    await this.repository.createSession({
      sessionId,
      userId: user.id,
      tokenHash,
      ipAddress: params.ipAddress,
      userAgent: params.userAgent,
      expiresAt,
    });

    resetLoginAttempts(params.rateLimitKey);
    void this.repository.logAuthAudit?.({
      userId: user.id,
      action: 'LOGIN_SUCCESS',
      ipAddress: params.ipAddress,
    });

    return {
      token,
      user: {
        id: user.id,
        email: user.email,
        firstName: user.first_name,
        lastName: user.last_name,
        role: user.role,
      },
    };
  }

  async logout(token?: string): Promise<{ message: string }> {
    if (token) {
      const tokenHash = crypto.createHash('sha256').update(token).digest('hex');
      invalidateSessionCache(token);
      await this.repository.revokeSessionByTokenHash(tokenHash);
    }

    return {
      message: 'Signed out successfully. Session terminated.',
    };
  }

  async forgotPassword(params: { email?: string }) {
    const email = String(params.email || '').trim().toLowerCase();
    if (!email) {
      throw new BadRequestError('Email address is required.', 'VALIDATION_ERROR');
    }

    const genericMessage =
      'If an active account matches that email address, password recovery instructions have been issued.';
    const user = await this.repository.findUserByEmail(email);

    if (!user || !user.is_active) {
      return { message: genericMessage };
    }

    const rawToken = crypto.randomBytes(24).toString('hex');
    const tokenHash = crypto.createHash('sha256').update(rawToken).digest('hex');
    const expiresAt = new Date(Date.now() + 30 * 60 * 1000);
    const resetId = `prt_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;

    await this.repository.createPasswordResetToken({
      id: resetId,
      userId: user.id,
      tokenHash,
      expiresAt,
    });

    if (process.env.NODE_ENV !== 'production') {
      return {
        message: genericMessage,
        devResetToken: rawToken,
      };
    }

    return { message: genericMessage };
  }

  async resetPassword(params: { token?: string; newPassword?: string; ipAddress: string }) {
    const rawToken = String(params.token || '').trim();
    const newPassword = String(params.newPassword || '');

    if (!rawToken || !newPassword) {
      throw new BadRequestError('Reset token and new password are required.', 'VALIDATION_ERROR');
    }
    if (newPassword.length < 8) {
      throw new BadRequestError(
        'New password must be at least 8 characters long.',
        'WEAK_PASSWORD'
      );
    }

    const tokenHash = crypto.createHash('sha256').update(rawToken).digest('hex');
    const tokenRow = await this.repository.findValidPasswordResetToken(tokenHash);
    if (!tokenRow) {
      throw new BadRequestError(
        'Invalid or expired password reset token. Please request a new recovery link.',
        'INVALID_RESET_TOKEN'
      );
    }

    const newPasswordHash = await bcrypt.hash(newPassword, 10);
    await this.repository.completePasswordReset({
      resetTokenId: tokenRow.id,
      userId: tokenRow.user_id,
      newPasswordHash,
      ipAddress: params.ipAddress,
    });
    invalidateUserSessionsCache(tokenRow.user_id);

    return {
      message: 'Your password has been reset successfully. You may now sign in.',
    };
  }

  async getCurrentTerm(user?: AuthenticatedUser) {
    const cacheKey = `current-term:${user?.role || 'NONE'}:${user?.id || 'NONE'}`;
    const cachedTerm = serverCache.get<any>(cacheKey);
    if (cachedTerm !== null) {
      return cachedTerm;
    }

    let term = null;
    if (user?.role === USER_ROLES.STUDENT) {
      term = await this.repository.findCurrentTermForStudent(user.id);
    } else if (user?.role === USER_ROLES.TEACHER) {
      term = await this.repository.findCurrentTermForTeacher(user.id);
    } else if (user?.role === USER_ROLES.ADMIN) {
      term = await this.repository.findCurrentTermForAdmin();
    } else {
      throw new ForbiddenError('You do not have access to the current academic term.');
    }

    const data = term
      ? { id: term.id, name: term.name, year: term.year, label: `${term.name} - ${term.year}` }
      : { id: null, name: null, year: null, label: null };

    serverCache.set(cacheKey, data, 60000);
    return data;
  }

  async getInstituteBranding() {
    const cached = serverCache.get<any>(INSTITUTE_CACHE_KEY);
    if (cached !== null) {
      return cached;
    }

    const inst = (await this.repository.findInstituteSettings()) || {
      id: 'inst_lpf_01',
      name: 'LPF Academy',
      logo_url: null,
      primary_color: '#7655C9',
      address: null,
      telephone: null,
      hotline: null,
      email: null,
      website: null,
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

    serverCache.set(INSTITUTE_CACHE_KEY, data, INSTITUTE_CACHE_TTL_MS);
    return data;
  }
}

export const authService = new AuthService(authRepository);
