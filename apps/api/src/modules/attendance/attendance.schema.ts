import { z } from 'zod';
import { ATTENDANCE_STATUSES } from '@lpf/shared';
import { nonEmptyIdSchema } from '../../core/validationSchemas';

const attendanceDateSchema = z
  .string()
  .trim()
  .refine((val) => {
    if (val === 'today') return true;
    const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(val);
    if (!match) return false;
    const year = Number(match[1]);
    const month = Number(match[2]);
    const day = Number(match[3]);
    if (year < 2000 || year > 2100) return false;
    const parsed = new Date(Date.UTC(year, month - 1, day));
    return (
      parsed.getUTCFullYear() === year &&
      parsed.getUTCMonth() === month - 1 &&
      parsed.getUTCDate() === day
    );
  }, 'Date must be "today" or a valid ISO calendar date (YYYY-MM-DD) between 2000 and 2100.');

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
