import { Router } from 'express';
import { USER_ROLES } from '@lpf/shared';
import { requireAuth, requireRole } from '../../middleware/auth.middleware';
import { validateRequest } from '../../middleware/validate.middleware';
import { idParamSchema, nonEmptyIdSchema } from '../../core/validationSchemas';
import { z } from 'zod';
import { teacherAssignmentsController } from './teacherAssignments.controller';
import {
  createAssignmentBodySchema,
  gradeSubmissionBodySchema,
  saveQuestionsBodySchema,
  updateAssignmentBodySchema,
} from './teacherAssignments.schema';

const submissionDownloadParamSchema = z.object({
  id: nonEmptyIdSchema,
  subId: nonEmptyIdSchema,
});

export const teacherAssignmentsModuleRouter = Router();

teacherAssignmentsModuleRouter.use(
  requireAuth,
  requireRole([USER_ROLES.TEACHER, USER_ROLES.ADMIN])
);

teacherAssignmentsModuleRouter.get('/assignments', teacherAssignmentsController.listAssignments);
teacherAssignmentsModuleRouter.post('/assignments', validateRequest(createAssignmentBodySchema), teacherAssignmentsController.createAssignment);
teacherAssignmentsModuleRouter.get('/assignments/meta', teacherAssignmentsController.getMeta);
teacherAssignmentsModuleRouter.get(
  '/assignments/:id',
  validateRequest(idParamSchema, 'params'),
  teacherAssignmentsController.getAssignment
);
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
  validateRequest(idParamSchema, 'params'),
  teacherAssignmentsController.getQuestions
);
teacherAssignmentsModuleRouter.post(
  '/assignments/:id/questions',
  validateRequest(idParamSchema, 'params'),
  validateRequest(saveQuestionsBodySchema),
  teacherAssignmentsController.saveQuestions
);
teacherAssignmentsModuleRouter.get(
  '/assignments/:id/submissions',
  validateRequest(idParamSchema, 'params'),
  teacherAssignmentsController.getSubmissions
);
teacherAssignmentsModuleRouter.get(
  '/assignments/:id/submissions/:subId/download',
  validateRequest(submissionDownloadParamSchema, 'params'),
  teacherAssignmentsController.downloadSubmission
);
teacherAssignmentsModuleRouter.post(
  '/assignments/:id/grade',
  validateRequest(idParamSchema, 'params'),
  validateRequest(gradeSubmissionBodySchema),
  teacherAssignmentsController.gradeSubmission
);
teacherAssignmentsModuleRouter.get(
  '/assignments/:id/analytics',
  validateRequest(idParamSchema, 'params'),
  teacherAssignmentsController.getAnalytics
);
