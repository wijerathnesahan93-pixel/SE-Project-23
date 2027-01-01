import { getDiagnosticTier } from '@lpf/shared';
import { generateId } from '../../lib/id';
import {
  BadRequestError,
  ForbiddenError,
  NotFoundError,
} from '../../core/AppError';
import { DomainNotificationPort, UploadedMultipartFile } from '../../core/ports';
import {
  isSafeBucketOrAllowlistedHttpsUrl,
  isSafeRelativeUploadPath,
} from '../../core/validationSchemas';
import { storageService } from '../../services/storage.service';
import { StudentAssignmentsRepository } from './studentAssignments.repository';

/**
 * Business Logic Layer for Student Assignments, Deterministic MCQ Auto-Marking,
 * Essay Coursework Uploads, and Subject Learning Materials.
 */
interface PublishedAssignmentRow {
  id: string;
  title: string;
  instructions: string | null;
  assignment_type: string;
  deadline: string | Date;
  max_mark: string;
  submission_id: string | null;
  submission_status: string | null;
  final_score: string | null;
  final_percentage: string | null;
  final_feedback: string | null;
  submitted_at: string | Date | null;
  subject_id: string;
  subject_name: string;
  subject_code: string;
  topic_id: string;
  topic_name: string;
  academic_group_id: string;
  academic_group_name: string;
  teacher_first_name: string;
  teacher_last_name: string;
  question_count: number | null;
  correct_answers_count: number | null;
  submitted_file_name: string | null;
  student_submission_note: string | null;
}

interface McqBreakdownRow {
  id: string;
  sort_order: number;
  title: string | null;
  question_text: string;
  allocated_marks: string;
  option_a: string;
  option_b: string;
  option_c: string;
  option_d: string;
  selected_option: string | null;
  correct_option: string;
  is_correct: boolean;
  solution_rationale: string | null;
}

interface SubjectWeekRow {
  week_id: string;
  week_number: number;
  week_title: string;
  start_date: string | Date;
  end_date: string | Date;
  topics_count: number;
}

interface SubjectTopicRow {
  id: string;
  name: string;
  week_number: number | null;
  academic_week_id: string | null;
  week_title: string | null;
}

interface SubjectSubtopicRow {
  id: string;
  topic_id: string;
  name: string;
}

interface SubjectMaterialFileRow {
  id: string;
  subtopic_id: string;
  title: string | null;
  mime_type: string | null;
  file_size_bytes: number | null;
  file_url: string | null;
  uploader_name: string | null;
  created_at: string | Date;
}

interface SubjectActiveTaskRow {
  id: string;
  topic_id: string;
  title: string;
  assignment_type: string;
  deadline: string | Date;
}

export class StudentAssignmentsService {
  constructor(
    private readonly repository: StudentAssignmentsRepository,
    private readonly notifier?: DomainNotificationPort
  ) {}

  private async assertStudentEnrolled(
    studentId: string,
    subjectId: string,
    errorMessage: string,
    academicYearId?: string
  ): Promise<void> {
    const enrolled = await this.repository.isStudentEnrolledInSubject(
      studentId,
      subjectId,
      academicYearId
    );
    if (!enrolled) {
      throw new ForbiddenError(errorMessage);
    }
  }

  private async assertStudentAccessToAssignment(
    studentId: string,
    subjectId: string | undefined,
    academicGroupId: string | undefined,
    errorMessage: string
  ): Promise<void> {
    if (subjectId) {
      await this.assertStudentEnrolled(studentId, subjectId, errorMessage);
    }
    if (academicGroupId && typeof this.repository.findStudentActiveGroupIds === 'function') {
      const groupIds = await this.repository.findStudentActiveGroupIds(studentId);
      if (!groupIds.includes(academicGroupId)) {
        throw new ForbiddenError(errorMessage);
      }
    }
  }

