import crypto from 'node:crypto';
import { BadRequestError, NotFoundError } from '../../core/AppError';
import { AttendanceRepository, attendanceRepository } from './attendance.repository';
import {
  NotificationsService,
  notificationsService,
} from '../notifications/notifications.service';

/**
 * Business Logic Layer for Admin Attendance, RFID/QR Check-ins, and CSV Export.
 */
export class AttendanceService {
  constructor(
    private readonly repository: AttendanceRepository,
    private readonly notifier?: NotificationsService
  ) {}

  async getSummary() {
    const today = new Date().toISOString().split('T')[0];
    const row = await this.repository.getSummaryStats(today);

    const total = row.total_students || 0;
    const present = row.present_today || 0;
    const rate = total > 0 ? Math.round((present / total) * 100) : 100;

    return {
      totalStudents: total,
      presentToday: present,
      absentToday: row.absent_today || 0,
      attendanceRate: rate,
      totalLogs: row.total_logs || 0,
    };
  }

  async getDailyLogs() {
    const logs = await this.repository.getDailyLogs(100);
    return {
      logs,
      total: logs.length,
    };
  }

  async getClassesOverview() {
    const { classes, terms } = await this.repository.getClassesWithAttendance();
    return {
      classes,
      terms,
      totalClasses: classes.length,
    };
  }

  async getClassRoster(classId: string) {
    const { classInfo, roster } = await this.repository.getClassRosterWithAttendance(classId);
    if (!classInfo) {
      throw new NotFoundError('Class not found');
    }

    const students = roster.map((s: any) => ({
      ...s,
      admissionNo: `LPF-ST-${s.student_id.replace(/[^0-9]/g, '').slice(-4).padStart(4, '0')}`,
      eligibility: s.percentage >= 80 ? 'ELIGIBLE' : 'AT_RISK',
      todayCheckInTime: s.today_recorded_at
        ? new Date(s.today_recorded_at).toLocaleTimeString('en-US', {
            hour: '2-digit',
            minute: '2-digit',
          })
        : s.today_status === 'PRESENT'
          ? '07:44 AM'
          : null,
    }));

    const totalStudents = students.length;
    const eligibleCount = students.filter((s: any) => s.eligibility === 'ELIGIBLE').length;
    const atRiskCount = totalStudents - eligibleCount;
    const avgPercentage =
      totalStudents > 0
        ? Math.round(
            (students.reduce((acc: number, s: any) => acc + s.percentage, 0) / totalStudents) * 10
          ) / 10
        : 0;

    return {
      classInfo: {
        ...classInfo,
        totalStudents,
        eligibleCount,
        atRiskCount,
        averagePercentage: avgPercentage,
      },
      students,
    };
  }

  async getStudentHistory(studentId: string) {
    const { student, records } = await this.repository.getStudentHistory(studentId);
    if (!student) {
      throw new NotFoundError('Student not found');
    }

    const formattedRecords = records.map((r: any) => {
      const d = new Date(r.date);
      const dayOfWeek = d.toLocaleDateString('en-US', { weekday: 'short' });
      return {
        id: r.id,
        date: r.date,
        dayOfWeek,
        status: r.status,
        source: r.source || 'Digital QR Scanner',
        time:
          r.status === 'PRESENT'
            ? r.recorded_at
              ? new Date(r.recorded_at).toLocaleTimeString('en-US', {
                  hour: '2-digit',
                  minute: '2-digit',
                })
              : '07:42 AM'
            : '-',
        remarks:
          r.remarks ||
          (r.status === 'PRESENT'
            ? 'Webcam QR Gate Terminal Check-in'
            : 'Absent (No QR Scan)'),
      };
    });

    return {
      student: {
        id: student.id,
        name: `${student.first_name} ${student.last_name}`,
        email: student.email,
        rfidCardUid: student.rfid_card_uid || 'NO_QR_MAPPED',
      },
      records: formattedRecords,
    };
  }

