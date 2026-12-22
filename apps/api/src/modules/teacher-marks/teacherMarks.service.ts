import {
  computeAttendanceSummary,
  DEFAULT_INTERNAL_EXAM_BOUNDARIES,
  evaluateCambridgeQualificationResult,
  evaluateInternalGrade,
  formatStudentCode,
  getDiagnosticTier,
  isCarryForwardWithinWindow,
  USER_ROLES,
  type CambridgeScaleCode,
  type InternalGradeBoundary,
  type QualificationType,
} from '@lpf/shared';
import {
  BadRequestError,
  ConflictError,
  ForbiddenError,
  NotFoundError,
} from '../../core/AppError';
import { DomainNotificationPort } from '../../core/ports';
import { generateId } from '../../lib/id';
import { generateTeacherDiagnosticSummaryPdf } from '../../services/pdfReport.service';
import {
  TeacherMarksRepository,
  teacherMarksRepository,
} from './teacherMarks.repository';

interface DiagnosticTopicDbRow {
  topic_id: string;
  topic_name: string;
  graded_submissions_count?: number | string | null;
  avg_mastery?: number | string | null;
  weak_students_count?: number | string | null;
  total_students?: number | string | null;
  assessments_count?: number | string | null;
}

interface DiagnosticStudentDbRow {
  id: string;
  name: string;
  email: string;
  score?: number | string | null;
  last_assessment?: string | null;
  completed_tasks?: number | string | null;
}

interface DiagnosticTopicCard {
  id: string;
  name: string;
  masteryPercentage: number;
  diagnosticTier: string;
  tierColor: 'red' | 'amber' | 'green';
  studentsBelow50Count: number;
  supportNote: string;
  totalStudentsAssessed: number;
  assessmentsCount: number;
  hasSubmissions: boolean;
  strugglingStudents: Array<{
    id: string;
    name: string;
    studentId: string;
    email: string;
    score: number;
    status: string;
    lastAssessment: string;
    completedTasks: number;
  }>;
  studentPerformances: Array<{
    id: string;
    name: string;
    studentId: string;
    email: string;
    score: number;
    status: string;
    lastAssessment: string;
    completedTasks: number;
  }>;
}

interface PhysicalMarksRosterRow {
  student_id: string;
  first_name?: string | null;
  last_name?: string | null;
  email: string;
  max_mark?: number | string | null;
  awarded_mark?: number | string | null;
  is_locked?: boolean;
  awarded_grade_snapshot?: string | null;
}

interface TeacherAttendanceRosterRow {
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

interface CambridgeStudentRosterRow {
  student_id: string;
  first_name?: string | null;
  last_name?: string | null;
  email: string;
}

interface CambridgeComponentRow {
  id: string;
  component_code: string;
  title: string;
  max_raw_mark: number | string;
  weight_factor: number | string;
  weighted_max_mark?: number | string | null;
  is_optional?: boolean;
}

interface CambridgeMarkInputEntry {
  studentId: string;
  carriedForwardEntryId?: string | null;
  components: Array<{
    componentId: string;
    rawMark?: number | null;
    isAbsent?: boolean;
  }>;
}

/**
 * Business Logic Layer for Teacher Performance Diagnostics, Physical Exam Marks, Attendance & Cambridge Components.
 */
export class TeacherMarksService {
  constructor(
    private readonly repository: TeacherMarksRepository,
    private readonly notifier?: DomainNotificationPort
  ) {}

