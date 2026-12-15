import { Request } from 'express';
import { USER_ROLES } from '@lpf/shared';

/**
 * Resolves the authenticated student ID securely (preventing IDOR for STUDENT role).
 */
export function resolveTargetStudentId(req: Request, requestedStudentId?: string): string {
  if (req.user?.role === USER_ROLES.STUDENT) {
    return req.user.id;
  }
  if (req.user?.role === USER_ROLES.ADMIN && requestedStudentId) {
    return String(requestedStudentId).trim();
  }
  return req.user?.id || '';
}
