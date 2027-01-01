import {
  computeAttendanceSummary,
  formatStudentCode,
  getDiagnosticTier,
} from '@lpf/shared';
import { BadRequestError, NotFoundError, UnauthorizedError } from '../../core/AppError';
import { DomainNotificationPort } from '../../core/ports';
import { generateTermAcademicReportPdf } from '../../services/pdfReport.service';
import { generateId } from '../../lib/id';
import { StudentAnalyticsRepository } from './studentAnalytics.repository';
import {
  getAttendanceEligibilityLabel,
  mapReleasedCambridgeResults,
  SUBJECT_COLORS,
  type EnrolledSubjectSummaryRow,
  type ReleasedCambridgeResultRow,
  type ReportSubjectBreakdownItem,
  type TermMetaRow,
  type TopicPerformanceRow,
  type UpcomingAssignmentRow,
} from './studentAnalytics.types';
import { buildSubjectProgressions, mapTopicEvidence } from './studentAnalytics.performance.helper';
import { compileAnnualReportSummary, compileDynamicTermReport } from './studentAnalytics.reports.helper';

/**
 * Business Logic Layer for Student Dashboard, Subjects, Attendance, Reports & Performance.
 */
export class StudentAnalyticsService {
  constructor(
    private readonly repository: StudentAnalyticsRepository,
    private readonly notifier?: DomainNotificationPort
  ) {}

  async getAcademicYears(studentId: string) {
    const rows = await this.repository.findStudentAcademicYears(studentId);
    const years = rows.map((r: any) => ({
      academicYearId: r.academic_year_id,
      yearName: r.year_name,
      startDate: r.start_date,
      endDate: r.end_date,
      academicGroupId: r.academic_group_id,
      className: r.class_name || 'Assigned Class',
      levelName: r.level_name || null,
      status: r.enrollment_status || (r.enrollment_is_active ? 'ACTIVE' : 'COMPLETED'),
      isActive: Boolean(r.enrollment_is_active),
      isCurrent: Boolean(r.enrollment_is_active && r.year_is_active),
      enrolledAt: r.enrolled_at,
      leftAt: r.left_at,
    }));
    return { years };
  }

  async getDashboardOverview(studentId: string, academicYearId?: string) {
    const raw = await this.repository.fetchDashboardOverviewData(studentId, academicYearId);
    const userRow = raw.user;

    const studentProfile = {
      id: userRow?.id || studentId,
      firstName: userRow?.first_name || 'Student',
      lastName: userRow?.last_name || '',
      fullName: `${userRow?.first_name || 'Student'} ${userRow?.last_name || ''}`.trim(),
      email: userRow?.email || 'student@lpf.lk',
      initials: `${(userRow?.first_name || 'S')[0]}${(userRow?.last_name || 'T')[0]}`.toUpperCase(),
      studentCode: formatStudentCode(userRow?.id || studentId),
      academicGroup: userRow?.group_name || null,
      academicLevel: userRow?.level_name || null,
    };

    const attSummary = computeAttendanceSummary({
      presentDays: Number(raw.attendance?.present_count) || 0,
      absentDays: Number(raw.attendance?.absent_count) || 0,
      excusedDays: Number(raw.attendance?.excused_count) || 0,
      lateDays: Number(raw.attendance?.late_count) || 0,
    });

    const attendanceSummary = {
      totalDays: attSummary.totalRecordedDays,
      eligibleDays: attSummary.eligibleDays,
      presentDays: attSummary.effectivePresentDays,
      lateDays: attSummary.lateDays,
      absentDays: attSummary.absentDays,
      excusedDays: attSummary.excusedDays,
      turnoutRate: attSummary.percentage,
      displayRate: attSummary.displayRate,
      statusLabel: getAttendanceEligibilityLabel(
        attSummary.eligibilityStatus,
        attSummary.isEligible
      ),
      todayStatus: raw.attendance?.today_status || null,
    };

    const enrolledSubjects = (raw.subjects as EnrolledSubjectSummaryRow[]).map((s, idx: number) => ({
      id: s.id,
      name: s.name,
      code: s.code,
      coverImageUrl: s.cover_image_url || null,
      teacherName: s.teacher_name || 'Unassigned',
      topicsCount: parseInt(s.topics_count, 10) || 0,
      completedTopicsCount: 0,
      progressPercentage: 0,
      color: SUBJECT_COLORS[idx % SUBJECT_COLORS.length],
    }));

    const upcomingAssignments = (raw.upcomingAssignments as UpcomingAssignmentRow[]).map((a) => {
      const deadlineDate = new Date(a.deadline);
      const isTomorrow = Math.abs(deadlineDate.getTime() - Date.now()) < 86400000;
      const formatted = isTomorrow
        ? `Due Tomorrow, ${deadlineDate.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}`
        : `Due ${deadlineDate.toLocaleDateString('en-GB', { day: 'numeric', month: 'short' })}, ${deadlineDate.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}`;

      return {
        id: a.id,
        title: a.title,
        assignmentType: a.assignment_type,
        subjectName: a.subject_name,
        topicName: a.topic_name || 'General Syllabus',
        deadline: a.deadline,
        deadlineFormatted: formatted,
        status: a.submission_id ? 'In Progress' : 'Pending',
        maxMark: parseFloat(a.max_mark || '') || 100,
        actionUrl:
          a.assignment_type === 'MCQ'
            ? `/student/assignments/${a.id}/mcq`
            : `/student/assignments`,
      };
    });

    const topicPerformance = (raw.topicPerformance as TopicPerformanceRow[]).map((p) => {
      const pct = Number(p.avg_percentage) || 0;
      const tierInfo = getDiagnosticTier(pct);
      return {
        topicId: p.topic_id,
        topicName: p.topic_name,
        subjectName: p.subject_name,
        percentage: pct,
        diagnosticTier: tierInfo.tier,
        tierColor: tierInfo.color,
      };
    });

    return {
      studentProfile,
      attendanceSummary,
      enrolledSubjects,
      upcomingAssignments,
      topicPerformance,
    };
  }

