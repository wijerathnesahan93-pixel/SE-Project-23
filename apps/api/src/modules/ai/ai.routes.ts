import { Router } from 'express';
import { USER_ROLES } from '@lpf/shared';
import { requireAuth, requireRole } from '../../middleware/auth.middleware';
import { aiController } from './ai.controller';

export const aiModuleRouter = Router();

// Protect all AI routes strictly to Students and Admin previews
aiModuleRouter.use(requireAuth, requireRole([USER_ROLES.STUDENT, USER_ROLES.ADMIN]));

aiModuleRouter.get('/conversations', aiController.listConversations);
aiModuleRouter.post('/conversations', aiController.createConversation);
aiModuleRouter.get('/conversations/:id', aiController.getConversation);
aiModuleRouter.post('/conversations/:id/messages', aiController.sendMessage);
aiModuleRouter.delete('/conversations/:id', aiController.deleteConversation);
aiModuleRouter.get('/suggested-prompts', aiController.getSuggestedPrompts);
