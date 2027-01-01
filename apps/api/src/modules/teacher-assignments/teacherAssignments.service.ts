import { USER_ROLES } from '@lpf/shared';
import {
  AppError,
  BadRequestError,
  ConflictError,
  ForbiddenError,
  NotFoundError,
} from '../../core/AppError';
import { DomainNotificationPort } from '../../core/ports';
import { isSafeUploadOrHttpsUrl } from '../../core/validationSchemas';
import { storageService } from '../../services/storage.service';
import { generateId } from '../../lib/id';
import { TeacherAssignmentsRepository } from './teacherAssignments.repository';
import {
  buildMcqAttemptSummaries,
  buildQuestionAnalytics,
} from './teacherAssignments.analytics.helper';

interface GroupCountRow {
  academic_group_id: string;
  count: number;
}

interface SubmissionStatRow {
  assignment_id: string;
  total_subs: number;
  graded_subs: number;
}

interface AssignmentSummaryRow {
  id: string;
  title: string;
  instructions: string | null;
  assignment_type: string;
  deadline: string | Date;
  max_mark: string;
  is_published: boolean;
  published_at: string | Date | null;
  created_at: string | Date;
  question_paper_name: string | null;
  question_paper_url: string | null;
  question_paper_size: number | string | null;
  subject_id: string;
  subject_name: string;
  subject_code: string;
  group_id: string;
  group_name: string;
  topic_id: string;
  topic_name: string;
}

interface TopicMetaRow {
  id: string;
  subject_id?: string;
  name: string;
}

interface McqQuestionRow {
  id: string;
  title: string | null;
  question_text: string;
  option_a: string;
  option_b: string;
  option_c: string;
  option_d: string;
  correct_option: string;
  allocated_marks: string;
  image_url: string | null;
  sort_order: number;
  solution_rationale: string | null;
  topic_id: string | null;
  topic_name: string | null;
}

interface SubmissionListRow {
  submission_id: string;
  student_id: string;
  first_name: string;
  last_name: string;
  student_email: string;
  status: string;
  final_score: string | null;
  final_percentage: string | null;
  final_feedback: string | null;
}

interface SubmissionFileRow {
  id: string;
  file_name: string;
  file_url: string;
  file_size_bytes: string;
}

interface UpdateAssignmentBody {
  title?: string;
  instructions?: string;
  deadline?: string | Date | null;
  maxMark?: number;
  isPublished?: boolean;
}

interface McqQuestionInput {
  id?: string;
  topicId?: string;
  title?: string | null;
  questionText?: string;
  optionA?: string;
  optionB?: string;
  optionC?: string;
  optionD?: string;
  correctOption?: string;
  allocatedMarks?: number | string;
  solutionRationale?: string | null;
  imageUrl?: string | null;
}

interface SaveQuestionsBody {
  questions?: McqQuestionInput[];
  isPublished?: boolean;
}

/**
 * Business Logic Layer for Teacher Assignments, MCQ Builder, Essay Grading, and Analytics.
 */
export class TeacherAssignmentsService {
  constructor(
    private readonly repository: TeacherAssignmentsRepository,
    private readonly notifier?: DomainNotificationPort
  ) {}