  async getEnrolledSubjects(studentId: string, academicYearId?: string) {
    const rows = (await this.repository.findEnrolledSubjects(
      studentId,
      academicYearId
    )) as EnrolledSubjectSummaryRow[];
    const subjects = rows.map((s, idx: number) => ({
      id: s.id,
      name: s.name,
      code: s.code,
      coverImageUrl: s.cover_image_url || null,
      description: s.description || 'Core syllabus and coursework materials.',
      teacherName: s.teacher_name || 'Unassigned',
      teacherEmail: s.teacher_email || '',
      topicsCount: parseInt(s.topics_count, 10) || 0,
      color: SUBJECT_COLORS[idx % SUBJECT_COLORS.length],
    }));

    return { subjects };
  }

  async getAttendance(
    studentId: string,
    year: number,
    month: number,
    termId?: string,
    academicYearId?: string
  ) {
    const raw = await this.repository.fetchAttendanceData(
      studentId,
      year,
      month,
      termId,
      academicYearId
    );
    const summary = raw.summary || {
      present_count: 0,
      late_count: 0,
      excused_count: 0,
      unexcused_count: 0,
      absent_count: 0,
      total_records: 0,
    };
    const computed = computeAttendanceSummary({
      presentDays: Number(summary.present_count) || 0,
      absentDays: Number(summary.absent_count ?? summary.unexcused_count) || 0,
      excusedDays: Number(summary.excused_count) || 0,
      lateDays: Number(summary.late_count) || 0,
    });

    return {
      year,
      month,
      selectedTermId: raw.selectedTermId,
      terms: ((raw.terms || []) as TermMetaRow[]).map((t) => ({
        id: t.id,
        name: t.name,
        isCurrent: Boolean(t.is_current_session),
      })),
      records: raw.records,
      summary: {
        presentCount: computed.presentDays,
        lateCount: computed.lateDays,
        effectivePresentCount: computed.effectivePresentDays,
        absentCount: computed.absentDays,
        excusedCount: computed.excusedDays,
        unexcusedCount: computed.absentDays,
        eligibleDays: computed.eligibleDays,
        totalDays: computed.totalRecordedDays,
        attendanceRate: computed.percentage,
        displayRate: computed.displayRate,
        eligibilityStatus: computed.eligibilityStatus,
        statusLabel: getAttendanceEligibilityLabel(
          computed.eligibilityStatus,
          computed.isEligible
        ),
      },
      studentBadge: raw.studentBadge,
    };
  }

