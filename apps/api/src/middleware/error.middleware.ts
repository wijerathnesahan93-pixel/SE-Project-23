import { Request, Response, NextFunction } from 'express';
import { APIResponse } from '@lpf/shared';

export function errorHandler(
  err: any,
  req: Request,
  res: Response<APIResponse>,
  next: NextFunction
): void {
  console.error('[API Error]', {
    url: req.originalUrl,
    method: req.method,
    message: err.message,
    stack: process.env.NODE_ENV === 'development' ? err.stack : undefined,
  });

  const statusCode = err.statusCode || 500;
  const errorCode = err.code || 'SERVER_ERROR';
  const errorMessage = statusCode === 500 && process.env.NODE_ENV !== 'development'
    ? 'Internal server error occurred. Please try again later.'
    : err.message || 'An unexpected error occurred.';

  res.status(statusCode).json({
    success: false,
    error: {
      code: errorCode,
      message: errorMessage,
      details: err.details,
    },
  });
}
