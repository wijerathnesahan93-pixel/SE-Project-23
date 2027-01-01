import test from 'node:test';
import assert from 'node:assert/strict';
import request from 'supertest';
import app from '../server';
import { BadRequestError, NotFoundError } from '../core/AppError';
import { errorHandler } from '../middleware/error.middleware';
import { StorageService } from '../services/storage.service';
import { mapTopicEvidence } from '../modules/student-analytics/studentAnalytics.performance.helper';
import { StudentAnalyticsService } from '../modules/student-analytics/studentAnalytics.service';
import type { StudentAnalyticsRepository } from '../modules/student-analytics/studentAnalytics.repository';
import { StudentAssignmentsService } from '../modules/student-assignments/studentAssignments.service';
import type { StudentAssignmentsRepository } from '../modules/student-assignments/studentAssignments.repository';
import { TeacherAssignmentsService } from '../modules/teacher-assignments/teacherAssignments.service';
import type { TeacherAssignmentsRepository } from '../modules/teacher-assignments/teacherAssignments.repository';
import {
  createAssignmentBodySchema,
  gradeSubmissionBodySchema,
} from '../modules/teacher-assignments/teacherAssignments.schema';
import { createUserBodySchema, listUsersQuerySchema } from '../modules/users/users.schema';
import { loginBodySchema, resetPasswordBodySchema } from '../modules/auth/auth.schema';
import { markAttendanceBodySchema } from '../modules/attendance/attendance.schema';

test('P3-BUG-001: mapTopicEvidence classifies fractional cutoffs accurately without premature integer rounding', () => {
  const rows = [
    { topic_id: 't1', topic_name: 'Cut 49.5', subject_name: 'Physics', percentage: 49.5, assessments_count: 1 },
    { topic_id: 't2', topic_name: 'Cut 49.99', subject_name: 'Physics', percentage: 49.99, assessments_count: 1 },
    { topic_id: 't3', topic_name: 'Cut 50', subject_name: 'Physics', percentage: 50, assessments_count: 1 },
    { topic_id: 't4', topic_name: 'Cut 74.5', subject_name: 'Physics', percentage: 74.5, assessments_count: 1 },
    { topic_id: 't5', topic_name: 'Cut 74.99', subject_name: 'Physics', percentage: 74.99, assessments_count: 1 },
    { topic_id: 't6', topic_name: 'Cut 75', subject_name: 'Physics', percentage: 75, assessments_count: 1 },
    { topic_id: 't7', topic_name: 'Calculus', subject_name: 'Math', percentage: 52.5, assessments_count: 4 },
  ];
  const mapped = mapTopicEvidence(rows);
  assert.equal(mapped[0].diagnosticTier, 'Weak');
  assert.equal(mapped[1].diagnosticTier, 'Weak');
  assert.equal(mapped[2].diagnosticTier, 'Good');
  assert.equal(mapped[3].diagnosticTier, 'Good');
  assert.equal(mapped[4].diagnosticTier, 'Good');
  assert.equal(mapped[5].diagnosticTier, 'Very Good');
  assert.equal(mapped[6].percentage, 52.5);
  assert.equal(mapped[6].diagnosticTier, 'Good');
});

test('P3-BUG-002: gradeSubmissionBodySchema rejects null, empty string, and boolean marks instead of coercing to 0', () => {
  assert.equal(gradeSubmissionBodySchema.safeParse({ submissionId: 'sub_1', awardedMark: null }).success, false);
  assert.equal(gradeSubmissionBodySchema.safeParse({ submissionId: 'sub_1', awardedMark: '' }).success, false);
  assert.equal(gradeSubmissionBodySchema.safeParse({ submissionId: 'sub_1', awardedMark: false }).success, false);
  assert.equal(gradeSubmissionBodySchema.safeParse({ submissionId: 'sub_1', awardedMark: 0 }).success, true);
  assert.equal(gradeSubmissionBodySchema.safeParse({ submissionId: 'sub_1', awardedMark: '74.5' }).success, true);
});

test('P3-BUG-003: StudentAssignmentsService.submitEssay blocks resubmission once submission is GRADED', async () => {
  const mockRepo = {
    findPublishedAssignmentByIds: async () => ({
      id: 'asg_1',
      title: 'Essay 1',
      assignment_type: 'ESSAY',
      subject_id: 'sub_1',
      academic_group_id: 'grp_1',
      deadline: new Date(Date.now() + 86_400_000).toISOString(),
    }),
    isStudentEnrolledInSubject: async () => true,
    findStudentActiveGroupIds: async () => ['grp_1'],
    findSubmissionByAssignmentAndStudent: async () => ({ id: 'sub_1', status: 'GRADED' }),
  } as unknown as StudentAssignmentsRepository;

  const service = new StudentAssignmentsService(mockRepo);
  await assert.rejects(
    () =>
      service.submitEssay('asg_1', 'stu_1', {
        fileName: 'resubmit.pdf',
        base64Data: Buffer.from('%PDF-1.4\n%%EOF').toString('base64'),
      }),
    (err: unknown) => err instanceof BadRequestError && err.code === 'ALREADY_GRADED'
  );
});

test('P3-BUG-004: StudentAnalyticsService.generateReportPdf blocks unreleased reports when requireReleased=true', async () => {
  const mockRepo = {} as unknown as StudentAnalyticsRepository;
  const service = new StudentAnalyticsService(mockRepo);
  service.getReports = async () =>
    ({
      isOfficialLocked: false,
      student: { fullName: 'Zero Student', studentCode: 'LPF-ST-0000' },
      subjects: [],
    }) as Awaited<ReturnType<StudentAnalyticsService['getReports']>>;

  await assert.rejects(
    () => service.generateReportPdf('stu_zero', 'term_1', { requireReleased: true }),
    (err: unknown) => err instanceof NotFoundError && err.code === 'REPORT_NOT_RELEASED'
  );
});