  async getPerformanceDiagnostics(
    teacherId: string,
    requesterRole: string | undefined,
    filters: {
      academicGroupId?: string;
      subjectId?: string;
      diagnosticStatus?: string;
      search?: string;
    }
  ) {
    const { subjectList, groupList } =
      await this.repository.getAssignedSubjectsAndGroups(teacherId);

    if (
      requesterRole !== USER_ROLES.ADMIN &&
      filters.subjectId &&
      subjectList.length > 0 &&
      !subjectList.some((s) => s.id === filters.subjectId)
    ) {
      throw new ForbiddenError('You are not assigned to view diagnostics for this subject.');
    }

    if (
      requesterRole !== USER_ROLES.ADMIN &&
      filters.academicGroupId &&
      filters.academicGroupId !== 'all' &&
      groupList.length > 0 &&
      !groupList.some((g) => g.id === filters.academicGroupId)
    ) {
      throw new ForbiddenError('You are not assigned to view diagnostics for this academic group.');
    }

    const selectedGroup =
      filters.academicGroupId === 'all'
        ? null
        : groupList.find((g) => g.id === filters.academicGroupId) ||
          (filters.academicGroupId ? null : groupList[0]) ||
          null;
    const selectedSubject =
      subjectList.find((s) => s.id === filters.subjectId) || subjectList[0] || null;
    const targetGroupId = selectedGroup ? selectedGroup.id : null;

    let allTopics: DiagnosticTopicCard[] = [];

    if (selectedSubject) {
      const { topics, strugglingByTopic, studentsByTopic } =
        await this.repository.getTopicPerformance(selectedSubject.id, targetGroupId);

      allTopics = (topics as DiagnosticTopicDbRow[]).map((row) => {
        const hasSubmissions = Number(row.graded_submissions_count) > 0;
        const mastery = hasSubmissions ? Number(row.avg_mastery) : 0;
        let tier = 'Pending Submissions';
        let tierColor: 'red' | 'amber' | 'green' = 'amber';
        let supportNote = 'No graded submissions yet';

        if (hasSubmissions) {
          const tierInfo = getDiagnosticTier(mastery);
          tier = tierInfo.label;
          if (tierInfo.color === 'red') {
            tierColor = 'red';
            supportNote = 'Needs revision';
          } else if (tierInfo.color === 'green') {
            tierColor = 'green';
            supportNote = 'Mastery demonstrated';
          } else {
            tierColor = 'amber';
            supportNote = mastery >= 65 ? 'Stable level' : 'Borderline pass';
          }
        }

        const rawStruggling = (strugglingByTopic.get(row.topic_id) || []) as DiagnosticStudentDbRow[];
        const strugglingStudents = rawStruggling.map((s) => ({
          id: s.id,
          name: s.name,
          studentId: formatStudentCode(s.id),
          email: s.email,
          score: Number(s.score) || 0,
          status: 'Weak (< 50%)',
          lastAssessment: s.last_assessment || `${row.topic_name} Assessment`,
          completedTasks: Number(s.completed_tasks) || 1,
        }));

        const rawAllStudents = (studentsByTopic.get(row.topic_id) || []) as DiagnosticStudentDbRow[];
        const studentPerformances = rawAllStudents.map((s) => {
          const score = Number(s.score) || 0;
          const stuTier = getDiagnosticTier(score).label;
          return {
            id: s.id,
            name: s.name,
            studentId: formatStudentCode(s.id),
            email: s.email,
            score,
            status: stuTier,
            lastAssessment: s.last_assessment || `${row.topic_name} Assessment`,
            completedTasks: Number(s.completed_tasks) || 1,
          };
        });

        return {
          id: row.topic_id,
          name: row.topic_name,
          masteryPercentage: mastery,
          diagnosticTier: tier,
          tierColor,
          studentsBelow50Count: Number(row.weak_students_count) || 0,
          supportNote,
          totalStudentsAssessed: Number(row.total_students) || 0,
          assessmentsCount: Number(row.assessments_count) || 0,
          hasSubmissions,
          strugglingStudents,
          studentPerformances,
        };
      });
    }

    if (filters.search && filters.search.trim()) {
      const q = filters.search.toLowerCase().trim();
      allTopics = allTopics.filter((t) => t.name.toLowerCase().includes(q));
    }

    if (filters.diagnosticStatus && filters.diagnosticStatus !== 'ALL') {
      if (filters.diagnosticStatus === 'WEAK') {
        allTopics = allTopics.filter((t) => t.hasSubmissions && t.masteryPercentage < 50);
      } else if (filters.diagnosticStatus === 'GOOD') {
        allTopics = allTopics.filter(
          (t) => t.hasSubmissions && t.masteryPercentage >= 50 && t.masteryPercentage < 75
        );
      } else if (filters.diagnosticStatus === 'VERY_GOOD') {
        allTopics = allTopics.filter((t) => t.hasSubmissions && t.masteryPercentage >= 75);
      }
    }

    const topicsAnalysed = allTopics.length;
    const evaluatedTopics = allTopics.filter((t) => t.hasSubmissions);
    const avgMastery =
      evaluatedTopics.length > 0
        ? parseFloat(
            (
              evaluatedTopics.reduce((acc, t) => acc + t.masteryPercentage, 0) /
              evaluatedTopics.length
            ).toFixed(1)
          )
        : 0;
    const weakTopics = allTopics.filter((t) => t.hasSubmissions && t.masteryPercentage < 50);
    const weakTopicsCount = weakTopics.length;
    const weakTopic = weakTopics[0];
    const distinctWeakStudentIds = new Set<string>();
    for (const t of weakTopics) {
      for (const s of t.strugglingStudents || []) {
        distinctWeakStudentIds.add(String(s.id));
      }
    }
    const studentsNeedingSupportCount =
      distinctWeakStudentIds.size > 0
        ? distinctWeakStudentIds.size
        : weakTopic
          ? weakTopic.studentsBelow50Count
          : 0;

    const sortedByMastery = [...evaluatedTopics].sort(
      (a, b) => b.masteryPercentage - a.masteryPercentage
    );
    const strongestTopic = sortedByMastery[0] || null;
    const focusAreaTopic =
      weakTopic ||
      (evaluatedTopics.length > 0 ? sortedByMastery[sortedByMastery.length - 1] : null);

    return {
      kpis: {
        topicsAnalysed,
        averageMastery: avgMastery,
        weakTopicsCount,
        studentsNeedingSupportCount,
      },
      filterOptions: {
        academicGroups: groupList,
        subjects: subjectList,
        diagnosticTiers: [
          { id: 'ALL', label: 'All Categories' },
          { id: 'WEAK', label: 'Weak (< 50%)' },
          { id: 'GOOD', label: 'Good (50% – 74%)' },
          { id: 'VERY_GOOD', label: 'Very Good (≥ 75%)' },
        ],
      },
      selectedFilters: {
        academicGroupId: selectedGroup?.id || '',
        academicGroupName: selectedGroup?.name || 'All Groups',
        subjectId: selectedSubject?.id || '',
        subjectName: selectedSubject?.name || 'All Subjects',
        diagnosticStatus: filters.diagnosticStatus || 'ALL',
      },
      topics: allTopics,
      keyInsights: {
        focusArea: {
          title: 'Focus Area',
          description: focusAreaTopic
            ? `${focusAreaTopic.name} has the lowest mastery (${focusAreaTopic.masteryPercentage}%).`
            : topicsAnalysed > 0
              ? 'No weak topics identified across evaluated syllabus units.'
              : 'No syllabus topics recorded for this subject.',
          topicId: focusAreaTopic?.id || null,
        },
        strongestTopic: {
          title: 'Strongest Topic',
          description: strongestTopic
            ? `${strongestTopic.name} (${strongestTopic.masteryPercentage}%).`
            : topicsAnalysed > 0
              ? 'Pending graded assessments to determine cohort strengths.'
              : 'No topic performance evidence yet.',
          topicId: strongestTopic?.id || null,
        },
        studentsNeedingSupport: {
          title: 'Students Needing Support',
          description: weakTopic
            ? `${weakTopic.studentsBelow50Count} students are below 50% in ${weakTopic.name}.`
            : topicsAnalysed > 0
              ? 'All assessed students are currently performing at or above target threshold.'
              : 'No students flagged for remedial intervention.',
          count: weakTopic ? weakTopic.studentsBelow50Count : 0,
          topicId: weakTopic?.id || null,
        },
      },
      recommendedActions: weakTopic
        ? [
            `Review and reinforce ${weakTopic.name} topics.`,
            'Provide additional practice (MCQ and essay).',
            'Schedule a revision session for affected students.',
            'Monitor progress after the intervention.',
          ]
        : [
            'Create syllabus topics and learning materials for this subject.',
            'Publish MCQ or Essay coursework to collect diagnostic mastery evidence.',
            'Grade incoming student submissions to populate diagnostic tiers.',
            'Review cohort diagnostics regularly to identify learning gaps.',
          ],
    };
  }

