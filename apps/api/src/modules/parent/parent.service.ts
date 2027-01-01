import {
  computeAttendanceSummary,
  formatStudentCode,
  getDiagnosticTier,
  PERFORMANCE_THRESHOLDS,
} from '@lpf/shared';
import {
  BadRequestError,
  ForbiddenError,
  NotFoundError,
} from '../../core/AppError';
import { StudentReportGeneratorPort } from '../../core/ports';
import { ParentRepository } from './parent.repository';

interface ParentCambridgeResultRow {
  id: string;
  series_id: string;
  series_name: string;
  series_code: string;
  option_id: string;
  option_code: string;
  option_title: string;
  qualification_type: string;
  tier?: string | null;
  max_grade_cap?: string | null;
  subject_id: string;
  subject_name: string;
  syllabus_code: string;
  awarded_grade: string;
  total_weighted_mark: number | string | null;
  pum_score: number | string | null;
  is_ungraded?: boolean;
  fallback_as_awarded?: boolean;
  released_at?: string | null;
}

interface ParentAttendanceAggRow {
  total_held?: number | string | null;
  present_count?: number | string | null;
  late_count?: number | string | null;
  excused_count?: number | string | null;
  unexcused_count?: number | string | null;
}

interface ParentAttendanceLogRow {
  id: string;
  date: string;
  status: string;
  source?: string | null;
  remarks?: string | null;
  recorded_at?: string | null;
}

interface LinkedChildDbRow {
  id: string;
  first_name?: string | null;
  last_name?: string | null;
  email: string;
  academic_group_id?: string | null;
  class_name?: string | null;
  level_name?: string | null;
  cambridge_stage?: string | null;
  rfid_card_uid?: string | null;
  is_active?: boolean;
  enrolled_subjects_count?: number | string | null;
}

interface RecentAssignmentDbRow {
  submission_id: string;
  assignment_id: string;
  assignment_title: string;
  subject_name: string;
  topic_name?: string | null;
  assignment_type: string;
  final_score?: number | string | null;
  max_mark?: number | string | null;
  final_percentage?: number | string | null;
  final_feedback?: string | null;
  teacher_name?: string | null;
  graded_at?: string | null;
}

interface ChildSubjectDbRow {
  id: string;
  name: string;
  code?: string | null;
  instructor_name?: string | null;
  faculty_id?: string | null;
  instructor_email?: string | null;
  recent_topic?: string | null;
  last_score?: number | string | null;
  topic_avg_percentage?: number | string | null;
  assessments_count?: number | string | null;
}

interface ChildProgressCourseworkRow {
  submission_id: string;
  assignment_id: string;
  title: string;
  subject_id: string;
  subject_name: string;
  topic_name?: string | null;
  assignment_type: string;
  max_mark: number | string;
  deadline?: string | null;
  status: string;
  final_percentage: number | string | null;
  final_score: number | string | null;
  final_feedback?: string | null;
  teacher_name?: string | null;
  faculty_id?: string | null;
  graded_at?: string | null;
  submitted_at?: string | null;
}

interface ChildPhysicalExamDbRow {
  id: string;
  subject_name: string;
  term_name: string;
  awarded_mark: number | string;
  max_mark: number | string;
  percentage: number | string;
  awarded_grade_snapshot?: string | null;
  is_locked?: boolean;
  recorded_by_name?: string | null;
  created_at?: string | null;
}

interface ChildTopicDiagnosticDbRow {
  topic_id: string;
  topic_name: string;
  subject_name: string;
  avg_percentage?: number | string | null;
  assessments_count?: number | string | null;
}

interface ParentTermReportDbRow {
  id: string;
  term_name: string;
  status: string;
  released_at?: string | null;
  pdf_file_url?: string | null;
  report_data_json?: {
    title?: string;
    issueDate?: string;
    serialNumber?: string;
    fileSize?: string;
    attendancePercentage?: number | null;
    overallGrade?: string | null;
    overallPercentage?: number | null;
    standing?: string | null;
    subjects?: unknown[];
  } | null;
}

