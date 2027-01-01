import { z } from 'zod';
import { ACCEPTED_CAMBRIDGE_STAGE_INPUTS } from '@lpf/shared';
import { nonEmptyIdSchema } from '../../core/validationSchemas';

const cambridgeStageEnum = z.enum(ACCEPTED_CAMBRIDGE_STAGE_INPUTS);

export const classTermParamSchema = z.object({
  id: nonEmptyIdSchema,
  termId: nonEmptyIdSchema,
});

export const classStudentParamSchema = z.object({
  id: nonEmptyIdSchema,
  studentId: nonEmptyIdSchema,
});

export const classSubjectParamSchema = z.object({
  id: nonEmptyIdSchema,
  subjectId: nonEmptyIdSchema,
});

export const toggleStatusBodySchema = z.object({
  isActive: z.boolean(),
});

export const createCategoryBodySchema = z.object({
  name: z.string('Category name is required.').trim().min(1, 'Category name is required.'),
  cambridgeStage: cambridgeStageEnum,
  qualification: z.string('Qualification is required.').trim().min(1, 'Qualification is required.'),
  ageRange: z.string().trim().nullable().optional(),
  description: z.string().trim().nullable().optional(),
});

export const updateCategoryBodySchema = z.object({
  name: z.string('Category name is required.').trim().min(1, 'Category name is required.'),
  cambridgeStage: cambridgeStageEnum.optional(),
  qualification: z.string().trim().min(1).optional(),
  ageRange: z.string().trim().nullable().optional(),
  description: z.string().trim().nullable().optional(),
});

export const createLevelBodySchema = z.object({
  customName: z.string('Level name is required.').trim().min(1, 'Level name is required.'),
  categoryId: z.string().trim().nullable().optional(),
  displayName: z.string().trim().nullable().optional(),
  description: z.string().trim().nullable().optional(),
});

export const updateLevelBodySchema = createLevelBodySchema;

export const createSubjectBodySchema = z.object({
  name: z.string('Subject name is required.').trim().min(1, 'Subject name is required.'),
  code: z.string('Subject code is required.').trim().min(1, 'Subject code is required.'),
  description: z.string().trim().nullable().optional(),
  keyStage: z.string().trim().nullable().optional(),
  examBoard: z.string().trim().nullable().optional(),
  pathway: z.string().trim().nullable().optional(),
  coverImageUrl: z.string().trim().nullable().optional(),
});

export const updateSubjectBodySchema = z.object({
  name: z.string().trim().min(1).optional(),
  description: z.string().trim().nullable().optional(),
  coverImageUrl: z.string().trim().nullable().optional(),
  keyStage: z.string().trim().nullable().optional(),
  examBoard: z.string().trim().nullable().optional(),
  pathway: z.string().trim().nullable().optional(),
});

export const enrollmentBodySchema = z.object({
  studentId: z.string('Student ID is required.').trim().min(1, 'Student ID is required.'),
  subjectId: z.string('Subject ID is required.').trim().min(1, 'Subject ID is required.'),
});

const isoDateStringSchema = z
  .string()
  .trim()
  .refine(
    (val) => /^\d{4}-\d{2}-\d{2}/.test(val) && !Number.isNaN(new Date(val).getTime()),
    'Date must be a valid ISO date (YYYY-MM-DD).'
  );

export const createAcademicYearBodySchema = z
  .object({
    yearName: z.string('Academic year name is required.').trim().min(1, 'Academic year name is required.'),
    startDate: isoDateStringSchema,
    endDate: isoDateStringSchema,
  })
  .refine(
    (data) => new Date(data.startDate) < new Date(data.endDate),
    { message: 'Academic year start date must be earlier than end date.', path: ['endDate'] }
  );

export const createTermForYearBodySchema = z
  .object({
    name: z.string('Term name is required.').trim().min(1, 'Term name is required.'),
    startDate: isoDateStringSchema,
    endDate: isoDateStringSchema,
    cycleCode: z.string().trim().nullable().optional(),
    dateNote: z.string().trim().nullable().optional(),
  })
  .refine(
    (data) => new Date(data.startDate) < new Date(data.endDate),
    { message: 'Term start date must be earlier than end date.', path: ['endDate'] }
  );