  async getReports(studentId: string, requestedTermId?: string, academicYearId?: string) {
    if (!studentId) {
      throw new UnauthorizedError();
    }

    const { stUser: rawUser, terms } = await this.repository.fetchStudentProfileAndTerms(
      studentId,
      academicYearId
    );
    const stUser = rawUser || {
      id: studentId,
      first_name: 'Student',
      last_name: '',
      email: 'student@lpf.lk',
      group_id: '',
      class_name: 'Year 12-A (AL)',
      cambridge_stage: 'ADVANCED',
      level_name: 'Cambridge Advanced / Sixth Form',
    };

    const studentInfo = {
      id: stUser.id,
      fullName: `${stUser.first_name || 'Student'} ${stUser.last_name || ''}`.trim(),
      studentCode: formatStudentCode(stUser.id),
      email: stUser.email,
      className: stUser.class_name,
      levelName: stUser.level_name,
      cambridgeStage: stUser.cambridge_stage,
    };

    const availableTerms = (terms as TermMetaRow[]).map((t) => ({
      id: t.id,
      name: t.name,
      cycleCode: t.cycle_code || 'Term Session',
      startDate: t.start_date,
      endDate: t.end_date,
      isCurrent: !!t.is_current_session,
      status:
        t.status === 'in-progress' || t.status === 'active'
          ? 'PUBLISHED'
          : (t.status || 'SCHEDULED').toUpperCase(),
    }));

    const selectedTerm =
      availableTerms.find((t) => t.id === requestedTermId) ||
      availableTerms.find((t) => t.isCurrent) ||
      availableTerms[0] ||
      null;

    const cambridgeResultsRaw = (await this.repository.fetchReleasedCambridgeResults(
      studentId
    )) as ReleasedCambridgeResultRow[];
    const cambridgeQualificationResults = mapReleasedCambridgeResults(cambridgeResultsRaw, {
      includeSnapshot: true,
    });

    if (selectedTerm) {
      const savedReport = await this.repository.findSavedTermReport(studentId, selectedTerm.id);
      if (savedReport && savedReport.report_data_json) {
        return {
          ...savedReport.report_data_json,
          student: studentInfo,
          terms: availableTerms,
          selectedTerm,
          cambridgeQualificationResults,
          isOfficialLocked: true,
        };
      }
    }

    const inputs = await this.repository.fetchDynamicReportInputs(
      studentId,
      stUser.group_id || null,
      selectedTerm?.id || null
    );

    return compileDynamicTermReport({
      studentId,
      studentInfo,
      availableTerms,
      selectedTerm,
      inputs,
      cambridgeQualificationResults,
    });
  }