interface ParentNotificationDbRow {
  id: string;
  title: string;
  message: string;
  type: string;
  link_url?: string | null;
  is_read?: boolean;
  created_at: string;
}

const DAYS_OF_WEEK = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

/**
 * Business Logic Layer for Parent Portal endpoints.
 * Enforces strict Parent-Child ABAC ownership on every child-scoped operation.
 */
export class ParentService {
  constructor(
    private readonly repository: ParentRepository,
    private readonly reportGenerator?: StudentReportGeneratorPort
  ) {}

  private async assertParentChildAccess(parentId: string, studentId: string): Promise<void> {
    const isAuthorized = await this.repository.isParentLinkedToStudent(parentId, studentId);
    if (!isAuthorized) {
      throw new ForbiddenError('Access denied. Student is not linked to this parent account.');
    }
  }

  private formatCambridgeResults(rows: ParentCambridgeResultRow[] = []) {
    return rows.map((r) => ({
      id: r.id,
      seriesId: r.series_id,
      seriesName: r.series_name,
      seriesCode: r.series_code,
      optionId: r.option_id,
      optionCode: r.option_code,
      optionTitle: r.option_title,
      qualificationType: r.qualification_type,
      tier: r.tier,
      maxGradeCap: r.max_grade_cap,
      subjectId: r.subject_id,
      subjectName: r.subject_name,
      syllabusCode: r.syllabus_code,
      awardedGrade: r.awarded_grade,
      totalWeightedMark: r.total_weighted_mark !== null ? Number(r.total_weighted_mark) : null,
      pumScore: r.pum_score !== null ? Number(r.pum_score) : null,
      isUngraded: Boolean(r.is_ungraded),
      fallbackAsAwarded: Boolean(r.fallback_as_awarded),
      releasedAt: r.released_at,
    }));
  }

  private computeAttendanceMetrics(attRow: ParentAttendanceAggRow | null | undefined) {
    const row = attRow || {
      total_held: 0,
      present_count: 0,
      late_count: 0,
      excused_count: 0,
      unexcused_count: 0,
    };
    const summary = computeAttendanceSummary({
      presentDays: Number(row.present_count) || 0,
      absentDays: Number(row.unexcused_count) || 0,
      excusedDays: Number(row.excused_count) || 0,
      lateDays: Number(row.late_count) || 0,
    });

    return {
      totalHeld: summary.totalRecordedDays,
      eligibleDays: summary.eligibleDays,
      presentCount: summary.presentDays,
      lateCount: summary.lateDays,
      effectivePresentCount: summary.effectivePresentDays,
      totalAbsent: summary.excusedDays + summary.absentDays,
      excusedCount: summary.excusedDays,
      unexcusedCount: summary.absentDays,
      attendancePercentage: summary.percentage,
      displayRate: summary.displayRate,
      eligibilityTier: summary.eligibilityStatus,
      isEligible: summary.isEligible,
      cutoffRequired: summary.cutoffRequired,
      daysDifference: summary.daysAboveOrBelowCutoff,
    };
  }

  private formatAttendanceLogs(rows: ParentAttendanceLogRow[], defaultAbsentLocation: string) {
    return rows.map((row) => {
      const isExcused =
        row.status === 'EXCUSED' ||
        (row.status === 'ABSENT' &&
          (String(row.remarks).toLowerCase().includes('excuse') ||
            String(row.remarks).toLowerCase().includes('medical')));
      const statusLabel =
        row.status === 'PRESENT'
          ? 'Present'
          : row.status === 'LATE'
            ? 'Late'
            : isExcused
              ? 'Excused'
              : 'Absent';
      const verificationMethod = isExcused
        ? 'Doctor Note'
        : row.source === 'COMMERCIAL_RFID'
          ? 'Card Tap'
          : 'Digital QR';

      const d = new Date(row.date);
      const dateFormatted = `${DAYS_OF_WEEK[d.getDay()]}, ${d.getDate()} ${MONTHS[d.getMonth()]} ${d.getFullYear()}`;

      return {
        id: row.id,
        date: row.date,
        dateFormatted,
        session: 'Regular Morning Session',
        checkInTime:
          row.status === 'PRESENT' || row.status === 'LATE'
            ? row.recorded_at
              ? new Date(row.recorded_at).toLocaleTimeString('en-US', {
                  hour: '2-digit',
                  minute: '2-digit',
                })
              : 'Recorded'
            : '--:--',
        terminalLocation:
          row.remarks ||
          (row.status === 'PRESENT'
            ? 'Main Gate Turnstile 01'
            : row.status === 'LATE'
              ? 'Late Arrival Check-in'
              : defaultAbsentLocation),
        status: statusLabel,
        verificationMethod,
      };
    });
  }

