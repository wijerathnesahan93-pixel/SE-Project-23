import { z } from 'zod';
import { ATTENDANCE_STATUSES } from '@lpf/shared';
import { nonEmptyIdSchema } from '../../core/validationSchemas';

const attendanceDateSchema = z
  .string()
  .trim()
  .refine(
    (val) =>
      val === 'today' ||
      (/^\d{4}-\d{2}-\d{2}$/.test(val) && !Number.isNaN(new Date(`${val}T00:00:00Z`).getTime())),
    'Date must be "today" or a valid ISO date (YYYY-MM-DD).'
  );

export const classIdParamSchema = z.object({
  classId: nonEmptyIdSchema,
});

export const studentIdParamSchema = z.object({
  studentId: nonEmptyIdSchema,
});

export const markAttendanceBodySchema = z
  .object({
    studentId: z.string().trim().min(1).optional(),
    qrCode: z.string().trim().min(1).optional(),
    codeString: z.string().trim().min(1).optional(),
    date: attendanceDateSchema.optional(),
    status: z.enum(ATTENDANCE_STATUSES).optional(),
    source: z.string().trim().max(50).optional(),
    remarks: z.string().max(1000).optional(),
  })
  .refine(
    (data) => Boolean(data.studentId || data.qrCode || data.codeString),
    'Student ID or QR code is required.'
  );

export const simulateBatchBodySchema = z.object({
  classId: z.string('Class ID is required.').trim().min(1, 'Class ID is required.'),
  attendanceRatio: z.coerce.number().min(0).max(1).optional(),
  date: attendanceDateSchema.optional(),
});
