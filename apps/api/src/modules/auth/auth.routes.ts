import { Router } from 'express';
import { requireAuth } from '../../middleware/auth.middleware';
import { loginRateLimiter } from '../../middleware/rateLimit.middleware';
import { validateRequest } from '../../middleware/validate.middleware';
import { optionalEmptyBodySchema } from '../../core/validationSchemas';
import { authController } from './auth.controller';
import {
  forgotPasswordBodySchema,
  loginBodySchema,
  resetPasswordBodySchema,
} from './auth.schema';

export const authModuleRouter = Router();

authModuleRouter.post('/login', loginRateLimiter, validateRequest(loginBodySchema), authController.login);
authModuleRouter.post('/forgot-password', loginRateLimiter, validateRequest(forgotPasswordBodySchema), authController.forgotPassword);
authModuleRouter.post('/reset-password', loginRateLimiter, validateRequest(resetPasswordBodySchema), authController.resetPassword);
authModuleRouter.post('/logout', requireAuth, validateRequest(optionalEmptyBodySchema), authController.logout);
authModuleRouter.get('/me', requireAuth, authController.me);
authModuleRouter.get('/current-term', requireAuth, authController.getCurrentTerm);
authModuleRouter.get('/institute', authController.getInstitute);
