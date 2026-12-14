import { Router } from 'express';
import { USER_ROLES } from '@lpf/shared';
import { requireAuth, requireRole } from '../../middleware/auth.middleware';
import { usersController } from './users.controller';

export const usersModuleRouter = Router();

usersModuleRouter.use(requireAuth, requireRole([USER_ROLES.ADMIN]));

usersModuleRouter.get('/users-init-data', usersController.getUsersInitData);
usersModuleRouter.get('/users', usersController.listUsers);
usersModuleRouter.post('/users', usersController.createUser);
usersModuleRouter.put('/users/:id', usersController.updateUser);
usersModuleRouter.patch('/users/:id/status', usersController.toggleUserStatus);
usersModuleRouter.delete('/users/:id', usersController.deleteUser);

usersModuleRouter.get(['/parent-student-links', '/parent-student'], usersController.getParentStudentLinks);
usersModuleRouter.post('/parent-student-links', usersController.createParentStudentLink);
usersModuleRouter.put('/parent-student-links/:parentId', usersController.updateParentStudentLink);
usersModuleRouter.delete('/parent-student-links/:parentId', usersController.deleteParentStudentLink);
