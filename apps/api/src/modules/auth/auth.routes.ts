import { Router } from 'express';
import { requireAuth } from '../../middleware/auth.middleware';
import { loginRateLimiter } from '../../middleware/rateLimit.middleware';
import { authController } from './auth.controller';

export const authModuleRouter = Router();

authModuleRouter.post('/login', loginRateLimiter, authController.login);
authModuleRouter.post('/forgot-password', loginRateLimiter, authController.forgotPassword);
authModuleRouter.post('/reset-password', loginRateLimiter, authController.resetPassword);
authModuleRouter.post('/logout', requireAuth, authController.logout);
authModuleRouter.get('/me', requireAuth, authController.me);
authModuleRouter.get('/current-term', requireAuth, authController.getCurrentTerm);
authModuleRouter.get('/institute', authController.getInstitute);
