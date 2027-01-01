import test from 'node:test';
import assert from 'node:assert/strict';
import { AppError, ConflictError, ForbiddenError } from '../core/AppError';
import { UsersService } from '../modules/users/users.service';
import type { UsersRepository } from '../modules/users/users.repository';
import { updateParentStudentLinkBodySchema } from '../modules/users/users.schema';
import { TeacherMaterialsService } from '../modules/teacher-materials/teacherMaterials.service';
import type { TeacherMaterialsRepository } from '../modules/teacher-materials/teacherMaterials.repository';
import { TeacherAssignmentsService } from '../modules/teacher-assignments/teacherAssignments.service';
import type { TeacherAssignmentsRepository } from '../modules/teacher-assignments/teacherAssignments.repository';
import { AiService } from '../modules/ai/ai.service';
import type { AiRepository } from '../modules/ai/ai.repository';
import { AuthService } from '../modules/auth/auth.service';
import type { AuthRepository } from '../modules/auth/auth.repository';

test('P4-NEW-002: AuthService.logout invalidates session cache both before and after DB revocation', async () => {
  const events: string[] = [];
  const mockRepo = {
    revokeSessionByTokenHash: async () => {
      events.push('db_revoke');
    },
  } as unknown as AuthRepository;

  const service = new AuthService(mockRepo, undefined, {
    invalidateSessionCache: () => {
      events.push('cache_invalidate');
    },
  });

  await service.logout('sample.jwt.token');
  assert.deepEqual(events, ['cache_invalidate', 'db_revoke', 'cache_invalidate']);
});

test('P4-NEW-003: UsersService.updateUser blocks primary admin, self-demotion, and last-admin demotion (US-009)', async () => {
  let remainingAdmins = 0;
  const mockRepo = {
    findUserById: async (id: string) => ({
      id,
      email: id === 'usr_admin_01' ? 'admin@lpf.lk' : 'other_admin@lpf.lk',
      role: 'ADMIN',
      is_active: true,
    }),
    findEmailCollision: async () => false,
    countActiveAdminsExcluding: async () => remainingAdmins,
    updateUserWithAudit: async () => {},
  } as unknown as UsersRepository;

  const service = new UsersService(mockRepo, { invalidateUserSessionsCache: () => {} });

  // Primary admin cannot be demoted
  await assert.rejects(
    () => service.updateUser('usr_admin_01', { role: 'STUDENT' }, 'usr_admin_02'),
    (err: unknown) => err instanceof ForbiddenError && err.code === 'PROTECTED_ACCOUNT'
  );

  // Admin cannot self-demote
  await assert.rejects(
    () => service.updateUser('usr_admin_02', { role: 'TEACHER' }, 'usr_admin_02'),
    (err: unknown) => err instanceof ForbiddenError && err.code === 'SELF_ACTION_FORBIDDEN'
  );

  // Last active admin cannot be demoted by another actor
  remainingAdmins = 0;
  await assert.rejects(
    () => service.updateUser('usr_admin_02', { role: 'TEACHER' }, 'usr_admin_03'),
    (err: unknown) => err instanceof ConflictError && err.code === 'LAST_ADMIN_PROTECTED'
  );

  // Allowed when another active admin exists
  remainingAdmins = 1;
  const res = await service.updateUser('usr_admin_02', { role: 'TEACHER' }, 'usr_admin_03');
  assert.equal(res.role, 'TEACHER');
});

test('P4-NEW-004: TeacherMaterialsService.deleteTopic blocks deletion when linked to assignments or questions', async () => {
  let deleted = false;
  let refCount = 2;
  const mockRepo = {
    findSubjectIdByTopicId: async () => 'sbj_1',
    isTeacherAssignedToSubject: async () => true,
    countAssignmentsOrQuestionsByTopicId: async () => refCount,
    findMaterialFilesByTopicId: async () => [],
    deleteTopic: async () => {
      deleted = true;
    },
  } as unknown as TeacherMaterialsRepository;

  const service = new TeacherMaterialsService(mockRepo);

  await assert.rejects(
    () => service.deleteTopic('top_1', 'tch_1', 'TEACHER'),
    (err: unknown) => err instanceof ConflictError && err.code === 'TOPIC_IN_USE'
  );
  assert.equal(deleted, false);

  refCount = 0;
  await service.deleteTopic('top_1', 'tch_1', 'TEACHER');
  assert.equal(deleted, true);
});

test('P4-NEW-005: UsersService.updateParentStudentLink reconciles studentIds and unlinks removed children', async () => {
  assert.equal(
    updateParentStudentLinkBodySchema.safeParse({ studentIds: ['stu_1'] }).success,
    true
  );
  assert.equal(
    updateParentStudentLinkBodySchema.safeParse({ removeStudentIds: ['stu_2'] }).success,
    true
  );

  let replacedWith: string[] | null = null;
  let removedBatch: string[] | null = null;
  const mockRepo = {
    replaceParentStudentLinks: async (_p: string, ids: string[]) => {
      replacedWith = ids;
    },
    unlinkStudentsFromParent: async (_p: string, ids: string[]) => {
      removedBatch = ids;
    },
    unlinkStudentFromParent: async () => {},
    linkStudentsToParent: async () => {},
  } as unknown as UsersRepository;

  const service = new UsersService(mockRepo);

  await service.updateParentStudentLink('par_1', { studentIds: ['stu_1'] });
  assert.deepEqual(replacedWith, ['stu_1']);

  await service.updateParentStudentLink('par_1', { removeStudentIds: ['stu_2'] });
  assert.deepEqual(removedBatch, ['stu_2']);
});

