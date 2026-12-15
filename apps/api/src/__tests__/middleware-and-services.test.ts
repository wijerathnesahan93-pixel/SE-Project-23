import test from 'node:test';
import assert from 'node:assert/strict';
import type { NextFunction, Request, Response } from 'express';
import jwt from 'jsonwebtoken';
import {
  BadRequestError,
  ConflictError,
  ForbiddenError,
  NotFoundError,
} from '../core/AppError';
import { errorHandler } from '../middleware/error.middleware';
import { requireAuth, requireRole } from '../middleware/auth.middleware';
import { FileAccessRepository } from '../services/fileAccess.repository';
import { AttendanceService } from '../modules/attendance/attendance.service';
import type { AttendanceRepository } from '../modules/attendance/attendance.repository';
import { UsersService } from '../modules/users/users.service';
import type { UsersRepository } from '../modules/users/users.repository';
import { StudentAnalyticsService } from '../modules/student-analytics/studentAnalytics.service';
import type { StudentAnalyticsRepository } from '../modules/student-analytics/studentAnalytics.repository';
import { TeacherMaterialsService } from '../modules/teacher-materials/teacherMaterials.service';
import type { TeacherMaterialsRepository } from '../modules/teacher-materials/teacherMaterials.repository';
import type { DomainNotificationPort } from '../core/ports';

function createMockResponse() {
  const state: { statusCode: number; body: unknown } = { statusCode: 200, body: null };
  const res = {
    status(code: number) {
      state.statusCode = code;
      return this;
    },
    json(payload: unknown) {
      state.body = payload;
      return this;
    },
  };
  return { res: res as unknown as Response, state };
}

test('errorHandler maps PostgreSQL codes (23505, 23503, 22P02) and redacts 500 errors in production', () => {
  const prevEnv = process.env.NODE_ENV;
  const origConsoleError = console.error;
  console.error = () => {};

  try {
    const req = { originalUrl: '/api/v1/test', method: 'POST' } as Request;
    const noopNext = (() => {}) as NextFunction;

    const r1 = createMockResponse();
    errorHandler({ code: '23505', message: 'duplicate key value' }, req, r1.res, noopNext);
    assert.equal(r1.state.statusCode, 409);
    assert.deepEqual((r1.state.body as { error: { code: string } }).error.code, 'CONFLICT');

    const r2 = createMockResponse();
    errorHandler({ code: '23503', message: 'fk violation' }, req, r2.res, noopNext);
    assert.equal(r2.state.statusCode, 400);
    assert.equal((r2.state.body as { error: { code: string } }).error.code, 'INVALID_REFERENCE');

    const r3 = createMockResponse();
    errorHandler({ code: '22P02', message: 'invalid input syntax' }, req, r3.res, noopNext);
    assert.equal(r3.state.statusCode, 400);
    assert.equal((r3.state.body as { error: { code: string } }).error.code, 'INVALID_FORMAT');

    process.env.NODE_ENV = 'production';
    const r4 = createMockResponse();
    errorHandler(new Error('sensitive db password details'), req, r4.res, noopNext);
    assert.equal(r4.state.statusCode, 500);
    assert.doesNotMatch(
      (r4.state.body as { error: { message: string } }).error.message,
      /sensitive db password/
    );
  } finally {
    process.env.NODE_ENV = prevEnv;
    console.error = origConsoleError;
  }
});

