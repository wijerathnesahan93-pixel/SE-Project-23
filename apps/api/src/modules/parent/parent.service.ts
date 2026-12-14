import { getDiagnosticTier } from '@lpf/shared';
import {
  BadRequestError,
  ForbiddenError,
  NotFoundError,
} from '../../core/AppError';
import { studentAnalyticsService } from '../student-analytics/studentAnalytics.service';
import { ParentRepository, parentRepository } from './parent.repository';

const DAYS_OF_WEEK = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

/**
 * Business Logic Layer for Parent Portal endpoints.
 * Enforces strict Parent-Child ABAC ownership on every child-scoped operation.
 */
export class ParentService {
  constructor(private readonly repository: ParentRepository) {}

  private async assertParentChildAccess(parentId: string, studentId: string): Promise<void> {
    const isAuthorized = await this.repository.isParentLinkedToStudent(parentId, studentId);
    if (!isAuthorized) {
      throw new ForbiddenError('Access denied. Student is not linked to this parent account.');
    }
  }

  private computeAttendanceMetrics(attRow: any) {
    const row = attRow || { total_held: 0, present_count: 0, excused_count: 0, unexcused_count: 0 };
    const totalHeld = Number(row.total_held) || 0;
    const presentCount = Number(row.present_count) || 0;
    const excusedCount = Number(row.excused_count) || 0;
    const unexcusedCount = Number(row.unexcused_count) || 0;
    const totalAbsent = excusedCount + unexcusedCount;

    const effectiveAttended = presentCount + excusedCount;
    const attendancePercentage =
      totalHeld > 0 ? Math.round((effectiveAttended / totalHeld) * 1000) / 10 : 100.0;
    const isEligible = attendancePercentage >= 80.0;
    const cutoffRequired = Math.ceil(totalHeld * 0.8);
    const daysDifference = effectiveAttended - cutoffRequired;

    return {
      totalHeld,
      presentCount,
      totalAbsent,
      excusedCount,
      unexcusedCount,
      attendancePercentage,
      isEligible,
      cutoffRequired,
      daysDifference,
    };
  }

