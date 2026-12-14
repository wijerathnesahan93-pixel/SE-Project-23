import { getDiagnosticTier } from '@lpf/shared';
import { BadRequestError, UnauthorizedError } from '../../core/AppError';
import { generateTermAcademicReportPdf } from '../../services/pdfReport.service';
import {
  NotificationsService,
  notificationsService,
} from '../notifications/notifications.service';
import {
  StudentAnalyticsRepository,
  studentAnalyticsRepository,
} from './studentAnalytics.repository';

const SUBJECT_COLORS = ['#7655C9', '#00B894', '#0984E3', '#E17055', '#7655C9', '#FD79A8'];

/**
 * Business Logic Layer for Student Dashboard, Subjects, Attendance, Reports & Performance.
 */
export class StudentAnalyticsService {
  constructor(
    private readonly repository: StudentAnalyticsRepository,
    private readonly notifier?: NotificationsService
  ) {}

  private computeBlendedTermScore(subs: any[], exams: any[]) {
    const asgCount = subs.length;
    const asg =
      asgCount > 0
        ? Math.round(
            subs.reduce((sum: number, r: any) => sum + Number(r.final_percentage || 0), 0) /
              asgCount
          )
        : 0;

    const examCount = exams.length;
    const exam =
      examCount > 0
        ? Math.round(
            exams.reduce(
              (sum: number, r: any) =>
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
      firstName: userRow?.first_name || 'Kavindi',
      lastName: userRow?.last_name || 'Perera',
      fullName: `${userRow?.first_name || 'Kavindi'} ${userRow?.last_name || 'Perera'}`.trim(),
      email: userRow?.email || 'kavindi.perera@student.lpf.lk',
      initials: `${(userRow?.first_name || 'K')[0]}${(userRow?.last_name || 'P')[0]}`.toUpperCase(),
      studentCode: userRow?.class_code
        ? `LPF-ST-${userRow.id.substring(userRow.id.length - 4).toUpperCase()}`
        : 'LPF-ST-0284',
      academicGroup: userRow?.group_name || 'Cambridge Upper Secondary / Year 10-A',
      academicLevel: userRow?.level_name || 'Cambridge IGCSE',
    };

    const totalDays = raw.attendance?.total_records || 0;
    const presentDays = raw.attendance?.present_count || 0;
    const turnoutRate = totalDays > 0 ? Math.round((presentDays / totalDays) * 100) : 94;

    const attendanceSummary = {
      totalDays,
      presentDays,
      turnoutRate,
      statusLabel: turnoutRate >= 80 ? 'CAIE Qualified (≥80%)' : 'Attendance Advisory Required',
      todayStatus: 'PRESENT',
    };

    const enrolledSubjects = raw.subjects.map((s: any, idx: number) => ({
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

    const upcomingAssignments = raw.upcomingAssignments.map((a: any) => {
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
        maxMark: parseFloat(a.max_mark) || 100,
        actionUrl:
          a.assignment_type === 'MCQ'
            ? `/student/assignments/${a.id}/mcq`
            : `/student/assignments`,
      };
    });

    const topicPerformance = raw.topicPerformance.map((p: any) => {
      const tierInfo = getDiagnosticTier(p.avg_percentage);
      return {
        topicId: p.topic_id,
        topicName: p.topic_name,
        subjectName: p.subject_name,
        percentage: p.avg_percentage,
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
    const rows = await this.repository.findEnrolledSubjects(studentId);
    const subjects = rows.map((s: any, idx: number) => ({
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
      excused_count: 0,
      unexcused_count: 0,
      absent_count: 0,
      total_records: 0,
    };
    const totalDays = summary.total_records || 0;
    const rate =
      totalDays > 0
        ? Math.round(((summary.present_count + summary.excused_count) / totalDays) * 100)
        : 100;

    return {
      year,
      month,
      selectedTermId: raw.selectedTermId,
      terms: (raw.terms || []).map((t: any) => ({
        id: t.id,
        name: t.name,
        isCurrent: Boolean(t.is_current_session),
      })),
      records: raw.records,
      summary: {
        presentCount: summary.present_count,
        absentCount: summary.absent_count ?? summary.unexcused_count,
        excusedCount: summary.excused_count,
        unexcusedCount: summary.unexcused_count,
        totalDays,
        attendanceRate: rate,
        statusLabel: rate >= 80 ? 'CAIE Qualified (>=80%)' : 'Attendance Advisory Required',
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
      studentCode: `LPF-ST-${stUser.id.substring(Math.max(0, stUser.id.length - 4)).toUpperCase()}`,
      email: stUser.email,
      className: stUser.class_name,
      levelName: stUser.level_name,
      cambridgeStage: stUser.cambridge_stage,
    };

    const availableTerms = terms.map((t: any) => ({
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

    let selectedTerm = availableTerms.find((t: any) => t.id === requestedTermId);
    if (!selectedTerm) {
      selectedTerm = availableTerms.find((t: any) => t.isCurrent) ||
        availableTerms[0] || {
          id: 'term_17947510001',
          name: 'Term 1 (Michaelmas) - 2026',
          cycleCode: 'Cycle 1',
          startDate: '2026-01-10',
          endDate: '2026-04-10',
          isCurrent: true,
          status: 'PUBLISHED',
        };
    }

    const savedReport = await this.repository.findSavedTermReport(studentId, selectedTerm.id);
    if (savedReport && savedReport.report_data_json) {
      return {
        ...savedReport.report_data_json,
        student: studentInfo,
        terms: availableTerms,
        selectedTerm,
        isOfficialLocked: true,
      };
    }

    const inputs = await this.repository.fetchDynamicReportInputs(
      studentId,
      stUser.group_id || null,
      selectedTerm?.id || null
    );

    const courseworkMap = new Map<string, number>();
    inputs.coursework.forEach((r: any) => {
      courseworkMap.set(r.subject_id, Number(r.avg_percentage) || 0);
    });

    const physicalExamMap = new Map<string, number>();
    (inputs.physicalExams || []).forEach((r: any) => {
      if (r.exam_percentage !== null && r.exam_percentage !== undefined) {
        physicalExamMap.set(r.subject_id, Math.round(Number(r.exam_percentage)));
      }
    });

    const attData = inputs.attendance || { present_count: 0, excused_count: 0, total_records: 0 };
    const attTotal = attData.total_records || 0;
    const attRate =
      attTotal > 0
        ? Math.min(100, Math.round(((attData.present_count + attData.excused_count) / attTotal) * 100))
        : 0;

    let totalScoreSum = 0;
    let totalCredits = 0;
    let totalGradePoints = 0;

    const subjectList = inputs.enrolledSubjects;

    const subjectsBreakdown = subjectList.map((s: any) => {
      const cr = Number(s.credit_hours) || 4;
      const courseworkMark = courseworkMap.has(s.id) ? courseworkMap.get(s.id)! : 0;
      const hasExam = physicalExamMap.has(s.id);
      const examMark = hasExam ? physicalExamMap.get(s.id)! : null;
      const compositeTotal =
        examMark !== null
          ? Math.round(courseworkMark * 0.4 + examMark * 0.6)
          : courseworkMark;

      let grade = 'U';
      let gradePoints = 0.0;
      let remarks = 'Needs improvement in syllabus fundamentals.';

      if (compositeTotal >= 90) {
        grade = 'A*';
        gradePoints = 4.0;
        remarks = 'Outstanding intellectual mastery and analytical precision.';
      } else if (compositeTotal >= 80) {
        grade = 'A';
        gradePoints = 4.0;
        remarks = 'Excellent conceptual understanding and disciplined practical execution.';
      } else if (compositeTotal >= 70) {
        grade = 'B';
        gradePoints = 3.0;
        remarks = 'Very good analytical competence; consistent effort shown in coursework.';
      } else if (compositeTotal >= 60) {
        grade = 'C';
        gradePoints = 2.0;
        remarks = 'Satisfactory performance; reinforce problem-solving methodologies.';
      } else if (compositeTotal >= 50) {
        grade = 'D';
        gradePoints = 1.0;
        remarks = 'Pass mark attained; additional study and revision sessions advised.';
      } else if (compositeTotal >= 40) {
        grade = 'E';
        gradePoints = 1.0;
        remarks = 'Narrow pass; close tutorial monitoring required.';
      }

      totalScoreSum += compositeTotal;
      totalCredits += cr;
      totalGradePoints += gradePoints * cr;

      return {
        id: s.id,
        name: s.name,
        code: s.code,
        teacherName: s.teacher_name,
        credits: cr,
        courseworkMark,
        examMark,
        compositeTotal,
        grade,
        gradePoints,
        remarks,
      };
    });

    const overallAverage =
      Math.round((totalScoreSum / (subjectsBreakdown.length || 1)) * 10) / 10;
    const gpa =
      totalCredits > 0 ? Math.round((totalGradePoints / totalCredits) * 100) / 100 : 3.8;

    let overallGrade = 'A';
    let standing = 'First Class Honours (Distinction)';
    if (overallAverage >= 90) {
      overallGrade = 'A*';
      standing = 'Summa Cum Laude (Top Academic Tier)';
    } else if (overallAverage >= 80) {
      overallGrade = 'A';
      standing = 'First Class Honours (Distinction)';
    } else if (overallAverage >= 70) {
      overallGrade = 'B';
      standing = 'Upper Second Class Honours (Merit)';
    } else if (overallAverage >= 60) {
      overallGrade = 'C';
      standing = 'Good Academic Standing';
    } else {
      overallGrade = 'D';
      standing = 'Academic Academic Advisory Status';
    }

    const verificationCode = `LPF-TR-${new Date().getFullYear()}-${stUser.id.substring(Math.max(0, stUser.id.length - 4)).toUpperCase()}-MIC`;

    return {
      student: studentInfo,
      terms: availableTerms,
      selectedTerm,
      summary: {
        overallAverage,
        overallGrade,
        gpa,
        standing,
        classRank: 'Top 10% Cohort Standing',
        attendanceRate: attRate,
        attendanceStatus:
          attRate >= 80 ? 'CAIE Qualified (>= 80%)' : 'Attendance Advisory Required',
        presentDays: Number(attData.present_count) || 0,
        absentDays: Number(attData.absent_count) || 0,
        excusedDays: Number(attData.excused_count) || 0,
        totalAttendanceDays: attTotal,
        totalCredits,
        tutorRemarks: `${studentInfo.fullName} has shown steady progress in ${selectedTerm.name}.`,
        principalRemarks:
          'Official term academic standing compiled from coursework and physical examination records.',
        issuedDate: new Date().toLocaleDateString('en-GB', {
          day: 'numeric',
          month: 'long',
          year: 'numeric',
        }),
        verificationCode,
      },
      institute: inputs.institute || { name: 'LPF Academy' },
      subjects: subjectsBreakdown,
      isOfficialLocked: false,
    };
  }

  async generateReportPdf(studentId: string, requestedTermId?: string) {
    const report = await this.getReports(studentId, requestedTermId);
    const inputs = await this.repository.fetchDynamicReportInputs(
      studentId,
      null,
      report.selectedTerm?.id || requestedTermId || null
    );
    const inst = report.institute || inputs.institute || { name: 'LPF Academy' };
    const att = inputs.attendance || {
      present_count: 0,
      absent_count: 0,
      excused_count: 0,
      total_records: 0,
    };
    const totalDays = Number(att.total_records) || 0;
    const presentDays = Number(att.present_count) || 0;
    const absentDays = Number(att.absent_count) || 0;
    const excusedDays = Number(att.excused_count) || 0;
    const attPct =
      report.summary?.attendanceRate ??
      (totalDays > 0 ? Math.min(100, Math.round(((presentDays + excusedDays) / totalDays) * 100)) : 0);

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
        serialNumber: report.summary?.verificationCode || `LPF-TR-${Date.now().toString().slice(-6)}`,
      },
      subjects: (report.subjects || []).map((s: any) => ({
        name: s.name || 'Subject',
        code: s.code || '-',
        courseworkMark: s.courseworkMark ?? s.mark ?? null,
        examMark: s.examMark ?? null,
        compositeTotal: s.compositeTotal ?? s.mark ?? null,
        grade: s.grade || '-',
      })),
      overallAverage: Number(report.summary?.overallAverage ?? report.overallPercentage ?? 0),
      overallGrade: String(report.summary?.overallGrade ?? report.overallGrade ?? '-'),
      standing: String(report.summary?.standing ?? report.standing ?? 'Recorded'),
      attendance: {
        presentDays,
        absentDays,
        excusedDays,
        totalDays,
        percentage: Number(attPct) || 0,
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
  }) {
    if (!params.academicTermId) {
      throw new BadRequestError('academicTermId is required.', 'VALIDATION_ERROR');
    }
    const targetStatus = params.status === 'GENERATED' ? 'GENERATED' : 'RELEASED';
    const students = await this.repository.findStudentsForTermRelease(params.academicGroupId);
    const releasedStudentIds: string[] = [];

    for (const row of students) {
      const compiled = await this.getReports(row.student_id, params.academicTermId);
      const reportDataJson = {
        title: `${compiled.selectedTerm?.name || 'Term'} — Official Academic Report`,
        issueDate: compiled.summary?.issuedDate,
        serialNumber: compiled.summary?.verificationCode,
        attendancePercentage: compiled.summary?.attendanceRate ?? 0,
        overallGrade: compiled.summary?.overallGrade ?? '-',
        overallPercentage: compiled.summary?.overallAverage ?? 0,
        standing: compiled.summary?.standing ?? '',
        summary: compiled.summary,
        subjects: (compiled.subjects || []).map((s: any) => ({
          id: s.id,
          name: s.name,
          code: s.code,
          teacherName: s.teacherName,
          credits: s.credits,
          courseworkMark: s.courseworkMark,
          examMark: s.examMark,
          compositeTotal: s.compositeTotal,
          mark: s.compositeTotal,
          grade: s.grade,
          gradePoints: s.gradePoints,
          remarks: s.remarks,
        })),
      };

      await this.repository.upsertTermReportRow({
        id: `tr_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
        studentId: row.student_id,
        academicYearId: row.academic_year_id,
        academicTermId: params.academicTermId,
        academicGroupId: row.academic_group_id,
        reportDataJson,
        status: targetStatus,
      });
      releasedStudentIds.push(row.student_id);
    }

    if (targetStatus === 'RELEASED' && releasedStudentIds.length > 0) {
      void this.notifier?.notifyTermReportsReleased({
        adminId: 'usr_admin_01',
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

    const topicEvidence = raw.topics.map((p: any) => {
      const tierInfo = getDiagnosticTier(p.percentage);
      return {
        topicId: p.topic_id,
        topicName: p.topic_name,
        subjectName: p.subject_name,
        percentage: p.percentage,
        diagnosticTier: tierInfo.tier,
        tierColor: tierInfo.color,
        assessmentsCount: p.assessments_count,
      };
    });

    const activeTerm = raw.terms.find((t: any) => t.is_current_session) || raw.terms[0];
    const progressions: any[] = [];

    const subsBySubject = new Map<string, any[]>();
    for (const row of raw.gradedSubmissions) {
      const list = subsBySubject.get(row.subject_id) || [];
      list.push(row);
      subsBySubject.set(row.subject_id, list);
    }

    const examsBySubject = new Map<string, any[]>();
    for (const row of raw.physicalMarks) {
      const list = examsBySubject.get(row.subject_id) || [];
      list.push(row);
      examsBySubject.set(row.subject_id, list);
    }

    if (raw.terms.length > 0) {
      for (const s of raw.subjects) {
        const subjSubs = subsBySubject.get(s.id) || [];
        const subjExams = examsBySubject.get(s.id) || [];
        const termScores: any[] = [];
        let currentExamMark = 0;
        let currentAsgMark = 0;

        for (const t of raw.terms) {
          const tStart = new Date(t.start_date).getTime();
          const tEnd = new Date(t.end_date).getTime();

          const matchingSubs = subjSubs.filter((sub: any) => {
            if (sub.academic_term_id === t.id) return true;
            if (!sub.academic_term_id && sub.created_at) {
              const cTime = new Date(sub.created_at).getTime();
              return cTime >= tStart && cTime <= tEnd;
            }
            return false;
          });

          const matchingExams = subjExams.filter((ex: any) => ex.academic_term_id === t.id);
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
      for (const s of raw.subjects) {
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

    return {
      topicEvidence,
      subjects: raw.subjects,
      progressions,
      terms: raw.terms,
      currentTerm: activeTerm || null,
    };
  }
}

export const studentAnalyticsService = new StudentAnalyticsService(
  studentAnalyticsRepository,
  notificationsService
);