  async listAssignments(studentId: string, academicYearId?: string) {
    const groupIds = studentId
      ? await this.repository.findStudentActiveGroupIds(studentId, academicYearId)
      : [];
    if (groupIds.length === 0) {
      return {
        counts: { all: 0, pending: 0, submitted: 0, evaluated: 0 },
        assignments: [],
      };
    }
    const rows = (await this.repository.listPublishedAssignments(
      studentId,
      groupIds,
      academicYearId
    )) as PublishedAssignmentRow[];
    const now = new Date();

    const assignments = rows.map((row) => {
      const deadlineDate = new Date(row.deadline);
      const isPastDeadline = deadlineDate < now;
      const isSubmitted =
        !!row.submission_id &&
        (row.submission_status === 'SUBMITTED' || row.submission_status === 'GRADED');
      const isGraded = row.submission_status === 'GRADED';

      let status: 'Pending' | 'In Progress' | 'Submitted' | 'Evaluated' | 'Overdue' =
        'Pending';
      if (isGraded) status = 'Evaluated';
      else if (isSubmitted) status = 'Submitted';
      else if (isPastDeadline) status = 'Overdue';

      const percentageVal =
        row.final_percentage !== null ? parseFloat(row.final_percentage) : null;
      const scoreVal = row.final_score !== null ? parseFloat(row.final_score) : null;
      const maxMarkVal = parseFloat(row.max_mark) || 100;
      const tierInfo =
        percentageVal !== null ? getDiagnosticTier(percentageVal, 'long') : null;

      return {
        id: row.id,
        title: row.title,
        instructions: row.instructions,
        assignmentType: row.assignment_type as 'MCQ' | 'ESSAY',
        deadline: row.deadline,
        maxMark: maxMarkVal,
        status,
        submissionStatus: row.submission_status || null,
        subject: {
          id: row.subject_id,
          name: row.subject_name,
          code: row.subject_code,
        },
        topic: {
          id: row.topic_id,
          name: row.topic_name,
        },
        academicGroup: {
          id: row.academic_group_id,
          name: row.academic_group_name,
        },
        teacher: {
          name: `${row.teacher_first_name} ${row.teacher_last_name}`.trim(),
        },
        questionCount: row.question_count || 0,
        submission: row.submission_id
          ? {
              id: row.submission_id,
              status: row.submission_status,
              score: scoreVal,
              percentage: percentageVal,
              maxMark: maxMarkVal,
              diagnosticTier: tierInfo?.label || null,
              tierColor: tierInfo?.color || 'amber',
              feedback: row.final_feedback || null,
              submittedAt: row.submitted_at,
              correctAnswersCount: row.correct_answers_count || 0,
              submittedFileName: row.submitted_file_name || null,
              submissionNote: row.student_submission_note || null,
            }
          : null,
      };
    });

    const counts = {
      all: assignments.length,
      pending: assignments.filter(
        (a) =>
          a.status === 'Pending' ||
          (a.status as string) === 'In Progress' ||
          a.status === 'Overdue'
      ).length,
      submitted: assignments.filter((a) => a.status === 'Submitted').length,
      evaluated: assignments.filter((a) => a.status === 'Evaluated').length,
    };

    return { counts, assignments };
  }

  async getMcqAttemptDetails(assignmentId: string, studentId: string) {
    const { assignment, existingSubmission, questions } =
      await this.repository.fetchMcqAttemptData(assignmentId, studentId);

    if (!assignment) {
      throw new NotFoundError('MCQ assessment not found or not published');
    }

    let attemptStartedAt = existingSubmission?.created_at
      ? new Date(existingSubmission.created_at).toISOString()
      : new Date().toISOString();

    if (studentId) {
      await this.assertStudentAccessToAssignment(
        studentId,
        assignment.subject_id,
        assignment.academic_group_id,
        'You are not enrolled in this subject or class cohort.'
      );

      const notSubmittedYet = !existingSubmission;
      const notExpired = !assignment.deadline || new Date(assignment.deadline) >= new Date();
      if (notSubmittedYet && notExpired) {
        await this.repository.ensureInProgressMcqSubmission(assignmentId, studentId);
        attemptStartedAt = new Date().toISOString();
      }
    }

    const isAlreadySubmitted =
      !!existingSubmission && existingSubmission.status !== 'IN_PROGRESS';

    return {
      assignment: {
        id: assignment.id,
        title: assignment.title,
        instructions: assignment.instructions,
        deadline: assignment.deadline,
        subject: {
          id: assignment.subject_id,
          name: assignment.subject_name,
          code: assignment.subject_code,
        },
        topic: {
          id: assignment.topic_id,
          name: assignment.topic_name,
        },
        academicGroup: {
          id: assignment.academic_group_id,
          name: assignment.academic_group_name,
        },
      },
      questions,
      totalQuestions: questions.length,
      isAlreadySubmitted,
      attemptStartedAt,
      existingSubmission: isAlreadySubmitted ? existingSubmission : null,
    };
  }

