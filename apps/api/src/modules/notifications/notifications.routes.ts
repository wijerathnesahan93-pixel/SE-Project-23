import { Router } from 'express';
import { USER_ROLES } from '@lpf/shared';
import { requireAuth, requireRole } from '../../middleware/auth.middleware';
import { notificationsController } from './notifications.controller';

export const notificationsModuleRouter = Router();

notificationsModuleRouter.use(requireAuth);

notificationsModuleRouter.get('/', notificationsController.getMyNotifications);
notificationsModuleRouter.post('/read', notificationsController.markRead);
notificationsModuleRouter.get(
  '/broadcasts',
  requireRole([USER_ROLES.ADMIN]),
  notificationsController.listBroadcasts
);
notificationsModuleRouter.post(
  '/broadcast',
  requireRole([USER_ROLES.ADMIN]),
  notificationsController.broadcast
);
