import { z } from 'zod';
import { nonEmptyIdSchema } from '../../core/validationSchemas';

const physicalMarkEntrySchema = z.object({
  studentId: nonEmptyIdSchema,
  mark: z.coerce.number().min(0, 'Mark cannot be negative.'),
});

const optionalIsoDateSchema = z
  .string()
  .trim()
  .refine(
    (val) => !val || (/^\d{4}-\d{2}-\d{2}/.test(val) && !Number.isNaN(new Date(val).getTime())),
    'Date must be a valid ISO date (YYYY-MM-DD).'
  )
  .nullable()
  .optional();

export const savePhysicalMarksBodySchema = z
  .object({
    academicYearId: nonEmptyIdSchema,
    academicTermId: nonEmptyIdSchema,
    academicGroupId: nonEmptyIdSchema,
    subjectId: nonEmptyIdSchema,
    examinationId: z.string().trim().min(1).nullable().optional(),
    maxMark: z.coerce.number().positive().max(999.99, 'Maximum mark cannot exceed 999.99.').optional(),
    marks: z.array(physicalMarkEntrySchema).min(1, 'At least one student mark is required.'),
  })
  .superRefine((data, ctx) => {
    const cap = data.maxMark ?? 100;
    for (let i = 0; i < data.marks.length; i++) {
      if (data.marks[i].mark > cap) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ['marks', i, 'mark'],
          message: `Mark cannot exceed maximum mark (${cap}).`,
        });
      }
    }
  });

export const createExaminationBodySchema = z.object({
  academicYearId: nonEmptyIdSchema,
  academicTermId: nonEmptyIdSchema,
  academicGroupId: nonEmptyIdSchema,
  title: z.string('Examination title is required.').trim().min(2).max(150),
  examType: z
    .enum(['MONTHLY_TEST', 'MID_TERM', 'END_TERM', 'MOCK_EXAM', 'PRACTICAL', 'OTHER'])
    .default('END_TERM'),
  maxMark: z.coerce.number().positive().max(999.99, 'Maximum mark cannot exceed 999.99.').default(100),
  examDate: optionalIsoDateSchema,
});

export const assignRemedialBodySchema = z.object({
  title: z.string('Assignment title is required.').trim().min(1, 'Assignment title is required.').max(200),
  subjectId: nonEmptyIdSchema,
  academicGroupId: nonEmptyIdSchema,
  topicId: z.string().trim().optional(),
  topicName: z.string().trim().optional(),
  assignmentType: z.enum(['MCQ', 'ESSAY']).default('ESSAY'),
  instructions: z.string().max(2000).optional(),
  deadline: optionalIsoDateSchema,
  maxMark: z.coerce.number().positive().max(999.99, 'Maximum mark cannot exceed 999.99.').optional(),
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
