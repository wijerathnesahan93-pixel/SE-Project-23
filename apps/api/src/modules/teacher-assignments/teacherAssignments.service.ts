import { USER_ROLES, getDiagnosticTier } from '@lpf/shared';
import {
  AppError,
  BadRequestError,
  ForbiddenError,
  NotFoundError,
} from '../../core/AppError';
import { storageService } from '../../services/storage.service';
import {
  NotificationsService,
  notificationsService,
} from '../notifications/notifications.service';
import {
  TeacherAssignmentsRepository,
  teacherAssignmentsRepository,
} from './teacherAssignments.repository';

/**
 * Business Logic Layer for Teacher Assignments, MCQ Builder, Essay Grading, and Analytics.
 */
export class TeacherAssignmentsService {
  constructor(
    private readonly repository: TeacherAssignmentsRepository,
    private readonly notifier?: NotificationsService
  ) {}

  private async assertTeacherAuthorizedForAssignment(
    asg: { created_by: string; subject_id: string; academic_group_id: string },
    teacherId: string,
    requesterRole: string | undefined,
    errorMessage: string
  ): Promise<void> {
    if (requesterRole === USER_ROLES.ADMIN || asg.created_by === teacherId) {
      return;
    }
    const isAssigned = await this.repository.isTeacherAssignedTo(
      teacherId,
      asg.subject_id,
      asg.academic_group_id
    );
    if (!isAssigned) {
      throw new ForbiddenError(errorMessage);
    }
  }

  async listAssignments(
    teacherId: string,
    filters: { search?: string; academicGroupId?: string; assignmentType?: string; status?: string }
  ) {
    const raw = await this.repository.listAssignmentsData(teacherId);

    const groupCountMap: Record<string, number> = {};
    raw.groupCounts.forEach((r: any) => {
      groupCountMap[r.academic_group_id] = r.count;
    });

    const subsMap: Record<string, { total: number; graded: number }> = {};
    raw.submissionStats.forEach((r: any) => {
      subsMap[r.assignment_id] = { total: r.total_subs, graded: r.graded_subs };
    });

    let items = raw.assignments.map((row: any) => {
      const metrics = subsMap[row.id] || { total: 0, graded: 0 };
      const totalEnrolled = groupCountMap[row.group_id] || 42;
      const pendingGrading = Math.max(0, metrics.total - metrics.graded);
      const now = new Date();
      const deadlineDate = new Date(row.deadline);

      let computedStatus = 'Active';
      if (!row.is_published) {
        computedStatus = 'Draft';
      } else if (now > deadlineDate && pendingGrading === 0 && metrics.total > 0) {
        computedStatus = 'Done';
      } else if (now > deadlineDate) {
        computedStatus = 'Closed';
      }

      return {
        id: row.id,
        title: row.title,
        instructions: row.instructions,
        assignmentType: row.assignment_type,
        deadline: row.deadline,
        maxMark: parseFloat(row.max_mark) || 100,
        isPublished: row.is_published,
        publishedAt: row.published_at,
        createdAt: row.created_at,
        questionPaperName: row.question_paper_name,
        questionPaperUrl: row.question_paper_url,
        questionPaperSize: row.question_paper_size,
        subject: {
          id: row.subject_id,
          name: row.subject_name,
          code: row.subject_code,
        },
        academicGroup: {
          id: row.group_id,
          name: row.group_name,
          totalEnrolled,
        },
        topic: {
          id: row.topic_id,
          name: row.topic_name,
        },
        submissionsCount: metrics.total,
        gradedCount: metrics.graded,
        pendingGradingCount: pendingGrading,
        autoMarked: row.assignment_type === 'MCQ',
        status: computedStatus,
      };
    });

    if (filters.search && filters.search.trim() !== '') {
      const q = filters.search.trim().toLowerCase();
      items = items.filter(
        (i) =>
          i.title.toLowerCase().includes(q) ||
          i.topic.name.toLowerCase().includes(q) ||
          i.academicGroup.name.toLowerCase().includes(q) ||
          i.subject.name.toLowerCase().includes(q)
      );
    }

    if (filters.academicGroupId && filters.academicGroupId !== 'ALL') {
      items = items.filter(
        (i) =>
          i.academicGroup.id === filters.academicGroupId ||
          i.academicGroup.name === filters.academicGroupId
      );
    }

    if (filters.assignmentType && filters.assignmentType !== 'ALL') {
      items = items.filter((i) => i.assignmentType === filters.assignmentType);
    }

    if (filters.status && filters.status !== 'ALL') {
      items = items.filter(
        (i) => i.status.toLowerCase() === filters.status!.toLowerCase()
      );
    }

    return items;
  }

