import { Request, Response, NextFunction, RequestHandler } from 'express';
import { APIResponse } from '@lpf/shared';
import { UnauthorizedError } from './AppError';

/**
 * BaseController provides standardized response envelopes and async error forwarding
 * so feature controllers stay concise and strictly focused on HTTP transport concerns.
 */
export abstract class BaseController {
  /**
   * Wraps an async route handler and forwards any thrown error to Express error middleware.
   */
  protected handle(
    fn: (req: Request, res: Response, next: NextFunction) => Promise<void>
  ): RequestHandler {
    return (req: Request, res: Response, next: NextFunction) => {
      Promise.resolve(fn(req, res, next)).catch(next);
    };
  }

  protected ok<T>(res: Response<APIResponse<T>>, data: T, statusCode = 200): void {
    res.status(statusCode).json({
      success: true,
      data,
    });
  }

  protected created<T>(res: Response<APIResponse<T>>, data: T): void {
    this.ok(res, data, 201);
  }

  protected requireUserId(req: Request): string {
    const userId = req.user?.id;
    if (!userId) {
      throw new UnauthorizedError('Authenticated user context is required.');
    }
    return userId;
  }
}
