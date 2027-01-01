import test from 'node:test';
import assert from 'node:assert/strict';
import { BadRequestError, ConflictError, ForbiddenError } from '../core/AppError';
import type { DomainNotificationPort } from '../core/ports';
import { UsersService } from '../modules/users/users.service';
import type { UsersRepository } from '../modules/users/users.repository';
import { updateUserStatusBodySchema } from '../modules/users/users.schema';
import { AttendanceService } from '../modules/attendance/attendance.service';
import type { AttendanceRepository } from '../modules/attendance/attendance.repository';
import { AiService } from '../modules/ai/ai.service';
import type { AiRepository } from '../modules/ai/ai.repository';
import { TeacherAssignmentsService } from '../modules/teacher-assignments/teacherAssignments.service';
import type { TeacherAssignmentsRepository } from '../modules/teacher-assignments/teacherAssignments.repository';
import { gradeSubmissionBodySchema } from '../modules/teacher-assignments/teacherAssignments.schema';
import { StudentAssignmentsService } from '../modules/student-assignments/studentAssignments.service';
import type { StudentAssignmentsRepository } from '../modules/student-assignments/studentAssignments.repository';
import { submitMcqBodySchema } from '../modules/student-assignments/studentAssignments.schema';

test('P4-BUG-001: UsersService invalidates session cache strictly AFTER DB commit on deactivate, role change, and delete', async () => {
  const events: string[] = [];

  const mockRepo = {
    findUserById: async (id: string) => ({
      id,
      email: `${id}@lpf.lk`,
      role: 'STUDENT',
      is_active: true,
      first_name: 'Test',
      last_name: 'User',
    }),
    findEmailCollision: async () => false,
    toggleUserStatusWithAudit: async () => {
      events.push('db_toggle_commit');
    },
    updateUserWithAudit: async () => {
      events.push('db_update_commit');
    },
    deleteUserWithAudit: async () => {
      events.push('db_delete_commit');
    },
  } as unknown as UsersRepository;

  const service = new UsersService(mockRepo, {
    invalidateUserSessionsCache: (id) => {
      events.push(`cache_invalidate:${id}`);
    },
  });

  await service.toggleUserStatus('usr_1', 'adm_1', false);
  assert.deepEqual(events, ['db_toggle_commit', 'cache_invalidate:usr_1']);

  events.length = 0;
  await service.updateUser('usr_2', { role: 'TEACHER' }, 'adm_1');
  assert.deepEqual(events, ['db_update_commit', 'cache_invalidate:usr_2']);

  events.length = 0;
  await service.deleteUser('usr_3', 'adm_1');
  assert.deepEqual(events, ['db_delete_commit', 'cache_invalidate:usr_3']);
});

test('P4-BUG-002: AttendanceService suppresses duplicate notification when atomic DB upsert detects concurrent check-in', async () => {
  const notified: unknown[] = [];
  const notifier = {
    notifyAttendanceRecorded: async (payload: unknown) => {
      notified.push(payload);
    },
  } as unknown as DomainNotificationPort;

  const mockRepo = {
    findStudentBasic: async () => ({ first_name: 'Sahan', last_name: 'Navoda' }),
    // Simulate TOCTOU window where initial read saw null before another concurrent swipe committed
    findExistingAttendance: async () => null,
    upsertAttendanceWithAudit: async () => ({
      id: 'att_existing',
      date: '2026-12-28',
      status: 'PRESENT',
      recorded_at: '2026-12-28T07:30:00.000Z',
      alreadyMarked: true,
    }),
  } as unknown as AttendanceRepository;

  const service = new AttendanceService(mockRepo, notifier);
  const res = await service.markAttendance({
    studentId: 'usr_student_01',
    status: 'PRESENT',
    source: 'QR_WEBCAM',
    actorUserId: 'usr_admin_01',
  });

  assert.equal(res.alreadyMarked, true);
  assert.equal(res.data.alreadyMarked, true);
  assert.equal(res.data.recordId, 'att_existing');
  assert.equal(notified.length, 0);
});

