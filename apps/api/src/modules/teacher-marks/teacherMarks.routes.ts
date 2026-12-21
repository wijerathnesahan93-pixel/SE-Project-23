import { Router } from 'express';
import { USER_ROLES } from '@lpf/shared';
import { requireAuth, requireRole } from '../../middleware/auth.middleware';
import { validateRequest } from '../../middleware/validate.middleware';
import { teacherMarksController } from './teacherMarks.controller';
import {
  assignRemedialBodySchema,
  createExaminationBodySchema,
  saveCambridgeMarksBodySchema,
  savePhysicalMarksBodySchema,
} from './teacherMarks.schema';

export const teacherMarksModuleRouter = Router();

teacherMarksModuleRouter.use(requireAuth, requireRole([USER_ROLES.TEACHER, USER_ROLES.ADMIN]));

teacherMarksModuleRouter.get('/performance', teacherMarksController.getPerformance);
teacherMarksModuleRouter.post(
  '/performance/assign',
  validateRequest(assignRemedialBodySchema),
  teacherMarksController.assignRemedialPractice
);
teacherMarksModuleRouter.get(
  '/performance/export-pdf',
  teacherMarksController.exportDiagnosticPdf
);
teacherMarksModuleRouter.get('/marks/meta', teacherMarksController.getMarksMeta);
teacherMarksModuleRouter.get('/marks/physical', teacherMarksController.getPhysicalMarks);
teacherMarksModuleRouter.get('/examinations', teacherMarksController.listExaminations);
teacherMarksModuleRouter.post(
  '/examinations',
  validateRequest(createExaminationBodySchema),
  teacherMarksController.createExamination
);
teacherMarksModuleRouter.post(
  '/marks/physical',
  validateRequest(savePhysicalMarksBodySchema),
  teacherMarksController.savePhysicalMarks
);
teacherMarksModuleRouter.get('/marks/cambridge/meta', teacherMarksController.getCambridgeMeta);
teacherMarksModuleRouter.get('/marks/cambridge', teacherMarksController.getCambridgeMarksRoster);
teacherMarksModuleRouter.post(
  '/marks/cambridge',
  validateRequest(saveCambridgeMarksBodySchema),
  teacherMarksController.saveCambridgeComponentMarks
);
teacherMarksModuleRouter.get('/attendance', teacherMarksController.getAttendance);
