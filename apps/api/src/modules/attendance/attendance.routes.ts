import { Router } from 'express';
import { USER_ROLES } from '@lpf/shared';
import { requireAuth, requireRole } from '../../middleware/auth.middleware';
import { validateRequest } from '../../middleware/validate.middleware';
import { attendanceController } from './attendance.controller';
import {
  classIdParamSchema,
  markAttendanceBodySchema,
  simulateBatchBodySchema,
  studentIdParamSchema,
} from './attendance.schema';

export const attendanceModuleRouter = Router();

attendanceModuleRouter.use(requireAuth, requireRole([USER_ROLES.ADMIN]));

attendanceModuleRouter.get(['/attendance/summary', '/attendance/stats'], attendanceController.getSummary);
attendanceModuleRouter.get('/attendance/daily-logs', attendanceController.getDailyLogs);
attendanceModuleRouter.get('/attendance/classes', attendanceController.getClasses);
attendanceModuleRouter.get(
  '/attendance/class/:classId',
  validateRequest(classIdParamSchema, 'params'),
  attendanceController.getClassRoster
);
attendanceModuleRouter.get(
  '/attendance/student/:studentId/history',
  validateRequest(studentIdParamSchema, 'params'),
  attendanceController.getStudentHistory
);
attendanceModuleRouter.post('/attendance/mark', validateRequest(markAttendanceBodySchema), attendanceController.markAttendance);
if (process.env.NODE_ENV !== 'production') {
  attendanceModuleRouter.post('/attendance/simulate-batch', validateRequest(simulateBatchBodySchema), attendanceController.simulateBatch);
}
attendanceModuleRouter.get(
  '/attendance/export/:classId',
  validateRequest(classIdParamSchema, 'params'),
  attendanceController.exportClassCsv
);
