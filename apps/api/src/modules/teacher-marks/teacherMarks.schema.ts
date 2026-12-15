import { z } from 'zod';
import { nonEmptyIdSchema } from '../../core/validationSchemas';

const physicalMarkEntrySchema = z.object({
  studentId: nonEmptyIdSchema,
  mark: z.union([z.number().min(0), z.string().trim().min(1)]),
});

export const savePhysicalMarksBodySchema = z.object({
  academicYearId: nonEmptyIdSchema,
  academicTermId: nonEmptyIdSchema,
  academicGroupId: nonEmptyIdSchema,
  subjectId: nonEmptyIdSchema,
  maxMark: z.coerce.number().positive().max(1000).optional(),
  marks: z.array(physicalMarkEntrySchema).min(1, 'At least one student mark is required.'),
});

export const assignRemedialBodySchema = z.object({
  title: z.string('Assignment title is required.').trim().min(1, 'Assignment title is required.').max(200),
  subjectId: nonEmptyIdSchema,
  academicGroupId: nonEmptyIdSchema,
  topicId: z.string().trim().optional(),
  topicName: z.string().trim().optional(),
  assignmentType: z.enum(['MCQ', 'ESSAY']).default('ESSAY'),
  instructions: z.string().max(2000).optional(),
  deadline: z.string().trim().optional(),
  maxMark: z.coerce.number().positive().max(1000).optional(),
  studentIds: z.array(nonEmptyIdSchema).optional(),
});

export const saveCambridgeMarksBodySchema = z.object({
  examinationSeriesId: nonEmptyIdSchema,
  syllabusOptionId: nonEmptyIdSchema,
  academicGroupId: nonEmptyIdSchema,
  entries: z
    .array(
      z.object({
        studentId: nonEmptyIdSchema,
        carriedForwardEntryId: z.string().trim().nullable().optional(),
        components: z
          .array(
            z.object({
              componentId: nonEmptyIdSchema,
              rawMark: z.coerce.number().min(0).nullable().optional(),
              isAbsent: z.boolean().optional(),
            })
          )
          .min(1),
      })
    )
    .min(1),
});
