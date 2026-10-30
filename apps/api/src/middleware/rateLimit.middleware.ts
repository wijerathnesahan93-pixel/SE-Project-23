import { Request, Response, NextFunction } from 'express';
import { APIResponse } from '@lpf/shared';

interface RateLimitRecord {
  count: number;
  resetTime: number;
}

const loginAttempts = new Map<string, RateLimitRecord>();
const generalApiRequests = new Map<string, RateLimitRecord>();

// Clean up expired entries every 5 minutes
setInterval(() => {
  const now = Date.now();
  for (const [key, record] of loginAttempts.entries()) {
    if (now > record.resetTime) {
      loginAttempts.delete(key);
    }
  }
  for (const [key, record] of generalApiRequests.entries()) {
    if (now > record.resetTime) {
      generalApiRequests.delete(key);
    }
  }
}, 5 * 60 * 1000).unref();

export function loginRateLimiter(
  req: Request,
  res: Response<APIResponse>,
  next: NextFunction
): void {
  const ip = req.ip || req.socket.remoteAddress || 'unknown';
  const now = Date.now();
  const windowMs = 15 * 60 * 1000; // 15 minutes
  const maxAttempts = 15;

  let record = loginAttempts.get(ip);
  if (!record || now > record.resetTime) {
    record = { count: 1, resetTime: now + windowMs };
    loginAttempts.set(ip, record);
    next();
    return;
  }

  if (record.count >= maxAttempts) {
    const retryAfterSec = Math.ceil((record.resetTime - now) / 1000);
    res.set('Retry-After', String(retryAfterSec));
    res.status(429).json({
      success: false,
      error: {
        code: 'RATE_LIMIT_EXCEEDED',
        message: `Too many authentication attempts. Please try again in ${Math.ceil(retryAfterSec / 60)} minutes.`,
      },
    });
    return;
  }

  record.count += 1;
  next();
}

export function generalApiRateLimiter(
  req: Request,
  res: Response<APIResponse>,
  next: NextFunction
): void {
  const ip = req.ip || req.socket.remoteAddress || 'unknown';
  const now = Date.now();
  const windowMs = 60 * 1000; // 1 minute window
  const maxRequests = 300; // 300 requests per minute

  let record = generalApiRequests.get(ip);
  if (!record || now > record.resetTime) {
    record = { count: 1, resetTime: now + windowMs };
    generalApiRequests.set(ip, record);
    next();
    return;
  }

  if (record.count >= maxRequests) {
    const retryAfterSec = Math.ceil((record.resetTime - now) / 1000);
    res.set('Retry-After', String(retryAfterSec));
    res.status(429).json({
      success: false,
      error: {
        code: 'API_RATE_LIMIT_EXCEEDED',
        message: 'Too many API requests. Please wait a moment before trying again.',
      },
    });
    return;
  }

  record.count += 1;
  next();
}

export function resetLoginAttempts(ip: string): void {
  loginAttempts.delete(ip);
}
