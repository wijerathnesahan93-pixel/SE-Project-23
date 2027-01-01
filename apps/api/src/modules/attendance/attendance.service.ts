import crypto from 'node:crypto';
import { computeAttendanceSummary, escapeCsvCell, getLocalDateString } from '@lpf/shared';
import { BadRequestError, ForbiddenError, NotFoundError } from '../../core/AppError';
import { DomainNotificationPort } from '../../core/ports';
import { AttendanceRepository } from './attendance.repository';

interface AttendanceRosterDbRow {
  student_id: string;
  present_days?: number | string | null;
  absent_days?: number | string | null;
  excused_days?: number | string | null;
  late_days?: number | string | null;
  attended_days?: number | string | null;
  total_days?: number | string | null;
  today_recorded_at?: string | null;
  [key: string]: unknown;
}

interface StudentAttendanceRecordRow {
  id: string;
  date: string;
  status: string;
  source?: string | null;
  recorded_at?: string | null;
  remarks?: string | null;
}

interface AttendanceExportDbRow {
  first_name: string;
  last_name: string;
  email: string;
  qr_token: string;
  present_days?: number | string | null;
  absent_days?: number | string | null;
  excused_days?: number | string | null;
  late_days?: number | string | null;
  attended_days?: number | string | null;
  total_days?: number | string | null;
}

interface AttendanceCountsRow {
  present_days?: number | string | null;
  absent_days?: number | string | null;
  excused_days?: number | string | null;
  late_days?: number | string | null;
  attended_days?: number | string | null;
  total_days?: number | string | null;
}

function formatAdmissionNo(studentId: string): string {
  return `LPF-ST-${studentId.replace(/[^0-9]/g, '').slice(-4).padStart(4, '0')}`;
}

function buildRowAttendanceSummary(row: AttendanceCountsRow) {
  const hasGranularCounts =
    row.present_days !== undefined ||
    row.absent_days !== undefined ||
    row.excused_days !== undefined ||
    row.late_days !== undefined;
  return computeAttendanceSummary({
    presentDays: hasGranularCounts ? Number(row.present_days) || 0 : Number(row.attended_days) || 0,
    absentDays: hasGranularCounts
      ? Number(row.absent_days) || 0
      : Math.max(0, (Number(row.total_days) || 0) - (Number(row.attended_days) || 0)),
    excusedDays: Number(row.excused_days) || 0,
    lateDays: Number(row.late_days) || 0,
  });
}

/**
 * Business Logic Layer for Admin Attendance, Digital QR Check-ins, and CSV Export.
 */
export class AttendanceService {
  constructor(
    private readonly repository: AttendanceRepository,
    private readonly notifier?: DomainNotificationPort
  ) {}

