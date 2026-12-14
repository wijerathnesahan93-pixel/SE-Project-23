import { Router } from 'express';
import { USER_ROLES } from '@lpf/shared';
import { requireAuth, requireRole } from '../../middleware/auth.middleware';
import { teacherMaterialsController } from './teacherMaterials.controller';

export const teacherMaterialsModuleRouter = Router();

teacherMaterialsModuleRouter.use(
  requireAuth,
  requireRole([USER_ROLES.TEACHER, USER_ROLES.ADMIN])
);

teacherMaterialsModuleRouter.get('/dashboard', teacherMaterialsController.getDashboard);
teacherMaterialsModuleRouter.get(['/classes', '/cohorts'], teacherMaterialsController.getClasses);
teacherMaterialsModuleRouter.get('/subjects', teacherMaterialsController.getSubjects);
teacherMaterialsModuleRouter.post('/subjects/:id/cover', teacherMaterialsController.uploadSubjectCover);
teacherMaterialsModuleRouter.patch('/subjects/:id/cover', teacherMaterialsController.uploadSubjectCover);

teacherMaterialsModuleRouter.get('/materials', teacherMaterialsController.listMaterials);
teacherMaterialsModuleRouter.get('/materials/meta', teacherMaterialsController.getMaterialsMeta);
teacherMaterialsModuleRouter.post('/materials', teacherMaterialsController.createMaterial);
teacherMaterialsModuleRouter.put('/materials/:id', teacherMaterialsController.updateMaterial);
teacherMaterialsModuleRouter.delete('/materials/:id', teacherMaterialsController.deleteMaterial);
teacherMaterialsModuleRouter.delete(
  '/materials/files/:fileId',
  teacherMaterialsController.deleteMaterialFile
);

teacherMaterialsModuleRouter.post('/topics', teacherMaterialsController.createTopic);
teacherMaterialsModuleRouter.put('/topics/:id', teacherMaterialsController.updateTopic);
teacherMaterialsModuleRouter.put('/topics/:id/week', teacherMaterialsController.assignTopicWeek);
teacherMaterialsModuleRouter.delete('/topics/:id', teacherMaterialsController.deleteTopic);

teacherMaterialsModuleRouter.post('/subtopics', teacherMaterialsController.createSubtopic);
teacherMaterialsModuleRouter.put('/subtopics/:id', teacherMaterialsController.updateSubtopic);
teacherMaterialsModuleRouter.delete('/subtopics/:id', teacherMaterialsController.deleteSubtopic);
