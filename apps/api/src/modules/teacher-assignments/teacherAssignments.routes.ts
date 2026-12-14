import { Router } from 'express';
import { USER_ROLES } from '@lpf/shared';
import { requireAuth, requireRole } from '../../middleware/auth.middleware';
import { teacherAssignmentsController } from './teacherAssignments.controller';

export const teacherAssignmentsModuleRouter = Router();

teacherAssignmentsModuleRouter.use(
  requireAuth,
  requireRole([USER_ROLES.TEACHER, USER_ROLES.ADMIN])
);

teacherAssignmentsModuleRouter.get('/assignments', teacherAssignmentsController.listAssignments);
teacherAssignmentsModuleRouter.post('/assignments', teacherAssignmentsController.createAssignment);
teacherAssignmentsModuleRouter.get('/assignments/meta', teacherAssignmentsController.getMeta);
teacherAssignmentsModuleRouter.get('/assignments/:id', teacherAssignmentsController.getAssignment);
teacherAssignmentsModuleRouter.put('/assignments/:id', teacherAssignmentsController.updateAssignment);
teacherAssignmentsModuleRouter.delete(
  '/assignments/:id',
  teacherAssignmentsController.deleteAssignment
);
teacherAssignmentsModuleRouter.get(
  '/assignments/:id/questions',
  teacherAssignmentsController.getQuestions
);
teacherAssignmentsModuleRouter.post(
  '/assignments/:id/questions',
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
  teacherAssignmentsController.gradeSubmission
);
teacherAssignmentsModuleRouter.get(
  '/assignments/:id/analytics',
  teacherAssignmentsController.getAnalytics
);
