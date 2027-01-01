import { NextFunction, Request, Response } from 'express';
import { ZodTypeAny } from 'zod';
import { BadRequestError } from '../core/AppError';

type RequestSegment = 'body' | 'query' | 'params';

function containsNullByte(value: unknown): boolean {
  if (typeof value === 'string') {
    return value.includes('\u0000');
  }
  if (Array.isArray(value)) {
    return value.some(containsNullByte);
  }
  if (value && typeof value === 'object') {
    return Object.values(value as Record<string, unknown>).some(containsNullByte);
  }
  return false;
}

/**
 * Validates an Express request segment against a Zod schema and replaces it
 * with the parsed/sanitized value, or forwards a BadRequestError on failure.
 */
export function validateRequest(schema: ZodTypeAny, segment: RequestSegment = 'body') {
  return (req: Request, _res: Response, next: NextFunction): void => {
    if (containsNullByte(req[segment])) {
      next(new BadRequestError('Input contains invalid null byte characters.', 'INVALID_CHARACTER'));
      return;
    }

    const result = schema.safeParse(req[segment]);
    if (!result.success) {
      const issues = result.error.issues.map((issue) => ({
        path: issue.path.join('.'),
        message: issue.message,
      }));
      const firstMessage = issues[0]?.message || 'Invalid request data.';
      next(new BadRequestError(firstMessage, 'VALIDATION_ERROR', issues));
      return;
    }

    (req as any)[segment] = result.data;
    next();
  };
}
