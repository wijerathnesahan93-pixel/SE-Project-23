import {
  computeAttendanceSummary,
  DEFAULT_INTERNAL_EXAM_BOUNDARIES,
  evaluateInternalGrade,
  formatStudentCode,
  isCarryForwardWithinWindow,
  USER_ROLES,
  type InternalGradeBoundary,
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
import {
  buildDiagnosticTopicCards,
  DiagnosticTopicCard,
  DiagnosticTopicDbRow,
  filterDiagnosticTopics,
  summarizeDiagnosticInsights,
} from './teacherMarks.diagnostics.helper';
import {
  buildTeacherAttendanceResponse,
  type TeacherAttendanceRosterRow,
  type TeacherAttendanceTermRow,
} from './teacherMarks.attendance.helper';
import {
  buildCambridgeComponentMetaMap,
  type CambridgeComponentMarkRow,
  type CambridgeComponentRow,
  type CambridgeEntryRow,
  type CambridgeMarkInputEntry,
  type CambridgeStudentRosterRow,
  formatCambridgeMarksRoster,
  validateAndNormalizeCambridgeEntries,
} from './teacherMarks.cambridge.helper';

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
      allTopics = buildDiagnosticTopicCards({
        topics: topics as DiagnosticTopicDbRow[],
        strugglingByTopic,
        studentsByTopic,
      });
    }

    allTopics = filterDiagnosticTopics(allTopics, filters);
    const { kpis, keyInsights, recommendedActions } = summarizeDiagnosticInsights(allTopics);

    return {
      kpis,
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
      keyInsights,
      recommendedActions,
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

  async listExaminations(
    teacherId: string,
    requesterRole: string | undefined,
    filters: {
      academicYearId?: string;
      academicTermId?: string;
      academicGroupId?: string;
    }
  ) {
    const isAdmin = requesterRole === USER_ROLES.ADMIN;
    if (!isAdmin && filters.academicGroupId) {
      const assignedGroups = await this.repository.getAssignedSubjectsAndGroups(teacherId);
      const teachesGroup = assignedGroups.groupList.some(
        (g: { id: string }) => g.id === filters.academicGroupId
      );
      if (!teachesGroup) {
        throw new ForbiddenError('You are not assigned to view examinations for this class.');
      }
    }
    const examinations = await this.repository.listExaminations(
      filters,
      isAdmin ? undefined : teacherId
    );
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

    return buildTeacherAttendanceResponse({
      roster: raw.roster as TeacherAttendanceRosterRow[],
      groups: raw.groups,
      terms: raw.terms as TeacherAttendanceTermRow[],
      selectedGroup: raw.selectedGroup,
      selectedTerm: raw.selectedTerm,
      search: filters.search,
    });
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

    if (meta.series?.status === 'LOCKED' || meta.series?.status === 'PUBLISHED') {
      throw new ConflictError(
        `Examination series is ${meta.series.status} and cannot be modified.`,
        'SERIES_LOCKED'
      );
    }

    const raw = await this.repository.fetchCambridgeRosterAndThresholds(
      params.seriesId,
      params.optionId,
      params.groupId,
      meta.option.subject_id
    );

    return formatCambridgeMarksRoster({
      series: meta.series,
      option: meta.option,
      components: meta.components as CambridgeComponentRow[],
      raw: {
        students: raw.students as CambridgeStudentRosterRow[],
        entries: raw.entries as CambridgeEntryRow[],
        componentMarks: raw.componentMarks as CambridgeComponentMarkRow[],
        overallThresholds: raw.overallThresholds,
        asFallbackThresholds: raw.asFallbackThresholds,
      },
    });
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

    if (meta.series?.status === 'LOCKED' || meta.series?.status === 'PUBLISHED') {
      throw new ConflictError(
        `Examination series is ${meta.series.status} and cannot be modified.`,
        'SERIES_LOCKED'
      );
    }

    const componentMetaMap = buildCambridgeComponentMetaMap(meta.components);
    for (const entry of rawEntries) {
      if (entry.carriedForwardEntryId) {
        const cf = await this.repository.findCarryForwardDate(String(entry.carriedForwardEntryId));
        if (!cf) {
          throw new NotFoundError('Carried-forward AS Level exam entry not found.');
        }
        if (cf.student_id !== String(entry.studentId)) {
          throw new BadRequestError(
            'Carried-forward entry belongs to a different student.',
            'CARRY_FORWARD_OWNER_MISMATCH'
          );
        }
        if (cf.subject_id !== meta.option.subject_id) {
          throw new BadRequestError(
            'Carried-forward entry belongs to a different subject.',
            'CARRY_FORWARD_SUBJECT_MISMATCH'
          );
        }
        if (cf.qualification_type !== 'AS_LEVEL') {
          throw new BadRequestError(
            'Only AS Level exam entries can be carried forward.',
            'CARRY_FORWARD_QUALIFICATION_INVALID'
          );
        }
        const cfCheck = isCarryForwardWithinWindow(cf.series_date, meta.series.series_date);
        if (!cfCheck.valid) {
          throw new BadRequestError(
            cfCheck.warning || 'AS carry-forward exceeds 13-month Cambridge limit.',
            'CARRY_FORWARD_EXPIRED'
          );
        }
      }
    }
    const entriesPayload = validateAndNormalizeCambridgeEntries(rawEntries, componentMetaMap);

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
