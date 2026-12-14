import { USER_ROLES } from '@lpf/shared';
import { BadRequestError, ForbiddenError } from '../../core/AppError';
import {
  TeacherMarksRepository,
  teacherMarksRepository,
} from './teacherMarks.repository';

/**
 * Business Logic Layer for Teacher Performance Diagnostics & Physical Exam Marks.
 */
export class TeacherMarksService {
  constructor(private readonly repository: TeacherMarksRepository) {}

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

    let allTopics: any[] = [];

    if (selectedSubject) {
      const { topics, strugglingByTopic, studentsByTopic } =
        await this.repository.getTopicPerformance(selectedSubject.id, targetGroupId);

      allTopics = topics.map((row: any) => {
        const hasSubmissions = Number(row.graded_submissions_count) > 0;
        const mastery = hasSubmissions ? Number(row.avg_mastery) : 0;
        let tier = 'Pending Submissions';
        let tierColor: 'red' | 'amber' | 'green' = 'amber';
        let supportNote = 'No graded submissions yet';

        if (hasSubmissions) {
          if (mastery < 50) {
            tier = 'Weak (< 50%)';
            tierColor = 'red';
            supportNote = 'Needs revision';
          } else if (mastery >= 75) {
            tier = 'Very Good (≥ 75%)';
            tierColor = 'green';
            supportNote = 'Mastery demonstrated';
          } else {
            tier = 'Good (50% – 74%)';
            tierColor = 'amber';
            supportNote = mastery >= 65 ? 'Stable level' : 'Borderline pass';
          }
        }

        const rawStruggling = strugglingByTopic.get(row.topic_id) || [];
        const strugglingStudents = rawStruggling.map((s: any, idx: number) => ({
          id: s.id,
          name: s.name,
          studentId: `LPF-ST-${String(idx + 1).padStart(3, '0')}`,
          email: s.email,
          score: Number(s.score) || 0,
          status: 'Weak (< 50%)',
          lastAssessment: s.last_assessment || `${row.topic_name} Assessment`,
          completedTasks: Number(s.completed_tasks) || 1,
        }));

        const rawAllStudents = studentsByTopic.get(row.topic_id) || [];
        const studentPerformances = rawAllStudents.map((s: any, idx: number) => {
          const score = Number(s.score) || 0;
          const stuTier =
            score < 50
              ? 'Weak (< 50%)'
              : score >= 75
                ? 'Very Good (≥ 75%)'
                : 'Good (50% – 74%)';
          return {
            id: s.id,
            name: s.name,
            studentId: `LPF-ST-${String(idx + 1).padStart(3, '0')}`,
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
    const weakTopicsCount = allTopics.filter(
      (t) => t.hasSubmissions && t.masteryPercentage < 50
    ).length;
    const weakTopic = allTopics.find((t) => t.hasSubmissions && t.masteryPercentage < 50);
    const studentsNeedingSupportCount = weakTopic ? weakTopic.studentsBelow50Count : 0;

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
    const resolved = await this.repository.resolveDefaultFilters(teacherId, filters);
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
    if (!resolved.targetGroupId) {
      return {
        students: [],
        stats: { total: 0, marked: 0, pending: 0 },
        filters: {
          yearId: resolved.targetYearId,
          termId: resolved.targetTermId,
          groupId: resolved.targetGroupId,
          subjectId: resolved.targetSubjectId,
          status: filters.status || 'ALL',
        },
      };
    }

    const { students, courseworkRows, attendanceRows } =
      await this.repository.fetchPhysicalMarksStudents(
        resolved.targetGroupId,
        resolved.targetTermId || null,
        resolved.targetSubjectId || null
      );

    const mcqMap = new Map<string, number>();
    const essayMap = new Map<string, number>();
    const attMap = new Map<string, number>();

    for (const row of courseworkRows) {
      if (row.avg_mcq !== null && row.avg_mcq !== undefined) {
        mcqMap.set(row.student_id, Number(row.avg_mcq));
      }
      if (row.avg_essay !== null && row.avg_essay !== undefined) {
        essayMap.set(row.student_id, Number(row.avg_essay));
      }
    }

    for (const row of attendanceRows) {
      const totalAtt = row.total_records || 0;
      const presentAtt = row.present_records || 0;
      if (totalAtt > 0) {
        attMap.set(row.student_id, Math.round((presentAtt / totalAtt) * 100));
      }
    }

    const studentRows = students.map((st: any, idx: number) => {
      const studentFullName = `${st.first_name || ''} ${st.last_name || ''}`.trim() || 'Student';
      const studentDisplayId = `LPF-ST-${String(idx + 1).padStart(4, '0')}`;
      const mark =
        st.awarded_mark !== null && st.awarded_mark !== undefined
          ? Number(st.awarded_mark)
          : null;

      let grade: string | null = null;
      if (mark !== null) {
        if (mark >= 75) grade = 'A';
        else if (mark >= 65) grade = 'B';
        else if (mark >= 55) grade = 'C';
        else if (mark >= 40) grade = 'S';
        else grade = 'F';
      }

      return {
        studentId: st.student_id,
        studentDisplayId,
        studentName: studentFullName,
        email: st.email,
        physicalExamMark: mark,
        mcqAssignmentScore: mcqMap.has(st.student_id) ? mcqMap.get(st.student_id)! : null,
        essayAssignmentScore: essayMap.has(st.student_id) ? essayMap.get(st.student_id)! : null,
        attendancePercentage: attMap.has(st.student_id) ? attMap.get(st.student_id)! : null,
        grade,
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
      filters: {
        yearId: resolved.targetYearId,
        termId: resolved.targetTermId,
        groupId: resolved.targetGroupId,
        subjectId: resolved.targetSubjectId,
        status: filters.status || 'ALL',
      },
    };
  }

  async savePhysicalMarks(
    teacherId: string,
    requesterRole: string | undefined,
    body: Record<string, any>
  ) {
    const { academicYearId, academicTermId, academicGroupId, subjectId, marks } = body;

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
        academicGroupId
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

    const validEntries: Array<{ id: string; studentId: string; rawMark: number }> = [];
    for (const m of marks) {
      if (!m.studentId) continue;
      const rawMark = Number(m.mark);
      if (isNaN(rawMark) || rawMark < 0 || rawMark > 100) continue;
      validEntries.push({
        id: `pem_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`,
        studentId: String(m.studentId),
        rawMark,
      });
    }

    if (validEntries.length === 0) {
      throw new BadRequestError(
        'No valid student marks (0-100) were provided.',
        'VALIDATION_ERROR'
      );
    }

    await this.repository.batchUpsertPhysicalMarks({
      academicYearId,
      academicTermId,
      academicGroupId,
      subjectId,
      teacherId,
      entries: validEntries,
    });

    return {
      savedCount: validEntries.length,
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

    let students = raw.roster.map((row: any) => {
      const presentDays = Number(row.present_days) || 0;
      const absentDays = Number(row.absent_days) || 0;
      const excusedDays = Number(row.excused_days) || 0;
      const totalDays = Number(row.total_days) || 0;
      const percentage =
        totalDays > 0
          ? Math.min(100, Math.round(((presentDays + excusedDays) / totalDays) * 100))
          : 0;

      return {
        studentId: row.student_id,
        studentCode: `LPF-ST-${String(row.student_id).slice(-4).toUpperCase()}`,
        fullName: `${row.first_name || ''} ${row.last_name || ''}`.trim(),
        email: row.email,
        presentDays,
        absentDays,
        excusedDays,
        totalDays,
        attendancePercentage: percentage,
        isEligible: totalDays === 0 || percentage >= 80,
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

    const avgAttendance =
      students.length > 0
        ? Math.round(
            students.reduce((acc, s) => acc + s.attendancePercentage, 0) / students.length
          )
        : 0;
    const below80Count = students.filter((s) => s.totalDays > 0 && s.attendancePercentage < 80).length;

    return {
      groups: raw.groups,
      terms: raw.terms.map((t: any) => ({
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
        eligibleCount: students.length - below80Count,
        below80Count,
      },
      students,
    };
  }
}

export const teacherMarksService = new TeacherMarksService(teacherMarksRepository);
