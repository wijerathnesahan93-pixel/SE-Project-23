import {
  computeAttendanceSummary,
  DEFAULT_INTERNAL_REPORT_BOUNDARIES,
  evaluateInternalGrade,
  evaluateTermSubjectComposite,
  formatStudentCode,
  type InternalGradeBoundary,
} from '@lpf/shared';
import {
  getAttendanceEligibilityLabel,
  type PhysicalExamScoreRow,
  type ReportSubjectBreakdownItem,
  type TermMetaRow,
} from './studentAnalytics.types';

export function compileDynamicTermReport(params: {
  studentId: string;
  studentInfo: {
    id: string;
    fullName: string;
    studentCode: string;
    email: string;
    className: string;
    levelName: string;
    cambridgeStage: string;
  };
  availableTerms: Array<{
    id: string;
    name: string;
    cycleCode: string;
    startDate: string;
    endDate: string;
    isCurrent: boolean;
    status: string;
  }>;
  selectedTerm: {
    id: string;
    name: string;
    cycleCode: string;
    startDate: string;
    endDate: string;
    isCurrent: boolean;
    status: string;
  } | null;
  inputs: {
    coursework: unknown[];
    physicalExams?: unknown[];
    attendance?: {
      present_count?: number | string | null;
      late_count?: number | string | null;
      excused_count?: number | string | null;
      absent_count?: number | string | null;
      total_records?: number | string | null;
    } | null;
    reportBoundaries?: unknown[];
    enrolledSubjects: unknown[];
    institute?: Record<string, any> | null;
  };
  cambridgeQualificationResults: unknown[];
}) {
  const { studentInfo, availableTerms, selectedTerm, inputs, cambridgeQualificationResults } = params;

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
  const verificationCode = `LPF-TR-${new Date().getFullYear()}-${studentInfo.id.substring(Math.max(0, studentInfo.id.length - 4)).toUpperCase()}-${termLabelSuffix}`;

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
      attendanceStatus: getAttendanceEligibilityLabel(
        attSummary.eligibilityStatus,
        attSummary.isEligible,
        true
      ),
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

export function compileAnnualReportSummary(params: {
  stUser: {
    id: string;
    first_name?: string | null;
    last_name?: string | null;
    class_name?: string | null;
    level_name?: string | null;
  } | null;
  termList: TermMetaRow[];
  termReports: Array<{
    subjects?: unknown[];
    summary?: Record<string, any> | null;
  }>;
}) {
  const { stUser, termList, termReports } = params;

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
      const composite =
        s.compositeTotal !== null && s.compositeTotal !== undefined
          ? Number(s.compositeTotal)
          : null;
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

    const presentDays =
      rep.summary?.presentDays ?? rep.summary?.attendancePresent;
    const totalDays =
      rep.summary?.eligibleAttendanceDays ??
      rep.summary?.totalAttendanceDays ??
      rep.summary?.attendanceTotal;
    if (presentDays !== undefined && totalDays !== undefined) {
      totalAttendancePresent += Number(presentDays) || 0;
      totalAttendanceDays += Number(totalDays) || 0;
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
    terms: termList.map((t) => ({
      id: t.id,
      name: t.name,
      startDate: t.start_date,
      endDate: t.end_date,
    })),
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