  async createAssignment(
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
      instructions,
      assignmentType,
      deadline,
      maxMark,
      isPublished,
      questionPaperFile,
    } = body;

    if (!title || !subjectId || !academicGroupId) {
      throw new BadRequestError(
        'Title, subject, and target class are required.',
        'VALIDATION_ERROR'
      );
    }

    if (requesterRole !== USER_ROLES.ADMIN) {
      const isAssigned = await this.repository.isTeacherAssignedTo(
        teacherId,
        subjectId,
        academicGroupId
      );
      if (!isAssigned) {
        throw new ForbiddenError(
          'You are not assigned to teach this subject for the selected academic group.'
        );
      }
    }

    const termId = await this.repository.findCurrentTermIdForGroup(academicGroupId);
    if (!termId) {
      throw new AppError(
        'No current in-progress term is selected for this class. Ask an administrator to choose the ongoing term in Class Terms.',
        409,
        'ACADEMIC_TERM_REQUIRED'
      );
    }

    const resolvedTopicId =
      topicId || (await this.repository.findOrCreateTopic(subjectId, topicName));
    const assignmentId = `asg_${Date.now()}_${Math.random().toString(36).substring(2, 6)}`;
    const deadlineVal = deadline
      ? new Date(deadline)
      : new Date(Date.now() + 7 * 24 * 60 * 60 * 1000);
    const cleanMaxMark = Number(maxMark) || 100.0;
    const cleanType = assignmentType === 'MCQ' ? 'MCQ' : 'ESSAY';
    const cleanPublished = Boolean(isPublished);

    await this.repository.createAssignment({
      assignmentId,
      subjectId,
      academicGroupId,
      termId,
      topicId: resolvedTopicId,
      title: String(title).trim(),
      instructions: instructions
        ? String(instructions).trim()
        : 'Complete all questions according to guidelines.',
      assignmentType: cleanType,
      deadline: deadlineVal,
      maxMark: cleanMaxMark,
      isPublished: cleanPublished,
      publishedAt: cleanPublished ? new Date() : null,
      teacherId,
      questionPaperName: questionPaperFile?.fileName || null,
      questionPaperUrl: questionPaperFile?.fileUrl || null,
      questionPaperSize: questionPaperFile?.fileSizeBytes || null,
    });

    if (cleanPublished) {
      void this.notifier?.notifyAssignmentPublished({
        teacherId,
        subjectId,
        academicGroupId,
        title: String(title).trim(),
      });
    }

