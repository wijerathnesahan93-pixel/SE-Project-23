import { z } from 'zod';
import {
  safeMcqImageUrlSchema,
  safeUploadOrHttpsUrlSchema,
} from '../../core/validationSchemas';

const questionPaperFileSchema = z
  .object({
    fileName: z.string('File name is required.').trim().min(1, 'File name is required.'),
    fileUrl: safeUploadOrHttpsUrlSchema.optional(),
    fileSizeBytes: z.coerce.number().nonnegative().optional(),
    base64Data: z.string().optional(),
  })
  .refine(
    (data) => Boolean(data.fileUrl || (data.base64Data && data.base64Data.trim().length > 0)),
    'Question paper must include either file content or a valid file URL.'
  );

const mcqQuestionInputSchema = z.object({
  id: z.string().trim().optional(),
  topicId: z.string().trim().nullable().optional(),
  title: z.string().trim().nullable().optional(),
  questionText: z.string('Question text is required.').trim().min(1, 'Question text is required.'),
  optionA: z.string(),
  optionB: z.string(),
  optionC: z.string(),
  optionD: z.string(),
  correctOption: z.enum(['A', 'B', 'C', 'D', 'a', 'b', 'c', 'd']),
  allocatedMarks: z.coerce.number().positive().optional(),
  imageUrl: safeMcqImageUrlSchema.nullable().optional(),
  solutionRationale: z.string().nullable().optional(),
  explanation: z.string().nullable().optional(),
  sortOrder: z.number().int().positive().optional(),
});

const strictNonNegativeNumberSchema = z.preprocess(
  (val) => {
    if (val === undefined) return undefined;
    if (val === null || typeof val === 'boolean') return Number.NaN;
    if (typeof val === 'string') {
      const trimmed = val.trim();
      if (!trimmed) return Number.NaN;
      return Number(trimmed);
    }
    return val;
  },
  z.number('Awarded mark must be a valid number.').min(0, 'Too small: expected number to be >=0')
);

export const createAssignmentBodySchema = z.object({
  title: z
    .string('Assignment title is required.')
    .trim()
    .min(1, 'Assignment title is required.')
    .max(255, 'Assignment title cannot exceed 255 characters.'),
  subjectId: z.string('Subject ID is required.').trim().min(1, 'Subject ID is required.'),
  academicGroupId: z.string('Class group ID is required.').trim().min(1, 'Class group ID is required.'),
  topicId: z.string().trim().nullable().optional(),
  topicName: z.string().trim().nullable().optional(),
  instructions: z.string().nullable().optional(),
  assignmentType: z.enum(['MCQ', 'ESSAY']).optional(),
  type: z.enum(['MCQ', 'ESSAY']).optional(),
  deadline: z.string().trim().nullable().optional(),
  maxMark: z.coerce.number().positive().max(999.99, 'Maximum mark cannot exceed 999.99.').optional(),
  isPublished: z.boolean().optional(),
  questionPaperFile: questionPaperFileSchema.nullable().optional(),
});

export const updateAssignmentBodySchema = z.object({
  title: z.string().trim().min(1).max(255, 'Assignment title cannot exceed 255 characters.').optional(),
  instructions: z.string().nullable().optional(),
  deadline: z.string().trim().nullable().optional(),
  maxMark: z.coerce.number().positive().max(999.99, 'Maximum mark cannot exceed 999.99.').optional(),
  isPublished: z.boolean().optional(),
});

export const saveQuestionsBodySchema = z.object({
  questions: z.array(mcqQuestionInputSchema).min(1, 'At least one question is required.'),
  isPublished: z.boolean().optional(),
});

export const gradeSubmissionBodySchema = z
  .object({
    submissionId: z.string('Submission ID is required.').trim().min(1, 'Submission ID is required.'),
    awardedMark: strictNonNegativeNumberSchema.optional(),
    score: strictNonNegativeNumberSchema.optional(),
    feedback: z.string().nullable().optional(),
    expectedUpdatedAt: z.string().trim().optional(),
  })
  .refine(
    (data) => data.awardedMark !== undefined || data.score !== undefined,
    'Awarded mark is required.'
  );
