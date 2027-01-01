import { z } from 'zod';
import { USER_ROLES } from '@lpf/shared';
import { nonEmptyIdSchema } from '../../core/validationSchemas';

const roleEnum = z.enum([
  USER_ROLES.ADMIN,
  USER_ROLES.TEACHER,
  USER_ROLES.STUDENT,
  USER_ROLES.PARENT,
]);

export const parentIdParamSchema = z.object({
  parentId: nonEmptyIdSchema,
});

export const listUsersQuerySchema = z.object({
  role: z.enum(['ALL', USER_ROLES.ADMIN, USER_ROLES.TEACHER, USER_ROLES.STUDENT, USER_ROLES.PARENT]).optional(),
  status: z.enum(['ALL', 'ACTIVE', 'INACTIVE']).optional(),
  q: z.string().trim().max(200).optional(),
  search: z.string().trim().max(200).optional(),
  limit: z.coerce.number().int().min(1).max(500).optional(),
  page: z.coerce.number().int().min(1).max(10000).optional(),
});

export const createUserBodySchema = z.object({
  firstName: z.string('First name is required.').trim().min(1, 'First name is required.').max(100, 'First name cannot exceed 100 characters.'),
  lastName: z.string('Last name is required.').trim().min(1, 'Last name is required.').max(100, 'Last name cannot exceed 100 characters.'),
  email: z.string('Email address is required.').trim().email('Please provide a valid email address.').max(255, 'Email address cannot exceed 255 characters.'),
  role: roleEnum,
  password: z
    .string()
    .min(8, 'Password must be at least 8 characters.')
    .max(128, 'Password cannot exceed 128 characters.')
    .optional()
    .or(z.literal('')),
  allocationPrimary: z.string().trim().nullable().optional(),
  allocationSecondary: z.string().trim().nullable().optional(),
  classId: z.string().trim().nullable().optional(),
  subjectId: z.string().trim().nullable().optional(),
  linkedStudentId: z.string().trim().nullable().optional(),
  specializationSubjectId: z.string().trim().nullable().optional(),
});

export const updateUserBodySchema = z.object({
  firstName: z.string().trim().min(1).optional(),
  lastName: z.string().trim().min(1).optional(),
  email: z.string().trim().email('Please provide a valid email address.').optional(),
  role: roleEnum.optional(),
  allocationPrimary: z.string().trim().nullable().optional(),
  allocationSecondary: z.string().trim().nullable().optional(),
  specializationSubjectId: z.string().trim().nullable().optional(),
});

export const updateUserStatusBodySchema = z
  .object({
    isActive: z.boolean('Explicit boolean isActive status is required.'),
  })
  .strict();

export const createParentStudentLinkBodySchema = z
  .object({
    parentId: z.string().trim().nullable().optional(),
    parentName: z.string().trim().nullable().optional(),
    parentEmail: z.string().trim().email('Please provide a valid parent email.').nullable().optional().or(z.literal('')),
    parentPhone: z.string().trim().nullable().optional(),
    studentIds: z.array(z.string().trim().min(1)).min(1, 'At least one student must be linked.'),
    academicGroup: z.string().trim().nullable().optional(),
    isVerified: z.boolean().optional(),
  })
  .refine(
    (data) => Boolean(data.parentId?.trim() || data.parentName?.trim()),
    'Parent ID or parent name is required.'
  );

export const updateParentStudentLinkBodySchema = z.object({
  parentId: z.string().trim().optional(),
  parentPhone: z.string().trim().nullable().optional(),
  academicGroup: z.string().trim().nullable().optional(),
  studentIds: z.array(z.string().trim().min(1)).optional(),
  unlinkStudentId: z.string().trim().min(1).nullable().optional(),
  removeStudentIds: z.array(z.string().trim().min(1)).optional(),
  addStudentId: z.string().trim().min(1).nullable().optional(),
  addStudentIds: z.array(z.string().trim().min(1)).optional(),
});