test('P4-BUG-003: AiService enforces active MCQ lockout across listConversations, createConversation, and getConversationThread', async () => {
  let activeAttempt = true;
  const mockRepo = {
    hasActiveMcqAttempt: async () => activeAttempt,
    listConversations: async () => ({ conversations: [{ id: 'c_1' }], enrolledSubjects: [] }),
    createConversation: async (id: string) => ({ id }),
    findConversationById: async (id: string) => ({ id }),
    getConversationMessages: async () => [],
  } as unknown as AiRepository;

  const service = new AiService(mockRepo);

  await assert.rejects(
    () => service.listConversations('stu_1', 'STUDENT'),
    (err: unknown) =>
      err instanceof ForbiddenError && err.statusCode === 403 && err.code === 'AI_SUSPENDED_DURING_EXAM'
  );

  await assert.rejects(
    () => service.createConversation('stu_1', null, 'Help', 'STUDENT'),
    (err: unknown) =>
      err instanceof ForbiddenError && err.statusCode === 403 && err.code === 'AI_SUSPENDED_DURING_EXAM'
  );

  await assert.rejects(
    () => service.getConversationThread('c_1', 'stu_1', 'STUDENT'),
    (err: unknown) =>
      err instanceof ForbiddenError && err.statusCode === 403 && err.code === 'AI_SUSPENDED_DURING_EXAM'
  );

  // Admin can still inspect even when activeAttempt is true
  const adminList = await service.listConversations('stu_1', 'ADMIN');
  assert.equal(adminList.conversations.length, 1);

  // Once MCQ attempt ends, student endpoints succeed normally
  activeAttempt = false;
  const studentList = await service.listConversations('stu_1', 'STUDENT');
  assert.equal(studentList.conversations.length, 1);
  const thread = await service.getConversationThread('c_1', 'stu_1', 'STUDENT');
  assert.equal(thread.conversation.id, 'c_1');
});

test('P4-BUG-004: TeacherAssignmentsService blocks unpublishing or deleting assignments that have student submissions', async () => {
  let submissionCount = 2;
  let updateCalled = false;
  let deleteCalled = false;

  const mockRepo = {
    findAssignmentAuthMeta: async () => ({
      id: 'asg_1',
      created_by: 'tch_1',
      subject_id: 'sbj_1',
      academic_group_id: 'grp_1',
      max_mark: '100',
      topic_id: 'top_1',
    }),
    isTeacherAssignedTo: async () => true,
    countSubmissionsForAssignment: async () => submissionCount,
    updateAssignment: async () => {
      updateCalled = true;
    },
    deleteAssignment: async () => {
      deleteCalled = true;
    },
  } as unknown as TeacherAssignmentsRepository;

  const service = new TeacherAssignmentsService(mockRepo);

  // Unpublishing with active submissions -> 409 Conflict
  await assert.rejects(
    () => service.updateAssignment('asg_1', 'tch_1', 'TEACHER', { isPublished: false }),
    (err: unknown) =>
      err instanceof ConflictError && err.statusCode === 409 && err.code === 'ACTIVE_SUBMISSIONS_EXIST'
  );
  assert.equal(updateCalled, false);

  // Deleting with active submissions -> 409 Conflict
  await assert.rejects(
    () => service.deleteAssignment('asg_1', 'tch_1', 'TEACHER'),
    (err: unknown) =>
      err instanceof ConflictError && err.statusCode === 409 && err.code === 'ACTIVE_SUBMISSIONS_EXIST'
  );
  assert.equal(deleteCalled, false);

  // Non-unpublish metadata update still works with submissions
  await service.updateAssignment('asg_1', 'tch_1', 'TEACHER', { title: 'Clarified Title' });
  assert.equal(updateCalled, true);

  // When 0 submissions exist, both unpublish and delete are allowed
  submissionCount = 0;
  updateCalled = false;
  await service.updateAssignment('asg_1', 'tch_1', 'TEACHER', { isPublished: false });
  assert.equal(updateCalled, true);
  await service.deleteAssignment('asg_1', 'tch_1', 'TEACHER');
  assert.equal(deleteCalled, true);
});

test('P4-BUG-005: PATCH /admin/users/:id/status supports idempotent explicit isActive while preserving legacy toggle', async () => {
  assert.equal(updateUserStatusBodySchema.safeParse(undefined).success, true);
  assert.equal(updateUserStatusBodySchema.safeParse({}).success, true);
  assert.equal(updateUserStatusBodySchema.safeParse({ isActive: false }).success, true);
  assert.equal(updateUserStatusBodySchema.safeParse({ isActive: true }).success, true);
  assert.equal(updateUserStatusBodySchema.safeParse({ isActive: 'false' }).success, false);
  assert.equal(updateUserStatusBodySchema.safeParse({ extraField: 1 }).success, false);

  let isActiveInDb = true;
  let dbToggleCalls = 0;
  const mockRepo = {
    findUserById: async () => ({
      id: 'usr_target',
      email: 'target@lpf.lk',
      role: 'STUDENT',
      is_active: isActiveInDb,
    }),
    toggleUserStatusWithAudit: async ({ newStatus }: { newStatus: boolean }) => {
      dbToggleCalls += 1;
      isActiveInDb = newStatus;
    },
  } as unknown as UsersRepository;

  const service = new UsersService(mockRepo, { invalidateUserSessionsCache: () => {} });

  // First explicit deactivation mutates DB
  const r1 = await service.toggleUserStatus('usr_target', 'adm_1', false);
  assert.equal(r1.isActive, false);
  assert.equal(dbToggleCalls, 1);

  // Second explicit deactivation is idempotent (stays false, no flip back to true)
  const r2 = await service.toggleUserStatus('usr_target', 'adm_1', false);
  assert.equal(r2.isActive, false);
  assert.equal(dbToggleCalls, 1);

  // Legacy empty-body call still flips status
  const r3 = await service.toggleUserStatus('usr_target', 'adm_1');
  assert.equal(r3.isActive, true);
  assert.equal(dbToggleCalls, 2);
});

