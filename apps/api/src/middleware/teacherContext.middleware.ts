import { Request } from 'express';
import { USER_ROLES } from '@lpf/shared';
import { query } from '../db/index';

/**
 * Resolves the target teacher ID from the authenticated user or admin query override.
 */
export async function resolveTeacherId(req: Request): Promise<string> {
  if (req.user?.role === USER_ROLES.TEACHER) {
    return req.user.id;
  }
  if (req.user?.role === USER_ROLES.ADMIN) {
    const requestedTeacherId = req.query.teacherId as string;
    if (requestedTeacherId) return requestedTeacherId;
    const firstTeacher = await query(
      "SELECT id FROM users WHERE role = 'TEACHER' AND is_active = true ORDER BY id ASC LIMIT 1"
    );
    return firstTeacher.rows[0]?.id || req.user.id;
  }
  return req.user?.id || '';
}
