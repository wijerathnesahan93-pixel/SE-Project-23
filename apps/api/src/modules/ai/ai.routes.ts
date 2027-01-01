import { Router } from 'express';
import { USER_ROLES } from '@lpf/shared';
import { requireAuth, requireRole } from '../../middleware/auth.middleware';
import { aiRateLimiter } from '../../middleware/rateLimit.middleware';
import { validateRequest } from '../../middleware/validate.middleware';
import { idParamSchema } from '../../core/validationSchemas';
import { aiController } from './ai.controller';
import { createConversationBodySchema, sendAiMessageBodySchema } from './ai.schema';

export const aiModuleRouter = Router();

// Protect all AI routes strictly to Students and Admin previews
aiModuleRouter.use(requireAuth, requireRole([USER_ROLES.STUDENT, USER_ROLES.ADMIN]));

aiModuleRouter.get('/conversations', aiController.listConversations);
aiModuleRouter.post('/conversations', validateRequest(createConversationBodySchema), aiController.createConversation);
aiModuleRouter.get('/conversations/:id', validateRequest(idParamSchema, 'params'), aiController.getConversation);
aiModuleRouter.post(
  '/conversations/:id/messages',
  validateRequest(idParamSchema, 'params'),
  aiRateLimiter,
  validateRequest(sendAiMessageBodySchema),
  aiController.sendMessage
);
aiModuleRouter.delete('/conversations/:id', validateRequest(idParamSchema, 'params'), aiController.deleteConversation);
aiModuleRouter.get('/suggested-prompts', aiController.getSuggestedPrompts);