  async assignRemedialPractice(
    teacherId: string,
    requesterRole: string | undefined,
    body: Record<string, any>
  ) {
    const {
      title,
      subjectId,
      academicGroupId,
      topicId,
      topicName,
      assignmentType,
      instructions,
      deadline,
      maxMark,
      studentIds,
    } = body;

    if (requesterRole !== USER_ROLES.ADMIN) {
      const assigned = await this.repository.isTeacherAssignedTo(
        teacherId,
        String(subjectId),
        String(academicGroupId)
      );
      if (!assigned) {
        throw new ForbiddenError(
          'You are not assigned to publish remedial tasks for this subject and academic group.'
        );
      }
    }

    if (!topicId && !topicName) {
      throw new BadRequestError('Target syllabus topic is required.', 'VALIDATION_ERROR');
    }

    const result = await this.repository.createRemedialAssignmentTransaction({
      teacherId,
      subjectId: String(subjectId),
      academicGroupId: String(academicGroupId),
      topicId: topicId ? String(topicId) : undefined,
      topicName: topicName ? String(topicName) : undefined,
      title: String(title).trim(),
      assignmentType: assignmentType === 'MCQ' ? 'MCQ' : 'ESSAY',
      instructions:
        String(instructions || '').trim() ||
        'Targeted diagnostic reinforcement assigned based on syllabus topic performance.',
      deadline: deadline ? String(deadline) : null,
      maxMark: maxMark ? Number(maxMark) : 100,
      studentIds: Array.isArray(studentIds) ? studentIds.map(String) : undefined,
    });

    void this.notifier?.notifyRemedialAssigned?.({
      teacherId,
      subjectId: String(subjectId),
      academicGroupId: String(academicGroupId),
      studentIds: Array.isArray(studentIds) ? studentIds.map(String) : undefined,
      title: String(title).trim(),
    });

    return {
      ...result,
      message: 'Remedial practice assignment created and student notifications sent.',
    };
  }

  async exportDiagnosticSummaryPdf(
    teacherId: string,
    requesterRole: string | undefined,
    filters: {
      academicGroupId?: string;
      subjectId?: string;
      diagnosticStatus?: string;
      search?: string;
    }
  ) {
    const diagnostics = await this.getPerformanceDiagnostics(teacherId, requesterRole, filters);
    const ctx = await this.repository.getDiagnosticPdfContext(teacherId);
    const generatedDate = new Date().toLocaleDateString('en-GB', {
      day: 'numeric',
      month: 'long',
      year: 'numeric',
    });

    const buffer = generateTeacherDiagnosticSummaryPdf({
      instituteName: ctx.instituteName,
      teacherName: ctx.teacherName,
      subjectName: diagnostics.selectedFilters.subjectName || 'Assigned Subject',
      academicGroupName: diagnostics.selectedFilters.academicGroupName || 'All Assigned Groups',
      generatedDate,
      kpis: diagnostics.kpis,
      topics: (diagnostics.topics as DiagnosticTopicCard[]).map((t) => ({
        name: t.name,
        masteryPercentage: Number(t.masteryPercentage) || 0,
        diagnosticTier: t.diagnosticTier,
        studentsBelow50Count: Number(t.studentsBelow50Count) || 0,
        totalStudentsAssessed: Number(t.totalStudentsAssessed) || 0,
        strugglingStudentNames: (t.strugglingStudents || []).map((s) => s.name),
      })),
    });

    const slugSubject = String(diagnostics.selectedFilters.subjectName || 'Diagnostic')
      .replace(/[^a-zA-Z0-9_-]/g, '_')
      .slice(0, 32);
    return {
      buffer,
      fileName: `${slugSubject}_Diagnostic_Summary.pdf`,
    };
  }