  async submitMcq(
    assignmentId: string,
    studentId: string,
    answers: Record<string, string> | undefined,
    confirmBlankSubmission = false
  ) {
    if (!studentId) {
      throw new BadRequestError('Student ID could not be identified', 'INVALID_INPUT');
    }

    const answerEntries = Object.entries(answers || {}).filter(
      ([, v]) => typeof v === 'string' && v.trim().length > 0
    );
    if (answerEntries.length === 0 && !confirmBlankSubmission) {
      throw new BadRequestError(
        'Please answer at least one question before submitting (or explicitly confirm a blank submission).',
        'EMPTY_SUBMISSION'
      );
    }

    const assignment = await this.repository.findPublishedMcqForSubmission(assignmentId);
    if (!assignment) {
      throw new NotFoundError('MCQ assessment not found');
    }

    await this.assertStudentAccessToAssignment(
      studentId,
      assignment.subject_id,
      assignment.academic_group_id,
      'You are not enrolled in this subject or class cohort.'
    );

    if (assignment.deadline && new Date(assignment.deadline) < new Date()) {
      throw new BadRequestError(
        'The submission deadline for this assessment has expired.',
        'DEADLINE_EXPIRED'
      );
    }

    const existing = await this.repository.findSubmissionByAssignmentAndStudent(
      assignmentId,
      studentId
    );
    if (existing && existing.status !== 'IN_PROGRESS') {
      throw new BadRequestError(
        'You have already submitted this assessment (one attempt permitted).',
        'ALREADY_SUBMITTED'
      );
    }

    const questions = await this.repository.getMcqAnswerKeys(assignmentId);
    let totalMarks = 0;
    let earnedMarks = 0;
    let correctCount = 0;

    const evaluationRecords: Array<{
      questionId: string;
      selectedOption: string;
      isCorrect: boolean;
    }> = [];

    for (const q of questions) {
      const qMark = parseFloat(q.allocated_marks) || 1.0;
      totalMarks += qMark;

      const selected = answers && answers[q.id] ? String(answers[q.id]).toUpperCase() : '';
      const isCorrect = selected === q.correct_option;

      if (isCorrect) {
        earnedMarks += qMark;
        correctCount += 1;
      }

      evaluationRecords.push({
        questionId: q.id,
        selectedOption: selected || 'NONE',
        isCorrect,
      });
    }

    const percentage = totalMarks > 0 ? (earnedMarks / totalMarks) * 100 : 0;
    const tier = getDiagnosticTier(percentage, 'long');
    const feedbackNote = `Auto-marked assessment. Student scored ${earnedMarks}/${totalMarks} (${percentage.toFixed(1)}%). Topic '${assignment.topic_name}' evidence updated to ${tier.label}.`;

    const subId = generateId('sub');
    const validRecords = evaluationRecords.filter((r) => r.selectedOption !== 'NONE');

    const persistedSubId =
      (await this.repository.persistMcqSubmissionTransaction({
        subId,
        assignmentId,
        studentId,
        earnedMarks,
        percentageFormatted: percentage.toFixed(2),
        feedbackNote,
        validRecords,
      })) || subId;

    void this.notifier?.notifySubmissionReceived({
      studentId,
      assignmentId,
      assignmentTitle: assignment.title,
      submissionType: 'MCQ',
    });
    void this.notifier?.notifyResultAvailable({
      actorId: studentId,
      studentId,
      title: assignment.title,
      percentage,
    });

    return {
      submissionId: persistedSubId,
      score: earnedMarks,
      totalMarks,
      percentage: parseFloat(percentage.toFixed(1)),
      correctCount,
      totalQuestions: questions.length,
      diagnosticTier: tier.label,
      tierColor: tier.color,
    };
  }

