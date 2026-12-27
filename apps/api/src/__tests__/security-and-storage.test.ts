import test from 'node:test';
import assert from 'node:assert/strict';
import express from 'express';
import request from 'supertest';
import app from '../server';
import { BadRequestError, ForbiddenError } from '../core/AppError';
import { ParentService } from '../modules/parent/parent.service';
import type { ParentRepository } from '../modules/parent/parent.repository';
import { storageService } from '../services/storage.service';
import { FileAccessRepository } from '../services/fileAccess.repository';
import { createUploadsAuthGuard } from '../middleware/uploadsAuth.middleware';
import { USER_ROLES } from '@lpf/shared';

test('ParentService blocks unlinked parent access (BOLA / IDOR protection)', async () => {
  const mockRepo = {
    isParentLinkedToStudent: async () => false,
  } as unknown as ParentRepository;

  const service = new ParentService(mockRepo);

  await assert.rejects(
    () => service.getChildDashboard('parent_1', 'other_student_99'),
    (err: unknown) => {
      assert.ok(err instanceof ForbiddenError);
      assert.equal(err.statusCode, 403);
      return true;
    }
  );
});

test('ParentService enforces 80% CAIE attendance eligibility threshold', async () => {
  const mockRepo = {
    isParentLinkedToStudent: async () => true,
    fetchChildAttendanceData: async () => ({
      stats: { total_held: 10, present_count: 7, excused_count: 0, unexcused_count: 3 },
      logs: [],
    }),
  } as unknown as ParentRepository;

  const service = new ParentService(mockRepo);
  const result = await service.getChildAttendance('parent_1', 'student_1');

  assert.equal(result.summary.attendancePercentage, 70);
  assert.equal(result.summary.isEligible, false);
  assert.equal(result.summary.eligibilityStatus, 'UNQUALIFIED (< 80%)');
});

test('StorageService sanitizes filenames against path traversal and XSS, and generates valid PDF buffer', () => {
  assert.equal(storageService.sanitizeFileName('../../evil<script>.pdf'), 'evil_script_.pdf');

  const pdf = storageService.generateCourseworkFallbackPdf({
    studentName: 'Kavindu Perera',
    assignmentTitle: 'Logic Gates',
    fileName: 'submission.pdf',
  });
  assert.ok(Buffer.isBuffer(pdf));
  assert.ok(pdf.toString('utf-8').startsWith('%PDF-1.4'));
});

test('StorageService.validateUploadFile rejects spoofed file signatures (magic-byte check)', () => {
  const htmlAsPdf = Buffer.from('<script>alert(1)</script>', 'utf-8').toString('base64');
  assert.throws(
    () =>
      storageService.validateUploadFile({
        bucket: 'coursework',
        fileName: 'homework.pdf',
        base64Data: htmlAsPdf,
      }),
    (err: unknown) => err instanceof BadRequestError && err.code === 'INVALID_FILE_SIGNATURE'
  );

  const validPdf = Buffer.from('%PDF-1.4\n1 0 obj', 'utf-8').toString('base64');
  const ok = storageService.validateUploadFile({
    bucket: 'coursework',
    fileName: 'homework.pdf',
    base64Data: validPdf,
  });
  assert.equal(ok.fileName, 'homework.pdf');
});

test('FileAccessRepository uses corrected material joins via subtopics -> topics (ARCH-01)', async () => {
  const captured: Array<{ sql: string; params?: any[] }> = [];
  const repo = new FileAccessRepository(async (sql, params) => {
    captured.push({ sql, params });
    return { rows: [{ '?column?': 1 }] };
  });

  const teacherOk = await repo.canAccessMaterial({
    userId: 'usr_teacher_1',
    role: USER_ROLES.TEACHER,
    fileUrl: '/uploads/materials/notes.pdf',
    storageKey: 'materials/notes.pdf',
  });
  assert.equal(teacherOk, true);
  assert.equal(captured.length, 1);
  assert.match(captured[0].sql, /lmf\.material_id\s*=\s*lm\.id/i);
  assert.match(captured[0].sql, /JOIN\s+subtopics\s+st/i);
  assert.match(captured[0].sql, /JOIN\s+topics\s+t/i);
  assert.match(captured[0].sql, /lm\.created_by\s*=\s*\$3/i);
  assert.doesNotMatch(captured[0].sql, /learning_material_id|lm\.subject_id|lm\.uploaded_by/i);

  const studentOk = await repo.canAccessMaterial({
    userId: 'usr_student_1',
    role: USER_ROLES.STUDENT,
    fileUrl: '/uploads/materials/notes.pdf',
    storageKey: 'materials/notes.pdf',
  });
  assert.equal(studentOk, true);
  assert.equal(captured.length, 2);
  assert.match(captured[1].sql, /JOIN\s+subject_enrollments\s+se/i);
  assert.match(captured[1].sql, /student_group_assignments/i);
  assert.doesNotMatch(captured[1].sql, /learning_material_id|lm\.subject_id/i);

  const parentAllowed = await repo.canAccessMaterial({
    userId: 'usr_parent_1',
    role: USER_ROLES.PARENT,
    fileUrl: '/uploads/materials/notes.pdf',
    storageKey: 'materials/notes.pdf',
  });
  assert.equal(parentAllowed, false);
  assert.equal(captured.length, 2);
});

