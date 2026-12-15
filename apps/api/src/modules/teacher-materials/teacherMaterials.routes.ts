import { Router } from 'express';
import { USER_ROLES } from '@lpf/shared';
import { requireAuth, requireRole } from '../../middleware/auth.middleware';
import { validateRequest } from '../../middleware/validate.middleware';
import { createMultipartUploadMiddleware } from '../../middleware/multipartUpload.middleware';
import { idParamSchema } from '../../core/validationSchemas';
import { teacherMaterialsController } from './teacherMaterials.controller';
import {
  assignTopicWeekBodySchema,
  createMaterialBodySchema,
  createSubtopicBodySchema,
  createTopicBodySchema,
  fileIdParamSchema,
  updateMaterialBodySchema,
  updateSubtopicBodySchema,
  updateTopicBodySchema,
  uploadSubjectCoverBodySchema,
} from './teacherMaterials.schema';

export const teacherMaterialsModuleRouter = Router();

teacherMaterialsModuleRouter.use(
  requireAuth,
  requireRole([USER_ROLES.TEACHER, USER_ROLES.ADMIN])
);

teacherMaterialsModuleRouter.get('/dashboard', teacherMaterialsController.getDashboard);
teacherMaterialsModuleRouter.get(['/classes', '/cohorts'], teacherMaterialsController.getClasses);
teacherMaterialsModuleRouter.get('/subjects', teacherMaterialsController.getSubjects);
teacherMaterialsModuleRouter.post(
  '/subjects/:id/cover',
  validateRequest(idParamSchema, 'params'),
  validateRequest(uploadSubjectCoverBodySchema),
  teacherMaterialsController.uploadSubjectCover
);
teacherMaterialsModuleRouter.patch(
  '/subjects/:id/cover',
  validateRequest(idParamSchema, 'params'),
  validateRequest(uploadSubjectCoverBodySchema),
  teacherMaterialsController.uploadSubjectCover
);

teacherMaterialsModuleRouter.get('/materials', teacherMaterialsController.listMaterials);
teacherMaterialsModuleRouter.get('/materials/meta', teacherMaterialsController.getMaterialsMeta);
teacherMaterialsModuleRouter.post(
  '/materials',
  createMultipartUploadMiddleware(),
  validateRequest(createMaterialBodySchema),
  teacherMaterialsController.createMaterial
);
teacherMaterialsModuleRouter.put(
  '/materials/:id',
  validateRequest(idParamSchema, 'params'),
  validateRequest(updateMaterialBodySchema),
  teacherMaterialsController.updateMaterial
);
teacherMaterialsModuleRouter.delete(
  '/materials/:id',
  validateRequest(idParamSchema, 'params'),
  teacherMaterialsController.deleteMaterial
);
teacherMaterialsModuleRouter.delete(
  '/materials/files/:fileId',
  validateRequest(fileIdParamSchema, 'params'),
  teacherMaterialsController.deleteMaterialFile
);

teacherMaterialsModuleRouter.post('/topics', validateRequest(createTopicBodySchema), teacherMaterialsController.createTopic);
teacherMaterialsModuleRouter.put(
  '/topics/:id',
  validateRequest(idParamSchema, 'params'),
  validateRequest(updateTopicBodySchema),
  teacherMaterialsController.updateTopic
);
teacherMaterialsModuleRouter.put(
  '/topics/:id/week',
  validateRequest(idParamSchema, 'params'),
  validateRequest(assignTopicWeekBodySchema),
  teacherMaterialsController.assignTopicWeek
);
teacherMaterialsModuleRouter.delete(
  '/topics/:id',
  validateRequest(idParamSchema, 'params'),
  teacherMaterialsController.deleteTopic
);

teacherMaterialsModuleRouter.post('/subtopics', validateRequest(createSubtopicBodySchema), teacherMaterialsController.createSubtopic);
teacherMaterialsModuleRouter.put(
  '/subtopics/:id',
  validateRequest(idParamSchema, 'params'),
  validateRequest(updateSubtopicBodySchema),
  teacherMaterialsController.updateSubtopic
);
teacherMaterialsModuleRouter.delete(
  '/subtopics/:id',
  validateRequest(idParamSchema, 'params'),
  teacherMaterialsController.deleteSubtopic
);