  async getMarksMeta(teacherId: string, requesterRole?: string) {
    return this.repository.getMarksMeta(teacherId, requesterRole === USER_ROLES.ADMIN);
  }

  async getPhysicalMarks(
    teacherId: string,
    requesterRole: string | undefined,
    filters: {
      yearId?: string;
      termId?: string;
      groupId?: string;
      subjectId?: string;
      status?: string;
      search?: string;
    }
  ) {
    const resolved = await this.repository.resolveDefaultFilters(
      teacherId,
      filters,
      requesterRole === USER_ROLES.ADMIN
    );
    if (
      requesterRole !== USER_ROLES.ADMIN &&
      resolved.targetGroupId &&
      resolved.targetSubjectId
    ) {
      const assigned = await this.repository.isTeacherAssignedTo(
        teacherId,
        resolved.targetSubjectId,
        resolved.targetGroupId
      );
      if (!assigned) {
        throw new ForbiddenError(
          'You are not assigned to view physical examination marks for this subject and group.'
        );
      }
    }
    if (
      !resolved.targetGroupId ||
      (!resolved.targetSubjectId && requesterRole !== USER_ROLES.ADMIN)
    ) {
      return {
        students: [],
        stats: { total: 0, marked: 0, pending: 0 },
        gradingScheme: {
          id: null,
          code: 'INTERNAL_STANDARD',
          name: 'Academy Physical Examination Scale (A-F)',
          version: 1,
          boundaries: DEFAULT_INTERNAL_EXAM_BOUNDARIES,
        },
        filters: {
          yearId: resolved.targetYearId,
          termId: resolved.targetTermId,
          groupId: resolved.targetGroupId,
          subjectId: resolved.targetSubjectId,
          status: filters.status || 'ALL',
        },
      };
    }

    const { students, courseworkRows, attendanceRows, gradingScheme } =
      await this.repository.fetchPhysicalMarksStudents(
        resolved.targetGroupId,
        resolved.targetTermId || null,
        resolved.targetSubjectId || null
      );

    const boundaries: InternalGradeBoundary[] =
      gradingScheme && Array.isArray(gradingScheme.boundaries) && gradingScheme.boundaries.length > 0
        ? gradingScheme.boundaries
        : DEFAULT_INTERNAL_EXAM_BOUNDARIES;

    const mcqMap = new Map<string, number>();
    const essayMap = new Map<string, number>();
    const attMap = new Map<string, { percentage: number | null; displayRate: string }>();

    for (const row of courseworkRows) {
      if (row.avg_mcq !== null && row.avg_mcq !== undefined) {
        mcqMap.set(row.student_id, Number(row.avg_mcq));
      }
      if (row.avg_essay !== null && row.avg_essay !== undefined) {
        essayMap.set(row.student_id, Number(row.avg_essay));
      }
    }

    for (const row of attendanceRows) {
      const attSummary = computeAttendanceSummary({
        presentDays: Number(row.present_days) || 0,
        absentDays: Number(row.absent_days) || 0,
        excusedDays: Number(row.excused_days) || 0,
        lateDays: Number(row.late_days) || 0,
      });
      attMap.set(row.student_id, {
        percentage: attSummary.percentage,
        displayRate: attSummary.displayRate,
      });
    }

    const studentRows = (students as PhysicalMarksRosterRow[]).map((st) => {
      const studentFullName = `${st.first_name || ''} ${st.last_name || ''}`.trim() || 'Student';
      const studentDisplayId = formatStudentCode(st.student_id);
      const maxMark = st.max_mark !== null && st.max_mark !== undefined ? Number(st.max_mark) : 100;
      const mark =
        st.awarded_mark !== null && st.awarded_mark !== undefined
          ? Number(st.awarded_mark)
          : null;
      const pct = mark !== null && maxMark > 0 ? Math.round((mark / maxMark) * 1000) / 10 : null;
      const isLocked = Boolean(st.is_locked);

      let grade: string | null = null;
      if (mark !== null) {
        grade =
          isLocked && st.awarded_grade_snapshot
            ? st.awarded_grade_snapshot
            : evaluateInternalGrade(pct, boundaries).grade;
      }

      const attInfo = attMap.get(st.student_id);
      return {
        studentId: st.student_id,
        studentDisplayId,
        studentName: studentFullName,
        email: st.email,
        physicalExamMark: mark,
        maxMark,
        percentage: pct,
        mcqAssignmentScore: mcqMap.has(st.student_id) ? mcqMap.get(st.student_id)! : null,
        essayAssignmentScore: essayMap.has(st.student_id) ? essayMap.get(st.student_id)! : null,
        attendancePercentage: attInfo ? attInfo.percentage : null,
        attendanceDisplayRate: attInfo ? attInfo.displayRate : 'No Data',
        grade,
        isLocked,
        isMarked: mark !== null,
      };
    });

    let filteredStudents = studentRows;
    if (filters.status === 'MARKED') {
      filteredStudents = filteredStudents.filter((s) => s.isMarked);
    } else if (filters.status === 'PENDING') {
      filteredStudents = filteredStudents.filter((s) => !s.isMarked);
    }

    if (filters.search && filters.search.trim()) {
      const q = filters.search.toLowerCase().trim();
      filteredStudents = filteredStudents.filter(
        (s) =>
          s.studentName.toLowerCase().includes(q) ||
          s.studentDisplayId.toLowerCase().includes(q) ||
          s.email.toLowerCase().includes(q)
      );
    }

    const totalCount = studentRows.length;
    const markedCount = studentRows.filter((s) => s.isMarked).length;

    return {
      students: filteredStudents,
      stats: {
        total: totalCount,
        marked: markedCount,
        pending: totalCount - markedCount,
      },
      gradingScheme: gradingScheme || {
        id: null,
        code: 'INTERNAL_STANDARD',
        name: 'Academy Physical Examination Scale (A-F)',
        version: 1,
        boundaries: DEFAULT_INTERNAL_EXAM_BOUNDARIES,
      },
      filters: {
        yearId: resolved.targetYearId,
        termId: resolved.targetTermId,
        groupId: resolved.targetGroupId,
        subjectId: resolved.targetSubjectId,
        status: filters.status || 'ALL',
      },
    };
  }

