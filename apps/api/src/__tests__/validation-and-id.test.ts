import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { Request } from 'express';
import { generateId } from '../lib/id';
import { validateRequest } from '../middleware/validate.middleware';
import { loginBodySchema, resetPasswordBodySchema } from '../modules/auth/auth.schema';
import { simulateBatchBodySchema } from '../modules/attendance/attendance.schema';
import { savePhysicalMarksBodySchema } from '../modules/teacher-marks/teacherMarks.schema';
import {
  createAssignmentBodySchema,
  saveQuestionsBodySchema,
} from '../modules/teacher-assignments/teacherAssignments.schema';
import { uploadSubjectCoverBodySchema } from '../modules/teacher-materials/teacherMaterials.schema';
import { createClassBodySchema } from '../modules/academics/academics.schema';
import { releaseTermReportsBodySchema } from '../modules/student-analytics/studentAnalytics.schema';
import { updateInstituteProfileBodySchema } from '../modules/institute/institute.schema';
import { BaseController } from '../core/BaseController';
import { optionalEmptyBodySchema } from '../core/validationSchemas';
import { BadRequestError, UnauthorizedError } from '../core/AppError';

test('generateId produces <=36 char unique cryptographic IDs with or without prefix', () => {
  const plain = generateId();
  assert.equal(plain.length, 36);

  const prefixed = generateId('sub');
  assert.ok(prefixed.startsWith('sub_'));
  assert.ok(prefixed.length <= 36);

  const second = generateId('sub');
  assert.notEqual(prefixed, second);
});

test('validateRequest sanitizes valid login payloads and passes to next()', () => {
  const middleware = validateRequest(loginBodySchema);
  const req: any = {
    body: { email: '  student@lpf.edu  ', password: 'secret' },
  };
  let nextErr: unknown = undefined;
  let nextCalled = false;

  middleware(req, {} as any, (err?: unknown) => {
    nextCalled = true;
    nextErr = err;
  });

  assert.equal(nextCalled, true);
  assert.equal(nextErr, undefined);
  assert.equal(req.body.email, 'student@lpf.edu');
});

test('validateRequest forwards BadRequestError with VALIDATION_ERROR on invalid payload', () => {
  const middleware = validateRequest(resetPasswordBodySchema);
  const req: any = {
    body: { email: 'not-an-email', code: '12ab', newPassword: 'short' },
  };
  let capturedErr: any = null;

  middleware(req, {} as any, (err?: unknown) => {
    capturedErr = err;
  });

  assert.ok(capturedErr instanceof BadRequestError);
  assert.equal(capturedErr.statusCode, 400);
  assert.equal(capturedErr.code, 'VALIDATION_ERROR');
  assert.ok(Array.isArray(capturedErr.details));
  assert.ok(capturedErr.details.length >= 3);
});

test('BaseController.requireUserId fails closed without falling back to usr_admin_01 (ARCH-05)', () => {
  class TestController extends BaseController {
    public getActorId(req: Request): string {
      return this.requireUserId(req);
    }
  }

  const ctrl = new TestController();
  assert.throws(
    () => ctrl.getActorId({} as Request),
    (err: unknown) => err instanceof UnauthorizedError && err.statusCode === 401
  );
  assert.equal(ctrl.getActorId({ user: { id: 'usr_real_admin' } } as Request), 'usr_real_admin');
});

