import { z } from 'zod';
import { FILE_UPLOAD_LIMITS } from '@lpf/shared';
import { nonEmptyIdSchema } from '../../core/validationSchemas';

export const fileIdParamSchema = z.object({
  fileId: nonEmptyIdSchema,
});

const materialFileInputSchema = z.object({
  fileName: z.string('File name is required.').trim().min(1, 'File name is required.'),
  fileUrl: z.string().trim().optional(),
  fileSizeBytes: z.coerce.number().nonnegative().optional(),
  mimeType: z.string().trim().optional(),
  base64Data: z.string().optional(),
});

export const createMaterialBodySchema = z.object({
  subjectId: z.string('Subject ID is required.').trim().min(1, 'Subject ID is required.'),
  academicGroupId: z.string().trim().nullable().optional(),
  topicName: z.string('Topic name is required.').trim().min(1, 'Topic name is required.'),
  subtopicName: z.string('Subtopic name is required.').trim().min(1, 'Subtopic name is required.'),
  title: z.string('Material title is required.').trim().min(1, 'Material title is required.'),
  description: z.string().nullable().optional(),
  files: z
    .array(materialFileInputSchema)
    .min(1, 'At least one learning material file is required.')
    .max(
      FILE_UPLOAD_LIMITS.MAX_BATCH_COUNT,
      `Maximum ${FILE_UPLOAD_LIMITS.MAX_BATCH_COUNT} files allowed per upload.`
    ),
});

export const updateMaterialBodySchema = z.object({
  title: z.string('Material title is required.').trim().min(1, 'Material title is required.'),
  description: z.string().nullable().optional(),
});

export const createTopicBodySchema = z.object({
  subjectId: z.string('Subject ID is required.').trim().min(1, 'Subject ID is required.'),
  name: z.string('Topic name is required.').trim().min(1, 'Topic name is required.'),
  weekNumber: z.coerce.number().int().positive().nullable().optional(),
  academicWeekId: z.string().trim().nullable().optional(),
});

export const updateTopicBodySchema = z.object({
  name: z.string('Topic name is required.').trim().min(1, 'Topic name is required.'),
  weekNumber: z.coerce.number().int().positive().nullable().optional(),
  academicWeekId: z.string().trim().nullable().optional(),
});

export const assignTopicWeekBodySchema = z.object({
  weekNumber: z.coerce.number().int().positive().nullable().optional(),
  academicWeekId: z.string().trim().nullable().optional(),
});

export const createSubtopicBodySchema = z.object({
  topicId: z.string('Topic ID is required.').trim().min(1, 'Topic ID is required.'),
  name: z.string('Subtopic name is required.').trim().min(1, 'Subtopic name is required.'),
});

export const updateSubtopicBodySchema = z.object({
  name: z.string('Subtopic name is required.').trim().min(1, 'Subtopic name is required.'),
});

export const uploadSubjectCoverBodySchema = z
  .object({
    imageBase64: z.string().min(1).optional(),
    base64Data: z.string().min(1).optional(),
    coverImageUrl: z.string().trim().nullable().optional(),
    fileName: z.string().trim().min(1).optional(),
  })
  .refine(
    (data) => Boolean(data.imageBase64 || data.base64Data || data.coverImageUrl),
    'Cover image data or URL is required.'
  );
