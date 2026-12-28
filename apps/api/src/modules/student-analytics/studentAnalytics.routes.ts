import { Router } from 'express';
import { USER_ROLES } from '@lpf/shared';
import { requireAuth, requireRole } from '../../middleware/auth.middleware';
import { validateRequest } from '../../middleware/validate.middleware';
import { studentAnalyticsController } from './studentAnalytics.controller';
import { releaseTermReportsBodySchema } from './studentAnalytics.schema';

export const studentAnalyticsModuleRouter = Router();

studentAnalyticsModuleRouter.use(
  requireAuth,
  requireRole([USER_ROLES.STUDENT, USER_ROLES.ADMIN])
);

studentAnalyticsModuleRouter.get(
  '/academic-years',
  studentAnalyticsController.getAcademicYears
);
studentAnalyticsModuleRouter.get(
  '/dashboard-overview',
  studentAnalyticsController.getDashboardOverview
);
studentAnalyticsModuleRouter.get(
  ['/subjects', '/learning-materials'],
  studentAnalyticsController.getSubjects
);
studentAnalyticsModuleRouter.get('/attendance', studentAnalyticsController.getAttendance);
studentAnalyticsModuleRouter.get('/reports', studentAnalyticsController.getReports);
studentAnalyticsModuleRouter.get('/reports/annual', studentAnalyticsController.getAnnualReport);
studentAnalyticsModuleRouter.get('/reports/pdf', studentAnalyticsController.downloadReportPdf);
studentAnalyticsModuleRouter.post(
  '/reports/release',
  requireRole([USER_ROLES.ADMIN]),
  validateRequest(releaseTermReportsBodySchema),
  studentAnalyticsController.releaseTermReports
);
studentAnalyticsModuleRouter.get(
  ['/performance', '/results'],
  studentAnalyticsController.getPerformance
);
