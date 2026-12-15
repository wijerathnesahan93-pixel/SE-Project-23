import { z } from 'zod';

export const updateInstituteProfileBodySchema = z.object({
  id: z.string().trim().optional(),
  name: z.string('Institute name is required.').trim().min(1, 'Institute name is required.').max(255),
  logoUrl: z.string().trim().nullable().optional(),
  primaryColor: z.string().trim().max(30).nullable().optional(),
  address: z.string().max(500).nullable().optional(),
  telephone: z.string().trim().max(50).nullable().optional(),
  hotline: z.string().trim().max(50).nullable().optional(),
  email: z.string().trim().email('Please provide a valid institute email.').nullable().optional().or(z.literal('')),
  website: z.string().trim().max(255).nullable().optional(),
  registrationNumber: z.string().trim().max(100).nullable().optional(),
  signatoryName: z.string().trim().max(150).nullable().optional(),
  signatoryTitle: z.string().trim().max(150).nullable().optional(),
  motto: z.string().max(500).nullable().optional(),
  activeAcademicYearId: z.string().trim().nullable().optional(),
  activeYearName: z.string().trim().nullable().optional(),
});
