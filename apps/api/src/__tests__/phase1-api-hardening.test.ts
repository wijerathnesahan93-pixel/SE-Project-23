import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import jwt from 'jsonwebtoken';
import type { Request } from 'express';
import { BadRequestError, ForbiddenError } from '../core/AppError';
import { TeacherMarksService } from '../modules/teacher-marks/teacherMarks.service';
import type { TeacherMarksRepository } from '../modules/teacher-marks/teacherMarks.repository';
import { TeacherAssignmentsService } from '../modules/teacher-assignments/teacherAssignments.service';
import type { TeacherAssignmentsRepository } from '../modules/teacher-assignments/teacherAssignments.repository';
import {
  createAssignmentBodySchema,
  saveQuestionsBodySchema,
} from '../modules/teacher-assignments/teacherAssignments.schema';
import { StudentAssignmentsService } from '../modules/student-assignments/studentAssignments.service';
import type { StudentAssignmentsRepository } from '../modules/student-assignments/studentAssignments.repository';
import { TeacherMaterialsService } from '../modules/teacher-materials/teacherMaterials.service';
import type { TeacherMaterialsRepository } from '../modules/teacher-materials/teacherMaterials.repository';
import { storageService } from '../services/storage.service';
import {
  RedisRestRateLimitStore,
  RedisTcpRateLimitStore,
  resolveAuthenticatedRateLimitUserId,
} from '../middleware/rateLimit.middleware';

test('API-H01: TeacherMarksService.listExaminations enforces cohort scoping for teachers and leaves admins unscoped', async () => {
  const received: Array<{ teacherId?: string; groupId?: string }> = [];
  const mockRepo = {
    getAssignedSubjectsAndGroups: async (teacherId: string) => ({
      subjectList: [],
      groupList: teacherId === 'tch_1' ? [{ id: 'grp_1', name: 'Year 10 A' }] : [],
    }),
    listExaminations: async (
      filters: { academicGroupId?: string },
      teacherId?: string
    ) => {
      received.push({ teacherId, groupId: filters.academicGroupId });
      return [{ id: 'exm_1', academic_group_id: 'grp_1' }];
    },
  } as unknown as TeacherMarksRepository;

  const service = new TeacherMarksService(mockRepo);

  await assert.rejects(
    () => service.listExaminations('tch_1', 'TEACHER', { academicGroupId: 'grp_other' }),
    (err: unknown) => err instanceof ForbiddenError
  );

  await service.listExaminations('tch_1', 'TEACHER', {});
  assert.deepEqual(received[0], { teacherId: 'tch_1', groupId: undefined });

  await service.listExaminations('tch_1', 'TEACHER', { academicGroupId: 'grp_1' });
  assert.deepEqual(received[1], { teacherId: 'tch_1', groupId: 'grp_1' });

  await service.listExaminations('adm_1', 'ADMIN', { academicGroupId: 'grp_other' });
  assert.deepEqual(received[2], { teacherId: undefined, groupId: 'grp_other' });
});

test('API-H02: saveCambridgeComponentMarks rejects cross-student, cross-subject, and non-AS carry-forward entries', async () => {
  let txCalled = false;
  let cfMock: Record<string, unknown> = {};

  const mockRepo = {
    findCambridgeOptionAndSeries: async () => ({
      series: { id: 'ser_2', series_date: '2026-06-15', status: 'OPEN' },
      option: { id: 'opt_a', subject_id: 'sub_math', scheme_version: 1 },
      components: [{ id: 'cmp_1', max_raw_mark: 100, weight_factor: 1 }],
    }),
    isTeacherAssignedTo: async () => true,
    findCarryForwardDate: async () => cfMock,
    saveCambridgeComponentMarksTransaction: async () => {
      txCalled = true;
    },
  } as unknown as TeacherMarksRepository;

  const service = new TeacherMarksService(mockRepo);
  const payload = {
    examinationSeriesId: 'ser_2',
    syllabusOptionId: 'opt_a',
    academicGroupId: 'grp_1',
    entries: [
      {
        studentId: 'stu_target',
        carriedForwardEntryId: 'ent_cf_1',
        components: [{ componentId: 'cmp_1', rawMark: 70, isAbsent: false }],
      },
    ],
  };

  cfMock = {
    series_date: '2025-11-15',
    student_id: 'stu_other',
    subject_id: 'sub_math',
    qualification_type: 'AS_LEVEL',
  };
  await assert.rejects(
    () => service.saveCambridgeComponentMarks('tch_1', 'TEACHER', payload),
    (err: unknown) => err instanceof BadRequestError && err.code === 'CARRY_FORWARD_OWNER_MISMATCH'
  );

  cfMock = {
    series_date: '2025-11-15',
    student_id: 'stu_target',
    subject_id: 'sub_physics',
    qualification_type: 'AS_LEVEL',
  };
  await assert.rejects(
    () => service.saveCambridgeComponentMarks('tch_1', 'TEACHER', payload),
    (err: unknown) => err instanceof BadRequestError && err.code === 'CARRY_FORWARD_SUBJECT_MISMATCH'
  );

  cfMock = {
    series_date: '2025-11-15',
    student_id: 'stu_target',
    subject_id: 'sub_math',
    qualification_type: 'IGCSE',
  };
  await assert.rejects(
    () => service.saveCambridgeComponentMarks('tch_1', 'TEACHER', payload),
    (err: unknown) =>
      err instanceof BadRequestError && err.code === 'CARRY_FORWARD_QUALIFICATION_INVALID'
  );

  assert.equal(txCalled, false);
});

