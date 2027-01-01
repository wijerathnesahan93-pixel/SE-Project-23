import { Router } from 'express';
import { USER_ROLES } from '@lpf/shared';
import { requireAuth, requireRole } from '../../middleware/auth.middleware';
import { validateRequest } from '../../middleware/validate.middleware';
import { idParamSchema } from '../../core/validationSchemas';
import { usersController } from './users.controller';
import {
  createParentStudentLinkBodySchema,
  createUserBodySchema,
  listUsersQuerySchema,
  parentIdParamSchema,
  updateParentStudentLinkBodySchema,
  updateUserBodySchema,
  updateUserStatusBodySchema,
} from './users.schema';

export const usersModuleRouter = Router();

usersModuleRouter.use(requireAuth, requireRole([USER_ROLES.ADMIN]));

usersModuleRouter.get('/users-init-data', usersController.getUsersInitData);
usersModuleRouter.get('/users', validateRequest(listUsersQuerySchema, 'query'), usersController.listUsers);
usersModuleRouter.post('/users', validateRequest(createUserBodySchema), usersController.createUser);
usersModuleRouter.put(
  '/users/:id',
  validateRequest(idParamSchema, 'params'),
  validateRequest(updateUserBodySchema),
  usersController.updateUser
);
usersModuleRouter.patch(
  '/users/:id/status',
  validateRequest(idParamSchema, 'params'),
  validateRequest(updateUserStatusBodySchema),
  usersController.toggleUserStatus
);
usersModuleRouter.delete(
  '/users/:id',
  validateRequest(idParamSchema, 'params'),
  usersController.deleteUser
);

usersModuleRouter.get(['/parent-student-links', '/parent-student'], usersController.getParentStudentLinks);
usersModuleRouter.post('/parent-student-links', validateRequest(createParentStudentLinkBodySchema), usersController.createParentStudentLink);
usersModuleRouter.put(
  '/parent-student-links/:parentId',
  validateRequest(parentIdParamSchema, 'params'),
  validateRequest(updateParentStudentLinkBodySchema),
  usersController.updateParentStudentLink
);
usersModuleRouter.delete(
  '/parent-student-links/:parentId',
  validateRequest(parentIdParamSchema, 'params'),
  usersController.deleteParentStudentLink
);