test('P3-BUG-005: StorageService.sanitizeFileName truncates overly long filenames while preserving extension', () => {
  const storage = new StorageService();
  const longName = `${'a'.repeat(252)}.pdf`;
  const sanitized = storage.sanitizeFileName(longName);
  assert.ok(sanitized.length <= 120);
  assert.ok(sanitized.endsWith('.pdf'));
});

test('P3-BUG-006 & P3-BUG-008: Schemas enforce 255-char assignment title cap and 128-char password cap', () => {
  assert.equal(
    createAssignmentBodySchema.safeParse({
      title: 'T'.repeat(256),
      subjectId: 'sub_1',
      academicGroupId: 'grp_1',
    }).success,
    false
  );
  assert.equal(
    createUserBodySchema.safeParse({
      firstName: 'QA',
      lastName: 'User',
      email: 'qa@lpf.lk',
      role: 'STUDENT',
      password: 'A'.repeat(129),
    }).success,
    false
  );
  assert.equal(loginBodySchema.safeParse({ email: 'qa@lpf.lk', password: 'A'.repeat(129) }).success, false);
  assert.equal(
    resetPasswordBodySchema.safeParse({
      email: 'qa@lpf.lk',
      code: '123456',
      newPassword: 'A'.repeat(129),
    }).success,
    false
  );
  assert.equal(listUsersQuerySchema.safeParse({ search: 'Sahan' }).success, true);
});

test('P3-BUG-007 & P3-BUG-012: API rejects null bytes (400), malformed JSON (400 INVALID_JSON), and maps PG 22001/22021', async () => {
  const nullByteRes = await request(app)
    .post('/api/v1/auth/login')
    .send({ email: 'admin@lpf.lk', password: 'bad\u0000password' });
  assert.equal(nullByteRes.status, 400);
  assert.equal(nullByteRes.body?.error?.code, 'INVALID_CHARACTER');

  const malformedRes = await request(app)
    .post('/api/v1/auth/login')
    .set('Content-Type', 'application/json')
    .send('{bad json syntax');
  assert.equal(malformedRes.status, 400);
  assert.equal(malformedRes.body?.error?.code, 'INVALID_JSON');

  // Direct unit check on errorHandler for PG 22001 & 22021
  for (const [pgCode, expectedCode] of [
    ['22001', 'VALUE_TOO_LONG'],
    ['22021', 'INVALID_FORMAT'],
  ] as const) {
    let status = 0;
    let body: Record<string, unknown> = {};
    const mockRes = {
      status(s: number) {
        status = s;
        return this;
      },
      json(b: Record<string, unknown>) {
        body = b;
      },
    };
    errorHandler(
      { code: pgCode, message: 'raw pg error' },
      { originalUrl: '/test', method: 'POST' } as never,
      mockRes as never,
      () => {}
    );
    assert.equal(status, 400);
    assert.equal((body.error as { code?: string })?.code, expectedCode);
  }
});

test('P3-BUG-009 & P3-BUG-011: TeacherAssignmentsService blocks publishing empty 0-question MCQ and past-deadline assignments', async () => {
  const mockRepo = {
    isTeacherAssignedTo: async () => true,
    findCurrentTermIdForGroup: async () => 'term_1',
    findOrCreateTopic: async () => 'top_1',
    createAssignment: async () => {},
  } as unknown as TeacherAssignmentsRepository;
  const service = new TeacherAssignmentsService(mockRepo);

  await assert.rejects(
    () =>
      service.createAssignment('tch_1', 'TEACHER', {
        title: 'Empty MCQ',
        subjectId: 'sub_1',
        academicGroupId: 'grp_1',
        topicId: 'top_1',
        assignmentType: 'MCQ',
        deadline: new Date(Date.now() + 86_400_000).toISOString(),
        isPublished: true,
      }),
    (err: unknown) => err instanceof BadRequestError && err.code === 'EMPTY_MCQ_PUBLISH'
  );

  await assert.rejects(
    () =>
      service.createAssignment('tch_1', 'TEACHER', {
        title: 'Expired Essay',
        subjectId: 'sub_1',
        academicGroupId: 'grp_1',
        topicId: 'top_1',
        assignmentType: 'ESSAY',
        deadline: new Date(Date.now() - 86_400_000).toISOString(),
        isPublished: true,
      }),
    (err: unknown) => err instanceof BadRequestError && err.code === 'PAST_DEADLINE'
  );
});

test('P3-BUG-010: attendanceDateSchema rejects impossible years (1800, 3000) and invalid calendar dates (2026-02-30)', () => {
  assert.equal(markAttendanceBodySchema.safeParse({ studentId: 's1', date: '1800-01-01' }).success, false);
  assert.equal(markAttendanceBodySchema.safeParse({ studentId: 's1', date: '3000-01-01' }).success, false);
  assert.equal(markAttendanceBodySchema.safeParse({ studentId: 's1', date: '2026-02-30' }).success, false);
  assert.equal(markAttendanceBodySchema.safeParse({ studentId: 's1', date: '2027-01-01' }).success, true);
  assert.equal(markAttendanceBodySchema.safeParse({ studentId: 's1', date: 'today' }).success, true);
});
