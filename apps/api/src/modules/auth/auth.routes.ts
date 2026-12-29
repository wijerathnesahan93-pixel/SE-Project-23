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
// Logout must stay idempotent and always clear the HttpOnly cookie even when the session is expired/revoked.
// Cross-site mutations remain blocked by the global CSRF origin/Sec-Fetch-Site middleware in server.ts.
authModuleRouter.post('/logout', validateRequest(optionalEmptyBodySchema), authController.logout);
authModuleRouter.get('/me', requireAuth, authController.me);
authModuleRouter.get('/current-term', requireAuth, authController.getCurrentTerm);
authModuleRouter.get('/institute', authController.getInstitute);