  async generateReportPdf(
    studentId: string,
    requestedTermId?: string,
    options?: { requireReleased?: boolean }
  ) {
    const report = await this.getReports(studentId, requestedTermId);
    if (options?.requireReleased && !report.isOfficialLocked) {
      throw new NotFoundError(
        'Official Term Academic Report has not been released for this term yet.',
        'REPORT_NOT_RELEASED'
      );
    }
    let inst = report.institute || { name: 'LPF Academy' };
    let presentDays = Number(report.summary?.presentDays) || 0;
    let lateDays = Number(report.summary?.lateDays) || 0;
    let absentDays = Number(report.summary?.absentDays) || 0;
    let excusedDays = Number(report.summary?.excusedDays) || 0;
    let totalDays = Number(report.summary?.totalAttendanceDays) || 0;
    let attPct: number | null =
      report.summary?.attendanceRate !== undefined ? report.summary.attendanceRate : null;
    let displayRate: string | undefined = report.summary?.attendanceDisplayRate;

    if (!report.isOfficialLocked && (!report.institute || report.summary?.presentDays === undefined)) {
      const inputs = await this.repository.fetchDynamicReportInputs(
        studentId,
        null,
        report.selectedTerm?.id || requestedTermId || null
      );
      inst = report.institute || inputs.institute || inst;
      const att = inputs.attendance || {
        present_count: 0,
        late_count: 0,
        absent_count: 0,
        excused_count: 0,
        total_records: 0,
      };
      const attComputed = computeAttendanceSummary({
        presentDays: Number(att.present_count) || 0,
        absentDays: Number(att.absent_count) || 0,
        excusedDays: Number(att.excused_count) || 0,
        lateDays: Number(att.late_count) || 0,
      });
      presentDays = attComputed.effectivePresentDays;
      lateDays = attComputed.lateDays;
      absentDays = attComputed.absentDays;
      excusedDays = attComputed.excusedDays;
      totalDays = attComputed.totalRecordedDays;
      attPct = attComputed.percentage;
      displayRate = attComputed.displayRate;
    }

    const pdfBuffer = generateTermAcademicReportPdf({
      institute: {
        name: inst.name || 'LPF Academy',
        address: inst.address || null,
        telephone: inst.telephone || null,
        email: inst.email || null,
        signatoryName: inst.signatory_name || null,
        signatoryTitle: inst.signatory_title || null,
      },
      student: {
        fullName: report.student.fullName,
        studentCode: report.student.studentCode,
        academicLevel: report.student.levelName || 'Cambridge Programme',
        academicGroup: report.student.className || 'Assigned Cohort',
      },
      term: {
        academicYearName: String(new Date().getFullYear()),
        termName: report.selectedTerm?.name || 'Academic Term',
        issueDate:
          report.summary?.issuedDate ||
          new Date().toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' }),
        serialNumber:
          report.summary?.verificationCode ||
          `LPF-TR-${String(report.student.studentCode || 'VER').slice(-6)}`,
      },
      subjects: ((report.subjects || []) as ReportSubjectBreakdownItem[]).map((s) => ({
        name: s.name || 'Subject',
        code: s.code || '-',
        courseworkMark: s.courseworkMark ?? s.mark ?? null,
        examMark: s.examMark ?? null,
        compositeTotal: s.compositeTotal ?? s.mark ?? null,
        grade: s.grade || '-',
      })),
      overallAverage:
        report.summary?.overallAverage !== undefined && report.summary?.overallAverage !== null
          ? Number(report.summary.overallAverage)
          : report.overallPercentage !== undefined && report.overallPercentage !== null
            ? Number(report.overallPercentage)
            : null,
      overallGrade: String(report.summary?.overallGrade ?? report.overallGrade ?? 'PENDING'),
      standing: String(report.summary?.standing ?? report.standing ?? 'Recorded'),
      attendance: {
        presentDays,
        lateDays,
        absentDays,
        excusedDays,
        totalDays,
        percentage: attPct,
        displayRate,
      },
    });

    const cleanStudent = report.student.studentCode.replace(/[^a-zA-Z0-9_-]/g, '_');
    const cleanTerm = String(report.selectedTerm?.name || 'Term_Report')
      .replace(/[^a-zA-Z0-9_-]/g, '_')
      .slice(0, 32);

    return {
      buffer: pdfBuffer,
      fileName: `${cleanStudent}_${cleanTerm}_Official_Report.pdf`,
    };
  }