export const createClassBodySchema = z.object({
  name: z.string('Class name is required.').trim().min(1, 'Class name is required.'),
  classCode: z.string('Class code is required.').trim().min(1, 'Class code is required.'),
  stream: z.string().trim().nullable().optional(),
  levelName: z.string().trim().nullable().optional(),
  cambridgeStage: cambridgeStageEnum.nullable().optional(),
  yearGroup: z.string().trim().nullable().optional(),
  selectedSubjectIds: z.array(z.string().trim().min(1)).optional(),
});

export const updateClassBodySchema = z.object({
  name: z.string().trim().min(1).nullable().optional(),
  classCode: z.string().trim().min(1).nullable().optional(),
  stream: z.string().trim().nullable().optional(),
  levelName: z.string().trim().nullable().optional(),
  cambridgeStage: cambridgeStageEnum.nullable().optional(),
  yearGroup: z.string().trim().nullable().optional(),
});

export const createClassTermBodySchema = z.object({
  termName: z.string('Term name is required.').trim().min(1, 'Term name is required.'),
  cycleCode: z.string('Cycle code is required.').trim().min(1, 'Cycle code is required.'),
  startDate: z.string('Start date is required.').trim().min(1, 'Start date is required.'),
  endDate: z.string('End date is required.').trim().min(1, 'End date is required.'),
  dateNote: z.string().trim().nullable().optional(),
  status: z.enum(['in-progress', 'upcoming', 'completed']).optional(),
  isCurrentSession: z.boolean().optional(),
});

export const updateClassTermBodySchema = z.object({
  termName: z.string().trim().min(1).optional(),
  cycleCode: z.string().trim().min(1).optional(),
  dateNote: z.string().trim().nullable().optional(),
  status: z.enum(['in-progress', 'upcoming', 'completed']).optional(),
  isCurrentSession: z.boolean().optional(),
});

export const enrolStudentInClassBodySchema = z.object({
  firstName: z.string().trim().min(1).optional(),
  lastName: z.string().trim().min(1).optional(),
  email: z.string('Student email is required.').trim().email('Please provide a valid email address.'),
  rfidUid: z.string().trim().nullable().optional(),
  userCode: z.string().trim().nullable().optional(),
  subjectIds: z.array(nonEmptyIdSchema).optional(),
});

export const assignTeacherToSubjectBodySchema = z.object({
  teacherId: z.string('Teacher ID is required.').trim().min(1, 'Teacher ID is required.'),
  classId: z.string().trim().nullable().optional(),
});

export const addSubjectToClassBodySchema = z.object({
  subjectId: z.string('Subject ID is required.').trim().min(1, 'Subject ID is required.'),
  teacherId: z.string().trim().nullable().optional(),
  studentIds: z.array(nonEmptyIdSchema).optional(),
});

export const updateClassSubjectTeacherBodySchema = z.object({
  teacherId: z.string().trim().nullable().optional(),
});

export const updateClassSubjectStudentsBodySchema = z.object({
  studentIds: z.array(nonEmptyIdSchema),
});

export const updateClassStudentsSubjectsBodySchema = z.object({
  studentIds: z.array(nonEmptyIdSchema).min(1, 'At least one student must be selected.'),
  exactSubjectIds: z.array(nonEmptyIdSchema).optional(),
  addSubjectIds: z.array(nonEmptyIdSchema).optional(),
  removeSubjectIds: z.array(nonEmptyIdSchema).optional(),
});

export const updateGradingSchemeBoundariesSchema = z.object({
  boundaries: z
    .array(
      z.object({
        gradeLabel: z.string().trim().min(1).max(16),
        minPercentage: z.coerce.number().min(0).max(100),
        maxPercentage: z.coerce.number().min(0).max(100).nullable().optional(),
        pumMin: z.coerce.number().int().min(0).max(100).nullable().optional(),
        pumMax: z.coerce.number().int().min(0).max(100).nullable().optional(),
        gradePoints: z.coerce.number().min(0).max(10).optional(),
        isPassing: z.boolean(),
        descriptor: z.string().trim().max(150).nullable().optional(),
        sortOrder: z.number().int().positive().optional(),
      })
    )
    .min(1),
});