test('API-M01: saveQuestions and gradeSubmission check teacher authorization before submission state lookups', async () => {
  let countSubsCalled = false;
  let findSubCalled = false;

  const mockRepo = {
    findAssignmentAuthMeta: async () => ({
      id: 'asg_1',
      created_by: 'tch_owner',
      subject_id: 'sub_1',
      academic_group_id: 'grp_1',
      max_mark: '100',
      topic_id: 'top_1',
      title: 'Quiz',
    }),
    isTeacherAssignedTo: async () => false,
    countSubmissionsForAssignment: async () => {
      countSubsCalled = true;
      return 5;
    },
    findSubmissionForAssignment: async () => {
      findSubCalled = true;
      return null;
    },
  } as unknown as TeacherAssignmentsRepository;

  const service = new TeacherAssignmentsService(mockRepo);

  await assert.rejects(
    () =>
      service.saveQuestions('asg_1', 'tch_intruder', 'TEACHER', {
        questions: [
          {
            questionText: '2 + 2 = ?',
            optionA: '3',
            optionB: '4',
            optionC: '5',
            optionD: '6',
            correctOption: 'B',
          },
        ],
      }),
    (err: unknown) => err instanceof ForbiddenError
  );

  await assert.rejects(
    () =>
      service.gradeSubmission('asg_1', 'tch_intruder', 'TEACHER', {
        submissionId: 'sub_nonexistent',
        awardedMark: 50,
      }),
    (err: unknown) => err instanceof ForbiddenError
  );

  assert.equal(countSubsCalled, false);
  assert.equal(findSubCalled, false);
});

test('API-H04: assignment schemas validate safe URLs and reject ghost metadata-only question papers', () => {
  const baseAssignment = {
    title: 'Term Paper',
    subjectId: 'sub_1',
    academicGroupId: 'grp_1',
  };

  assert.equal(
    createAssignmentBodySchema.safeParse({
      ...baseAssignment,
      questionPaperFile: { fileName: 'paper.pdf', fileUrl: 'javascript:alert(1)' },
    }).success,
    false
  );
  assert.equal(
    createAssignmentBodySchema.safeParse({
      ...baseAssignment,
      questionPaperFile: { fileName: 'paper.pdf', fileUrl: '//evil.example/paper.pdf' },
    }).success,
    false
  );
  assert.equal(
    createAssignmentBodySchema.safeParse({
      ...baseAssignment,
      questionPaperFile: { fileName: 'paper.pdf', fileUrl: 'http://evil.example/paper.pdf' },
    }).success,
    false
  );
  assert.equal(
    createAssignmentBodySchema.safeParse({
      ...baseAssignment,
      questionPaperFile: { fileName: 'paper.pdf' },
    }).success,
    false
  );
  assert.equal(
    createAssignmentBodySchema.safeParse({
      ...baseAssignment,
      questionPaperFile: { fileName: 'paper.pdf', fileUrl: '/uploads/materials/paper.pdf' },
    }).success,
    true
  );
  assert.equal(
    createAssignmentBodySchema.safeParse({
      ...baseAssignment,
      questionPaperFile: { fileName: 'paper.pdf', base64Data: 'JVBERi0xLjQK' },
    }).success,
    true
  );

  const baseQuestion = {
    questionText: 'Identify the diagram',
    optionA: 'A',
    optionB: 'B',
    optionC: 'C',
    optionD: 'D',
    correctOption: 'A',
  };
  assert.equal(
    saveQuestionsBodySchema.safeParse({
      questions: [{ ...baseQuestion, imageUrl: 'javascript:alert(1)' }],
    }).success,
    false
  );
  assert.equal(
    saveQuestionsBodySchema.safeParse({
      questions: [{ ...baseQuestion, imageUrl: 'data:image/svg+xml;base64,PHN2Zz4=' }],
    }).success,
    false
  );
  assert.equal(
    saveQuestionsBodySchema.safeParse({
      questions: [{ ...baseQuestion, imageUrl: '//evil.example/img.png' }],
    }).success,
    false
  );
  assert.equal(
    saveQuestionsBodySchema.safeParse({
      questions: [{ ...baseQuestion, imageUrl: 'data:image/png;base64,iVBORw0KGgo=' }],
    }).success,
    true
  );
  assert.equal(
    saveQuestionsBodySchema.safeParse({
      questions: [{ ...baseQuestion, imageUrl: 'https://cdn.example.com/diagram.png' }],
    }).success,
    true
  );
});

