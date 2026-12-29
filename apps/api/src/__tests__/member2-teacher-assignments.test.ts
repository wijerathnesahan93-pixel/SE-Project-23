import test from 'node:test';
import assert from 'node:assert/strict';
import {
  AppError,
  BadRequestError,
  ForbiddenError,
  NotFoundError,
} from '../core/AppError';
import { TeacherAssignmentsService } from '../modules/teacher-assignments/teacherAssignments.service';
import type { TeacherAssignmentsRepository } from '../modules/teacher-assignments/teacherAssignments.repository';

test('M2-ASG-01: createAssignment enforces teacher isolation, active term requirement, and safe file URLs', async () => {
  const mockRepo = {
    isTeacherAssignedTo: async (teacherId: string, subjectId: string, groupId: string) =>
      teacherId === 'tch_1' && subjectId === 'sbj_phy' && groupId === 'grp_10a',
    findCurrentTermIdForGroup: async (groupId: string) =>
      groupId === 'grp_10a' ? 'term_1' : null,
  } as unknown as TeacherAssignmentsRepository;

  const service = new TeacherAssignmentsService(mockRepo);

  await assert.rejects(
    () => service.createAssignment('tch_1', 'TEACHER', { title: 'Quiz 1' }),
    (err: unknown) => err instanceof BadRequestError
  );

  await assert.rejects(
    () =>
      service.createAssignment('tch_other', 'TEACHER', {
        title: 'Quiz 1',
        subjectId: 'sbj_phy',
        academicGroupId: 'grp_10a',
      }),
    (err: unknown) => err instanceof ForbiddenError
  );

  await assert.rejects(
    () =>
      service.createAssignment('usr_admin_01', 'ADMIN', {
        title: 'Quiz 1',
        subjectId: 'sbj_phy',
        academicGroupId: 'grp_no_term',
      }),
    (err: unknown) => err instanceof AppError && err.code === 'ACADEMIC_TERM_REQUIRED'
  );

  await assert.rejects(
    () =>
      service.createAssignment('tch_1', 'TEACHER', {
        title: 'Quiz 1',
        subjectId: 'sbj_phy',
        academicGroupId: 'grp_10a',
        questionPaperFile: { fileUrl: 'javascript:alert(1)' },
      }),
    (err: unknown) => err instanceof BadRequestError && err.code === 'INVALID_FILE_URL'
  );
});

test('M2-ASG-02: saveQuestions blocks empty arrays, unauthorized teachers, and edits after submissions exist', async () => {
  let replacedCount = 0;
  let submissionsCount = 0;

  const mockRepo = {
    findAssignmentAuthMeta: async (id: string) =>
      id === 'asg_1'
        ? {
            id: 'asg_1',
            created_by: 'tch_1',
            subject_id: 'sbj_phy',
            academic_group_id: 'grp_10a',
            topic_id: 'top_1',
            max_mark: '100',
            title: 'MCQ Test',
          }
        : null,
    isTeacherAssignedTo: async (teacherId: string) => teacherId === 'tch_1',
    countSubmissionsForAssignment: async () => submissionsCount,
    replaceMcqQuestionsTransaction: async (
      _asgId: string,
      _topicId: string,
      questions: unknown[]
    ) => {
      replacedCount = questions.length;
    },
  } as unknown as TeacherAssignmentsRepository;

  const service = new TeacherAssignmentsService(mockRepo);

  await assert.rejects(
    () => service.saveQuestions('asg_1', 'tch_1', 'TEACHER', { questions: [] }),
    (err: unknown) => err instanceof BadRequestError
  );

  await assert.rejects(
    () =>
      service.saveQuestions('asg_missing', 'tch_1', 'TEACHER', {
        questions: [{ questionText: 'Q1', correctOption: 'A' }],
      }),
    (err: unknown) => err instanceof NotFoundError
  );

  await assert.rejects(
    () =>
      service.saveQuestions('asg_1', 'tch_other', 'TEACHER', {
        questions: [{ questionText: 'Q1', correctOption: 'A' }],
      }),
    (err: unknown) => err instanceof ForbiddenError
  );

  submissionsCount = 2;
  await assert.rejects(
    () =>
      service.saveQuestions('asg_1', 'tch_1', 'TEACHER', {
        questions: [{ questionText: 'Q1', correctOption: 'A' }],
      }),
    (err: unknown) => err instanceof BadRequestError && err.code === 'ACTIVE_SUBMISSIONS_EXIST'
  );

  submissionsCount = 0;
  const res = await service.saveQuestions('asg_1', 'tch_1', 'TEACHER', {
    questions: [
      { questionText: 'What is F=ma?', optionA: 'Newton 2nd', optionB: 'Ohm', correctOption: 'A' },
    ],
    isPublished: true,
  });

  assert.equal(res.savedCount, 1);
  assert.equal(res.isPublished, true);
  assert.equal(replacedCount, 1);
});

test('M2-ASG-03: gradeSubmission validates mark bounds, computes percentage, and notifies student', async () => {
  let notifiedPayload: Record<string, unknown> | null = null;
  let gradedPayload: Record<string, unknown> | null = null;

  const mockRepo = {
    findAssignmentAuthMeta: async () => ({
      id: 'asg_cw_1',
      created_by: 'tch_1',
      subject_id: 'sbj_phy',
      academic_group_id: 'grp_10a',
      topic_id: 'top_1',
      max_mark: '50',
      title: 'Lab Report 1',
    }),
    isTeacherAssignedTo: async () => true,
    findSubmissionForAssignment: async (subId: string) =>
      subId === 'sub_1' ? { id: 'sub_1', student_id: 'stu_1' } : null,
    gradeSubmissionTransaction: async (payload: Record<string, unknown>) => {
      gradedPayload = payload;
      return { id: 'sub_1', status: 'GRADED' };
    },
  } as unknown as TeacherAssignmentsRepository;

  const mockNotifier = {
    notifyResultAvailable: async (payload: Record<string, unknown>) => {
      notifiedPayload = payload;
    },
  } as never;

  const service = new TeacherAssignmentsService(mockRepo, mockNotifier);

  await assert.rejects(
    () =>
      service.gradeSubmission('asg_cw_1', 'tch_1', 'TEACHER', {
        submissionId: 'sub_1',
        awardedMark: 55,
      }),
    (err: unknown) => err instanceof BadRequestError
  );

  await assert.rejects(
    () =>
      service.gradeSubmission('asg_cw_1', 'tch_1', 'TEACHER', {
        submissionId: 'sub_1',
        awardedMark: -5,
      }),
    (err: unknown) => err instanceof BadRequestError
  );

  await service.gradeSubmission('asg_cw_1', 'tch_1', 'TEACHER', {
    submissionId: 'sub_1',
    awardedMark: 40,
    feedback: 'Clear methodology',
  });

  assert.ok(gradedPayload);
  assert.ok(notifiedPayload);
  assert.equal((gradedPayload as unknown as Record<string, unknown>).cleanMark, 40);
  assert.equal((gradedPayload as unknown as Record<string, unknown>).percentage, 80);
  assert.equal((notifiedPayload as unknown as Record<string, unknown>).studentId, 'stu_1');
  assert.equal((notifiedPayload as unknown as Record<string, unknown>).percentage, 80);
});