  async submitEssay(
    rawId: string,
    studentId: string,
    body: {
      fileName?: string;
      fileUrl?: string;
      fileSize?: number;
      noteText?: string;
      base64Data?: string;
    },
    uploadedFile?: UploadedMultipartFile
  ) {
    if (!studentId || !body.fileName) {
      throw new BadRequestError(
        'Student ID and file name are required',
        'INVALID_INPUT'
      );
    }

    const normalizedId = String(rawId || '').replace(/^asq_/, 'asg_');
    const assignment = await this.repository.findPublishedAssignmentByIds(
      normalizedId,
      rawId
    );
    if (!assignment) {
      throw new NotFoundError('Assignment not found');
    }

    if (assignment.assignment_type && assignment.assignment_type !== 'ESSAY') {
      throw new BadRequestError(
        'File coursework uploads are only allowed for Essay/File Submission assignments.',
        'INVALID_ASSIGNMENT_TYPE'
      );
    }

    await this.assertStudentAccessToAssignment(
      studentId,
      assignment.subject_id,
      assignment.academic_group_id,
      'You are not enrolled in this subject or class cohort.'
    );

    if (assignment.deadline && new Date(assignment.deadline) < new Date()) {
      throw new BadRequestError(
        'The submission deadline for this assignment has expired.',
        'DEADLINE_EXPIRED'
      );
    }

    const existingSub = this.repository.findSubmissionByAssignmentAndStudent
      ? await this.repository.findSubmissionByAssignmentAndStudent(assignment.id, studentId)
      : null;
    if (existingSub && existingSub.status === 'GRADED') {
      throw new BadRequestError(
        'This assignment has already been graded and can no longer be resubmitted.',
        'ALREADY_GRADED'
      );
    }

    const {
      fileName: safeFileName,
      sizeBytes: safeSize,
      decodedBuffer,
    } = storageService.validateUploadFile({
      bucket: 'coursework',
      fileName: body.fileName,
      reportedSizeBytes: uploadedFile?.sizeBytes ?? body.fileSize,
      base64Data: uploadedFile ? undefined : body.base64Data,
      buffer: uploadedFile?.buffer,
    });

    const rawUrl = String(body.fileUrl || '').trim();
    const rawBase64 = String(body.base64Data || '').trim();
    const hasBinary = Boolean((uploadedFile?.buffer && uploadedFile.buffer.length > 0) || rawBase64);

    if (rawUrl && !isSafeBucketOrAllowlistedHttpsUrl(rawUrl, 'coursework')) {
      throw new BadRequestError(
        'Insecure or unapproved file URL provided. Upload the file directly or use an approved HTTPS storage URL.',
        'INVALID_FILE_URL'
      );
    }

    if (!hasBinary) {
      if (!rawUrl) {
        throw new BadRequestError(
          'Coursework file content is required for submission.',
          'FILE_PAYLOAD_REQUIRED'
        );
      }
      if (isSafeRelativeUploadPath(rawUrl, 'coursework')) {
        const refName = decodeURIComponent(rawUrl.slice('/uploads/coursework/'.length));
        const exists = await storageService.fileExists('coursework', refName);
        if (!exists) {
          throw new BadRequestError(
            'Referenced coursework file does not exist in storage. Please upload the file content.',
            'FILE_NOT_FOUND'
          );
        }
      }
    }

    const cleanFileName = safeFileName;
    const ext = cleanFileName.split('.').pop()?.toLowerCase() || '';
    const mimeByExt: Record<string, string> = {
      pdf: 'application/pdf',
      doc: 'application/msword',
      docx: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
      txt: 'text/plain',
      png: 'image/png',
      jpg: 'image/jpeg',
      jpeg: 'image/jpeg',
      zip: 'application/zip',
    };
    const resolvedMimeType =
      uploadedFile?.mimeType || mimeByExt[ext] || 'application/octet-stream';
    const objectFileName = `${generateId('obj')}_${cleanFileName}`;
    let safeUrl = rawUrl || `/uploads/coursework/${objectFileName}`;
    let writtenFileName: string | null = null;

    let subId: string;
    let attemptNum: number;
    try {
      if (uploadedFile?.buffer && uploadedFile.buffer.length > 0) {
        const saved = await storageService.saveBufferFile(
          'coursework',
          objectFileName,
          uploadedFile.buffer,
          uploadedFile.mimeType
        );
        writtenFileName = saved.fileName;
        safeUrl = saved.publicUrl;
      } else if (decodedBuffer && decodedBuffer.length > 0) {
        const saved = await storageService.saveBufferFile(
          'coursework',
          objectFileName,
          decodedBuffer,
          resolvedMimeType
        );
        writtenFileName = saved.fileName;
        safeUrl = saved.publicUrl;
      } else if (rawBase64) {
        const saved = await storageService.saveBase64File('coursework', objectFileName, rawBase64);
        writtenFileName = saved.fileName;
        safeUrl = saved.publicUrl;
      }

      const persisted = await this.repository.persistEssaySubmissionTransaction({
        realAsgId: assignment.id,
        rawId,
        studentId,
        cleanFileName,
        safeUrl,
        safeSize,
        mimeType: resolvedMimeType,
        noteText: String(body.noteText || '').slice(0, 1000),
      });
      subId = persisted.subId;
      attemptNum = persisted.attemptNum;
    } catch (err) {
      if (writtenFileName) {
        await storageService.deleteFile('coursework', writtenFileName).catch(() => {});
      }
      throw err;
    }

    void this.notifier?.notifySubmissionReceived({
      studentId,
      assignmentId: assignment.id,
      assignmentTitle: assignment.title,
      submissionType: 'ESSAY',
    });

    return {
      submissionId: subId,
      fileName: cleanFileName,
      attemptNumber: attemptNum,
      submittedAt: new Date().toISOString(),
    };
  }