  async getLinkedChildren(parentId: string) {
    const rows = (await this.repository.findLinkedChildren(parentId)) as LinkedChildDbRow[];
    const children = rows.map((row) => ({
      id: row.id,
      firstName: row.first_name,
      lastName: row.last_name,
      fullName: `${row.first_name || ''} ${row.last_name || ''}`.trim(),
      email: row.email,
      studentCode: formatStudentCode(row.id),
      academicGroupId: row.academic_group_id,
      className: row.class_name,
      levelName: row.level_name,
      cambridgeStage: row.cambridge_stage,
      rfidCardUid: row.rfid_card_uid || 'UNMAPPED',
      isActive: !!row.is_active,
      enrolledSubjectsCount: Number(row.enrolled_subjects_count) || 0,
    }));

    return { total: children.length, children };
  }

  async getChildDashboard(parentId: string, studentId: string) {
    await this.assertParentChildAccess(parentId, studentId);

    const data = await this.repository.fetchChildDashboardData(studentId);
    const sUser = data.student;
    if (!sUser) {
      throw new NotFoundError('Student profile not found.');
    }
    const childProfile = {
      id: sUser.id,
      firstName: sUser.first_name,
      lastName: sUser.last_name,
      fullName: `${sUser.first_name || ''} ${sUser.last_name || ''}`.trim(),
      email: sUser.email,
      studentCode: formatStudentCode(sUser.id),
      className: sUser.class_name,
      levelName: sUser.level_name,
      cambridgeStage: sUser.cambridge_stage,
      rfidCardUid: sUser.rfid_card_uid || 'NOT_MAPPED',
      isActive: !!sUser.is_active,
    };

    const m = this.computeAttendanceMetrics(data.attendanceStats);
    const attendanceSummary = {
      totalHeld: m.totalHeld,
      eligibleDays: m.eligibleDays,
      presentCount: m.presentCount,
      lateCount: m.lateCount,
      totalAbsent: m.totalAbsent,
      excusedCount: m.excusedCount,
      unexcusedCount: m.unexcusedCount,
      percentage: m.attendancePercentage,
      displayRate: m.displayRate,
      isEligible: m.isEligible,
      targetCutoff: 80.0,
      daysAboveOrBelowCutoff: m.daysDifference,
      policyStatus:
        m.eligibilityTier === 'NO_DATA'
          ? 'NO DATA'
          : m.isEligible
            ? 'ELIGIBLE (Cleared)'
            : 'AT RISK (< 80%)',
      policyExplanation:
        m.eligibilityTier === 'NO_DATA'
          ? 'No attendance sessions have been recorded yet. Minimum 80% attendance is tracked once sessions begin.'
          : `Students must maintain a minimum 80% attendance rate (${m.cutoffRequired} of ${m.eligibleDays} eligible days) to qualify for physical Cambridge term examinations.`,
    };

    const recentAttendance = this.formatAttendanceLogs(
      data.recentAttendance,
      'Medical Absence Registered'
    );

    const recentAssignments = (data.recentAssignments as RecentAssignmentDbRow[]).map((row) => {
      const pct = Number(row.final_percentage) || 0;
      const tierInfo = getDiagnosticTier(pct);

      return {
        id: row.submission_id,
        assignmentId: row.assignment_id,
        title: row.assignment_title,
        subjectName: row.subject_name,
        topicName: row.topic_name || 'Curriculum Module',
        assignmentType: row.assignment_type,
        scoreText: `${Number(row.final_score).toFixed(0)} / ${Number(row.max_mark).toFixed(0)} (${pct.toFixed(1)}%)`,
        percentage: pct,
        status: row.assignment_type === 'ESSAY' ? 'Teacher Graded' : 'Completed',
        diagnosticTier: tierInfo.label,
        tierCategory: tierInfo.tier,
        teacherFeedback:
          row.final_feedback ||
          'Assessment marked and validated according to Cambridge grading schema.',
        teacherName: row.teacher_name,
        gradedAt: row.graded_at,
      };
    });

    let weakTopicsCount = 0;
    let goodTopicsCount = 0;
    let veryGoodTopicsCount = 0;

    (data.topicSummary as Array<{ avg_percentage?: number | string | null }>).forEach((r) => {
      const pct = Number(r.avg_percentage) || 0;
      if (pct < PERFORMANCE_THRESHOLDS.GOOD_MIN) weakTopicsCount++;
      else if (pct >= PERFORMANCE_THRESHOLDS.VERY_GOOD_MIN) veryGoodTopicsCount++;
      else goodTopicsCount++;
    });

    const latestReport = data.latestReport
      ? {
          id: data.latestReport.id,
          termName: data.latestReport.term_name,
          status:
            data.latestReport.status === 'RELEASED' ? 'Certified Official' : 'In Progress',
          releasedAt: data.latestReport.released_at,
        }
      : null;

    return {
      child: childProfile,
      attendance: attendanceSummary,
      recentAttendance,
      recentAssignments,
      academicHealth: {
        weakTopicsCount,
        goodTopicsCount,
        veryGoodTopicsCount,
        latestReport,
      },
    };
  }

