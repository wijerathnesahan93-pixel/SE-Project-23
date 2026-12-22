import { Request, Response } from 'express';
import { BaseController } from '../../core/BaseController';
import { AuthService, authService } from './auth.service';

/**
 * HTTP Transport Layer for Authentication & Session endpoints.
 */
export class AuthController extends BaseController {
  constructor(private readonly service: AuthService) {
    super();
  }

  public login = this.handle(async (req: Request, res: Response): Promise<void> => {
    const { email, password } = req.body;
    const result = await this.service.login({
      email,
      password,
      ipAddress: req.ip || '127.0.0.1',
      userAgent: req.headers['user-agent'] || 'Unknown Browser',
      rateLimitKey: req.ip || req.socket.remoteAddress || 'unknown',
    });

    // Set HttpOnly session cookie alongside JSON response for progressive migration from localStorage
    res.cookie('lpf_auth_token', result.token, {
      httpOnly: true,
      secure: process.env.NODE_ENV === 'production',
      sameSite: 'lax',
      maxAge: 7 * 24 * 60 * 60 * 1000,
      path: '/',
    });

    this.ok(res, result);
  });

  public logout = this.handle(async (req: Request, res: Response): Promise<void> => {
    let token: string | undefined;
    const authHeader = req.headers.authorization;
    if (authHeader && authHeader.startsWith('Bearer ')) {
      token = authHeader.split(' ')[1];
    } else if (req.headers.cookie) {
      const match = req.headers.cookie.match(/(?:^|;\s*)lpf_auth_token=([^;]+)/);
      if (match) token = decodeURIComponent(match[1]);
    }

    // Always clear HttpOnly cookie with identical attributes as login, even if DB revocation fails/is slow.
    res.clearCookie('lpf_auth_token', {
      httpOnly: true,
      secure: process.env.NODE_ENV === 'production',
      sameSite: 'lax',
      path: '/',
    });

    try {
      const result = await this.service.logout(token);
      this.ok(res, result);
    } catch {
      this.ok(res, { message: 'Logged out successfully.' });
    }
  });

  public me = this.handle(async (req: Request, res: Response): Promise<void> => {
    this.ok(res, { user: req.user });
  });

  public getCurrentTerm = this.handle(async (req: Request, res: Response): Promise<void> => {
    const data = await this.service.getCurrentTerm(req.user);
    this.ok(res, data);
  });

  public getInstitute = this.handle(async (_req: Request, res: Response): Promise<void> => {
    const data = await this.service.getInstituteBranding();
    this.ok(res, data);
  });

  public forgotPassword = this.handle(async (req: Request, res: Response): Promise<void> => {
    const data = await this.service.forgotPassword({ email: req.body?.email });
    this.ok(res, data);
  });

  public resetPassword = this.handle(async (req: Request, res: Response): Promise<void> => {
    const data = await this.service.resetPassword({
      email: req.body?.email,
      code: req.body?.code,
      newPassword: req.body?.newPassword,
      ipAddress: req.ip || '127.0.0.1',
    });
    this.ok(res, data);
  });
}

export const authController = new AuthController(authService);