  async resolveCourseworkDownload(rawId: string, studentId: string) {
    const normalizedId = String(rawId || '').replace(/^asq_/, 'asg_');
    const info = await this.repository.getStudentSubmissionDownloadInfo(
      rawId,
      normalizedId,
      studentId
    );
    if (!info) {
      throw new NotFoundError('Submission not found');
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

  async getAssignmentResult(assignmentId: string, studentId: string) {
    const data = await this.repository.fetchAssignmentResult(assignmentId, studentId);
    if (!data || data.row?.is_published === false) {
      throw new NotFoundError('Assignment not found');
    }

    const { row, mcqRows } = data;
    // Allow read-only access to historical results for assignments the student actually submitted
    // even after a mid-year class transfer or subject withdrawal.
    if (!row.submission_id) {
      await this.assertStudentAccessToAssignment(
        studentId,
        row.subject_id,
        row.academic_group_id,
        'You do not have access to this assignment result.'
      );
    }
    const percentage = row.final_percentage !== null ? parseFloat(row.final_percentage) : 0;
    const tier = getDiagnosticTier(percentage, 'long');

    const mcqBreakdown = (mcqRows as McqBreakdownRow[]).map((q) => ({
      id: q.id,
      sortOrder: q.sort_order,
      title: q.title || `Question ${q.sort_order}`,
      questionText: q.question_text,
      allocatedMarks: parseFloat(q.allocated_marks) || 1.0,
      options: {
        A: q.option_a,
        B: q.option_b,
        C: q.option_c,
        D: q.option_d,
      },
      selectedOption: q.selected_option || 'NOT_ANSWERED',
      correctOption: q.correct_option,
      isCorrect: q.is_correct === true,
      solutionRationale: q.solution_rationale || '',
    }));

    return {
      assignment: {
        id: row.id,
        title: row.title,
        instructions: row.instructions,
        assignmentType: row.assignment_type,
        maxMark: parseFloat(row.max_mark) || 100,
        subject: { name: row.subject_name, code: row.subject_code },
        topic: { name: row.topic_name },
        teacher: { name: `${row.teacher_first_name} ${row.teacher_last_name}`.trim() },
      },
      submission: {
        id: row.submission_id,
        status: row.submission_status,
        score: row.final_score !== null ? parseFloat(row.final_score) : null,
        percentage,
        diagnosticTier: tier.label,
        tierColor: tier.color,
        feedback: row.final_feedback,
        submittedAt: row.submitted_at,
        submittedFileName: row.submitted_file_name,
        submissionNote: row.student_submission_note,
      },
      mcqBreakdown,
    };
  }

  async getSubjectWeeks(subjectId: string, studentId: string, academicYearId?: string) {
    await this.assertStudentEnrolled(
      studentId,
      subjectId,
      'You are not enrolled in this subject and cannot access its syllabus weeks.',
      academicYearId
    );

    const weeks = (await this.repository.findSubjectWeeks(subjectId)) as SubjectWeekRow[];
    return {
      weeks: weeks.map((w) => ({
        id: w.week_id,
        weekNumber: w.week_number,
        title: w.week_title,
        startDate: w.start_date,
        endDate: w.end_date,
        topicsCount: w.topics_count,
      })),
    };
  }

  async getSubjectMaterials(
    subjectId: string,
    studentId: string,
    weekFilter: number | null,
    academicYearId?: string
  ) {
    await this.assertStudentEnrolled(
      studentId,
      subjectId,
      'You are not enrolled in this subject and cannot access its learning materials.',
      academicYearId
    );

    const data = await this.repository.fetchSubjectMaterialsData(
      subjectId,
      studentId,
      weekFilter,
      academicYearId
    );
    if (!data) {
      throw new NotFoundError('Subject not found.');
    }

    const subtopicsByTopic = new Map<string, SubjectSubtopicRow[]>();
    for (const st of data.subtopics as SubjectSubtopicRow[]) {
      const list = subtopicsByTopic.get(st.topic_id) || [];
      list.push(st);
      subtopicsByTopic.set(st.topic_id, list);
    }

    const filesBySubtopic = new Map<string, SubjectMaterialFileRow[]>();
    for (const f of data.files as SubjectMaterialFileRow[]) {
      const list = filesBySubtopic.get(f.subtopic_id) || [];
      list.push(f);
      filesBySubtopic.set(f.subtopic_id, list);
    }

    const activeTaskByTopic = new Map<string, SubjectActiveTaskRow>();
    for (const a of data.activeTasks as SubjectActiveTaskRow[]) {
      if (!activeTaskByTopic.has(a.topic_id)) {
        activeTaskByTopic.set(a.topic_id, a);
      }
    }

    const formattedTopics = (data.topics as SubjectTopicRow[]).map((t, idx: number) => {
      const matchingTask = activeTaskByTopic.get(t.id);
      const topicSubtopics = subtopicsByTopic.get(t.id) || [];
      let totalFiles = 0;

      const subtopics = topicSubtopics.map((st) => {
        const stFiles = filesBySubtopic.get(st.id) || [];
        totalFiles += stFiles.length;

        return {
          id: st.id,
          name: st.name,
          materials: stFiles.map((f) => {
            const titleLower = (f.title || '').toLowerCase();
            const mimeLower = (f.mime_type || '').toLowerCase();
            const format =
              mimeLower.includes('pdf') || titleLower.endsWith('.pdf')
                ? 'PDF'
                : mimeLower.includes('image') ||
                    titleLower.match(/\.(png|jpe?g|webp|gif|svg)$/)
                  ? 'PNG'
                  : mimeLower.includes('presentation') ||
                      titleLower.endsWith('.pptx') ||
                      titleLower.endsWith('.ppt')
                    ? 'PPTX'
                    : 'DOCX';
            const sizeMb = f.file_size_bytes
              ? `${(f.file_size_bytes / (1024 * 1024)).toFixed(1)} MB`
              : '1.5 MB';
            const rawUrl = f.file_url || '';
            const normalizedUrl =
              rawUrl.startsWith('http') || rawUrl.startsWith('/')
                ? rawUrl
                : `/uploads/materials/${rawUrl}`;
            return {
              id: f.id,
              title: f.title,
              format,
              uploadedBy: f.uploader_name || data.subject.teacher_name || 'Faculty Teacher',
              addedDate: new Date(f.created_at).toLocaleDateString('en-GB', {
                day: 'numeric',
                month: 'short',
                year: 'numeric',
              }),
              fileSize: sizeMb,
              fileUrl: normalizedUrl,
            };
          }),
        };
      });

      return {
        id: t.id,
        topicNumber: t.week_number
          ? `Week ${t.week_number}`
          : `Topic ${String(idx + 1).padStart(2, '0')}`,
        weekNumber: t.week_number || null,
        academicWeekId: t.academic_week_id || null,
        weekTitle: t.week_title || null,
        title: t.name,
        subtopicsCount: subtopics.length,
        filesCount: totalFiles,
        subtopics,
        activeTask: matchingTask
          ? {
              id: matchingTask.id,
              title: matchingTask.title,
              assignmentType: matchingTask.assignment_type,
              deadlineFormatted: `due ${new Date(matchingTask.deadline).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' })}`,
              actionUrl:
                matchingTask.assignment_type === 'MCQ'
                  ? `/student/assignments/${matchingTask.id}/mcq`
                  : `/student/assignments`,
            }
          : null,
      };
    });

    return {
      subject: {
        id: data.subject.id,
        name: data.subject.name,
        code: data.subject.code,
        description: data.subject.description,
        assignedTeacher: data.subject.teacher_name || 'Unassigned',
      },
      topics: formattedTopics,
    };
  }
}