  async listExaminations(filters: {
    academicYearId?: string;
    academicTermId?: string;
    academicGroupId?: string;
  }) {
    const examinations = await this.repository.listExaminations(filters);
    return { examinations };
  }

  async createExamination(
    teacherId: string,
    requesterRole: string | undefined,
    body: Record<string, unknown>
  ) {
    const academicYearId = String(body.academicYearId || '').trim();
    const academicTermId = String(body.academicTermId || '').trim();
    const academicGroupId = String(body.academicGroupId || '').trim();
    const title = String(body.title || '').trim();
    const examType = String(body.examType || 'END_TERM').trim();
    const maxMark = Number(body.maxMark) || 100;
    const examDate = body.examDate ? String(body.examDate).trim() : null;

    if (!academicYearId || !academicTermId || !academicGroupId || !title) {
      throw new BadRequestError(
        'academicYearId, academicTermId, academicGroupId, and title are required.',
        'VALIDATION_ERROR'
      );
    }

    if (requesterRole !== USER_ROLES.ADMIN) {
      const assignedGroups = await this.repository.getAssignedSubjectsAndGroups(teacherId);
      const teachesGroup = assignedGroups.groupList.some(
        (g: { id: string }) => g.id === academicGroupId
      );
      if (!teachesGroup) {
        throw new ForbiddenError('You are not assigned to create examinations for this class.');
      }
    }

    const exam = await this.repository.createExamination({
      id: generateId('exm'),
      academicYearId,
      academicTermId,
      academicGroupId,
      title,
      examType,
      maxMark,
      examDate,
      createdBy: teacherId,
    });
    return { examination: exam, message: 'Examination created successfully.' };
  }