test('requireAuth and requireRole fail closed for missing secret, invalid JWT, and unauthorized roles', async () => {
  const prevSecret = process.env.JWT_SECRET;
  const origConsoleError = console.error;
  console.error = () => {};

  try {
    delete process.env.JWT_SECRET;
    const rNoSecret = createMockResponse();
    let nextCalled = false;
    await requireAuth(
      { headers: { authorization: 'Bearer some.jwt.token' } } as Request,
      rNoSecret.res,
      () => {
        nextCalled = true;
      }
    );
    assert.equal(nextCalled, false);
    assert.equal(rNoSecret.state.statusCode, 500);
    assert.equal((rNoSecret.state.body as { error: { code: string } }).error.code, 'CONFIGURATION_ERROR');

    process.env.JWT_SECRET = 'unit-test-secret';
    const badToken = jwt.sign({ id: 'u1', role: 'STUDENT' }, 'wrong-secret');
    const rInvalidJwt = createMockResponse();
    await requireAuth(
      { headers: { authorization: `Bearer ${badToken}` } } as Request,
      rInvalidJwt.res,
      () => {
        nextCalled = true;
      }
    );
    assert.equal(nextCalled, false);
    assert.equal(rInvalidJwt.state.statusCode, 401);
    assert.equal((rInvalidJwt.state.body as { error: { code: string } }).error.code, 'INVALID_TOKEN');

    const roleMiddleware = requireRole(['ADMIN']);
    const rUnauth = createMockResponse();
    roleMiddleware({} as Request, rUnauth.res, () => {
      nextCalled = true;
    });
    assert.equal(rUnauth.state.statusCode, 401);

    const rForbidden = createMockResponse();
    roleMiddleware(
      { user: { id: 'stu_1', email: 's@lpf.lk', role: 'STUDENT', firstName: 'S', lastName: 'T' } } as Request,
      rForbidden.res,
      () => {
        nextCalled = true;
      }
    );
    assert.equal(rForbidden.state.statusCode, 403);
    assert.equal((rForbidden.state.body as { error: { code: string } }).error.code, 'FORBIDDEN');

    let allowedNext = false;
    const rAllowed = createMockResponse();
    roleMiddleware(
      { user: { id: 'adm_1', email: 'a@lpf.lk', role: 'ADMIN', firstName: 'A', lastName: 'D' } } as Request,
      rAllowed.res,
      () => {
        allowedNext = true;
      }
    );
    assert.equal(allowedNext, true);
  } finally {
    if (prevSecret === undefined) delete process.env.JWT_SECRET;
    else process.env.JWT_SECRET = prevSecret;
    console.error = origConsoleError;
  }
});

test('FileAccessRepository.canAccessCoursework enforces object-level role authorization', async () => {
  const adminRepo = new FileAccessRepository(async () => {
    throw new Error('Admin bypass should not query DB');
  });
  assert.equal(
    await adminRepo.canAccessCoursework({
      userId: 'adm_1',
      role: 'ADMIN',
      fileUrl: '/uploads/coursework/a.pdf',
      storageKey: 'coursework/a.pdf',
      fileName: 'a.pdf',
    }),
    true
  );

  const queries: Array<{ sql: string; params?: unknown[] }> = [];
  const grantRepo = new FileAccessRepository(async (sql, params) => {
    queries.push({ sql, params });
    return { rows: [{ '?column?': 1 }] };
  });

  assert.equal(
    await grantRepo.canAccessCoursework({
      userId: 'par_1',
      role: 'PARENT',
      fileUrl: '/uploads/coursework/essay.pdf',
      storageKey: 'coursework/essay.pdf',
      fileName: 'essay.pdf',
    }),
    true
  );
  assert.match(queries[0].sql, /parent_student_links/);

  assert.equal(
    await grantRepo.canAccessCoursework({
      userId: 'unk_1',
      role: 'GUEST',
      fileUrl: '/uploads/coursework/essay.pdf',
      storageKey: 'coursework/essay.pdf',
      fileName: 'essay.pdf',
    }),
    false
  );
});

