import { z } from 'zod';
import { NOTIFICATION_TYPES } from '@lpf/shared';

const safeNotificationLinkSchema = z
  .string()
  .trim()
  .max(500)
  .refine((val) => {
    if (!val) return true;
    if (val.startsWith('/') && !val.startsWith('//')) return true;
    try {
      const parsed = new URL(val);
      return parsed.protocol === 'https:';
    } catch {
      return false;
    }
  }, 'Notification link must be a safe relative path or HTTPS URL.');

export const markNotificationsReadBodySchema = z
  .object({
    notificationId: z.string().trim().min(1).optional(),
    markAll: z.boolean().optional(),
  })
  .refine(
    (data) => Boolean(data.notificationId || data.markAll),
    'Either notificationId or markAll must be provided.'
  );

export const broadcastNotificationBodySchema = z.object({
  title: z.string('Notification title is required.').trim().min(1, 'Notification title is required.').max(255),
  message: z.string('Notification message is required.').trim().min(1, 'Notification message is required.').max(4000, 'Notification message exceeds maximum length.'),
  type: z.enum(NOTIFICATION_TYPES).optional(),
  audience: z.enum(['ALL', 'STUDENTS', 'TEACHERS', 'PARENTS']).optional(),
  academicGroupId: z.string().trim().nullable().optional(),
  linkUrl: safeNotificationLinkSchema.nullable().optional(),
});