test('P4-BUG-006: StudentAssignmentsService rejects blank MCQ submission unless confirmBlankSubmission is true', async () => {
  assert.equal(
    submitMcqBodySchema.safeParse({ answers: {}, confirmBlankSubmission: true }).success,
    true
  );

  const mockRepo = {
    findPublishedMcqForSubmission: async () => ({
      id: 'asg_1',
      title: 'Binary Logic Quiz',
      max_mark: '10',
      deadline: new Date(Date.now() + 60_000).toISOString(),
      topic_name: 'Logic Gates',
    }),
    findSubmissionByAssignmentAndStudent: async () => null,
    getMcqAnswerKeys: async () => [
      { id: 'q1', sort_order: 1, correct_option: 'A', allocated_marks: '5' },
    ],
    persistMcqSubmissionTransaction: async () => 'sub_blank_1',
  } as unknown as StudentAssignmentsRepository;

  const service = new StudentAssignmentsService(mockRepo);

  await assert.rejects(
    () => service.submitMcq('asg_1', 'stu_1', {}),
    (err: unknown) =>
      err instanceof BadRequestError && err.statusCode === 400 && err.code === 'EMPTY_SUBMISSION'
  );

  const confirmed = await service.submitMcq('asg_1', 'stu_1', {}, true);
  assert.equal(confirmed.score, 0);
  assert.equal(confirmed.percentage, 0);
});

test('P4-BUG-007: TeacherAssignmentsService.gradeSubmission detects stale submission version via expectedUpdatedAt', async () => {
  assert.equal(
    gradeSubmissionBodySchema.safeParse({
      submissionId: 'sub_1',
      awardedMark: 80,
      expectedUpdatedAt: '2026-12-28T10:00:00.000Z',
    }).success,
    true
  );

  const currentVersion = '2026-12-28T10:05:00.000Z';
  const nextVersion = '2026-12-28T10:06:00.000Z';

  const mockRepo = {
    findAssignmentAuthMeta: async () => ({
      id: 'asg_essay_1',
      created_by: 'tch_1',
      subject_id: 'sbj_1',
      academic_group_id: 'grp_1',
      assignment_type: 'ESSAY',
      max_mark: '100',
      title: 'Thermodynamics Essay',
    }),
    isTeacherAssignedTo: async () => true,
    findSubmissionForAssignment: async () => ({
      id: 'sub_1',
      assignment_id: 'asg_essay_1',
      student_id: 'stu_1',
      updated_at: currentVersion,
    }),
    gradeSubmissionTransaction: async () => ({ updatedAt: nextVersion }),
  } as unknown as TeacherAssignmentsRepository;

  const service = new TeacherAssignmentsService(mockRepo);

  // Stale expectedUpdatedAt -> 409 STALE_SUBMISSION_VERSION
  await assert.rejects(
    () =>
      service.gradeSubmission('asg_essay_1', 'tch_1', 'TEACHER', {
        submissionId: 'sub_1',
        awardedMark: 85,
        expectedUpdatedAt: '2026-12-28T10:00:00.000Z',
      }),
    (err: unknown) =>
      err instanceof ConflictError &&
      err.statusCode === 409 &&
      err.code === 'STALE_SUBMISSION_VERSION'
  );

  // Invalid expectedUpdatedAt format -> 400 VALIDATION_ERROR
  await assert.rejects(
    () =>
      service.gradeSubmission('asg_essay_1', 'tch_1', 'TEACHER', {
        submissionId: 'sub_1',
        awardedMark: 85,
        expectedUpdatedAt: 'not-a-timestamp',
      }),
    (err: unknown) =>
      err instanceof BadRequestError && err.statusCode === 400 && err.code === 'VALIDATION_ERROR'
  );

  // Matching expectedUpdatedAt -> succeeds and returns updatedAt
  const ok = await service.gradeSubmission('asg_essay_1', 'tch_1', 'TEACHER', {
    submissionId: 'sub_1',
    awardedMark: 88,
    expectedUpdatedAt: currentVersion,
  });
  assert.equal(ok.awardedMark, 88);
  assert.equal(ok.updatedAt, nextVersion);
});