  private async assertTeacherAuthorizedForAssignment(
    asg: { created_by: string; subject_id: string; academic_group_id: string },
    teacherId: string,
    requesterRole: string | undefined,
    errorMessage: string
  ): Promise<void> {
    if (requesterRole === USER_ROLES.ADMIN) {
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
    (raw.groupCounts as GroupCountRow[]).forEach((r) => {
      groupCountMap[r.academic_group_id] = r.count;
    });

    const subsMap: Record<string, { total: number; graded: number }> = {};
    (raw.submissionStats as SubmissionStatRow[]).forEach((r) => {
      subsMap[r.assignment_id] = { total: r.total_subs, graded: r.graded_subs };
    });

    let items = (raw.assignments as AssignmentSummaryRow[]).map((row) => {
      const metrics = subsMap[row.id] || { total: 0, graded: 0 };
      const totalEnrolled = groupCountMap[row.group_id] ?? 0;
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
      academicTermId,
      topicId,
      topicName,
      instructions,
      assignmentType,
      type,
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

    const termId =
      (typeof academicTermId === 'string' && academicTermId.trim()) ||
      (await this.repository.findCurrentTermIdForGroup(academicGroupId));
    if (!termId) {
      throw new AppError(
        'No current in-progress institutional term is selected. Ask an administrator to activate the ongoing term.',
        409,
        'ACADEMIC_TERM_REQUIRED'
      );
    }

    let persistedPaperName: string | null = questionPaperFile?.fileName || null;
    let persistedPaperUrl: string | null = questionPaperFile?.fileUrl || null;
    let persistedPaperSize: number | null = questionPaperFile?.fileSizeBytes || null;
    let uploadedPaperStorageName: string | null = null;

    if (questionPaperFile) {
      const paperUrl = String(questionPaperFile.fileUrl || '').trim();
      const paperBase64 = String(questionPaperFile.base64Data || '').trim();
      if (paperUrl && !isSafeUploadOrHttpsUrl(paperUrl)) {
        throw new BadRequestError(
          'Insecure question paper file URL provided. Only HTTPS or /uploads/ paths are permitted.',
          'INVALID_FILE_URL'
        );
      }
      if (!paperUrl && !paperBase64) {
        throw new BadRequestError(
          'Question paper must include either file content or a valid file URL.',
          'FILE_PAYLOAD_REQUIRED'
        );
      }
      if (!paperUrl && paperBase64) {
        const validated = storageService.validateUploadFile({
          bucket: 'materials',
          fileName: String(questionPaperFile.fileName || 'question-paper.pdf'),
          base64Data: paperBase64,
        });
        if (!validated.decodedBuffer) {
          throw new BadRequestError('Invalid question paper file content.', 'INVALID_FILE_CONTENT');
        }
        const saved = await storageService.saveBufferFile(
          'materials',
          validated.fileName,
          validated.decodedBuffer
        );
        persistedPaperName = validated.fileName;
        persistedPaperUrl = saved.publicUrl;
        persistedPaperSize = saved.sizeBytes;
        uploadedPaperStorageName = saved.fileName;
      }
    }

    const resolvedTopicId =
      topicId || (await this.repository.findOrCreateTopic(subjectId, topicName));
    const assignmentId = generateId('asg');
    const deadlineVal = deadline
      ? new Date(deadline)
      : new Date(Date.now() + 7 * 24 * 60 * 60 * 1000);
    if (Number.isNaN(deadlineVal.getTime())) {
      if (uploadedPaperStorageName) {
        await storageService.deleteFile('materials', uploadedPaperStorageName).catch(() => {});
      }
      throw new BadRequestError('Assignment deadline must be a valid date.', 'VALIDATION_ERROR');
    }
    const cleanMaxMark = Number(maxMark) || 100.0;
    const resolvedType = assignmentType || type;
    const cleanType = resolvedType === 'MCQ' ? 'MCQ' : 'ESSAY';
    const cleanPublished = Boolean(isPublished);

    if (cleanType === 'MCQ' && cleanPublished) {
      if (uploadedPaperStorageName) {
        await storageService.deleteFile('materials', uploadedPaperStorageName).catch(() => {});
      }
      throw new BadRequestError(
        'Add at least one MCQ question before publishing an MCQ assignment.',
        'EMPTY_MCQ_PUBLISH'
      );
    }

    if (cleanPublished && deadlineVal.getTime() <= Date.now()) {
      if (uploadedPaperStorageName) {
        await storageService.deleteFile('materials', uploadedPaperStorageName).catch(() => {});
      }
      throw new BadRequestError(
        'Cannot publish an assignment with an already-expired deadline.',
        'PAST_DEADLINE'
      );
    }

    try {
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
        questionPaperName: persistedPaperName,
        questionPaperUrl: persistedPaperUrl,
        questionPaperSize: persistedPaperSize,
      });
    } catch (err) {
      if (uploadedPaperStorageName) {
        await storageService.deleteFile('materials', uploadedPaperStorageName).catch(() => {});
      }
      throw err;
    }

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
      topics: (raw.topics as TopicMetaRow[]).map((t, idx: number) => ({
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
      availableTopics: (availableTopics as TopicMetaRow[]).map((t, idx: number) => ({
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
    body: UpdateAssignmentBody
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
    const isMaxMarkChanging =
      maxMark !== undefined &&
      maxMark !== null &&
      asg.max_mark !== undefined &&
      Number(maxMark) !== parseFloat(String(asg.max_mark));

    if (
      (isPublished === false || isMaxMarkChanging) &&
      typeof this.repository.countSubmissionsForAssignment === 'function'
    ) {
      const subCount = await this.repository.countSubmissionsForAssignment(id);
      if (subCount > 0) {
        if (isPublished === false) {
          throw new ConflictError(
            'Cannot unpublish an assignment that already has student submissions.',
            'ACTIVE_SUBMISSIONS_EXIST'
          );
        }
        throw new ConflictError(
          'Cannot modify maximum mark after student submissions already exist.',
          'ACTIVE_SUBMISSIONS_EXIST'
        );
      }
    }

    await this.repository.updateAssignment(id, {
      title,
      instructions,
      deadline: deadline ? new Date(deadline) : null,
      maxMark,
      isPublished,
    });

    const transitionedToPublished = asg.is_published === false && isPublished === true;
    if (transitionedToPublished) {
      void this.notifier?.notifyAssignmentPublished({
        teacherId,
        subjectId: asg.subject_id,
        academicGroupId: asg.academic_group_id,
        title: title ? String(title).trim() : asg.title || 'New Assignment',
      });
    }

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

    if (typeof this.repository.countSubmissionsForAssignment === 'function') {
      const subCount = await this.repository.countSubmissionsForAssignment(id);
      if (subCount > 0) {
        throw new ConflictError(
          'Cannot delete an assignment that already has student submissions.',
          'ACTIVE_SUBMISSIONS_EXIST'
        );
      }
    }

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

    const rows = (await this.repository.getMcqQuestions(assignmentId)) as McqQuestionRow[];
    return rows.map((q) => ({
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
    body: SaveQuestionsBody
  ) {
    const { questions, isPublished } = body;
    if (!Array.isArray(questions) || questions.length === 0) {
      throw new BadRequestError('Questions array is required.', 'VALIDATION_ERROR');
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

    const existingSubs = await this.repository.countSubmissionsForAssignment(assignmentId);
    if (existingSubs > 0) {
      throw new BadRequestError(
        'Cannot modify MCQ questions after student submissions have commenced (US-038).',
        'ACTIVE_SUBMISSIONS_EXIST'
      );
    }

    await this.repository.replaceMcqQuestionsTransaction(
      assignmentId,
      asgRow.topic_id,
      questions,
      isPublished
    );

    if (asgRow.is_published === false && isPublished === true) {
      void this.notifier?.notifyAssignmentPublished({
        teacherId: requesterId,
        subjectId: asgRow.subject_id,
        academicGroupId: asgRow.academic_group_id,
        title: asgRow.title || 'New Assignment',
      });
    }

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

    let items = (submissions as SubmissionListRow[]).map((row) => {
      const ver = verBySub[row.submission_id];
      const rawFiles: SubmissionFileRow[] = ver ? filesByVer[ver.id] || [] : [];
      const files = rawFiles.map((f) => ({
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
    const { submissionId, awardedMark, score, feedback, expectedUpdatedAt } = body;
    const rawMark = awardedMark !== undefined && awardedMark !== null ? awardedMark : score;
    if (!submissionId || rawMark === undefined || rawMark === null) {
      throw new BadRequestError(
        'submissionId and awardedMark are required.',
        'VALIDATION_ERROR'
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

    if (asg.assignment_type && asg.assignment_type !== 'ESSAY') {
      throw new BadRequestError(
        'Only Essay / File Submission assignments can be manually graded.',
        'INVALID_ASSIGNMENT_TYPE'
      );
    }

    const sub = await this.repository.findSubmissionForAssignment(submissionId, assignmentId);
    if (!sub) {
      throw new NotFoundError(
        'Submission not found for this assignment.',
        'SUBMISSION_NOT_FOUND'
      );
    }

    if (
      sub.student_id &&
      asg.academic_term_id &&
      typeof this.repository.isTermReportReleasedForStudent === 'function'
    ) {
      const reportReleased = await this.repository.isTermReportReleasedForStudent(
        sub.student_id,
        asg.academic_term_id
      );
      if (reportReleased) {
        throw new ConflictError(
          'Cannot modify assignment marks because the Term Academic Report for this student has already been released (US-050).',
          'REPORT_ALREADY_RELEASED'
        );
      }
    }

    const cleanExpectedUpdatedAt =
      expectedUpdatedAt !== undefined && expectedUpdatedAt !== null
        ? String(expectedUpdatedAt).trim()
        : '';
    if (cleanExpectedUpdatedAt) {
      const expectedTs = Date.parse(cleanExpectedUpdatedAt);
      if (Number.isNaN(expectedTs)) {
        throw new BadRequestError(
          'expectedUpdatedAt must be a valid ISO timestamp.',
          'VALIDATION_ERROR'
        );
      }
      if (sub.updated_at) {
        const currentTs = new Date(sub.updated_at).getTime();
        if (Math.abs(currentTs - expectedTs) > 1) {
          throw new ConflictError(
            'This submission was modified by another grader. Please refresh and try again.',
            'STALE_SUBMISSION_VERSION'
          );
        }
      }
    }

    const maxMark = parseFloat(asg.max_mark) || 100.0;
    const cleanMark = parseFloat(String(rawMark));
    if (!Number.isFinite(cleanMark) || cleanMark < 0 || cleanMark > maxMark) {
      throw new BadRequestError(
        `Awarded mark must be between 0 and ${maxMark}.`,
        'VALIDATION_ERROR'
      );
    }
    const percentage = Math.min(100, Math.max(0, (cleanMark / maxMark) * 100));

    const updated = await this.repository.gradeSubmissionTransaction({
      submissionId,
      assignmentId,
      cleanMark,
      percentage,
      feedback: feedback || '',
      teacherId,
      expectedUpdatedAt: cleanExpectedUpdatedAt || undefined,
    });

    if (!updated) {
      throw new NotFoundError('Submission not found for this assignment.');
    }

    const updatedAt =
      typeof updated === 'object' && updated !== null && 'updatedAt' in updated
        ? updated.updatedAt
        : undefined;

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
      ...(updatedAt ? { updatedAt } : {}),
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

    const totalPossibleMarks =
      questions.length > 0
        ? questions.reduce(
            (sum: number, q: { allocated_marks?: number | string | null }) =>
              sum + (parseFloat(String(q.allocated_marks ?? 1)) || 1),
            0
          )
        : 0;
    const attempts = buildMcqAttemptSummaries(submissions, totalPossibleMarks || questions.length);
    const questionAnalytics = buildQuestionAnalytics(questions, answers);

    return {
      totalAttempts: attempts.length,
      attempts,
      questionAnalytics,
    };
  }
}