  async getChildSubjects(parentId: string, studentId: string) {
    await this.assertParentChildAccess(parentId, studentId);

    const rows = await this.repository.findChildSubjects(studentId);
    const accentColors = ['#7655C9', '#10B981', '#EF4444', '#3B82F6', '#F59E0B'];

    const subjects = (rows as ChildSubjectDbRow[]).map((row, idx: number) => {
      const lastScorePct = row.last_score !== null ? Number(row.last_score) : 0;
      const topicAvgPct = row.topic_avg_percentage !== null ? Number(row.topic_avg_percentage) : 0;
      const topicTierInfo = getDiagnosticTier(topicAvgPct);

      const nameParts = row.name.split(' ');
      const initials =
        nameParts.length >= 2
          ? `${nameParts[0][0]}${nameParts[1][0]}`.toUpperCase()
          : row.name.slice(0, 2).toUpperCase();

      return {
        id: row.id,
        name: row.name,
        code: row.code || `CAIE-${row.id.slice(-4).toUpperCase()}`,
        codeBadge: initials,
        accentColor: accentColors[idx % accentColors.length],
        instructorName: row.instructor_name,
        facultyId: row.faculty_id,
        instructorEmail: row.instructor_email,
        recentTopic: row.recent_topic || 'No graded topic yet',
        lastScore: lastScorePct,
        lastScoreText: `${lastScorePct.toFixed(1)}%`,
        topicPerformance: {
          percentage: topicAvgPct,
          tier: topicTierInfo.tier,
          tierLabel: `${topicTierInfo.tier} (${topicAvgPct}%)`,
          color: topicTierInfo.color,
        },
        assessmentsCount: Number(row.assessments_count) || 0,
      };
    });

    return { total: subjects.length, subjects };
  }

