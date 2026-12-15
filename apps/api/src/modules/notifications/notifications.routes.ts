import { Router } from 'express';
import { USER_ROLES } from '@lpf/shared';
import { requireAuth, requireRole } from '../../middleware/auth.middleware';
import { validateRequest } from '../../middleware/validate.middleware';
import { notificationsController } from './notifications.controller';
import {
  broadcastNotificationBodySchema,
  markNotificationsReadBodySchema,
} from './notifications.schema';

export const notificationsModuleRouter = Router();

notificationsModuleRouter.use(requireAuth);

notificationsModuleRouter.get('/', notificationsController.getMyNotifications);
notificationsModuleRouter.post('/read', validateRequest(markNotificationsReadBodySchema), notificationsController.markRead);
notificationsModuleRouter.get(
  '/broadcasts',
  requireRole([USER_ROLES.ADMIN]),
  notificationsController.listBroadcasts
);
notificationsModuleRouter.post(
  '/broadcast',
  requireRole([USER_ROLES.ADMIN]),
  validateRequest(broadcastNotificationBodySchema),
  notificationsController.broadcast
);
