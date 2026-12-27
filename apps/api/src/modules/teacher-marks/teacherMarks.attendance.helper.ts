import { computeAttendanceSummary, formatStudentCode } from '@lpf/shared';

export interface TeacherAttendanceRosterRow {
  student_id: string;
  first_name?: string | null;
  last_name?: string | null;
  email: string;
  present_days?: number | string | null;
  absent_days?: number | string | null;
  excused_days?: number | string | null;
  late_days?: number | string | null;
  last_date?: string | null;
}

export interface TeacherAttendanceTermRow {
  id: string;
  name: string;
  start_date: string;
  end_date: string;
  is_current_session?: boolean;
}

export function buildTeacherAttendanceResponse(params: {
  roster: TeacherAttendanceRosterRow[];
  groups: unknown[];
  terms: TeacherAttendanceTermRow[];
  selectedGroup?: { id: string; name: string } | null;
  selectedTerm?: { id: string; name: string } | null;
  search?: string;
}) {
  let students = params.roster.map((row) => {
    const summary = computeAttendanceSummary({
      presentDays: Number(row.present_days) || 0,
      absentDays: Number(row.absent_days) || 0,
      excusedDays: Number(row.excused_days) || 0,
      lateDays: Number(row.late_days) || 0,
    });

    return {
      studentId: row.student_id,
      studentCode: formatStudentCode(row.student_id),
      fullName: `${row.first_name || ''} ${row.last_name || ''}`.trim(),
      email: row.email,
      presentDays: summary.presentDays,
      lateDays: summary.lateDays,
      effectivePresentDays: summary.effectivePresentDays,
      absentDays: summary.absentDays,
      excusedDays: summary.excusedDays,
      eligibleDays: summary.eligibleDays,
      totalDays: summary.totalRecordedDays,
      attendancePercentage: summary.percentage,
      displayRate: summary.displayRate,
      eligibilityStatus: summary.eligibilityStatus,
      isEligible: summary.isEligible,
      lastRecordedDate: row.last_date || null,
    };
  });

  if (params.search && params.search.trim()) {
    const q = params.search.trim().toLowerCase();
    students = students.filter(
      (s) =>
        s.fullName.toLowerCase().includes(q) ||
        s.studentCode.toLowerCase().includes(q) ||
        s.email.toLowerCase().includes(q)
    );
  }

  const withData = students.filter((s) => s.attendancePercentage !== null);
  const avgAttendance =
    withData.length > 0
      ? Math.round(
          (withData.reduce((acc, s) => acc + (s.attendancePercentage ?? 0), 0) / withData.length) *
            10
        ) / 10
      : null;

  return {
    groups: params.groups,
    terms: params.terms.map((t) => ({
      id: t.id,
      name: t.name,
      startDate: t.start_date,
      endDate: t.end_date,
      isCurrent: Boolean(t.is_current_session),
    })),
    selectedGroupId: params.selectedGroup?.id || '',
    selectedGroupName: params.selectedGroup?.name || '',
    selectedTermId: params.selectedTerm?.id || '',
    selectedTermName: params.selectedTerm?.name || 'Current Term',
    summary: {
      totalStudents: students.length,
      averageAttendancePercentage: avgAttendance,
      eligibleCount: students.filter((s) => s.eligibilityStatus === 'ELIGIBLE').length,
      below80Count: students.filter((s) => s.eligibilityStatus === 'AT_RISK').length,
      noDataCount: students.filter((s) => s.eligibilityStatus === 'NO_DATA').length,
    },
    students,
  };
}
