import { Router } from 'express';
import { USER_ROLES } from '@lpf/shared';
import { requireAuth, requireRole } from '../../middleware/auth.middleware';
import { validateRequest } from '../../middleware/validate.middleware';
import { instituteController } from './institute.controller';
import { updateInstituteProfileBodySchema } from './institute.schema';

export const instituteModuleRouter = Router();

instituteModuleRouter.use(requireAuth, requireRole([USER_ROLES.ADMIN]));

instituteModuleRouter.get('/institute-profile', instituteController.getProfile);
instituteModuleRouter.put('/institute-profile', validateRequest(updateInstituteProfileBodySchema), instituteController.updateProfile);
