import { z } from 'zod';

export const releaseTermReportsBodySchema = z.object({
  academicTermId: z.string('academicTermId is required.').trim().min(1, 'academicTermId is required.'),
  academicGroupId: z.string().trim().min(1).nullable().optional(),
  status: z.enum(['GENERATED', 'RELEASED']).optional(),
});
