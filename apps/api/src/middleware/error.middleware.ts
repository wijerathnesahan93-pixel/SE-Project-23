import { Request, Response, NextFunction } from 'express';
import { APIResponse } from '@lpf/shared';

interface HttpOrPgError {
  message?: string;
  code?: string;
  statusCode?: number;
  stack?: string;
  details?: unknown;
}

export function errorHandler(
  err: unknown,
  req: Request,
  res: Response<APIResponse>,
  _next: NextFunction
): void {
  const errorObj = (typeof err === 'object' && err !== null ? err : {}) as HttpOrPgError;
  const errMessage = err instanceof Error ? err.message : errorObj.message;

  console.error('[API Error]', {
    url: req.originalUrl,
    method: req.method,
    message: errMessage,
    code: errorObj.code,
    stack: process.env.NODE_ENV === 'development' && err instanceof Error ? err.stack : undefined,
  });

  let statusCode: number = errorObj.statusCode || 500;
  let errorCode: string = errorObj.code || 'SERVER_ERROR';
  let errorMessage: string =
    statusCode === 500 && process.env.NODE_ENV !== 'development'
      ? 'Internal server error occurred. Please try again later.'
      : errMessage || 'An unexpected error occurred.';

  // Map raw PostgreSQL constraint/format codes when no explicit HTTP status was attached
  if (!errorObj.statusCode && typeof errorObj.code === 'string') {
    if (errorObj.code === '23505') {
      statusCode = 409;
      errorCode = 'CONFLICT';
      errorMessage = 'A record with these unique details already exists.';
    } else if (errorObj.code === '23503') {
      statusCode = 400;
      errorCode = 'INVALID_REFERENCE';
      errorMessage = 'Referenced academic or user record does not exist or is in use.';
    } else if (errorObj.code === '23514') {
      statusCode = 400;
      errorCode = 'CONSTRAINT_VIOLATION';
      errorMessage = 'One or more values violate academic integrity constraints.';
    } else if (errorObj.code === '22P02' || errorObj.code === '22007' || errorObj.code === '22008') {
      statusCode = 400;
      errorCode = 'INVALID_FORMAT';
      errorMessage = 'Invalid identifier, date, or input format.';
    }
  }

  res.status(statusCode).json({
    success: false,
    error: {
      code: errorCode,
      message: errorMessage,
      details: errorObj.details,
    },
  });
}