test('Strict Zod schemas reject invalid payloads and strip unrecognized fields without .passthrough() (ARCH-05)', () => {
  const simulateParsed = simulateBatchBodySchema.safeParse({
    classId: ' grp_10a ',
    attendanceRatio: 0.9,
    unexpectedInjectedField: 'drop me',
  });
  assert.equal(simulateParsed.success, true);
  assert.equal((simulateParsed.data as any).unexpectedInjectedField, undefined);
  assert.equal(simulateParsed.data.classId, 'grp_10a');

  assert.equal(
    simulateBatchBodySchema.safeParse({ classId: 'grp_10a', attendanceRatio: 1.5 }).success,
    false
  );
  assert.equal(releaseTermReportsBodySchema.safeParse({ academicTermId: '' }).success, false);
  assert.equal(
    savePhysicalMarksBodySchema.safeParse({
      academicYearId: 'ay_2026',
      academicTermId: 'term_1',
      academicGroupId: 'grp_1',
      subjectId: 'sbj_1',
      marks: [],
    }).success,
    false
  );
  assert.equal(
    savePhysicalMarksBodySchema.safeParse({
      academicYearId: 'ay_2026',
      academicTermId: 'term_1',
      academicGroupId: 'grp_1',
      subjectId: 'sbj_1',
      marks: [{ studentId: 'stu_1', mark: 88 }],
    }).success,
    true
  );

  assert.equal(
    createAssignmentBodySchema.safeParse({
      title: 'Binary Logic Test',
      subjectId: 'sbj_1',
      academicGroupId: 'grp_1',
      maxMark: 100,
    }).success,
    true
  );
  assert.equal(
    saveQuestionsBodySchema.safeParse({
      questions: [
        {
          questionText: 'What is 1 + 1 in binary?',
          optionA: '10',
          optionB: '11',
          optionC: '01',
          optionD: '00',
          correctOption: 'A',
          solutionRationale: 'Carry to 2^1 place.',
        },
      ],
      isPublished: true,
    }).success,
    true
  );
  assert.equal(
    uploadSubjectCoverBodySchema.safeParse({
      imageBase64: 'data:image/png;base64,AAA=',
      fileName: 'cover.png',
    }).success,
    true
  );
  assert.equal(
    createClassBodySchema.safeParse({
      name: 'Year 10-A',
      classCode: 'Y10A',
      cambridgeStage: 'INVALID_STAGE',
    }).success,
    false
  );

  const instituteParsed = updateInstituteProfileBodySchema.safeParse({
    name: 'LPF Academy',
    primaryColor: '#7655C9',
    injectedAdminOverride: true,
  });
  assert.equal(instituteParsed.success, true);
  assert.equal((instituteParsed.data as any).injectedAdminOverride, undefined);

  assert.equal(optionalEmptyBodySchema.safeParse(undefined).success, true);
  assert.equal(optionalEmptyBodySchema.safeParse({}).success, true);
  assert.equal(optionalEmptyBodySchema.safeParse({ rogue: 1 }).success, false);
});

test('All mutating API routes enforce validateRequest, zero .passthrough() schemas, and zero usr_admin_01 actor fallbacks (ARCH-05)', () => {
  const modulesRoot = path.resolve(__dirname, '../modules');

  function collectTs(dir: string): string[] {
    const out: string[] = [];
    for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
      const p = path.join(dir, entry.name);
      if (entry.isDirectory()) out.push(...collectTs(p));
      else if (entry.name.endsWith('.ts')) out.push(p);
    }
    return out;
  }

  for (const file of collectTs(modulesRoot)) {
    const src = fs.readFileSync(file, 'utf8');
    const rel = path.relative(modulesRoot, file);

    if (file.endsWith('.schema.ts')) {
      assert.doesNotMatch(src, /\.passthrough\s*\(/, `Schema still uses .passthrough(): ${rel}`);
    }

    if (file.endsWith('.routes.ts')) {
      const mutatingCalls = src.matchAll(/\.(post|put|patch|delete)\(([\s\S]*?)\);/g);
      for (const match of mutatingCalls) {
        assert.match(
          match[2],
          /validateRequest\(/,
          `Mutating route missing validateRequest() in ${rel}: ${match[0]}`
        );
      }
    }

    assert.doesNotMatch(
      src,
      /(?:req\.user\?\.id\s*\|\|\s*|adminId:\s*|actorUserId\s*=\s*)['"]usr_admin_01['"]/,
      `Hardcoded usr_admin_01 fallback found in ${rel}`
    );
  }
});
