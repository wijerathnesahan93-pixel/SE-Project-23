import { Router } from 'express';
import { USER_ROLES } from '@lpf/shared';
import { requireAuth, requireRole } from '../../middleware/auth.middleware';
import { validateRequest } from '../../middleware/validate.middleware';
import { parentController } from './parent.controller';
import { markParentNotificationsReadBodySchema } from './parent.schema';

export const parentModuleRouter = Router();

parentModuleRouter.use(requireAuth);
parentModuleRouter.use(requireRole([USER_ROLES.PARENT]));

parentModuleRouter.get('/children', parentController.getChildren);
parentModuleRouter.get('/children/:studentId/dashboard', parentController.getChildDashboard);
parentModuleRouter.get('/children/:studentId/subjects', parentController.getChildSubjects);
parentModuleRouter.get('/children/:studentId/progress', parentController.getChildProgress);
parentModuleRouter.get('/children/:studentId/attendance', parentController.getChildAttendance);
parentModuleRouter.get('/children/:studentId/reports', parentController.getChildReports);
parentModuleRouter.get(
  '/children/:studentId/reports/:reportId/pdf',
  parentController.downloadChildReportPdf
);
parentModuleRouter.get('/notifications', parentController.getNotifications);
parentModuleRouter.post('/notifications/read', validateRequest(markParentNotificationsReadBodySchema), parentController.markNotificationsRead);