  async markAttendance(params: {
    studentId?: string;
    qrCode?: string;
    codeString?: string;
    date?: string;
    status?: string;
    source?: string;
    remarks?: string;
    actorUserId: string;
  }) {
    let resolvedStudentId = params.studentId;
    if (!resolvedStudentId && (params.qrCode || params.codeString)) {
      const rawCode = String(params.qrCode || params.codeString).trim();
      resolvedStudentId = (await this.repository.resolveStudentIdByCode(rawCode)) || undefined;
    }

    if (!resolvedStudentId) {
      throw new BadRequestError('Valid studentId or registered QR code is required');
    }

    const status = params.status || 'PRESENT';
    const source = params.source || 'QR_WEBCAM';
    const targetDate = params.date && params.date !== 'today' ? params.date : null;

    const studentUser = await this.repository.findStudentBasic(resolvedStudentId);
    const studentName = studentUser
      ? `${studentUser.first_name} ${studentUser.last_name}`
      : 'Student';
    const admissionNo = `LPF-ST-${resolvedStudentId.replace(/[^0-9]/g, '').slice(-4).padStart(4, '0')}`;

    const existing = await this.repository.findExistingAttendance(resolvedStudentId, targetDate);
    const alreadyMarked = Boolean(existing && existing.status === 'PRESENT');
    const firstCheckInTime =
      alreadyMarked && existing.recorded_at
        ? new Date(existing.recorded_at).toLocaleTimeString('en-US', {
            hour: '2-digit',
            minute: '2-digit',
          })
        : null;

    const recordId = `att_${crypto.randomUUID().replace(/-/g, '').slice(0, 24)}`;
    const record = await this.repository.upsertAttendanceWithAudit({
      recordId,
      studentId: resolvedStudentId,
      targetDate,
      status,
      source,
      remarks: params.remarks || null,
      actorUserId: params.actorUserId,
      alreadyMarked,
    });

    if (!alreadyMarked) {
      void this.notifier?.notifyAttendanceRecorded({
        actorId: params.actorUserId,
        studentId: resolvedStudentId,
        status,
        date: String(record.date || targetDate || new Date().toISOString().split('T')[0]),
      });
    }

    return {
      alreadyMarked,
      message: alreadyMarked
        ? `${studentName} was already checked in for today (${firstCheckInTime})`
        : 'Attendance record updated successfully',
      data: {
        recordId: record.id,
        studentId: resolvedStudentId,
        studentName,
        admissionNo,
        date: record.date,
        status,
        source,
        remarks: params.remarks,
        alreadyMarked,
        firstCheckInTime,
      },
    };
  }

  async simulateBatch(classId: string, attendanceRatio = 0.9, date?: string) {
    const targetDate = date || new Date().toISOString().split('T')[0];
    const studentIds = await this.repository.getActiveStudentIdsInGroup(classId);
    const presentCount = Math.max(1, Math.round(studentIds.length * attendanceRatio));

    await this.repository.batchSimulateAttendance(studentIds, presentCount, targetDate);

    return {
      message: `Simulated attendance for ${studentIds.length} students (${presentCount} present, ${studentIds.length - presentCount} absent)`,
      data: { total: studentIds.length, present: presentCount },
    };
  }

  async exportClassCsv(classId: string): Promise<{ fileName: string; csvContent: string }> {
    const { className, roster } = await this.repository.getClassExportData(classId);

    const sanitizeCsvField = (val: string): string => {
      const s = String(val || '').trim();
      const escaped = s.replace(/"/g, '""');
      if (/^[=+\-@\t\r]/.test(escaped)) {
        return `"'${escaped}"`;
      }
      return `"${escaped}"`;
    };

    const header =
      'Student Name,Email,Student QR Token,Days Present,Total Days,Attendance %,Eligibility Status\n';
    const rows = roster
      .map((r: any) => {
        const eligibility = r.percentage >= 80 ? 'ELIGIBLE' : 'AT-RISK (<80%)';
        const studentName = sanitizeCsvField(`${r.first_name} ${r.last_name}`);
        const email = sanitizeCsvField(r.email);
        const qrToken = sanitizeCsvField(r.qr_token);
        return `${studentName},${email},${qrToken},${r.attended_days},${r.total_days},${r.percentage}%,${eligibility}`;
      })
      .join('\n');

    return {
      fileName: `${className.replace(/\s+/g, '_')}_Attendance.csv`,
      csvContent: header + rows,
    };
  }
}

export const attendanceService = new AttendanceService(
  attendanceRepository,
  notificationsService
);
