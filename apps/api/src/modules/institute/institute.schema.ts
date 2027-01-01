import { z } from 'zod';
import { safeMcqImageUrlSchema } from '../../core/validationSchemas';

const safeWebsiteSchema = z
  .string()
  .trim()
  .max(255)
  .refine((val) => {
    if (!val) return true;
    try {
      const parsed = new URL(val);
      return parsed.protocol === 'https:' || parsed.protocol === 'http:';
    } catch {
      return false;
    }
  }, 'Website must be a valid http:// or https:// URL.');

export const updateInstituteProfileBodySchema = z.object({
  id: z.string().trim().optional(),
  name: z.string('Institute name is required.').trim().min(1, 'Institute name is required.').max(255),
  logoUrl: safeMcqImageUrlSchema.nullable().optional(),
  primaryColor: z
    .string()
    .trim()
    .regex(/^#[0-9A-Fa-f]{6}$/, 'Primary color must be a valid 6-digit hex code (e.g. #7655C9).')
    .nullable()
    .optional()
    .or(z.literal('')),
  address: z.string().max(500).nullable().optional(),
  telephone: z.string().trim().max(50).nullable().optional(),
  hotline: z.string().trim().max(50).nullable().optional(),
  email: z.string().trim().email('Please provide a valid institute email.').nullable().optional().or(z.literal('')),
  website: safeWebsiteSchema.nullable().optional().or(z.literal('')),
  registrationNumber: z.string().trim().max(100).nullable().optional(),
  signatoryName: z.string().trim().max(150).nullable().optional(),
  signatoryTitle: z.string().trim().max(150).nullable().optional(),
  motto: z.string().max(500).nullable().optional(),
  activeAcademicYearId: z.string().trim().nullable().optional(),
  activeYearName: z.string().trim().nullable().optional(),
});
