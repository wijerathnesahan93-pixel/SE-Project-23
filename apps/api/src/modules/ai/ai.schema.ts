import { z } from 'zod';

export const createConversationBodySchema = z.object({
  subjectId: z.string().trim().max(64).nullable().optional(),
  title: z.string().trim().max(255).optional(),
});

export const sendAiMessageBodySchema = z.object({
  prompt: z
    .string('Message prompt cannot be empty.')
    .trim()
    .min(1, 'Message prompt cannot be empty.')
    .max(4000, 'Message prompt exceeds maximum length of 4000 characters.'),
});