test('AttendanceService computes No Data, excludes EXCUSED, prevents CSV formula injection, and simulates batches', async () => {
  const mockRepo = {
    getClassRosterWithAttendance: async (classId: string) =>
      classId === 'missing'
        ? { classInfo: null, roster: [] }
        : {
            classInfo: { id: 'grp_1', custom_name: 'Year 11 A', level_name: 'IGCSE' },
            roster: [
              {
                student_id: 'stu_new_1234',
                first_name: 'Nethmi',
                last_name: 'Silva',
                email: 'n@lpf.lk',
                qr_token: 'QR-001',
                present_days: 0,
                absent_days: 0,
                excused_days: 2,
                late_days: 0,
              },
              {
                student_id: 'stu_reg_5678',
                first_name: 'Kasun',
                last_name: 'Perera',
                email: 'k@lpf.lk',
                qr_token: 'QR-002',
                present_days: 3,
                absent_days: 1,
                excused_days: 2,
                late_days: 1,
              },
            ],
          },
    getClassExportData: async () => ({
      className: 'Year 11 A',
      roster: [
        {
          first_name: '=CMD|calc',
          last_name: 'Perera',
          email: '+evil@lpf.lk',
          qr_token: 'QR-002',
          present_days: 3,
          absent_days: 1,
          excused_days: 1,
          late_days: 1,
        },
      ],
    }),
    getActiveStudentIdsInGroup: async () => ['s1', 's2', 's3', 's4', 's5'],
    batchSimulateAttendance: async (ids: string[], presentCount: number, targetDate: string) => {
      assert.equal(ids.length, 5);
      assert.equal(presentCount, 4);
      assert.equal(targetDate, '2026-10-15');
    },
  } as unknown as AttendanceRepository;

  const service = new AttendanceService(mockRepo);

  await assert.rejects(
    () => service.getClassRoster('missing'),
    (err: unknown) => err instanceof NotFoundError
  );

  const rosterRes = await service.getClassRoster('grp_1');
  assert.equal(rosterRes.students[0].percentage, null);
  assert.equal(rosterRes.students[0].eligibility, 'NO_DATA');
  assert.equal(rosterRes.students[1].percentage, 80); // (3 present + 1 late) / (3 + 1 + 1), excused excluded

  const csvRes = await service.exportClassCsv('grp_1');
  assert.match(csvRes.csvContent, /"'=CMD\|calc Perera"/);
  assert.match(csvRes.csvContent, /"'\+evil@lpf\.lk"/);

  const simRes = await service.simulateBatch('grp_1', 0.8, '2026-10-15');
  assert.match(simRes.message, /4 present, 1 absent/);
});

test('UsersService validates roles, email uniqueness, invalidates sessions on role change, and protects primary admin', async () => {
  const invalidatedIds: string[] = [];
  let lastUpdateArgs: Record<string, unknown> | null = null;
  let deletedId = '';

  const mockRepo = {
    findUserById: async (id: string) =>
      id === 'usr_2'
        ? { id: 'usr_2', email: 'old@lpf.lk', role: 'STUDENT', first_name: 'A', last_name: 'B' }
        : id === 'usr_del'
          ? { id: 'usr_del', email: 'del@lpf.lk', role: 'STUDENT', first_name: 'D', last_name: 'E' }
          : null,
    findEmailCollision: async (email: string) => email === 'taken@lpf.lk',
    updateUserWithAudit: async (args: Record<string, unknown>) => {
      lastUpdateArgs = args;
    },
    deleteUserWithAudit: async (id: string) => {
      deletedId = id;
    },
  } as unknown as UsersRepository;

  const service = new UsersService(mockRepo, {
    invalidateUserSessionsCache: (id) => invalidatedIds.push(id),
  });

  await assert.rejects(
    () => service.updateUser('usr_2', { role: 'SUPERHERO' }, 'adm_1'),
    (err: unknown) => err instanceof BadRequestError && err.code === 'INVALID_ROLE'
  );

  await assert.rejects(
    () => service.updateUser('usr_2', { email: 'taken@lpf.lk' }, 'adm_1'),
    (err: unknown) => err instanceof ConflictError && err.code === 'EMAIL_ALREADY_EXISTS'
  );

  await service.updateUser(
    'usr_2',
    { role: 'TEACHER', specializationSubjectId: null },
    'adm_1'
  );
  assert.deepEqual(invalidatedIds, ['usr_2']);
  assert.equal((lastUpdateArgs as { specializationSubjectId?: unknown } | null)?.specializationSubjectId, null);

  await assert.rejects(
    () => service.deleteUser('usr_admin_01', 'adm_1'),
    (err: unknown) => err instanceof ForbiddenError && err.code === 'PROTECTED_ACCOUNT'
  );

  await service.deleteUser('usr_del', 'adm_1');
  assert.equal(deletedId, 'usr_del');
  assert.deepEqual(invalidatedIds, ['usr_2', 'usr_del']);
});

