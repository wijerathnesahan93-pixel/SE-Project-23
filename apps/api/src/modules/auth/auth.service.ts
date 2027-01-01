import jwt from 'jsonwebtoken';
import crypto from 'node:crypto';
import { UserRole, USER_ROLES } from '@lpf/shared';
import { hashPassword, verifyPassword } from '../../lib/passwordHash';
import {
  BadRequestError,
  ForbiddenError,
  UnauthorizedError,
} from '../../core/AppError';
import {
  INSTITUTE_CACHE_PREFIX,
  serverCache,
} from '../../lib/cache';
import {
  AuthenticatedUser,
  invalidateSessionCache,
  invalidateUserSessionsCache,
} from '../../middleware/auth.middleware';
import { resetLoginAttempts } from '../../middleware/rateLimit.middleware';
import { MailService, mailService } from '../../services/mail.service';
import { AuthRepository, authRepository } from './auth.repository';

const INSTITUTE_CACHE_KEY = INSTITUTE_CACHE_PREFIX;
const INSTITUTE_CACHE_TTL_MS = 60000;
const PASSWORD_RESET_OTP_TTL_MINUTES = 15;
const MAX_PASSWORD_RESET_OTP_ATTEMPTS = 5;

export interface AuthSecurityPorts {
  invalidateSessionCache?: (token?: string) => void;
  invalidateUserSessionsCache?: (userId: string) => void;
  resetLoginAttempts?: (rateLimitKey: string, email?: string) => void;
}

/**
 * Business Logic Layer for Authentication, Session Lifecycle, and Portal Context.
 */
export class AuthService {
  constructor(
    private readonly repository: AuthRepository,
    private readonly mailer: MailService = mailService,
    private readonly securityPorts: AuthSecurityPorts = {
      invalidateSessionCache,
      invalidateUserSessionsCache,
      resetLoginAttempts,
    }
  ) {}

  private hashPasswordResetOtp(userId: string, otpCode: string): string {
    return crypto.createHash('sha256').update(`${userId}:${otpCode}`).digest('hex');
  }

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

    // Pre-computed dummy Argon2id hash to equalize verification timing on missing/inactive accounts
    const dummyHash =
      '$argon2id$v=19$m=19456,t=2,p=1$AAAAAAAAAAAAAAAAAAAAAA$AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA';
    const { valid: isMatch, needsRehash } = await verifyPassword(
      String(params.password),
      user?.password_hash || dummyHash
    );
    if (!user || !isMatch || !user.is_active) {
      throw new UnauthorizedError('Invalid email address or password.', 'INVALID_CREDENTIALS');
    }

    if (needsRehash && this.repository.updatePasswordHash) {
      void hashPassword(String(params.password))
        .then((upgradedHash) => this.repository.updatePasswordHash?.(user.id, upgradedHash))
        .catch((err) => console.warn('[Auth]: Background password rehash skipped:', err));
    }

    const payload: AuthenticatedUser = {
      id: user.id,
      email: user.email,
      role: user.role as UserRole,
      firstName: user.first_name,
      lastName: user.last_name,
    };

    const expiresIn = (process.env.JWT_EXPIRES_IN || '7d') as jwt.SignOptions['expiresIn'];
    const token = jwt.sign(payload, this.getJwtSecret(), {
      expiresIn,
      jwtid: crypto.randomUUID(),
    });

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

    (this.securityPorts.resetLoginAttempts ?? resetLoginAttempts)(params.rateLimitKey, cleanEmail);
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
      const invalidate = this.securityPorts.invalidateSessionCache ?? invalidateSessionCache;
      invalidate(token);
      await this.repository.revokeSessionByTokenHash(tokenHash);
      invalidate(token);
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

    this.mailer.ensureConfigured();

    const genericMessage =
      'If an active account matches that email address, a 6-digit verification code has been sent.';
    const user = await this.repository.findUserByEmail(email);

    if (!user || !user.is_active) {
      return { message: genericMessage };
    }

    const otpCode = crypto.randomInt(0, 1000000).toString().padStart(6, '0');
    const tokenHash = this.hashPasswordResetOtp(user.id, otpCode);
    const expiresAt = new Date(Date.now() + PASSWORD_RESET_OTP_TTL_MINUTES * 60 * 1000);
    const resetId = `prt_${crypto.randomUUID().replace(/-/g, '').slice(0, 16)}`;

    await this.repository.createPasswordResetOtp({
      id: resetId,
      userId: user.id,
      tokenHash,
      expiresAt,
    });

    let instituteName: string | undefined;
    try {
      instituteName = (await this.repository.findInstituteSettings?.())?.name;
    } catch (err) {
      console.warn('[Auth]: Could not load institute name for OTP email:', err);
    }