  private formatAttendanceLogs(rows: any[], defaultAbsentLocation: string) {
    return rows.map((row: any) => {
      const isExcused =
        row.status === 'ABSENT' &&
        (String(row.remarks).toLowerCase().includes('excuse') ||
          String(row.remarks).toLowerCase().includes('medical'));
      const statusLabel = row.status === 'PRESENT' ? 'Present' : isExcused ? 'Excused' : 'Absent';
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
          row.status === 'PRESENT'
            ? row.recorded_at
              ? new Date(row.recorded_at).toLocaleTimeString('en-US', {
                  hour: '2-digit',
                  minute: '2-digit',
                })
              : 'Recorded'
            : '--:--',
        terminalLocation:
          row.remarks ||
          (row.status === 'PRESENT' ? 'Main Gate Turnstile 01' : defaultAbsentLocation),
        status: statusLabel,
        verificationMethod,
      };
    });
  }

  async getLinkedChildren(parentId: string) {
    const rows = await this.repository.findLinkedChildren(parentId);
    const children = rows.map((row: any) => ({
      id: row.id,
      firstName: row.first_name,
      lastName: row.last_name,
      fullName: `${row.first_name || ''} ${row.last_name || ''}`.trim(),
      email: row.email,
      studentCode: `LPF-ST-${String(row.id).slice(-4).toUpperCase()}`,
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
    const childProfile = {
      id: sUser.id,
      firstName: sUser.first_name,
      lastName: sUser.last_name,
      fullName: `${sUser.first_name || ''} ${sUser.last_name || ''}`.trim(),
      email: sUser.email,
      studentCode: `LPF-ST-${String(sUser.id).slice(-4).toUpperCase()}`,
      className: sUser.class_name,
      levelName: sUser.level_name,
      cambridgeStage: sUser.cambridge_stage,
      rfidCardUid: sUser.rfid_card_uid || 'NOT_MAPPED',
      isActive: !!sUser.is_active,
    };

    const m = this.computeAttendanceMetrics(data.attendanceStats);
    const attendanceSummary = {
      totalHeld: m.totalHeld,
      presentCount: m.presentCount,
      totalAbsent: m.totalAbsent,
      excusedCount: m.excusedCount,
      unexcusedCount: m.unexcusedCount,
      percentage: m.attendancePercentage,
      isEligible: m.isEligible,
      targetCutoff: 80.0,
      daysAboveOrBelowCutoff: m.daysDifference,
      policyStatus: m.isEligible ? 'ELIGIBLE (Cleared)' : 'AT RISK (< 80%)',
      policyExplanation: `Students must maintain a minimum 80% attendance rate (${m.cutoffRequired} of ${m.totalHeld} days) to qualify for physical Cambridge term examinations.`,
    };

    const recentAttendance = this.formatAttendanceLogs(
      data.recentAttendance,
      'Medical Absence Registered'
    );

    const recentAssignments = data.recentAssignments.map((row: any) => {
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

    data.topicSummary.forEach((r: any) => {
      const pct = Number(r.avg_percentage) || 0;
      if (pct < 50) weakTopicsCount++;
      else if (pct >= 75) veryGoodTopicsCount++;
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

    const subjects = rows.map((row: any, idx: number) => {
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

    const coursework = data.coursework.map((row: any) => {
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

    const physicalExams = data.examMarks.map((row: any) => ({
      id: row.id,
      subjectName: row.subject_name,
      termName: row.term_name,
      awardedMark: Number(row.awarded_mark),
      maxMark: Number(row.max_mark),
      percentage: Number(row.percentage),
      scoreFormatted: `${Number(row.awarded_mark).toFixed(1)} / ${Number(row.max_mark).toFixed(0)} (${Number(row.percentage).toFixed(1)}%)`,
      recordedBy: row.recorded_by_name,
      recordedAt: row.created_at,
      status: 'Released Formal Examination Mark',
    }));

    const topicDiagnostics = data.topicBreakdown.map((r: any) => {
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
        presentDays: m.presentCount,
        totalAbsences: m.totalAbsent,
        excusedAbsences: m.excusedCount,
        unexcusedAbsences: m.unexcusedCount,
        attendancePercentage: m.attendancePercentage,
        isEligible: m.isEligible,
        eligibilityStatus: m.isEligible ? 'ELIGIBLE (Cleared)' : 'UNQUALIFIED (< 80%)',
        daysAboveCutoff: m.daysDifference,
        policyCutoff: 80,
        policyRuleNotice: `Attendance Policy Rule: Students must maintain minimum 80% attendance (${m.cutoffRequired} of ${m.totalHeld} days) to qualify for physical Cambridge term examinations.`,
      },
      dailyLogs,
    };
  }

  async getChildReports(parentId: string, studentId: string) {
    await this.assertParentChildAccess(parentId, studentId);

    const data = await this.repository.fetchChildReportsData(studentId);
    const stu = data.student;
    const studentInfo = {
      id: stu.id,
      fullName: `${stu.first_name || ''} ${stu.last_name || ''}`.trim(),
      registrationNumber: `LPF-ST-${String(stu.id).slice(-4).toUpperCase()}`,
      className: stu.class_name,
      levelName: stu.level_name,
    };

    const reports: any[] = data.reports.map((row: any) => {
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

    return { student: studentInfo, reports };
  }

  async downloadChildReportPdf(parentId: string, studentId: string, reportId: string) {
    await this.assertParentChildAccess(parentId, studentId);
    const row = await this.repository.findReleasedReportById(studentId, reportId);
    if (!row) {
      throw new NotFoundError('Released term academic report not found.');
    }
    return studentAnalyticsService.generateReportPdf(studentId, row.academic_term_id);
  }

  async getNotifications(parentId: string) {
    const rows = await this.repository.findNotifications(parentId);
    const notifications = rows.map((row: any) => ({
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

export const parentService = new ParentService(parentRepository);
