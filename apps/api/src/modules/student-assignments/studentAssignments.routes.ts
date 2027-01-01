import { Router } from 'express';
import { USER_ROLES } from '@lpf/shared';
import { requireAuth, requireRole } from '../../middleware/auth.middleware';
import { validateRequest } from '../../middleware/validate.middleware';
import { createMultipartUploadMiddleware } from '../../middleware/multipartUpload.middleware';
import { idParamSchema } from '../../core/validationSchemas';
import { studentAssignmentsController } from './studentAssignments.controller';
import { submitEssayBodySchema, submitMcqBodySchema } from './studentAssignments.schema';

export const studentAssignmentsModuleRouter = Router();

studentAssignmentsModuleRouter.use(
  requireAuth,
  requireRole([USER_ROLES.STUDENT, USER_ROLES.ADMIN])
);

studentAssignmentsModuleRouter.get('/assignments', studentAssignmentsController.listAssignments);
studentAssignmentsModuleRouter.get(
  '/assignments/:id/mcq',
  validateRequest(idParamSchema, 'params'),
  studentAssignmentsController.getMcqAttempt
);
studentAssignmentsModuleRouter.post(
  '/assignments/:id/mcq-submit',
  validateRequest(idParamSchema, 'params'),
  validateRequest(submitMcqBodySchema),
  studentAssignmentsController.submitMcq
);
studentAssignmentsModuleRouter.post(
  '/assignments/:id/essay-submit',
  createMultipartUploadMiddleware(),
  validateRequest(idParamSchema, 'params'),
  validateRequest(submitEssayBodySchema),
  studentAssignmentsController.submitEssay
);
studentAssignmentsModuleRouter.get(
  '/assignments/:id/download',
  validateRequest(idParamSchema, 'params'),
  studentAssignmentsController.downloadCoursework
);
studentAssignmentsModuleRouter.get(
  '/assignments/:id/result',
  validateRequest(idParamSchema, 'params'),
  studentAssignmentsController.getAssignmentResult
);
studentAssignmentsModuleRouter.get(
  '/subjects/:id/weeks',
  validateRequest(idParamSchema, 'params'),
  studentAssignmentsController.getSubjectWeeks
);
studentAssignmentsModuleRouter.get(
  '/subjects/:id/materials',
  validateRequest(idParamSchema, 'params'),
  studentAssignmentsController.getSubjectMaterials
);