    try {
      await this.mailer.sendPasswordResetOtp({
        toEmail: user.email,
        firstName: user.first_name,
        otpCode,
        expiresInMinutes: PASSWORD_RESET_OTP_TTL_MINUTES,
        instituteName,
      });
    } catch (err) {
      await this.repository.deletePasswordResetTokenById(resetId).catch((delErr) => {
        console.warn('[Auth]: Failed to delete unsent reset OTP token:', delErr);
      });
      throw err;
    }

    return { message: genericMessage };
  }

  async resetPassword(params: {
    email?: string;
    code?: string;
    newPassword?: string;
    ipAddress: string;
  }) {
    const email = String(params.email || '').trim().toLowerCase();
    const code = String(params.code || '').trim();
    const newPassword = String(params.newPassword || '');

    if (!email || !code || !newPassword) {
      throw new BadRequestError(
        'Email address, 6-digit verification code, and new password are required.',
        'VALIDATION_ERROR'
      );
    }
    if (!/^\d{6}$/.test(code)) {
      throw new BadRequestError(
        'Verification code must be a 6-digit number.',
        'INVALID_RESET_CODE'
      );
    }
    if (newPassword.length < 8) {
      throw new BadRequestError(
        'New password must be at least 8 characters long.',
        'WEAK_PASSWORD'
      );
    }

    const user = await this.repository.findUserByEmail(email);
    if (!user || !user.is_active) {
      throw new BadRequestError(
        'Invalid or expired verification code. Please request a new code.',
        'INVALID_RESET_CODE'
      );
    }

    const otpRow = await this.repository.findLatestActivePasswordResetTokenByUserId(user.id);
    if (!otpRow) {
      throw new BadRequestError(
        'Invalid or expired verification code. Please request a new code.',
        'INVALID_RESET_CODE'
      );
    }

    if (otpRow.attempt_count >= MAX_PASSWORD_RESET_OTP_ATTEMPTS) {
      throw new BadRequestError(
        'Too many invalid verification attempts. Please request a new 6-digit code.',
        'RESET_CODE_LOCKED'
      );
    }

    const submittedHash = this.hashPasswordResetOtp(user.id, code);
    const expectedBuf = Buffer.from(otpRow.token_hash, 'hex');
    const submittedBuf = Buffer.from(submittedHash, 'hex');
    const isMatch =
      expectedBuf.length === submittedBuf.length &&
      crypto.timingSafeEqual(expectedBuf, submittedBuf);

    if (!isMatch) {
      const attempts = await this.repository.recordFailedPasswordResetAttempt(
        otpRow.id,
        MAX_PASSWORD_RESET_OTP_ATTEMPTS
      );
      if (attempts >= MAX_PASSWORD_RESET_OTP_ATTEMPTS) {
        throw new BadRequestError(
          'Too many invalid verification attempts. Please request a new 6-digit code.',
          'RESET_CODE_LOCKED'
        );
      }
      throw new BadRequestError(
        'Invalid verification code. Please check your email and try again.',
        'INVALID_RESET_CODE'
      );
    }

    const newPasswordHash = await hashPassword(newPassword);
    await this.repository.completePasswordReset({
      resetTokenId: otpRow.id,
      userId: user.id,
      newPasswordHash,
      ipAddress: params.ipAddress,
    });
    (this.securityPorts.invalidateUserSessionsCache ?? invalidateUserSessionsCache)(user.id);

    return {
      message: 'Your password has been reset successfully. You may now sign in.',
    };
  }

  async getCurrentTerm(user?: AuthenticatedUser) {
    const cacheKey = `current-term:${user?.role || 'NONE'}:${user?.id || 'NONE'}`;
    const cachedTerm = serverCache.get<{ id: string | null; name: string | null; year: number | null; label: string | null }>(cacheKey);
    if (cachedTerm !== null) {
      return cachedTerm;
    }

    let term = null;
    if (user?.role === USER_ROLES.STUDENT) {
      term = await this.repository.findCurrentTermForStudent(user.id);
    } else if (user?.role === USER_ROLES.TEACHER) {
      term = await this.repository.findCurrentTermForTeacher(user.id);
    } else if (user?.role === USER_ROLES.PARENT) {
      term = await this.repository.findCurrentTermForParent(user.id);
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

  private instituteInFlight: Promise<Record<string, unknown>> | null = null;

  async getInstituteBranding() {
    const cached = serverCache.get<Record<string, unknown>>(INSTITUTE_CACHE_KEY);
    if (cached !== null) {
      return cached;
    }

    if (this.instituteInFlight) {
      return this.instituteInFlight;
    }

    this.instituteInFlight = (async () => {
      try {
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
      } finally {
        this.instituteInFlight = null;
      }
    })();

    return this.instituteInFlight;
  }
}

export const authService = new AuthService(authRepository, mailService);