  async savePhysicalMarks(
    teacherId: string,
    requesterRole: string | undefined,
    body: Record<string, unknown>
  ) {
    const academicYearId = body.academicYearId as string | undefined;
    const academicTermId = body.academicTermId as string | undefined;
    const academicGroupId = body.academicGroupId as string | undefined;
    const examinationId = (body.examinationId as string | undefined) || null;
    const subjectId = body.subjectId as string | undefined;
    const marks = body.marks as Array<{ studentId?: string; mark?: number | string }> | undefined;
    const maxMark = body.maxMark as number | string | undefined;

    if (!academicYearId || !academicTermId || !academicGroupId || !subjectId) {
      throw new BadRequestError(
        'academicYearId, academicTermId, academicGroupId, and subjectId are required.',
        'MISSING_FIELDS'
      );
    }

    if (requesterRole !== USER_ROLES.ADMIN) {
      const assigned = await this.repository.isTeacherAssignedTo(
        teacherId,
        subjectId,
        academicGroupId,
        academicYearId
      );
      if (!assigned) {
        throw new ForbiddenError(
          'You are not assigned to enter physical examination marks for this subject and group.'
        );
      }
    }

    if (!Array.isArray(marks) || marks.length === 0) {
      throw new BadRequestError('No mark entries provided to save.', 'NO_MARKS');
    }

    if (typeof this.repository.findActiveEnrolledStudentIdsForClassSubject === 'function') {
      const eligibleIds = await this.repository.findActiveEnrolledStudentIdsForClassSubject(
        academicYearId,
        academicGroupId,
        subjectId
      );
      const eligibleSet = new Set(eligibleIds);
      const ineligibleIds = marks
        .map((m) => String(m.studentId || '').trim())
        .filter((sid) => sid && !eligibleSet.has(sid));
      if (ineligibleIds.length > 0) {
        throw new ForbiddenError(
          `Cannot record marks for students who are not actively enrolled in this class and subject (${ineligibleIds.join(', ')}).`
        );
      }
    }

    const effectiveMaxMark =
      maxMark !== undefined && maxMark !== null && Number(maxMark) > 0 ? Number(maxMark) : 100;

    const lockedStudentIds = await this.repository.findLockedPhysicalMarkStudents(
      academicTermId,
      subjectId,
      marks.map((m) => String(m.studentId)).filter(Boolean)
    );
    if (lockedStudentIds.length > 0) {
      throw new ConflictError(
        'Cannot modify physical exam marks because official term reports for this term have already been released.'
      );
    }

    const activeScheme = await this.repository.getActiveInternalExamScheme();
    const boundaries =
      activeScheme?.boundaries?.length ? activeScheme.boundaries : DEFAULT_INTERNAL_EXAM_BOUNDARIES;

    const validEntries: Array<{
      id: string;
      studentId: string;
      rawMark: number;
      gradeSnapshot: string;
    }> = [];
    for (const m of marks) {
      if (!m.studentId) continue;
      const rawMark = Number(m.mark);
      if (isNaN(rawMark) || rawMark < 0 || rawMark > effectiveMaxMark) {
        throw new BadRequestError(
          `Mark ${m.mark} for student ${m.studentId} must be between 0 and ${effectiveMaxMark}.`,
          'VALIDATION_ERROR'
        );
      }
      const pct = (rawMark / effectiveMaxMark) * 100;
      const gradeSnapshot = evaluateInternalGrade(pct, boundaries).grade;
      validEntries.push({
        id: generateId('pem'),
        studentId: String(m.studentId),
        rawMark,
        gradeSnapshot,
      });
    }

    if (validEntries.length === 0) {
      throw new BadRequestError(
        `No valid student marks (0-${effectiveMaxMark}) were provided.`,
        'VALIDATION_ERROR'
      );
    }

    await this.repository.batchUpsertPhysicalMarks({
      academicYearId,
      academicTermId,
      academicGroupId,
      examinationId,
      subjectId,
      teacherId,
      maxMark: effectiveMaxMark,
      gradingSchemeId: activeScheme?.id || null,
      entries: validEntries,
    });

    return {
      savedCount: validEntries.length,
      maxMark: effectiveMaxMark,
      message: `Successfully saved examination marks for ${validEntries.length} students.`,
    };
  }