    return {
      id: assignmentId,
      title: String(title).trim(),
      assignmentType: cleanType,
      isPublished: cleanPublished,
      message: 'Assignment created successfully.',
    };
  }

  async getMeta(teacherId: string) {
    const raw = await this.repository.getAssignmentsMeta(teacherId);
    return {
      subjects: raw.subjects,
      assignedClasses: raw.assignedClasses,
      topics: raw.topics.map((t: any, idx: number) => ({
        id: t.id,
        subjectId: t.subject_id,
        name: t.name,
        code: `TOP-${String(idx + 1).padStart(2, '0')}`,
      })),
    };
  }

  async getAssignment(id: string, teacherId: string, requesterRole: string | undefined) {
    const asg = await this.repository.findAssignmentAuthMeta(id);
    if (!asg) {
      throw new NotFoundError('Assignment not found.');
    }

    await this.assertTeacherAuthorizedForAssignment(
      asg,
      teacherId,
      requesterRole,
      'You are not authorized to access this assignment.'
    );

    const res = await this.repository.getAssignmentDetail(id);
    if (!res) {
      throw new NotFoundError('Assignment not found.');
    }

    const { row, availableTopics } = res;
    return {
      id: row.id,
      title: row.title,
      instructions: row.instructions,
      assignmentType: row.assignment_type,
      deadline: row.deadline,
      maxMark: parseFloat(row.max_mark),
      isPublished: row.is_published,
      publishedAt: row.published_at,
      questionPaperName: row.question_paper_name,
      questionPaperUrl: row.question_paper_url,
      questionPaperSize: row.question_paper_size,
      subject: { id: row.subject_id, name: row.subject_name, code: row.subject_code },
      academicGroup: { id: row.academic_group_id, name: row.group_name },
      topic: { id: row.topic_id, name: row.topic_name },
      availableTopics: availableTopics.map((t: any, idx: number) => ({
        id: t.id,
        name: t.name,
        code: `TOP-${String(idx + 1).padStart(2, '0')}`,
      })),
    };
  }

  async updateAssignment(
    id: string,
    teacherId: string,
    requesterRole: string | undefined,
    body: Record<string, any>
  ) {
    const asg = await this.repository.findAssignmentAuthMeta(id);
    if (!asg) {
      throw new NotFoundError('Assignment not found.');
    }

    await this.assertTeacherAuthorizedForAssignment(
      asg,
      teacherId,
      requesterRole,
      'You are not authorized to modify this assignment.'
    );

    const { title, instructions, deadline, maxMark, isPublished } = body;
    await this.repository.updateAssignment(id, {
      title,
      instructions,
      deadline: deadline ? new Date(deadline) : null,
      maxMark,
      isPublished,
    });

    return { id, message: 'Assignment updated successfully.' };
  }

  async deleteAssignment(id: string, teacherId: string, requesterRole: string | undefined) {
    const asg = await this.repository.findAssignmentAuthMeta(id);
    if (!asg) {
      throw new NotFoundError('Assignment not found.');
    }

    await this.assertTeacherAuthorizedForAssignment(
      asg,
      teacherId,
      requesterRole,
      'You are not authorized to delete this assignment.'
    );

    await this.repository.deleteAssignment(id);
    return { message: 'Assignment deleted successfully.' };
  }

  async getQuestions(assignmentId: string, teacherId: string, requesterRole: string | undefined) {
    const asg = await this.repository.findAssignmentAuthMeta(assignmentId);
    if (!asg) {
      throw new NotFoundError('Assignment not found.');
    }

    await this.assertTeacherAuthorizedForAssignment(
      asg,
      teacherId,
      requesterRole,
      'You are not authorized to access questions for this assignment.'
    );

    const rows = await this.repository.getMcqQuestions(assignmentId);
    return rows.map((q: any) => ({
      id: q.id,
      title: q.title || '',
      questionText: q.question_text,
      optionA: q.option_a,
      optionB: q.option_b,
      optionC: q.option_c,
      optionD: q.option_d,
      correctOption: q.correct_option,
      allocatedMarks: parseFloat(q.allocated_marks) || 1.0,
      imageUrl: q.image_url || null,
      sortOrder: q.sort_order,
      solutionRationale: q.solution_rationale || '',
      topicId: q.topic_id,
      topicName: q.topic_name || '',
    }));
  }

  async saveQuestions(
    assignmentId: string,
    requesterId: string,
    requesterRole: string | undefined,
    body: Record<string, any>
  ) {
    const { questions, isPublished } = body;
    if (!Array.isArray(questions) || questions.length === 0) {
      throw new BadRequestError('Questions array is required.', 'VALIDATION_ERROR');
    }

    const existingSubs = await this.repository.countSubmissionsForAssignment(assignmentId);
    if (existingSubs > 0) {
      throw new BadRequestError(
        'Cannot modify MCQ questions after student submissions have commenced (US-038).',
        'ACTIVE_SUBMISSIONS_EXIST'
      );
    }

    const asgRow = await this.repository.findAssignmentAuthMeta(assignmentId);
    if (!asgRow) {
      throw new NotFoundError('Assignment not found.');
    }

    await this.assertTeacherAuthorizedForAssignment(
      asgRow,
      requesterId,
      requesterRole,
      'Not authorized to edit questions for this assignment.'
    );

    await this.repository.replaceMcqQuestionsTransaction(
      assignmentId,
      asgRow.topic_id,
      questions,
      isPublished
    );

    return {
      savedCount: questions.length,
      isPublished: Boolean(isPublished),
      message: isPublished
        ? 'Assessment published successfully.'
        : 'Draft questions saved successfully.',
    };
  }

  async getSubmissions(
    assignmentId: string,
    teacherId: string,
    requesterRole: string | undefined,
    filters: { search?: string; status?: string }
  ) {
    const asg = await this.repository.findAssignmentAuthMeta(assignmentId);
    if (!asg) {
      throw new NotFoundError('Assignment not found.');
    }

    await this.assertTeacherAuthorizedForAssignment(
      asg,
      teacherId,
      requesterRole,
      'You are not authorized to view submissions for this assignment.'
    );

    const { submissions, verBySub, filesByVer } =
      await this.repository.getSubmissionsWithFiles(assignmentId);

    let items = submissions.map((row: any) => {
      const ver = verBySub[row.submission_id];
      const rawFiles = ver ? filesByVer[ver.id] || [] : [];
      const files = rawFiles.map((f: any) => ({
        id: f.id,
        fileName: f.file_name,
        fileUrl: f.file_url,
        fileSizeBytes: parseInt(f.file_size_bytes, 10) || 1048576,
        fileSizeFormatted: `${((parseInt(f.file_size_bytes, 10) || 1048576) / (1024 * 1024)).toFixed(1)} MB`,
      }));
      const fullName = `${row.first_name} ${row.last_name}`.trim();
      const initials = `${row.first_name[0] || 'S'}${row.last_name[0] || 'T'}`.toUpperCase();
      const studentCode = `[LPF-ST-${row.student_id.slice(-4).toUpperCase()}]`;

      return {
        id: row.submission_id,
        student: {
          id: row.student_id,
          fullName,
          initials,
          studentCode,
          email: row.student_email,
        },
        status: row.status,
        submittedAt: ver?.submitted_at || new Date().toISOString(),
        awardedMark:
          row.final_score !== null
            ? parseFloat(row.final_score)
            : ver?.awarded_mark !== null
              ? parseFloat(ver?.awarded_mark)
              : null,
        percentage:
          row.final_percentage !== null
            ? parseFloat(row.final_percentage)
            : ver?.percentage !== null
              ? parseFloat(ver?.percentage)
              : null,
        feedback: row.final_feedback || ver?.teacher_feedback || '',
        submittedFile: files[0] || null,
        studentNote: 'Coursework submission attached for evaluation.',
      };
    });

    if (filters.search && filters.search.trim() !== '') {
      const q = filters.search.trim().toLowerCase();
      items = items.filter(
        (s) =>
          s.student.fullName.toLowerCase().includes(q) ||
          s.student.studentCode.toLowerCase().includes(q)
      );
    }

    if (filters.status && filters.status !== 'ALL') {
      items = items.filter((s) => s.status.toLowerCase() === filters.status!.toLowerCase());
    }

    return items;
  }

  async resolveSubmissionDownload(
    assignmentId: string,
    subId: string,
    teacherId: string,
    requesterRole: string | undefined
  ) {
    const asg = await this.repository.findAssignmentAuthMeta(assignmentId);
    if (!asg) {
      throw new NotFoundError('Assignment not found.');
    }

    await this.assertTeacherAuthorizedForAssignment(
      asg,
      teacherId,
      requesterRole,
      'You are not authorized to download submissions for this assignment.'
    );

    const normalizedId = String(assignmentId || '').replace(/^asq_/, 'asg_');
    const info = await this.repository.getSubmissionDownloadInfo(subId);

    if (!info) {
      throw new NotFoundError('Submission not found for this assignment.');
    }

    if (
      info.submission.assignment_id !== assignmentId &&
      info.submission.assignment_id !== normalizedId
    ) {
      throw new BadRequestError(
        'Submission does not belong to this assignment.',
        'ASSIGNMENT_MISMATCH'
      );
    }

    const fileName =
      info.file?.file_name ||
      `${info.submission.first_name}_${info.submission.last_name}_Coursework.pdf`;
    const cleanFileName = storageService.sanitizeFileName(fileName);
    const existingPath = storageService.resolveExistingFilePath(
      'coursework',
      fileName,
      info.file?.file_url
    );

    if (existingPath) {
      return { type: 'file' as const, path: existingPath, fileName: cleanFileName };
    }

    const fallbackPdf = storageService.generateCourseworkFallbackPdf({
      studentName: `${info.submission.first_name} ${info.submission.last_name}`.trim(),
      assignmentTitle: info.submission.asg_title,
      fileName: cleanFileName,
    });

    return {
      type: 'buffer' as const,
      buffer: fallbackPdf,
      fileName: cleanFileName.endsWith('.pdf') ? cleanFileName : `${cleanFileName}.pdf`,
    };
  }

  async gradeSubmission(
    assignmentId: string,
    teacherId: string,
    requesterRole: string | undefined,
    body: Record<string, any>
  ) {
    const { submissionId, awardedMark, feedback } = body;
    if (!submissionId || awardedMark === undefined || awardedMark === null) {
      throw new BadRequestError(
        'submissionId and awardedMark are required.',
        'VALIDATION_ERROR'
      );
    }

    const sub = await this.repository.findSubmissionForAssignment(submissionId, assignmentId);
    if (!sub) {
      throw new NotFoundError(
        'Submission not found for this assignment.',
        'SUBMISSION_NOT_FOUND'
      );
    }

    const asg = await this.repository.findAssignmentAuthMeta(assignmentId);
    if (!asg) {
      throw new NotFoundError('Assignment not found.');
    }

    await this.assertTeacherAuthorizedForAssignment(
      asg,
      teacherId,
      requesterRole,
      'You are not authorized to grade submissions for this assignment.'
    );

    const maxMark = parseFloat(asg.max_mark) || 100.0;
    const cleanMark = parseFloat(awardedMark);
    const percentage = Math.min(100, Math.max(0, (cleanMark / maxMark) * 100));

    const updated = await this.repository.gradeSubmissionTransaction({
      submissionId,
      assignmentId,
      cleanMark,
      percentage,
      feedback: feedback || '',
      teacherId,
    });

    if (!updated) {
      throw new NotFoundError('Submission not found for this assignment.');
    }

    if (sub.student_id) {
      void this.notifier?.notifyResultAvailable({
        actorId: teacherId,
        studentId: sub.student_id,
        title: asg.title || 'Coursework Assessment',
        percentage,
      });
    }

    return {
      submissionId,
      awardedMark: cleanMark,
      percentage: parseFloat(percentage.toFixed(1)),
      message: 'Mark and feedback recorded successfully.',
    };
  }

  async getAnalytics(assignmentId: string, teacherId: string, requesterRole: string | undefined) {
    const asg = await this.repository.findAssignmentAuthMeta(assignmentId);
    if (!asg) {
      throw new NotFoundError('Assignment not found.');
    }

    await this.assertTeacherAuthorizedForAssignment(
      asg,
      teacherId,
      requesterRole,
      'You are not authorized to view analytics for this assignment.'
    );

    const { questions, submissions, answers } = await this.repository.getMcqAnalyticsData(assignmentId);

    const attempts = submissions.map((sub: any) => {
      const score = parseFloat(sub.final_score) || 0;
      const totalQ = questions.length || 1;
      const percentage =
        sub.final_percentage !== null && sub.final_percentage !== undefined
          ? parseFloat(sub.final_percentage)
          : (score / totalQ) * 100;
      const tierInfo = getDiagnosticTier(percentage);
      const startMs = sub.created_at ? new Date(sub.created_at).getTime() : 0;
      const endMs = sub.updated_at ? new Date(sub.updated_at).getTime() : startMs;
      const durationMinutes =
        startMs && endMs >= startMs ? Math.max(1, Math.round((endMs - startMs) / 60000)) : 1;

      return {
        id: sub.submission_id,
        student: {
          id: sub.student_id,
          fullName: `${sub.first_name} ${sub.last_name}`.trim(),
          initials: `${sub.first_name[0] || 'S'}${sub.last_name[0] || 'T'}`.toUpperCase(),
          studentCode: `[LPF-ST-${sub.student_id.slice(-4).toUpperCase()}]`,
        },
        submittedAt: sub.updated_at || sub.created_at,
        durationMinutes,
        score: `${score} / ${questions.length || 0}`,
        percentage: parseFloat(percentage.toFixed(1)),
        diagnosticTier: tierInfo.label,
        tierColor: tierInfo.color,
      };
    });

    const answersByQuestion = new Map<string, any[]>();
    for (const ans of answers || []) {
      const list = answersByQuestion.get(ans.mcq_question_id) || [];
      list.push(ans);
      answersByQuestion.set(ans.mcq_question_id, list);
    }

    const questionAnalytics = questions.map((q: any) => {
      const qTitle =
        q.title ||
        (q.question_text
          ? q.question_text.length > 35
            ? `${q.question_text.slice(0, 35)}...`
            : q.question_text
          : `Question ${q.sort_order}`);

      const qAnswers = answersByQuestion.get(q.id) || [];
      if (qAnswers.length === 0) {
        return {
          questionId: q.id,
          questionNumber: `Q${String(q.sort_order).padStart(2, '0')}`,
          title: qTitle,
          questionSnippet: q.question_text ? `${q.question_text.slice(0, 40)}...` : '',
          successRatePercentage: 0,
          barColor: 'green',
          statusComment: 'No attempts recorded yet',
        };
      }

      const correctCount = qAnswers.filter((a: any) => a.is_correct).length;
      const successRate = (correctCount / qAnswers.length) * 100;

      const wrongCounts: Record<string, number> = {};
      for (const a of qAnswers) {
        if (!a.is_correct && a.selected_option) {
          wrongCounts[a.selected_option] = (wrongCounts[a.selected_option] || 0) + 1;
        }
      }
      const topWrong = Object.entries(wrongCounts).sort((a, b) => b[1] - a[1])[0]?.[0];

      let statusComment = `High mastery (${correctCount}/${qAnswers.length} correct)`;
      let barColor = 'green';

      if (successRate < 50) {
        statusComment = topWrong
          ? `Highest error rate • Most chose Option ${topWrong}`
          : `Low mastery (${correctCount}/${qAnswers.length} correct)`;
        barColor = 'red';
      } else if (successRate < 75) {
        statusComment = topWrong
          ? `Moderate error rate • Common distractor: Option ${topWrong}`
          : `Moderate mastery (${correctCount}/${qAnswers.length} correct)`;
        barColor = 'amber';
      }

      return {
        questionId: q.id,
        questionNumber: `Q${String(q.sort_order).padStart(2, '0')}`,
        title: qTitle,
        questionSnippet: q.question_text ? `${q.question_text.slice(0, 40)}...` : '',
        successRatePercentage: parseFloat(successRate.toFixed(1)),
        barColor,
        statusComment,
      };
    });

    return {
      totalAttempts: attempts.length,
      attempts,
      questionAnalytics,
    };
  }
}

export const teacherAssignmentsService = new TeacherAssignmentsService(
  teacherAssignmentsRepository,
  notificationsService
);