test('P4-NEW-007 & P4-NEW-010: AiService locks DELETE during active MCQ and maps LLM failures to 503', async () => {
  let hasActiveMcq = true;
  const mockRepo = {
    hasActiveMcqAttempt: async () => hasActiveMcq,
    deleteConversation: async () => true,
    findConversationById: async () => ({
      id: 'c_1',
      title: 'New Study Session',
      subject_name: 'Physics',
      subject_code: '5054',
    }),
    getStudentTutoringContext: async () => ({
      student: { first_name: 'A', last_name: 'B', class_name: '10A', cambridge_stage: 'IGCSE' },
      weakTopics: [],
      recentHistory: [],
      enrolledSubjects: [],
      materials: [],
      recentMistakes: [],
    }),
  } as unknown as AiRepository;

  const service = new AiService(mockRepo);

  // Active MCQ blocks DELETE /conversations/:id
  await assert.rejects(
    () => service.deleteConversation('c_1', 'stu_1', 'STUDENT'),
    (err: unknown) => err instanceof ForbiddenError && err.code === 'AI_SUSPENDED_DURING_EXAM'
  );

  // When unlocked, missing/invalid GEMINI_API_KEY yields 503 AI_SERVICE_UNAVAILABLE without leaking key/provider details
  hasActiveMcq = false;
  const prevKey = process.env.GEMINI_API_KEY;
  process.env.GEMINI_API_KEY = '';
  try {
    await assert.rejects(
      () =>
        service.sendMessage({
          conversationId: 'c_1',
          studentId: 'stu_1',
          requesterRole: 'STUDENT',
          prompt: 'Explain force',
        }),
      (err: unknown) =>
        err instanceof AppError &&
        err.statusCode === 503 &&
        err.code === 'AI_SERVICE_UNAVAILABLE' &&
        !err.message.includes('GEMINI_API_KEY')
    );
  } finally {
    if (prevKey !== undefined) process.env.GEMINI_API_KEY = prevKey;
    else delete process.env.GEMINI_API_KEY;
  }
});

test('P4-NEW-009, P4-NEW-012 & US-050: TeacherAssignmentsService guards maxMark, notifies on Draft->Publish, and locks released reports', async () => {
  let subCount = 1;
  let notifiedTitle = '';
  let reportReleased = true;

  const mockRepo = {
    findAssignmentAuthMeta: async () => ({
      id: 'asg_1',
      title: 'Optics Essay',
      topic_id: 'top_1',
      max_mark: '100',
      created_by: 'tch_1',
      subject_id: 'sbj_1',
      academic_group_id: 'grp_1',
      academic_term_id: 'term_1',
      assignment_type: 'ESSAY',
      is_published: false,
    }),
    isTeacherAssignedTo: async () => true,
    countSubmissionsForAssignment: async () => subCount,
    updateAssignment: async () => {},
    findSubmissionForAssignment: async () => ({
      id: 'sub_1',
      student_id: 'stu_1',
      updated_at: '2026-04-10T10:00:00.000Z',
    }),
    isTermReportReleasedForStudent: async () => reportReleased,
    gradeSubmissionTransaction: async () => ({ updatedAt: '2026-04-10T10:01:00.000Z' }),
  } as unknown as TeacherAssignmentsRepository;

  const service = new TeacherAssignmentsService(mockRepo, {
    notifyAssignmentPublished: async ({ title }) => {
      notifiedTitle = title;
    },
    notifySubmissionReceived: async () => {},
    notifyResultAvailable: async () => {},
    notifyAttendanceRecorded: async () => {},
    notifyTermReportsReleased: async () => {},
  });

  // P4-NEW-009: Cannot change maxMark when submissions exist
  await assert.rejects(
    () => service.updateAssignment('asg_1', 'tch_1', 'TEACHER', { maxMark: 200 }),
    (err: unknown) => err instanceof ConflictError && err.code === 'ACTIVE_SUBMISSIONS_EXIST'
  );

  // P4-NEW-012: Draft -> Published triggers ASSIGNMENT notification
  subCount = 0;
  await service.updateAssignment('asg_1', 'tch_1', 'TEACHER', { isPublished: true });
  assert.equal(notifiedTitle, 'Optics Essay');

  // US-050: Released term report locks Essay re-grading with 409
  await assert.rejects(
    () =>
      service.gradeSubmission('asg_1', 'tch_1', 'TEACHER', {
        submissionId: 'sub_1',
        awardedMark: 90,
        feedback: 'Late edit',
      }),
    (err: unknown) => err instanceof ConflictError && err.code === 'REPORT_ALREADY_RELEASED'
  );

  reportReleased = false;
  const graded = await service.gradeSubmission('asg_1', 'tch_1', 'TEACHER', {
    submissionId: 'sub_1',
    awardedMark: 90,
    feedback: 'Valid edit',
  });
  assert.equal(graded.awardedMark, 90);
});
