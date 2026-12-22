import { z } from 'zod';
import { ATTENDANCE_STATUSES } from '@lpf/shared';

export const markAttendanceBodySchema = z
  .object({
    studentId: z.string().trim().min(1).optional(),
    qrCode: z.string().trim().min(1).optional(),
    codeString: z.string().trim().min(1).optional(),
    date: z.string().trim().optional(),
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
  date: z.string().trim().optional(),
});