  async releaseTermReports(params: {
    academicTermId: string;
    academicGroupId?: string;
    status?: 'GENERATED' | 'RELEASED';
    adminId: string;
  }) {
    if (!params.academicTermId) {
      throw new BadRequestError('academicTermId is required.', 'VALIDATION_ERROR');
    }
    const targetStatus = params.status === 'GENERATED' ? 'GENERATED' : 'RELEASED';
    const students = await this.repository.findStudentsForTermRelease(params.academicGroupId);
    const releasedStudentIds: string[] = [];

    const compiledReports: Array<{
      id: string;
      studentId: string;
      academicYearId: string;
      academicGroupId: string;
      reportDataJson: Record<string, any>;
    }> = [];

    for (const row of students) {
      const compiled = await this.getReports(row.student_id, params.academicTermId);
      const reportDataJson = {
        title: `${compiled.selectedTerm?.name || 'Term'} — Official Academic Report`,
        issueDate: compiled.summary?.issuedDate,
        serialNumber: compiled.summary?.verificationCode,
        attendancePercentage: compiled.summary?.attendanceRate ?? null,
        attendanceDisplayRate: compiled.summary?.attendanceDisplayRate ?? 'No Data',
        overallGrade: compiled.summary?.overallGrade ?? 'PENDING',
        overallPercentage: compiled.summary?.overallAverage ?? null,
        standing: compiled.summary?.standing ?? '',
        institute: compiled.institute || { name: 'LPF Academy' },
        summary: compiled.summary,
        subjects: ((compiled.subjects || []) as ReportSubjectBreakdownItem[]).map((s) => ({
          id: s.id,
          name: s.name,
          code: s.code,
          teacherName: s.teacherName,
          credits: s.credits,
          courseworkMark: s.courseworkMark,
          examMark: s.examMark,
          examPending: s.examPending ?? (s.examMark === null || s.examMark === undefined),
          compositeTotal: s.compositeTotal,
          mark: s.compositeTotal,
          grade: s.grade,
          gradePoints: s.gradePoints,
          remarks: s.remarks,
        })),
      };

      compiledReports.push({
        id: generateId('tr'),
        studentId: row.student_id,
        academicYearId: row.academic_year_id,
        academicGroupId: row.academic_group_id,
        reportDataJson,
      });
      releasedStudentIds.push(row.student_id);
    }

    if (typeof this.repository.releaseTermReportsAtomically === 'function') {
      await this.repository.releaseTermReportsAtomically({
        academicTermId: params.academicTermId,
        status: targetStatus,
        reports: compiledReports,
      });
    } else {
      for (const r of compiledReports) {
        await this.repository.upsertTermReportRow({
          id: r.id,
          studentId: r.studentId,
          academicYearId: r.academicYearId,
          academicTermId: params.academicTermId,
          academicGroupId: r.academicGroupId,
          reportDataJson: r.reportDataJson,
          status: targetStatus,
        });
      }
      if (targetStatus === 'RELEASED' && releasedStudentIds.length > 0) {
        await this.repository.lockPhysicalMarksForTerm(releasedStudentIds, params.academicTermId);
      }
    }

    if (targetStatus === 'RELEASED' && releasedStudentIds.length > 0) {
      void this.notifier?.notifyTermReportsReleased({
        adminId: params.adminId,
        studentIds: releasedStudentIds,
        termId: params.academicTermId,
      });
    }

    return {
      academicTermId: params.academicTermId,
      status: targetStatus,
      processedCount: releasedStudentIds.length,
      studentIds: releasedStudentIds,
    };
  }

  async getPerformance(studentId: string, academicYearId?: string) {
    const raw = await this.repository.fetchPerformanceData(studentId, academicYearId);
    const topicEvidence = mapTopicEvidence(raw.topics as TopicPerformanceRow[]);
    const terms = raw.terms as TermMetaRow[];
    const activeTerm = terms.find((t) => t.is_current_session) || terms[0];

    const progressions = buildSubjectProgressions({
      subjects: raw.subjects as Array<{ id: string; name: string }>,
      terms,
      activeTerm,
      gradedSubmissions: raw.gradedSubmissions as never[],
      physicalMarks: raw.physicalMarks as never[],
    });

    const cambridgeResultsRaw = (await this.repository.fetchReleasedCambridgeResults(
      studentId
    )) as ReleasedCambridgeResultRow[];
    const cambridgeQualificationResults = mapReleasedCambridgeResults(cambridgeResultsRaw);

    return {
      topicEvidence,
      subjects: raw.subjects,
      progressions,
      terms: raw.terms,
      currentTerm: activeTerm || null,
      cambridgeQualificationResults,
    };
  }

  async getAnnualReport(studentId: string, requestedYearId?: string) {
    if (!studentId) {
      throw new UnauthorizedError();
    }

    const { stUser, terms } = await this.repository.fetchStudentProfileAndTerms(
      studentId,
      requestedYearId
    );
    const termList = terms as TermMetaRow[];
    const termReports = await Promise.all(
      termList.map((t) => this.getReports(studentId, t.id, requestedYearId))
    );

    return compileAnnualReportSummary({
      stUser,
      termList,
      termReports,
    });
  }
}
