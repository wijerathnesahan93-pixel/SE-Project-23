import { z } from 'zod';

export const nonEmptyIdSchema = z
  .string('ID is required.')
  .trim()
  .min(1, 'ID is required.')
  .max(64, 'ID exceeds maximum length.');

export const idParamSchema = z.object({
  id: nonEmptyIdSchema,
});

export const optionalEmptyBodySchema = z.object({}).strict().optional();
