import { z } from 'zod';

export const markNotificationsReadBodySchema = z.object({
  notificationId: z.string().trim().min(1).optional(),
  markAll: z.boolean().optional(),
});

export const broadcastNotificationBodySchema = z.object({
  title: z.string('Notification title is required.').trim().min(1, 'Notification title is required.').max(255),
  message: z.string('Notification message is required.').trim().min(1, 'Notification message is required.'),
  type: z.enum(['ASSIGNMENT', 'RESULT', 'ATTENDANCE', 'REPORT', 'ANNOUNCEMENT']).optional(),
  audience: z.enum(['ALL', 'STUDENTS', 'TEACHERS', 'PARENTS']).optional(),
  academicGroupId: z.string().trim().nullable().optional(),
  linkUrl: z.string().trim().nullable().optional(),
});