  async getChildProgress(
    parentId: string,
    studentId: string,
    filters: { subjectId?: string; type?: string }
  ) {
    await this.assertParentChildAccess(parentId, studentId);

    const data = await this.repository.fetchChildProgressData(
      studentId,
      filters.subjectId,
      filters.type
    );

    const coursework = (data.coursework as ChildProgressCourseworkRow[]).map((row) => {
      const isGraded = row.status === 'GRADED' && row.final_percentage !== null;
      const pct = isGraded ? Number(row.final_percentage) || 0 : null;
      const tierInfo = pct !== null ? getDiagnosticTier(pct) : null;
      const awarded = isGraded && row.final_score !== null ? Number(row.final_score) : null;

      return {
        id: row.submission_id,
        assignmentId: row.assignment_id,
        title: row.title,
        subjectId: row.subject_id,
        subjectName: row.subject_name,
        topicName: row.topic_name || 'Curriculum Syllabus Unit',
        assignmentType: row.assignment_type,
        maxMark: Number(row.max_mark),
        deadline: row.deadline || null,
        awardedScore: awarded,
        percentage: pct,
        scoreFormatted:
          awarded !== null ? `${awarded.toFixed(0)} / ${Number(row.max_mark).toFixed(0)}` : 'Pending',
        percentageFormatted: pct !== null ? `${pct.toFixed(1)}%` : row.status,
        diagnosticTier: tierInfo ? tierInfo.label : row.status,
        tierCategory: tierInfo ? tierInfo.tier : 'Pending',
        teacherFeedback:
          row.final_feedback ||
          (isGraded
            ? 'Submission successfully assessed against Cambridge rubric.'
            : row.status === 'SUBMITTED'
              ? 'Submitted — awaiting teacher evaluation.'
              : row.status === 'OVERDUE'
                ? 'Submission deadline passed without submission.'
                : 'Assignment pending submission.'),
        teacherName: row.teacher_name,
        facultyId: row.faculty_id,
        gradedAt: row.graded_at,
        submittedAt: row.submitted_at,
        status: row.status,
      };
    });

    const physicalExams = (data.examMarks as ChildPhysicalExamDbRow[]).map((row) => ({
      id: row.id,
      subjectName: row.subject_name,
      termName: row.term_name,
      awardedMark: Number(row.awarded_mark),
      maxMark: Number(row.max_mark),
      percentage: Number(row.percentage),
      awardedGrade: row.awarded_grade_snapshot || null,
      isLocked: Boolean(row.is_locked),
      scoreFormatted: `${Number(row.awarded_mark).toFixed(1)} / ${Number(row.max_mark).toFixed(0)} (${Number(row.percentage).toFixed(1)}%)`,
      recordedBy: row.recorded_by_name,
      recordedAt: row.created_at,
      status: row.is_locked ? 'Verified Term Examination Mark' : 'Released Formal Examination Mark',
    }));

    const topicDiagnostics = (data.topicBreakdown as ChildTopicDiagnosticDbRow[]).map((r) => {
      const pct = Number(r.avg_percentage) || 0;
      const tierInfo = getDiagnosticTier(pct);
      return {
        topicId: r.topic_id,
        topicName: r.topic_name,
        subjectName: r.subject_name,
        percentage: pct,
        diagnosticTier: tierInfo.tier,
        color: tierInfo.color,
        assessmentsCount: Number(r.assessments_count),
      };
    });

    return {
      filterOptions: {
        terms: data.terms,
        subjects: data.subjects,
      },
      coursework,
      physicalExams,
      topicDiagnostics,
      cambridgeQualificationResults: this.formatCambridgeResults(data.cambridgeResults),
    };
  }

  async getChildAttendance(parentId: string, studentId: string) {
    await this.assertParentChildAccess(parentId, studentId);

    const data = await this.repository.fetchChildAttendanceData(studentId);
    const m = this.computeAttendanceMetrics(data.stats);
    const dailyLogs = this.formatAttendanceLogs(data.logs, 'Medical Notice Registered');

    return {
      summary: {
        totalDaysHeld: m.totalHeld,
        eligibleDays: m.eligibleDays,
        presentDays: m.presentCount,
        lateDays: m.lateCount,
        totalAbsences: m.totalAbsent,
        excusedAbsences: m.excusedCount,
        unexcusedAbsences: m.unexcusedCount,
        attendancePercentage: m.attendancePercentage,
        displayRate: m.displayRate,
        isEligible: m.isEligible,
        eligibilityStatus:
          m.eligibilityTier === 'NO_DATA'
            ? 'NO_DATA'
            : m.isEligible
              ? 'ELIGIBLE (Cleared)'
              : 'UNQUALIFIED (< 80%)',
        daysAboveCutoff: m.daysDifference,
        policyCutoff: 80,
        policyRuleNotice:
          m.eligibilityTier === 'NO_DATA'
            ? 'Attendance Policy Rule: No recorded sessions yet. Minimum 80% attendance applies once eligible sessions are recorded (excused absences excluded).'
            : `Attendance Policy Rule: Students must maintain minimum 80% attendance (${m.cutoffRequired} of ${m.eligibleDays} eligible days; excused absences excluded) to qualify for physical Cambridge term examinations.`,
      },
      dailyLogs,
    };
  }