  async getAttendance(
    teacherId: string,
    requesterRole: string | undefined,
    filters: { groupId?: string; termId?: string; search?: string }
  ) {
    const isAdmin = requesterRole === USER_ROLES.ADMIN;
    const raw = await this.repository.fetchTeacherAttendanceData({
      teacherId,
      isAdmin,
      groupId: filters.groupId,
      termId: filters.termId,
    });

    if (filters.groupId && !raw.selectedGroup && !isAdmin) {
      throw new ForbiddenError('You are not assigned to view attendance for this academic group.');
    }

    let students = (raw.roster as TeacherAttendanceRosterRow[]).map((row) => {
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

    if (filters.search && filters.search.trim()) {
      const q = filters.search.trim().toLowerCase();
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
            (withData.reduce((acc, s) => acc + (s.attendancePercentage ?? 0), 0) /
              withData.length) *
              10
          ) / 10
        : null;
    const eligibleCount = students.filter((s) => s.eligibilityStatus === 'ELIGIBLE').length;
    const below80Count = students.filter((s) => s.eligibilityStatus === 'AT_RISK').length;
    const noDataCount = students.filter((s) => s.eligibilityStatus === 'NO_DATA').length;

    return {
      groups: raw.groups,
      terms: (raw.terms as Array<{ id: string; name: string; start_date: string; end_date: string; is_current_session?: boolean }>).map((t) => ({
        id: t.id,
        name: t.name,
        startDate: t.start_date,
        endDate: t.end_date,
        isCurrent: Boolean(t.is_current_session),
      })),
      selectedGroupId: raw.selectedGroup?.id || '',
      selectedGroupName: raw.selectedGroup?.name || '',
      selectedTermId: raw.selectedTerm?.id || '',
      selectedTermName: raw.selectedTerm?.name || 'Current Term',
      summary: {
        totalStudents: students.length,
        averageAttendancePercentage: avgAttendance,
        eligibleCount,
        below80Count,
        noDataCount,
      },
      students,
    };
  }

  async getCambridgeMeta(teacherId: string, requesterRole: string | undefined) {
    return this.repository.getCambridgeMeta(teacherId, requesterRole === USER_ROLES.ADMIN);
  }

  async getCambridgeMarksRoster(
    teacherId: string,
    requesterRole: string | undefined,
    params: { seriesId: string; optionId: string; groupId: string }
  ) {
    if (!params.seriesId || !params.optionId || !params.groupId) {
      throw new BadRequestError('seriesId, optionId, and groupId are required.');
    }

    const meta = await this.repository.findCambridgeOptionAndSeries(
      params.seriesId,
      params.optionId
    );
    if (!meta.series || !meta.option) {
      throw new NotFoundError('Examination series or syllabus option not found.');
    }

    if (requesterRole !== USER_ROLES.ADMIN) {
      const assigned = await this.repository.isTeacherAssignedTo(
        teacherId,
        meta.option.subject_id,
        params.groupId
      );
      if (!assigned) {
        throw new ForbiddenError(
          'You are not assigned to enter Cambridge marks for this subject and academic group.'
        );
      }
    }

    const raw = await this.repository.fetchCambridgeRosterAndThresholds(
      params.seriesId,
      params.optionId,
      params.groupId,
      meta.option.subject_id
    );

    const entryByStudent = new Map<string, any>();
    for (const e of raw.entries) {
      entryByStudent.set(e.student_id, e);
    }

    const marksByEntry = new Map<string, Map<string, any>>();
    for (const cm of raw.componentMarks) {
      const m = marksByEntry.get(cm.student_exam_entry_id) || new Map<string, any>();
      m.set(cm.component_id, cm);
      marksByEntry.set(cm.student_exam_entry_id, m);
    }

    const students = (raw.students as CambridgeStudentRosterRow[]).map((stu) => {
      const entry = entryByStudent.get(stu.student_id);
      const compMap = entry
        ? marksByEntry.get(entry.entry_id) || new Map<string, (typeof raw.componentMarks)[number]>()
        : new Map<string, (typeof raw.componentMarks)[number]>();

      const componentsInput = (meta.components as CambridgeComponentRow[]).map((c) => {
        const cm = compMap.get(c.id);
        return {
          componentId: c.id,
          componentCode: c.component_code,
          maxRawMark: Number(c.max_raw_mark),
          weightFactor: Number(c.weight_factor),
          rawMark: cm && cm.raw_mark !== null && cm.raw_mark !== undefined ? Number(cm.raw_mark) : null,
          isAbsent: Boolean(cm?.is_absent),
          isOptional: Boolean(c.is_optional),
        };
      });

      const preview = evaluateCambridgeQualificationResult({
        qualificationType: meta.option.qualification_type as QualificationType,
        scaleCode: meta.option.scheme_code as CambridgeScaleCode,
        components: componentsInput,
        overallThresholds: raw.overallThresholds,
        asFallbackThresholds: raw.asFallbackThresholds,
        maxGradeCap: meta.option.max_grade_cap || null,
        pumEligible: Boolean(meta.option.pum_eligible),
        carryForwardSeriesDate: entry?.carry_forward_series_date || null,
        currentSeriesDate: meta.series.series_date || null,
      });

      const isLocked = entry?.result_status === 'RELEASED';
      return {
        studentId: stu.student_id,
        fullName: `${stu.first_name || ''} ${stu.last_name || ''}`.trim(),
        email: stu.email,
        entryId: entry?.entry_id || null,
        carriedForwardEntryId: entry?.carried_forward_entry_id || null,
        resultStatus: entry?.result_status || 'DRAFT',
        isLocked,
        awardedGrade: isLocked ? entry.awarded_grade : preview.awardedGrade,
        totalWeightedMark: isLocked
          ? entry.total_weighted_mark !== null
            ? Number(entry.total_weighted_mark)
            : null
          : preview.totalWeightedMark,
        pumScore: isLocked
          ? entry.pum_score !== null
            ? Number(entry.pum_score)
            : null
          : preview.pumScore,
        fallbackAsAwarded: isLocked
          ? Boolean(entry.fallback_as_awarded)
          : preview.fallbackAsAwarded,
        evaluationStatus: preview.status,
        carryForwardValid: preview.carryForwardValid,
        carryForwardWarning: preview.carryForwardWarning,
        components: componentsInput.map((ci) => {
          const computed = preview.componentBreakdown.find((b) => b.componentId === ci.componentId);
          return {
            componentId: ci.componentId,
            componentCode: ci.componentCode,
            maxRawMark: ci.maxRawMark,
            weightFactor: ci.weightFactor,
            rawMark: ci.rawMark,
            weightedMark: computed?.weightedMark ?? null,
            isAbsent: ci.isAbsent,
          };
        }),
      };
    });

    return {
      series: meta.series,
      option: {
        id: meta.option.id,
        subjectId: meta.option.subject_id,
        subjectName: meta.option.subject_name,
        subjectCode: meta.option.subject_code,
        qualificationType: meta.option.qualification_type,
        optionCode: meta.option.option_code,
        title: meta.option.title,
        schemeCode: meta.option.scheme_code,
        maxGradeCap: meta.option.max_grade_cap,
        pumEligible: Boolean(meta.option.pum_eligible),
      },
      components: (meta.components as CambridgeComponentRow[]).map((c) => ({
        id: c.id,
        componentCode: c.component_code,
        title: c.title,
        maxRawMark: Number(c.max_raw_mark),
        weightFactor: Number(c.weight_factor),
        weightedMaxMark: Number(c.weighted_max_mark),
        isOptional: Boolean(c.is_optional),
      })),
      thresholdsConfigured:
        raw.overallThresholds.length > 0 || meta.option.scheme_code === 'CAIE_CHECKPOINT_50',
      thresholdsCount: raw.overallThresholds.length,
      students,
    };
  }

  async saveCambridgeComponentMarks(
    teacherId: string,
    requesterRole: string | undefined,
    body: Record<string, unknown>
  ) {
    const seriesId = String(body.examinationSeriesId || '');
    const optionId = String(body.syllabusOptionId || '');
    const groupId = String(body.academicGroupId || '');
    const rawEntries = (Array.isArray(body.entries) ? body.entries : []) as CambridgeMarkInputEntry[];

    const meta = await this.repository.findCambridgeOptionAndSeries(seriesId, optionId);
    if (!meta.series || !meta.option) {
      throw new NotFoundError('Examination series or syllabus option not found.');
    }

    if (requesterRole !== USER_ROLES.ADMIN) {
      const assigned = await this.repository.isTeacherAssignedTo(
        teacherId,
        meta.option.subject_id,
        groupId
      );
      if (!assigned) {
        throw new ForbiddenError(
          'You are not assigned to enter Cambridge marks for this subject and academic group.'
        );
      }
    }

    const componentMetaMap = new Map<string, { maxRawMark: number; weightFactor: number }>();
    for (const c of meta.components) {
      componentMetaMap.set(c.id, {
        maxRawMark: Number(c.max_raw_mark),
        weightFactor: Number(c.weight_factor),
      });
    }

    for (const entry of rawEntries) {
      if (entry.carriedForwardEntryId) {
        const cf = await this.repository.findCarryForwardDate(String(entry.carriedForwardEntryId));
        if (!cf) {
          throw new NotFoundError('Carried-forward AS Level exam entry not found.');
        }
        const cfCheck = isCarryForwardWithinWindow(cf.series_date, meta.series.series_date);
        if (!cfCheck.valid) {
          throw new BadRequestError(
            cfCheck.warning || 'AS carry-forward exceeds 13-month Cambridge limit.',
            'CARRY_FORWARD_EXPIRED'
          );
        }
      }

      for (const comp of entry.components || []) {
        const cMeta = componentMetaMap.get(comp.componentId);
        if (!cMeta) {
          throw new BadRequestError(`Unknown assessment component ${comp.componentId}.`);
        }
        if (!comp.isAbsent && comp.rawMark !== null && comp.rawMark !== undefined) {
          const val = Number(comp.rawMark);
          if (!Number.isFinite(val) || val < 0 || val > cMeta.maxRawMark) {
            throw new BadRequestError(
              `Raw mark ${val} exceeds valid component range (0 - ${cMeta.maxRawMark}).`,
              'VALIDATION_ERROR'
            );
          }
        }
      }
    }

    const entriesPayload = rawEntries.map((e) => ({
      studentId: String(e.studentId),
      carriedForwardEntryId: e.carriedForwardEntryId ? String(e.carriedForwardEntryId) : null,
      components: e.components.map((c) => ({
        componentId: String(c.componentId),
        rawMark:
          c.isAbsent || c.rawMark === null || c.rawMark === undefined
            ? null
            : Number(c.rawMark),
        isAbsent: Boolean(c.isAbsent),
      })),
    }));

    try {
      await this.repository.saveCambridgeComponentMarksTransaction({
        teacherId,
        seriesId,
        optionId,
        groupId,
        thresholdVersionUsed: null,
        schemeVersionUsed: Number(meta.option.scheme_version) || 1,
        componentMetaMap,
        entries: entriesPayload,
      });
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : String(err || '');
      if (msg.startsWith('LOCKED_RESULT:')) {
        throw new ConflictError(
          'Cannot overwrite Cambridge component marks because official qualification results have already been released.'
        );
      }
      throw err;
    }

    // Recompute DRAFT evaluation records for all saved students server-side
    const roster = await this.getCambridgeMarksRoster(teacherId, requesterRole, {
      seriesId,
      optionId,
      groupId,
    });
    const rawThresh = await this.repository.fetchCambridgeRosterAndThresholds(
      seriesId,
      optionId,
      groupId,
      meta.option.subject_id
    );
    const threshVer =
      rawThresh.overallThresholds.length > 0
        ? rawThresh.overallThresholds[0].thresholdVersion
        : null;

    const savedStudentIds = new Set(rawEntries.map((e) => String(e.studentId)));
    for (const s of roster.students) {
      if (savedStudentIds.has(s.studentId) && s.entryId && !s.isLocked) {
        await this.repository.upsertDraftQualificationResult({
          entryId: s.entryId,
          totalWeightedMark: s.totalWeightedMark,
          awardedGrade: s.awardedGrade,
          pumScore: s.pumScore,
          isUngraded: s.evaluationStatus === 'UNGRADED' || s.evaluationStatus === 'ABSENT_OR_INCOMPLETE',
          fallbackAsAwarded: s.fallbackAsAwarded,
          thresholdVersionUsed: threshVer,
          gradingSchemeVersionUsed: Number(meta.option.scheme_version) || 1,
        });
      }
    }

    return {
      message: `Saved Cambridge component marks for ${rawEntries.length} candidate(s).`,
      savedCount: rawEntries.length,
      roster,
    };
  }
}

export const teacherMarksService = new TeacherMarksService(teacherMarksRepository);