test('API-H04: submitEssay and createMaterial reject ghost/unapproved URLs and clean up written files on DB rollback', async () => {
  const validPdf = Buffer.from('%PDF-1.4\n1 0 obj <<>> endobj\n%%EOF', 'utf8');
  const validPdfB64 = validPdf.toString('base64');

  const essayRepo = {
    findPublishedAssignmentByIds: async () => ({
      id: 'asg_1',
      title: 'Essay 1',
      subject_id: 'sub_1',
      academic_group_id: 'grp_1',
      deadline: new Date(Date.now() + 86_400_000).toISOString(),
    }),
    isStudentEnrolledInSubject: async () => true,
    findStudentActiveGroupIds: async () => ['grp_1'],
    persistEssaySubmissionTransaction: async () => {
      throw new Error('Simulated DB failure');
    },
  } as unknown as StudentAssignmentsRepository;

  const essayService = new StudentAssignmentsService(essayRepo);

  await assert.rejects(
    () => essayService.submitEssay('asg_1', 'stu_1', { fileName: 'essay.pdf' }),
    (err: unknown) => err instanceof BadRequestError && err.code === 'FILE_PAYLOAD_REQUIRED'
  );
  await assert.rejects(
    () =>
      essayService.submitEssay('asg_1', 'stu_1', {
        fileName: 'essay.pdf',
        fileUrl: 'https://evil.example/essay.pdf',
      }),
    (err: unknown) => err instanceof BadRequestError && err.code === 'INVALID_FILE_URL'
  );
  await assert.rejects(
    () =>
      essayService.submitEssay('asg_1', 'stu_1', {
        fileName: 'ghost.pdf',
        fileUrl: '/uploads/coursework/nonexistent_phase1_ghost.pdf',
      }),
    (err: unknown) => err instanceof BadRequestError && err.code === 'FILE_NOT_FOUND'
  );

  // Confirm uploaded coursework file is removed if DB transaction fails
  const origSaveBuffer = storageService.saveBufferFile.bind(storageService);
  const origDeleteFile = storageService.deleteFile.bind(storageService);
  const deletedFiles: Array<{ bucket: string; name: string }> = [];
  let createdEssayFile = '';
  storageService.saveBufferFile = async (bucket, rawFileName, buffer, contentType) => {
    const saved = await origSaveBuffer(bucket, rawFileName, buffer, contentType);
    if (bucket === 'coursework') {
      createdEssayFile = saved.fileName;
    }
    return saved;
  };
  storageService.deleteFile = async (bucket, rawFileName) => {
    deletedFiles.push({ bucket, name: rawFileName });
    await origDeleteFile(bucket, rawFileName);
  };

  try {
    await assert.rejects(
      () =>
        essayService.submitEssay('asg_1', 'stu_1', {
          fileName: 'rollback-essay.pdf',
          base64Data: validPdfB64,
        }),
      /Simulated DB failure/
    );
    assert.ok(createdEssayFile);
    assert.deepEqual(deletedFiles, [{ bucket: 'coursework', name: createdEssayFile }]);
    assert.equal(await storageService.fileExists('coursework', createdEssayFile), false);

    // Confirm batch materials files are removed if DB transaction fails
    deletedFiles.length = 0;
    const matRepo = {
      isTeacherAssignedToSubject: async () => true,
      createMaterialTransaction: async () => {
        throw new Error('Material DB rollback');
      },
    } as unknown as TeacherMaterialsRepository;
    const matService = new TeacherMaterialsService(matRepo);

    await assert.rejects(
      () =>
        matService.createMaterial('tch_1', 'TEACHER', {
          subjectId: 'sub_1',
          topicName: 'Topic',
          subtopicName: 'Subtopic',
          title: 'Rollback Material',
          files: [
            { fileName: 'part1.pdf', mimeType: 'application/pdf', base64Data: validPdfB64 },
            { fileName: 'part2.pdf', mimeType: 'application/pdf', base64Data: validPdfB64 },
          ],
        }),
      /Material DB rollback/
    );
    assert.equal(deletedFiles.length, 2);
    for (const d of deletedFiles) {
      assert.equal(d.bucket, 'materials');
      const existsAfter = fs.existsSync(`${storageService.getBucketDir('materials')}/${d.name}`);
      assert.equal(existsAfter, false);
    }
  } finally {
    storageService.saveBufferFile = origSaveBuffer;
    storageService.deleteFile = origDeleteFile;
  }
});

