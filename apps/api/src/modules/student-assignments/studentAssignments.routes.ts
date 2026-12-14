import { Router } from 'express';
import { USER_ROLES } from '@lpf/shared';
import { requireAuth, requireRole } from '../../middleware/auth.middleware';
import { studentAssignmentsController } from './studentAssignments.controller';

export const studentAssignmentsModuleRouter = Router();

studentAssignmentsModuleRouter.use(
  requireAuth,
  requireRole([USER_ROLES.STUDENT, USER_ROLES.ADMIN])
);

studentAssignmentsModuleRouter.get('/assignments', studentAssignmentsController.listAssignments);
studentAssignmentsModuleRouter.get(
  '/assignments/:id/mcq',
  studentAssignmentsController.getMcqAttempt
);
studentAssignmentsModuleRouter.post(
  '/assignments/:id/mcq-submit',
  studentAssignmentsController.submitMcq
);
studentAssignmentsModuleRouter.post(
  '/assignments/:id/essay-submit',
  studentAssignmentsController.submitEssay
);
studentAssignmentsModuleRouter.get(
  '/assignments/:id/download',
  studentAssignmentsController.downloadCoursework
);
studentAssignmentsModuleRouter.get(
  '/assignments/:id/result',
  studentAssignmentsController.getAssignmentResult
);
studentAssignmentsModuleRouter.get(
  '/subjects/:id/weeks',
  studentAssignmentsController.getSubjectWeeks
);
studentAssignmentsModuleRouter.get(
  '/subjects/:id/materials',
  studentAssignmentsController.getSubjectMaterials
);
