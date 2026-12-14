import { Router } from 'express';
import { USER_ROLES } from '@lpf/shared';
import { requireAuth, requireRole } from '../../middleware/auth.middleware';
import { instituteController } from './institute.controller';

export const instituteModuleRouter = Router();

instituteModuleRouter.use(requireAuth, requireRole([USER_ROLES.ADMIN]));

instituteModuleRouter.get('/institute-profile', instituteController.getProfile);
instituteModuleRouter.put('/institute-profile', instituteController.updateProfile);