test('API-M05: Redis rate limiters execute atomic Lua scripts and JWT extraction pins HS256', async () => {
  let evalCalls = 0;
  let separatePexpireCalled = false;
  const mockTcp = {
    status: 'ready',
    on: () => mockTcp,
    eval: async (_script: string, _numKeys: number, _key: string, windowMs: number) => {
      evalCalls += 1;
      return [evalCalls, windowMs];
    },
    pexpire: async () => {
      separatePexpireCalled = true;
      return 1;
    },
    del: async () => 1,
  };

  const tcpStore = new RedisTcpRateLimitStore('redis://localhost:6379', mockTcp as never);
  const d1 = await tcpStore.consume('rl:test:atomic', 1, 60_000);
  const d2 = await tcpStore.consume('rl:test:atomic', 1, 60_000);
  assert.equal(d1.allowed, true);
  assert.equal(d2.allowed, false);
  assert.equal(evalCalls, 2);
  assert.equal(separatePexpireCalled, false);

  // RedisRestRateLimitStore deletes key and falls back if EVAL is unsupported and PEXPIRE fails twice
  const originalFetch = globalThis.fetch;
  const restCommands: string[] = [];
  globalThis.fetch = (async (_url: string | URL | Request, init?: RequestInit) => {
    const cmds = JSON.parse(String(init?.body || '[]')) as Array<Array<string | number>>;
    restCommands.push(...cmds.map((c) => String(c[0])));
    if (cmds[0][0] === 'EVAL') {
      return new Response(JSON.stringify([{ error: 'EVAL disabled' }]), { status: 200 });
    }
    if (cmds[0][0] === 'INCR') {
      return new Response(JSON.stringify([{ result: 1 }, { result: -1 }]), { status: 200 });
    }
    if (cmds[0][0] === 'PEXPIRE') {
      return new Response(JSON.stringify([{ error: 'timeout' }]), { status: 200 });
    }
    return new Response(JSON.stringify([{ result: 1 }]), { status: 200 });
  }) as typeof fetch;

  try {
    const restStore = new RedisRestRateLimitStore('https://redis.example.test', 'tok');
    const decision = await restStore.consume('rl:rest:key', 5, 60_000);
    assert.equal(decision.allowed, true);
    assert.deepEqual(restCommands, ['EVAL', 'INCR', 'PTTL', 'PEXPIRE', 'PEXPIRE', 'DEL']);
  } finally {
    globalThis.fetch = originalFetch;
  }

  // Algorithm pinning: HS384 token must be rejected even with the same shared secret
  const prevSecret = process.env.JWT_SECRET;
  process.env.JWT_SECRET = 'phase1-jwt-pinning-test-secret-key-32';
  try {
    const hs256Token = jwt.sign({ id: 'usr_hs256' }, process.env.JWT_SECRET, {
      algorithm: 'HS256',
    });
    const hs384Token = jwt.sign({ id: 'usr_hs384' }, process.env.JWT_SECRET, {
      algorithm: 'HS384',
    });

    const req256 = {
      headers: { authorization: `Bearer ${hs256Token}` },
    } as unknown as Request;
    const req384 = {
      headers: { authorization: `Bearer ${hs384Token}` },
    } as unknown as Request;

    assert.equal(resolveAuthenticatedRateLimitUserId(req256), 'usr_hs256');
    assert.equal(resolveAuthenticatedRateLimitUserId(req384), null);
  } finally {
    if (prevSecret === undefined) delete process.env.JWT_SECRET;
    else process.env.JWT_SECRET = prevSecret;
  }
});