export const assessmentComponentInputSchema = z.object({
  componentCode: z.string().trim().min(1).max(32),
  title: z.string().trim().min(1).max(150),
  maxRawMark: z.coerce.number().positive(),
  weightFactor: z.coerce.number().positive().default(1),
  componentType: z.enum(['WRITTEN', 'PRACTICAL', 'COURSEWORK', 'ORAL']).default('WRITTEN'),
  isOptional: z.boolean().default(false),
  isStagedAsComponent: z.boolean().default(false),
  sortOrder: z.number().int().positive().optional(),
});

export const createSyllabusOptionSchema = z.object({
  subjectId: nonEmptyIdSchema,
  qualificationType: z.enum([
    'PRIMARY',
    'LOWER_SECONDARY',
    'IGCSE',
    'O_LEVEL',
    'AS_LEVEL',
    'A_LEVEL',
  ]),
  optionCode: z.string().trim().min(1).max(32),
  title: z.string().trim().min(1).max(150),
  assessmentRoute: z.enum(['LINEAR', 'STAGED', 'CORE', 'EXTENDED', 'CHECKPOINT']),
  gradingSchemeId: nonEmptyIdSchema,
  maxGradeCap: z.string().trim().max(16).nullable().optional(),
  pumEligible: z.boolean().optional(),
  components: z.array(assessmentComponentInputSchema).optional(),
});

export const createExaminationSeriesSchema = z.object({
  academicYearId: nonEmptyIdSchema,
  name: z.string().trim().min(1).max(120),
  seriesCode: z.string().trim().min(1).max(40),
  seriesDate: z.string().trim().min(1),
  status: z.enum(['DRAFT', 'OPEN', 'LOCKED', 'PUBLISHED']).optional(),
});

export const upsertThresholdsBodySchema = z.object({
  examinationSeriesId: nonEmptyIdSchema,
  syllabusOptionId: nonEmptyIdSchema,
  componentId: z.string().trim().nullable().optional(),
  scopeKey: z.string().trim().min(1).max(40).default('OVERALL'),
  isOfficial: z.boolean().default(true),
  notes: z.string().max(1000).nullable().optional(),
  thresholds: z
    .array(
      z.object({
        gradeLabel: z.string().trim().min(1).max(16),
        minMark: z.coerce.number().min(0),
        pumMin: z.coerce.number().int().min(0).max(100).nullable().optional(),
        pumMax: z.coerce.number().int().min(0).max(100).nullable().optional(),
      })
    )
    .min(1),
});

export const createExamEntryBodySchema = z.object({
  studentId: nonEmptyIdSchema,
  academicGroupId: z.string().trim().nullable().optional(),
  examinationSeriesId: nonEmptyIdSchema,
  syllabusOptionId: nonEmptyIdSchema,
  carriedForwardEntryId: z.string().trim().nullable().optional(),
  entryStatus: z.enum(['REGISTERED', 'WITHDRAWN', 'COMPLETED']).optional(),
});

export const releaseCambridgeResultsBodySchema = z.object({
  examinationSeriesId: nonEmptyIdSchema,
  syllabusOptionId: nonEmptyIdSchema,
  studentIds: z.array(nonEmptyIdSchema).optional(),
});

export const updateClassSubjectWeightsBodySchema = z
  .object({
    courseworkWeight: z.coerce.number().min(0).max(100),
    examWeight: z.coerce.number().min(0).max(100),
  })
  .refine(
    (data) => Math.abs(data.courseworkWeight + data.examWeight - 100) < 0.001,
    { message: 'Coursework weight and exam weight must sum to 100%.' }
  );

export const promoteStudentsBodySchema = z.object({
  fromAcademicYearId: nonEmptyIdSchema,
  toAcademicYearId: nonEmptyIdSchema,
  fromGroupId: nonEmptyIdSchema,
  toGroupId: z.string().trim().min(1).nullable().optional(),
  decisions: z
    .array(
      z.object({
        studentId: nonEmptyIdSchema,
        outcome: z.enum(['PROMOTED', 'RETAINED', 'GRADUATED']),
        toGroupId: z.string().trim().min(1).nullable().optional(),
        notes: z.string().trim().max(500).nullable().optional(),
      })
    )
    .min(1, 'Select at least one student to promote.'),
});
