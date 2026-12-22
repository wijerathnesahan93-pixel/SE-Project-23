import {
  computeAttendanceSummary,
  DEFAULT_INTERNAL_REPORT_BOUNDARIES,
  evaluateInternalGrade,
  evaluateTermSubjectComposite,
  formatStudentCode,
  getDiagnosticTier,
  type InternalGradeBoundary,
} from '@lpf/shared';

interface GradedSubmissionRow {
  subject_id: string;
  academic_term_id?: string | null;
  final_percentage?: number | string | null;
  created_at?: string | null;
}

interface PhysicalExamScoreRow {
  subject_id: string;
  academic_term_id?: string | null;
  awarded_mark?: number | string | null;
  max_mark?: number | string | null;
  exam_percentage?: number | string | null;
}

interface EnrolledSubjectSummaryRow {
  id: string;
  name: string;
  code: string;
  cover_image_url?: string | null;
  teacher_name?: string | null;
  topics_count: string;
  description?: string | null;
  teacher_email?: string | null;
}

interface UpcomingAssignmentRow {
  id: string;
  title: string;
  assignment_type: string;
  subject_name: string;
  topic_name?: string | null;
  deadline: string;
  submission_id?: string | null;
  max_mark?: string | null;
}

interface TopicPerformanceRow {
  topic_id: string;
  topic_name: string;
  subject_name: string;
  avg_percentage?: number;
  percentage?: number;
  assessments_count?: number;
}

interface TermMetaRow {
  id: string;
  name: string;
  cycle_code?: string | null;
  start_date: string;
  end_date: string;
  is_current_session?: boolean;
  status?: string | null;
}

interface ReleasedCambridgeResultRow {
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
  status?: string;
  released_at?: string | null;
  result_snapshot_json?: unknown;
}

interface ReportSubjectBreakdownItem {
  id?: string;
  name?: string;
  code?: string;
  teacherName?: string;
  credits?: number;
  courseworkMark?: number | null;
  examMark?: number | null;
  examPending?: boolean;
  compositeTotal?: number | null;
  mark?: number | null;
  grade?: string;
  gradePoints?: number;
  remarks?: string;
}

interface TermProgressionScore {
  termId: string;
  termName: string;
  score: number;
  asgMark: number;
  examMark: number;
}

interface SubjectProgressionSummary {
  id: string;
  name: string;
  shortName: string;
  term1Score: number;
  term2Score: number;
  growth: number;
  examMark: number;
  assignmentMark: number;
  activeTermScore: number;
  termScores: TermProgressionScore[];
}
import { BadRequestError, UnauthorizedError } from '../../core/AppError';
import { DomainNotificationPort } from '../../core/ports';
import { generateTermAcademicReportPdf } from '../../services/pdfReport.service';
import { generateId } from '../../lib/id';
import { StudentAnalyticsRepository } from './studentAnalytics.repository';

const SUBJECT_COLORS = ['#7655C9', '#00B894', '#0984E3', '#E17055', '#7655C9', '#FD79A8'];

/**
 * Business Logic Layer for Student Dashboard, Subjects, Attendance, Reports & Performance.
 */
export class StudentAnalyticsService {
  constructor(
    private readonly repository: StudentAnalyticsRepository,
    private readonly notifier?: DomainNotificationPort
  ) {}

  private computeBlendedTermScore(subs: GradedSubmissionRow[], exams: PhysicalExamScoreRow[]) {
    const asgCount = subs.length;
    const asg =
      asgCount > 0
        ? Math.round(
            subs.reduce((sum: number, r) => sum + Number(r.final_percentage || 0), 0) / asgCount
          )
        : 0;

    const examCount = exams.length;
    const exam =
      examCount > 0
        ? Math.round(
            exams.reduce(
              (sum: number, r) =>
                sum + (Number(r.awarded_mark || 0) / (Number(r.max_mark) || 100)) * 100,
              0
            ) / examCount
          )
        : 0;

    let blendedScore = 0;
    if (examCount > 0 && asgCount > 0) {
      blendedScore = Math.round(exam * 0.6 + asg * 0.4);
    } else if (asgCount > 0) {
      blendedScore = asg;
    } else if (examCount > 0) {
      blendedScore = exam;
    }

    return { asg, exam, blendedScore };
  }