test('StudentAnalyticsService.releaseTermReports compiles reports, locks marks, and sends notifications', async () => {
  const upsertedReports: Array<{ studentId: string; status: string }> = [];
  let lockedIds: string[] = [];
  let notifiedCount = 0;

  const mockRepo = {
    findStudentsForTermRelease: async () => [{ student_id: 'stu_1' }, { student_id: 'stu_2' }],
    fetchStudentProfileAndTerms: async (studentId: string) => ({
      stUser: {
        id: studentId,
        first_name: 'Asha',
        last_name: 'N',
        email: 'a@lpf.lk',
        class_name: 'IGCSE-A',
        level_name: 'Upper Secondary',
      },
      terms: [{ id: 'term_1', name: 'Term 1', academic_year_id: 'ay_1', status: 'in-progress', start_date: '2026-01-01', end_date: '2026-04-01' }],
    }),
    fetchReleasedCambridgeResults: async () => [],
    findSavedTermReport: async () => null,
    fetchDynamicReportInputs: async () => ({
      enrolledSubjects: [],
      coursework: [],
      physicalExams: [],
      attendance: {
        present_count: 18,
        absent_count: 2,
        excused_count: 0,
        late_count: 0,
        total_records: 20,
      },
      institute: { name: 'LPF Academy' },
      reportBoundaries: [],
    }),
    upsertTermReportRow: async (params: { studentId: string; status: string }) => {
      upsertedReports.push({ studentId: params.studentId, status: params.status });
    },
    lockPhysicalMarksForTerm: async (studentIds: string[]) => {
      lockedIds = studentIds;
    },
  } as unknown as StudentAnalyticsRepository;

  const mockNotifier: DomainNotificationPort = {
    notifyAssignmentPublished: async () => {},
    notifySubmissionReceived: async () => {},
    notifyResultAvailable: async () => {},
    notifyAttendanceRecorded: async () => {},
    notifyTermReportsReleased: async ({ studentIds }) => {
      notifiedCount = studentIds.length;
    },
    notifyRemedialAssigned: async () => {},
  };

  const service = new StudentAnalyticsService(mockRepo, mockNotifier);

  await assert.rejects(
    () => service.releaseTermReports({ academicTermId: '', adminId: 'adm_1' }),
    (err: unknown) => err instanceof BadRequestError
  );

  const res = await service.releaseTermReports({
    academicTermId: 'term_1',
    status: 'RELEASED',
    adminId: 'adm_1',
  });

  assert.equal(res.processedCount, 2);
  assert.equal(upsertedReports.length, 2);
  assert.deepEqual(lockedIds, ['stu_1', 'stu_2']);
  assert.equal(notifiedCount, 2);
});

test('TeacherMaterialsService.createMaterial pre-validates all batch files before committing to storage or DB', async () => {
  let dbCalled = false;
  const mockRepo = {
    isTeacherAssignedToSubject: async () => true,
    createMaterialWithFiles: async () => {
      dbCalled = true;
    },
  } as unknown as TeacherMaterialsRepository;

  const service = new TeacherMaterialsService(mockRepo);
  const validPdfB64 = Buffer.from('%PDF-1.4\n1 0 obj <<>> endobj\n%%EOF', 'utf8').toString('base64');

  await assert.rejects(
    () =>
      service.createMaterial('tch_1', 'TEACHER', {
        subjectId: 'sub_1',
        topicName: 'Algebra',
        subtopicName: 'Quadratics',
        title: 'Batch Material',
        files: [
          {
            fileName: 'valid-notes.pdf',
            mimeType: 'application/pdf',
            base64Data: validPdfB64,
          },
          {
            fileName: 'malware.exe',
            mimeType: 'application/octet-stream',
            fileSizeBytes: 128,
          },
        ],
      }),
    (err: unknown) => err instanceof BadRequestError && err.code === 'INVALID_FILE_TYPE'
  );

  assert.equal(dbCalled, false);
});