  async getChildReports(parentId: string, studentId: string) {
    await this.assertParentChildAccess(parentId, studentId);

    const data = await this.repository.fetchChildReportsData(studentId);
    const stu = data.student;
    if (!stu) {
      throw new NotFoundError('Linked student profile not found.', 'STUDENT_NOT_FOUND');
    }
    const studentInfo = {
      id: stu.id,
      fullName: `${stu.first_name || ''} ${stu.last_name || ''}`.trim(),
      registrationNumber: formatStudentCode(stu.id),
      className: stu.class_name,
      levelName: stu.level_name,
    };

    const reports = (data.reports as ParentTermReportDbRow[]).map((row) => {
      const reportData = row.report_data_json || {};
      const isReleased = row.status === 'RELEASED';

      return {
        id: row.id,
        title: reportData.title || `${row.term_name} — Academic Report`,
        termName: row.term_name,
        status: isReleased ? 'Certified Official' : 'In Progress',
        isCertified: isReleased,
        issueDate:
          reportData.issueDate ||
          (row.released_at
            ? new Date(row.released_at).toLocaleDateString('en-GB', {
                day: 'numeric',
                month: 'long',
                year: 'numeric',
              })
            : 'Pending Publication'),
        serialNumber:
          reportData.serialNumber ||
          `LPF-TR-${new Date().getFullYear()}-${String(row.id).slice(-4).toUpperCase()}`,
        pdfFileUrl: row.pdf_file_url || null,
        fileSize: reportData.fileSize || null,
        attendancePercentage:
          reportData.attendancePercentage !== undefined ? reportData.attendancePercentage : null,
        overallGrade: reportData.overallGrade || null,
        overallPercentage:
          reportData.overallPercentage !== undefined ? reportData.overallPercentage : null,
        standing: reportData.standing || null,
        subjects: Array.isArray(reportData.subjects) ? reportData.subjects : [],
      };
    });

    return {
      student: studentInfo,
      reports,
      cambridgeQualificationResults: this.formatCambridgeResults(data.cambridgeResults),
    };
  }

  async downloadChildReportPdf(parentId: string, studentId: string, reportId: string) {
    await this.assertParentChildAccess(parentId, studentId);
    const row = await this.repository.findReleasedReportById(studentId, reportId);
    if (!row) {
      throw new NotFoundError('Released term academic report not found.');
    }
    if (!this.reportGenerator) {
      throw new NotFoundError('Report generator service is not configured.');
    }
    return this.reportGenerator.generateReportPdf(studentId, row.academic_term_id);
  }

  async getNotifications(parentId: string) {
    const rows = await this.repository.findNotifications(parentId);
    const notifications = (rows as ParentNotificationDbRow[]).map((row) => ({
      id: row.id,
      title: row.title,
      message: row.message,
      type: row.type,
      linkUrl: row.link_url || '/parent/dashboard',
      isRead: !!row.is_read,
      createdAt: row.created_at,
    }));

    return {
      unreadCount: notifications.filter((n) => !n.isRead).length,
      notifications,
    };
  }

  async markNotificationsRead(
    parentId: string,
    payload: { notificationId?: string; markAll?: boolean }
  ) {
    if (payload.markAll) {
      await this.repository.markAllNotificationsRead(parentId);
      return { message: 'Notifications updated.' };
    }

    if (payload.notificationId) {
      const updated = await this.repository.markNotificationRead(parentId, payload.notificationId);
      if (!updated) {
        throw new NotFoundError('Notification not found.');
      }
      return { message: 'Notifications updated.' };
    }

    throw new BadRequestError('notificationId or markAll is required.', 'VALIDATION_ERROR');
  }
}
