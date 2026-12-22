import { NextFunction, Request, Response } from 'express';
import { ZodTypeAny } from 'zod';
import { BadRequestError } from '../core/AppError';

type RequestSegment = 'body' | 'query' | 'params';

/**
 * Validates an Express request segment against a Zod schema and replaces it
 * with the parsed/sanitized value, or forwards a BadRequestError on failure.
 */
export function validateRequest(schema: ZodTypeAny, segment: RequestSegment = 'body') {
  return (req: Request, _res: Response, next: NextFunction): void => {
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
