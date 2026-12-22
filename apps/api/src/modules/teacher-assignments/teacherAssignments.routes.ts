import { Router } from 'express';
import { USER_ROLES } from '@lpf/shared';
import { requireAuth, requireRole } from '../../middleware/auth.middleware';
import { validateRequest } from '../../middleware/validate.middleware';
import { idParamSchema } from '../../core/validationSchemas';
import { teacherAssignmentsController } from './teacherAssignments.controller';
import {
  createAssignmentBodySchema,
  gradeSubmissionBodySchema,
  saveQuestionsBodySchema,
  updateAssignmentBodySchema,
} from './teacherAssignments.schema';

export const teacherAssignmentsModuleRouter = Router();

teacherAssignmentsModuleRouter.use(
  requireAuth,
  requireRole([USER_ROLES.TEACHER, USER_ROLES.ADMIN])
);

teacherAssignmentsModuleRouter.get('/assignments', teacherAssignmentsController.listAssignments);
teacherAssignmentsModuleRouter.post('/assignments', validateRequest(createAssignmentBodySchema), teacherAssignmentsController.createAssignment);
teacherAssignmentsModuleRouter.get('/assignments/meta', teacherAssignmentsController.getMeta);
teacherAssignmentsModuleRouter.get('/assignments/:id', teacherAssignmentsController.getAssignment);
teacherAssignmentsModuleRouter.put(
  '/assignments/:id',
  validateRequest(idParamSchema, 'params'),
  validateRequest(updateAssignmentBodySchema),
  teacherAssignmentsController.updateAssignment
);
teacherAssignmentsModuleRouter.delete(
  '/assignments/:id',
  validateRequest(idParamSchema, 'params'),
  teacherAssignmentsController.deleteAssignment
);
teacherAssignmentsModuleRouter.get(
  '/assignments/:id/questions',
  teacherAssignmentsController.getQuestions
);
teacherAssignmentsModuleRouter.post(
  '/assignments/:id/questions',
  validateRequest(saveQuestionsBodySchema),
  teacherAssignmentsController.saveQuestions
);
teacherAssignmentsModuleRouter.get(
  '/assignments/:id/submissions',
  teacherAssignmentsController.getSubmissions
);
teacherAssignmentsModuleRouter.get(
  '/assignments/:id/submissions/:subId/download',
  teacherAssignmentsController.downloadSubmission
);
teacherAssignmentsModuleRouter.post(
  '/assignments/:id/grade',
  validateRequest(gradeSubmissionBodySchema),
  teacherAssignmentsController.gradeSubmission
);
teacherAssignmentsModuleRouter.get(
  '/assignments/:id/analytics',
  teacherAssignmentsController.getAnalytics
);
