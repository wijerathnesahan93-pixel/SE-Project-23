import { z } from 'zod';

export const submitMcqBodySchema = z.object({
  studentId: z.string().trim().optional(),
  answers: z.record(z.string(), z.enum(['A', 'B', 'C', 'D'])),
  confirmBlankSubmission: z.boolean().optional(),
});

export const submitEssayBodySchema = z.object({
  studentId: z.string().trim().optional(),
  fileName: z.string('File name is required.').trim().min(1, 'File name is required.'),
  fileUrl: z.string().trim().nullable().optional(),
  fileSize: z.coerce.number().nonnegative().optional(),
  noteText: z.string().nullable().optional(),
  base64Data: z.string().nullable().optional(),
});