  async getDashboardOverview(studentId: string) {
    const raw = await this.repository.fetchDashboardOverviewData(studentId);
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
      statusLabel:
        attSummary.eligibilityStatus === 'NO_DATA'
          ? 'No Attendance Data Yet'
          : attSummary.isEligible
            ? 'CAIE Qualified (>=80%)'
            : 'Attendance Advisory Required',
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

  async getEnrolledSubjects(studentId: string) {
    const rows = (await this.repository.findEnrolledSubjects(studentId)) as EnrolledSubjectSummaryRow[];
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

  async getAttendance(studentId: string, year: number, month: number, termId?: string) {
    const raw = await this.repository.fetchAttendanceData(studentId, year, month, termId);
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
        statusLabel:
          computed.eligibilityStatus === 'NO_DATA'
            ? 'No Attendance Data Yet'
            : computed.isEligible
              ? 'CAIE Qualified (>=80%)'
              : 'Attendance Advisory Required',
      },
      studentBadge: raw.studentBadge,
    };
  }

  async getReports(studentId: string, requestedTermId?: string) {
    if (!studentId) {
      throw new UnauthorizedError();
    }

    const { stUser: rawUser, terms } = await this.repository.fetchStudentProfileAndTerms(studentId);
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

    let selectedTerm = availableTerms.find((t) => t.id === requestedTermId);
    if (!selectedTerm) {
      selectedTerm = availableTerms.find((t) => t.isCurrent) || availableTerms[0] || null;
    }

    const cambridgeResultsRaw = (await this.repository.fetchReleasedCambridgeResults(
      studentId
    )) as ReleasedCambridgeResultRow[];
    const cambridgeQualificationResults = cambridgeResultsRaw.map((r) => ({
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
      status: r.status,
      releasedAt: r.released_at,
      snapshot: r.result_snapshot_json || null,
    }));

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

    const courseworkMap = new Map<string, number>();
    (inputs.coursework as Array<{ subject_id: string; avg_percentage?: number | string | null }>).forEach((r) => {
      courseworkMap.set(r.subject_id, Number(r.avg_percentage) || 0);
    });

    const physicalExamMap = new Map<string, number>();
    ((inputs.physicalExams || []) as PhysicalExamScoreRow[]).forEach((r) => {
      if (r.exam_percentage !== null && r.exam_percentage !== undefined) {
        physicalExamMap.set(r.subject_id, Math.round(Number(r.exam_percentage)));
      }
    });

    const attData = inputs.attendance || {
      present_count: 0,
      late_count: 0,
      excused_count: 0,
      absent_count: 0,
      total_records: 0,
    };
    const attSummary = computeAttendanceSummary({
      presentDays: Number(attData.present_count) || 0,
      absentDays: Number(attData.absent_count) || 0,
      excusedDays: Number(attData.excused_count) || 0,
      lateDays: Number(attData.late_count) || 0,
    });

    const dbBoundaries: InternalGradeBoundary[] = Array.isArray(inputs.reportBoundaries)
      ? (
          inputs.reportBoundaries as Array<{
            grade_label: string;
            min_percentage: number | string;
            grade_points?: number | string | null;
            is_passing?: boolean;
            descriptor?: string | null;
          }>
        ).map((b) => ({
          gradeLabel: String(b.grade_label),
          minPercentage: Number(b.min_percentage),
          gradePoints: Number(b.grade_points) || 0,
          isPassing: Boolean(b.is_passing),
          descriptor: b.descriptor || undefined,
        }))
      : [];
    const boundaries =
      dbBoundaries.length > 0 ? dbBoundaries : DEFAULT_INTERNAL_REPORT_BOUNDARIES;

    let totalScoreSum = 0;
    let gradedSubjectCount = 0;
    let totalCredits = 0;
    let gradedCredits = 0;
    let totalGradePoints = 0;

    const subjectList = inputs.enrolledSubjects as Array<{
      id: string;
      name: string;
      code: string;
      credit_hours?: number | string | null;
      teacher_name?: string | null;
    }>;

    const subjectsBreakdown = subjectList.map((s) => {
      const cr = Number(s.credit_hours) || 4;
      const courseworkMark = courseworkMap.has(s.id) ? courseworkMap.get(s.id)! : null;
      const examMark = physicalExamMap.has(s.id) ? physicalExamMap.get(s.id)! : null;
      const evaluation = evaluateTermSubjectComposite({
        courseworkMark,
        examMark,
        boundaries,
      });

      totalCredits += cr;
      if (evaluation.compositeTotal !== null) {
        totalScoreSum += evaluation.compositeTotal;
        gradedSubjectCount += 1;
        gradedCredits += cr;
        totalGradePoints += evaluation.gradePoints * cr;
      }

      return {
        id: s.id,
        name: s.name,
        code: s.code,
        teacherName: s.teacher_name,
        credits: cr,
        courseworkMark: evaluation.courseworkMark,
        examMark: evaluation.examMark,
        examPending: evaluation.examMark === null,
        compositeTotal: evaluation.compositeTotal,
        evaluationMode: evaluation.mode,
        grade: evaluation.grade,
        gradePoints: evaluation.gradePoints,
        remarks: evaluation.remarks,
      };
    });

    const overallAverage =
      gradedSubjectCount > 0 ? Math.round((totalScoreSum / gradedSubjectCount) * 10) / 10 : null;
    const gpa =
      gradedCredits > 0 ? Math.round((totalGradePoints / gradedCredits) * 100) / 100 : 0;

    let overallGrade = 'PENDING';
    let standing = 'Pending Graded Assessments';
    if (overallAverage !== null) {
      const overallEval = evaluateInternalGrade(overallAverage, boundaries);
      overallGrade = overallEval.grade;
      standing =
        overallAverage >= 90
          ? 'Summa Cum Laude (Highest Academic Distinction)'
          : overallAverage >= 80
            ? 'First Class Honours (Distinction)'
            : overallAverage >= 70
              ? 'Upper Second Class Honours (Merit)'
              : overallAverage >= 60
                ? 'Good Academic Standing'
                : overallAverage >= 40
                  ? 'Pass Standing'
                  : 'Academic Advisory Status';
    }

    const termLabelSuffix = selectedTerm?.name
      ? selectedTerm.name.replace(/[^A-Z0-9]/gi, '').slice(0, 4).toUpperCase()
      : 'TERM';
    const verificationCode = `LPF-TR-${new Date().getFullYear()}-${stUser.id.substring(Math.max(0, stUser.id.length - 4)).toUpperCase()}-${termLabelSuffix}`;

    return {
      student: studentInfo,
      terms: availableTerms,
      selectedTerm,
      summary: {
        overallAverage,
        overallGrade,
        gpa,
        standing,
        classRank: null,
        attendanceRate: attSummary.percentage,
        attendanceDisplayRate: attSummary.displayRate,
        attendanceStatus:
          attSummary.eligibilityStatus === 'NO_DATA'
            ? 'No Attendance Data Yet'
            : attSummary.isEligible
              ? 'CAIE Qualified (>= 80%)'
              : 'Attendance Advisory Required',
        presentDays: attSummary.effectivePresentDays,
        lateDays: attSummary.lateDays,
        absentDays: attSummary.absentDays,
        excusedDays: attSummary.excusedDays,
        eligibleAttendanceDays: attSummary.eligibleDays,
        totalAttendanceDays: attSummary.totalRecordedDays,
        totalCredits,
        tutorRemarks: selectedTerm
          ? `${studentInfo.fullName} — internal term progress summary for ${selectedTerm.name}.`
          : `${studentInfo.fullName} — no active academic term selected.`,
        principalRemarks:
          'Internal academy term standing compiled from coursework and physical term examinations; official Cambridge qualification grades are issued per examination series.',
        issuedDate: new Date().toLocaleDateString('en-GB', {
          day: 'numeric',
          month: 'long',
          year: 'numeric',
        }),
        verificationCode,
      },
      institute: inputs.institute || { name: 'LPF Academy' },
      subjects: subjectsBreakdown,
      cambridgeQualificationResults,
      isOfficialLocked: false,
    };
  }