test('createUploadsAuthGuard resolves cleanly when auth sends 401 and enforces material/coursework rules', async () => {
  const denyAuth: express.RequestHandler = (_req, res) => {
    res.status(401).json({ success: false, error: { code: 'UNAUTHORIZED', message: 'Denied' } });
  };

  const guardDeniedApp = express();
  guardDeniedApp.use(
    '/uploads',
    createUploadsAuthGuard(
      {
        canAccessMaterial: async () => true,
        canAccessCoursework: async () => true,
      },
      denyAuth
    ),
    (_req, res) => res.status(200).json({ ok: true })
  );

  const deniedRes = await request(guardDeniedApp).get('/uploads/materials/notes.pdf');
  assert.equal(deniedRes.status, 401);

  const allowStudentAuth: express.RequestHandler = (req, _res, next) => {
    req.user = {
      id: 'usr_student_1',
      email: 'stu@lpf.lk',
      firstName: 'Student',
      lastName: 'One',
      role: USER_ROLES.STUDENT,
    };
    next();
  };

  const guardApp = express();
  guardApp.use(
    '/uploads',
    createUploadsAuthGuard(
      {
        canAccessMaterial: async ({ fileUrl }) => fileUrl === '/uploads/materials/allowed.pdf',
        canAccessCoursework: async ({ fileUrl }) => fileUrl === '/uploads/coursework/mine.pdf',
      },
      allowStudentAuth
    ),
    (_req, res) => res.status(200).json({ ok: true })
  );

  assert.equal((await request(guardApp).get('/uploads/subjects/cover.png')).status, 200);
  assert.equal((await request(guardApp).get('/uploads/materials/%2e%2e/secret.pdf')).status, 400);
  assert.equal((await request(guardApp).get('/uploads/materials/allowed.pdf')).status, 200);
  assert.equal((await request(guardApp).get('/uploads/materials/other.pdf')).status, 403);
  assert.equal((await request(guardApp).get('/uploads/coursework/mine.pdf')).status, 200);
  assert.equal((await request(guardApp).get('/uploads/coursework/other.pdf')).status, 403);
  assert.equal((await request(guardApp).get('/uploads/unknown/secret.pdf')).status, 403);
});

test('API /uploads route blocks unauthenticated material/coursework requests and traversal (ARCH-01)', async () => {
  const matRes = await request(app).get('/uploads/materials/notes.pdf');
  assert.equal(matRes.status, 401);

  const cwRes = await request(app).get('/uploads/coursework/homework.pdf');
  assert.equal(cwRes.status, 401);

  const travRes = await request(app).get('/uploads/materials/%2e%2e/secret.txt');
  assert.equal(travRes.status, 400);

  const subjRes = await request(app).get('/uploads/subjects/__nonexistent_cover__.png');
  assert.notEqual(subjRes.status, 401);
  assert.notEqual(subjRes.status, 403);
});

test('StorageService.resolveExistingFilePath rejects parent traversal legacy URLs and FileAccessRepository ignores filename-only matches', async () => {
  const traversalResolved = storageService.resolveExistingFilePath(
    'coursework',
    'essay.pdf',
    '/uploads/../../../../package.json'
  );
  assert.equal(traversalResolved, null);

  const captured: Array<{ sql: string }> = [];
  const repo = new FileAccessRepository(async (sql) => {
    captured.push({ sql });
    return { rows: [] };
  });

  await repo.canAccessCoursework({
    userId: 'usr_student_2',
    role: USER_ROLES.STUDENT,
    fileUrl: '/uploads/coursework/obj_123_essay.pdf',
    storageKey: 'coursework/obj_123_essay.pdf',
    fileName: 'essay.pdf',
  });
  assert.equal(captured.length, 1);
  assert.doesNotMatch(captured[0].sql, /sf\.file_name/i);
});