  async getSummary() {
    const today = getLocalDateString();
    const row = await this.repository.getSummaryStats(today);

    const total = row.total_students || 0;
    const present = row.present_today || 0;
    const late = row.late_today || 0;
    const excused = row.excused_today || 0;
    const absent = row.absent_today || 0;
    const effectivePresent = present + late;
    const eligibleToday = effectivePresent + absent;
    const rate = eligibleToday > 0 ? Math.round((effectivePresent / eligibleToday) * 100) : null;

    return {
      totalStudents: total,
      presentToday: effectivePresent,
      absentToday: absent,
      lateToday: late,
      excusedToday: excused,
      attendanceRate: rate,
      displayRate: rate === null ? 'No Data' : `${rate}%`,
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

    let eligibleCount = 0;
    let atRiskCount = 0;
    let noDataCount = 0;
    let percentageSum = 0;
    let percentageCount = 0;

    const students = (roster as AttendanceRosterDbRow[]).map((s) => {
      const summary = buildRowAttendanceSummary(s);

      if (summary.eligibilityStatus === 'ELIGIBLE') eligibleCount++;
      else if (summary.eligibilityStatus === 'AT_RISK') atRiskCount++;
      else noDataCount++;

      if (typeof summary.percentage === 'number') {
        percentageSum += summary.percentage;
        percentageCount++;
      }

      return {
        ...s,
        present_days: summary.presentDays,
        late_days: summary.lateDays,
        absent_days: summary.absentDays,
        excused_days: summary.excusedDays,
        attended_days: summary.effectivePresentDays,
        eligible_days: summary.eligibleDays,
        percentage: summary.percentage,
        displayPercentage: summary.displayRate,
        admissionNo: formatAdmissionNo(s.student_id),
        eligibility: summary.eligibilityStatus,
        todayCheckInTime: s.today_recorded_at
          ? new Date(s.today_recorded_at).toLocaleTimeString('en-US', {
              hour: '2-digit',
              minute: '2-digit',
            })
          : null,
      };
    });

    const totalStudents = students.length;
    const avgPercentage =
      percentageCount > 0 ? Math.round((percentageSum / percentageCount) * 10) / 10 : null;

    return {
      classInfo: {
        ...classInfo,
        totalStudents,
        eligibleCount,
        atRiskCount,
        noDataCount,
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

    let presentCount = 0;
    let absentCount = 0;
    let excusedCount = 0;
    let lateCount = 0;

    const formattedRecords = (records as StudentAttendanceRecordRow[]).map((r) => {
      if (r.status === 'PRESENT') presentCount++;
      else if (r.status === 'LATE') lateCount++;
      else if (r.status === 'EXCUSED') excusedCount++;
      else absentCount++;

      const d = new Date(r.date);
      const dayOfWeek = d.toLocaleDateString('en-US', { weekday: 'short' });
      return {
        id: r.id,
        date: r.date,
        dayOfWeek,
        status: r.status,
        source: r.source || 'Digital QR Scanner',
        time:
          r.status === 'PRESENT' || r.status === 'LATE'
            ? r.recorded_at
              ? new Date(r.recorded_at).toLocaleTimeString('en-US', {
                  hour: '2-digit',
                  minute: '2-digit',
                })
              : 'Recorded'
            : '-',
        remarks:
          r.remarks ||
          (r.status === 'PRESENT'
            ? 'Gate Terminal Check-in'
            : r.status === 'LATE'
              ? 'Late Arrival Recorded'
              : r.status === 'EXCUSED'
                ? 'Authorized Excused Absence'
                : 'Unexcused Absence'),
      };
    });

    const summary = computeAttendanceSummary({
      presentDays: presentCount,
      absentDays: absentCount,
      excusedDays: excusedCount,
      lateDays: lateCount,
    });

    return {
      student: {
        id: student.id,
        name: `${student.first_name} ${student.last_name}`,
        email: student.email,
        rfidCardUid: student.rfid_card_uid || 'NO_QR_MAPPED',
      },
      summary,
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
    const admissionNo = formatAdmissionNo(resolvedStudentId);

    const existing = await this.repository.findExistingAttendance(resolvedStudentId, targetDate);
    const isQrDuplicate =
      source === 'QR_WEBCAM' &&
      Boolean(existing && (existing.status === 'PRESENT' || existing.status === 'LATE') && status === 'PRESENT');
    const alreadyMarked =
      isQrDuplicate || Boolean(existing && existing.status === 'PRESENT' && status === 'PRESENT');
    const firstCheckInTime =
      alreadyMarked && existing?.recorded_at
        ? new Date(existing.recorded_at).toLocaleTimeString('en-US', {
            hour: '2-digit',
            minute: '2-digit',
          })
        : null;

    if (alreadyMarked && existing) {
      return {
        alreadyMarked: true,
        message: `${studentName} was already checked in for today (${firstCheckInTime})`,
        data: {
          recordId: existing.id || 'existing',
          studentId: resolvedStudentId,
          studentName,
          admissionNo,
          date: existing.date || targetDate || getLocalDateString(),
          status: existing.status || status,
          source,
          remarks: params.remarks,
          alreadyMarked: true,
          firstCheckInTime,
        },
      };
    }

    const recordId = `att_${crypto.randomUUID().replace(/-/g, '').slice(0, 24)}`;
    const record = await this.repository.upsertAttendanceWithAudit({
      recordId,
      studentId: resolvedStudentId,
      targetDate,
      status,
      source,
      remarks: params.remarks || null,
      actorUserId: params.actorUserId,
      alreadyMarked: false,
    });

    if ((record as { alreadyMarked?: boolean }).alreadyMarked) {
      const recordedCheckInTime = record.recorded_at
        ? new Date(record.recorded_at).toLocaleTimeString('en-US', {
            hour: '2-digit',
            minute: '2-digit',
          })
        : null;
      return {
        alreadyMarked: true,
        message: `${studentName} was already checked in for today (${recordedCheckInTime})`,
        data: {
          recordId: record.id || 'existing',
          studentId: resolvedStudentId,
          studentName,
          admissionNo,
          date: record.date || targetDate || getLocalDateString(),
          status: record.status || status,
          source,
          remarks: params.remarks,
          alreadyMarked: true,
          firstCheckInTime: recordedCheckInTime,
        },
      };
    }

    void this.notifier?.notifyAttendanceRecorded({
      actorId: params.actorUserId,
      studentId: resolvedStudentId,
      status,
      date: String(record.date || targetDate || getLocalDateString()),
    });

    return {
      alreadyMarked: false,
      message: 'Attendance record updated successfully',
      data: {
        recordId: record.id,
        studentId: resolvedStudentId,
        studentName,
        admissionNo,
        date: record.date,
        status,
        source,
        remarks: params.remarks,
        alreadyMarked: false,
        firstCheckInTime: null,
      },
    };
  }

  async simulateBatch(classId: string, attendanceRatio = 0.9, date?: string) {
    if (process.env.NODE_ENV === 'production') {
      throw new ForbiddenError('Attendance simulation is disabled in production.');
    }
    const targetDate = date || getLocalDateString();
    const studentIds = await this.repository.getActiveStudentIdsInGroup(classId);
    const presentCount =
      studentIds.length === 0
        ? 0
        : Math.max(1, Math.round(studentIds.length * attendanceRatio));

    await this.repository.batchSimulateAttendance(studentIds, presentCount, targetDate);

    return {
      message: `Simulated attendance for ${studentIds.length} students (${presentCount} present, ${studentIds.length - presentCount} absent)`,
      data: { total: studentIds.length, present: presentCount },
    };
  }

  async exportClassCsv(classId: string): Promise<{ fileName: string; csvContent: string }> {
    const { className, roster } = await this.repository.getClassExportData(classId);

    const header =
      'Student Name,Email,Student QR Token,Days Present,Late Days,Absent Days,Excused Days,Eligible Days,Attendance %,Eligibility Status\n';
    const rows = (roster as AttendanceExportDbRow[])
      .map((r) => {
        const summary = buildRowAttendanceSummary(r);
        const eligibility =
          summary.eligibilityStatus === 'ELIGIBLE'
            ? 'ELIGIBLE'
            : summary.eligibilityStatus === 'NO_DATA'
              ? 'NO DATA'
              : 'AT-RISK (<80%)';
        const studentName = escapeCsvCell(`${r.first_name} ${r.last_name}`.trim());
        const email = escapeCsvCell(String(r.email || '').trim());
        const qrToken = escapeCsvCell(String(r.qr_token || '').trim());
        return `${studentName},${email},${qrToken},${summary.presentDays},${summary.lateDays},${summary.absentDays},${summary.excusedDays},${summary.eligibleDays},${summary.displayRate},${eligibility}`;
      })
      .join('\n');

    const safeBase = className.replace(/[^a-zA-Z0-9_-]+/g, '_').replace(/^_+|_+$/g, '') || 'Class';
    return {
      fileName: `${safeBase}_Attendance.csv`,
      csvContent: header + rows,
    };
  }
}
