import { Router } from 'express';
import { USER_ROLES } from '@lpf/shared';
import { requireAuth, requireRole } from '../../middleware/auth.middleware';
import { attendanceController } from './attendance.controller';

export const attendanceModuleRouter = Router();

attendanceModuleRouter.use(requireAuth, requireRole([USER_ROLES.ADMIN]));

attendanceModuleRouter.get(['/attendance/summary', '/attendance/stats'], attendanceController.getSummary);
attendanceModuleRouter.get('/attendance/daily-logs', attendanceController.getDailyLogs);
attendanceModuleRouter.get('/attendance/classes', attendanceController.getClasses);
attendanceModuleRouter.get('/attendance/class/:classId', attendanceController.getClassRoster);
attendanceModuleRouter.get('/attendance/student/:studentId/history', attendanceController.getStudentHistory);
attendanceModuleRouter.post('/attendance/mark', attendanceController.markAttendance);
attendanceModuleRouter.post('/attendance/simulate-batch', attendanceController.simulateBatch);
attendanceModuleRouter.get('/attendance/export/:classId', attendanceController.exportClassCsv);
