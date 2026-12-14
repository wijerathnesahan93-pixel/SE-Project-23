import { Router } from 'express';
import { USER_ROLES } from '@lpf/shared';
import { requireAuth, requireRole } from '../../middleware/auth.middleware';
import { teacherMarksController } from './teacherMarks.controller';

export const teacherMarksModuleRouter = Router();

teacherMarksModuleRouter.use(requireAuth, requireRole([USER_ROLES.TEACHER, USER_ROLES.ADMIN]));

teacherMarksModuleRouter.get('/performance', teacherMarksController.getPerformance);
teacherMarksModuleRouter.get('/marks/meta', teacherMarksController.getMarksMeta);
teacherMarksModuleRouter.get('/marks/physical', teacherMarksController.getPhysicalMarks);
teacherMarksModuleRouter.post('/marks/physical', teacherMarksController.savePhysicalMarks);
teacherMarksModuleRouter.get('/attendance', teacherMarksController.getAttendance);
