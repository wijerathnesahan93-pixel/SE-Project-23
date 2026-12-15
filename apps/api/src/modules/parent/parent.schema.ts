import { z } from 'zod';

export const markParentNotificationsReadBodySchema = z.object({
  notificationId: z.string().trim().min(1).optional(),
  markAll: z.boolean().optional(),
});