  async generateReportPdf(studentId: string, requestedTermId?: string) {
    const report = await this.getReports(studentId, requestedTermId);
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
        serialNumber: report.summary?.verificationCode || `LPF-TR-${String(report.student.studentCode || 'VER').slice(-6)}`,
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

  async getPerformance(studentId: string) {
    const raw = await this.repository.fetchPerformanceData(studentId);

    const topicEvidence = (raw.topics as TopicPerformanceRow[]).map((p) => {
      const pct = Number(p.percentage) || 0;
      const tierInfo = getDiagnosticTier(pct);
      return {
        topicId: p.topic_id,
        topicName: p.topic_name,
        subjectName: p.subject_name,
        percentage: pct,
        diagnosticTier: tierInfo.tier,
        tierColor: tierInfo.color,
        assessmentsCount: p.assessments_count || 0,
      };
    });

    const activeTerm =
      (raw.terms as TermMetaRow[]).find((t) => t.is_current_session) ||
      (raw.terms as TermMetaRow[])[0];
    const progressions: SubjectProgressionSummary[] = [];

    const subsBySubject = new Map<string, GradedSubmissionRow[]>();
    for (const row of raw.gradedSubmissions as GradedSubmissionRow[]) {
      const list = subsBySubject.get(row.subject_id) || [];
      list.push(row);
      subsBySubject.set(row.subject_id, list);
    }

    const examsBySubject = new Map<string, PhysicalExamScoreRow[]>();
    for (const row of raw.physicalMarks as PhysicalExamScoreRow[]) {
      const list = examsBySubject.get(row.subject_id) || [];
      list.push(row);
      examsBySubject.set(row.subject_id, list);
    }

    if (raw.terms.length > 0) {
      for (const s of raw.subjects as Array<{ id: string; name: string }>) {
        const subjSubs = subsBySubject.get(s.id) || [];
        const subjExams = examsBySubject.get(s.id) || [];
        const termScores: TermProgressionScore[] = [];
        let currentExamMark = 0;
        let currentAsgMark = 0;

        for (const t of raw.terms as TermMetaRow[]) {
          const tStart = new Date(t.start_date).getTime();
          const tEnd = new Date(t.end_date).getTime();

          const matchingSubs = subjSubs.filter((sub) => {
            if (sub.academic_term_id === t.id) return true;
            if (!sub.academic_term_id && sub.created_at) {
              const cTime = new Date(sub.created_at).getTime();
              return cTime >= tStart && cTime <= tEnd;
            }
            return false;
          });

          const matchingExams = subjExams.filter((ex) => ex.academic_term_id === t.id);
          const { asg, exam, blendedScore } = this.computeBlendedTermScore(
            matchingSubs,
            matchingExams
          );

          termScores.push({
            termId: t.id,
            termName: t.name,
            score: blendedScore,
            asgMark: asg,
            examMark: exam,
          });

          if (t.id === activeTerm?.id) {
            currentAsgMark = asg;
            currentExamMark = exam;
          }
        }

        const t1Score = termScores[0]?.score || 0;
        const t2Score = termScores[1]?.score || 0;
        const growth = t1Score > 0 && t2Score > 0 ? Number((t2Score - t1Score).toFixed(1)) : 0;

        progressions.push({
          id: s.id,
          name: s.name,
          shortName: s.name
            .replace('Cambridge IGCSE ', '')
            .replace('Cambridge International AS & A Level ', ''),
          term1Score: t1Score,
          term2Score: t2Score,
          growth,
          examMark: currentExamMark,
          assignmentMark: currentAsgMark,
          activeTermScore:
            currentExamMark > 0 && currentAsgMark > 0
              ? Math.round(currentExamMark * 0.6 + currentAsgMark * 0.4)
              : currentAsgMark || currentExamMark || 0,
          termScores,
        });
      }
    } else {
      for (const s of raw.subjects as Array<{ id: string; name: string }>) {
        const subjSubs = subsBySubject.get(s.id) || [];
        const subjExams = examsBySubject.get(s.id) || [];
        const { asg, exam, blendedScore } = this.computeBlendedTermScore(subjSubs, subjExams);

        progressions.push({
          id: s.id,
          name: s.name,
          shortName: s.name
            .replace('Cambridge IGCSE ', '')
            .replace('Cambridge International AS & A Level ', ''),
          term1Score: blendedScore,
          term2Score: blendedScore,
          growth: 0,
          examMark: exam,
          assignmentMark: asg,
          activeTermScore: blendedScore,
          termScores: [],
        });
      }
    }

    const cambridgeResultsRaw = (await this.repository.fetchReleasedCambridgeResults(
      studentId
    )) as ReleasedCambridgeResultRow[];
    const cambridgeQualificationResults = cambridgeResultsRaw.map((r) => ({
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

    return {
      topicEvidence,
      subjects: raw.subjects,
      progressions,
      terms: raw.terms,
      currentTerm: activeTerm || null,
      cambridgeQualificationResults,
    };
  }

  async getAnnualReport(studentId: string, _requestedYearId?: string) {
    if (!studentId) {
      throw new UnauthorizedError();
    }

    const { stUser, terms } = await this.repository.fetchStudentProfileAndTerms(studentId);
    const termList = terms as TermMetaRow[];
    const termReports = await Promise.all(
      termList.map((t) => this.getReports(studentId, t.id))
    );

    const subjectAccumulator = new Map<
      string,
      {
        subjectId: string;
        subjectName: string;
        subjectCode: string;
        termScores: Array<{ termId: string; termName: string; mark: number | null; grade: string }>;
        marks: number[];
      }
    >();

    let totalAttendancePresent = 0;
    let totalAttendanceDays = 0;

    termReports.forEach((rep, idx) => {
      const termMeta = termList[idx];
      const subjects = (rep.subjects || []) as ReportSubjectBreakdownItem[];
      for (const s of subjects) {
        const subjId = String(s.id || s.code || s.name);
        if (!subjectAccumulator.has(subjId)) {
          subjectAccumulator.set(subjId, {
            subjectId: subjId,
            subjectName: s.name || 'Subject',
            subjectCode: s.code || '',
            termScores: [],
            marks: [],
          });
        }
        const bucket = subjectAccumulator.get(subjId)!;
        const composite = s.compositeTotal !== null && s.compositeTotal !== undefined ? Number(s.compositeTotal) : null;
        bucket.termScores.push({
          termId: termMeta.id,
          termName: termMeta.name,
          mark: composite,
          grade: s.grade || 'PENDING',
        });
        if (composite !== null && Number.isFinite(composite)) {
          bucket.marks.push(composite);
        }
      }

      if (rep.summary?.attendancePresent !== undefined && rep.summary?.attendanceTotal !== undefined) {
        totalAttendancePresent += Number(rep.summary.attendancePresent) || 0;
        totalAttendanceDays += Number(rep.summary.attendanceTotal) || 0;
      }
    });

    const subjects = Array.from(subjectAccumulator.values()).map((entry) => {
      const annualAverage =
        entry.marks.length > 0
          ? Math.round((entry.marks.reduce((a, b) => a + b, 0) / entry.marks.length) * 10) / 10
          : null;
      return {
        subjectId: entry.subjectId,
        subjectName: entry.subjectName,
        subjectCode: entry.subjectCode,
        termScores: entry.termScores,
        annualAverage,
      };
    });

    const overallMarks = subjects
      .map((s) => s.annualAverage)
      .filter((v): v is number => v !== null && Number.isFinite(v));
    const overallAnnualAverage =
      overallMarks.length > 0
        ? Math.round((overallMarks.reduce((a, b) => a + b, 0) / overallMarks.length) * 10) / 10
        : null;

    return {
      student: stUser
        ? {
            id: stUser.id,
            fullName: `${stUser.first_name || 'Student'} ${stUser.last_name || ''}`.trim(),
            studentCode: formatStudentCode(stUser.id),
            className: stUser.class_name,
            levelName: stUser.level_name,
          }
        : null,
      terms: termList.map((t) => ({ id: t.id, name: t.name, startDate: t.start_date, endDate: t.end_date })),
      subjects,
      summary: {
        overallAnnualAverage,
        termsIncluded: termList.length,
        attendanceRate:
          totalAttendanceDays > 0
            ? Math.round((totalAttendancePresent / totalAttendanceDays) * 1000) / 10
            : null,
      },
      generatedAt: new Date().toISOString(),
    };
  }
}
