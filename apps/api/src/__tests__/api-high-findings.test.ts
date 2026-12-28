import test from 'node:test';
import assert from 'node:assert/strict';
import { BadRequestError, ForbiddenError } from '../core/AppError';
import { parseMultipartPayloadBuffer } from '../middleware/multipartUpload.middleware';
import { StorageService } from '../services/storage.service';
import { TeacherMarksService } from '../modules/teacher-marks/teacherMarks.service';
import type { TeacherMarksRepository } from '../modules/teacher-marks/teacherMarks.repository';

test('API-H01: TeacherMarksService.listExaminations blocks unassigned group and scopes repository query to teacherId', async () => {
  let capturedTeacherId: string | undefined;
  const mockRepo = {
    getAssignedSubjectsAndGroups: async () => ({
      subjectList: [],
      groupList: [{ id: 'grp_allowed' }],
    }),
    listExaminations: async (_filters: unknown, teacherId?: string) => {
      capturedTeacherId = teacherId;
      return [{ id: 'ex_1', academic_group_id: 'grp_allowed' }];
    },
  } as unknown as TeacherMarksRepository;

  const service = new TeacherMarksService(mockRepo);

  await assert.rejects(
    () =>
      service.listExaminations('tch_1', 'TEACHER', {
        academicGroupId: 'grp_other_cohort',
      }),
    (err: unknown) => err instanceof ForbiddenError
  );

  const allowedRes = await service.listExaminations('tch_1', 'TEACHER', {
    academicGroupId: 'grp_allowed',
  });
  assert.equal(allowedRes.examinations.length, 1);
  assert.equal(capturedTeacherId, 'tch_1');
});

test('API-H02: TeacherMarksService.saveCambridgeComponentMarks rejects carry-forward from different student or subject', async () => {
  const mockRepo = {
    findCambridgeOptionAndSeries: async () => ({
      series: { id: 'ser_2', status: 'DRAFT', series_date: '2026-06-01' },
      option: { id: 'opt_1', subject_id: 'sbj_phy' },
      components: [],
    }),
    isTeacherAssignedTo: async () => true,
    findCarryForwardDate: async (cfId: string) =>
      cfId === 'cf_wrong_student'
        ? {
            student_id: 'stu_other',
            subject_id: 'sbj_phy',
            qualification_type: 'AS_LEVEL',
            series_date: '2026-01-15',
          }
        : {
            student_id: 'stu_1',
            subject_id: 'sbj_chem',
            qualification_type: 'AS_LEVEL',
            series_date: '2026-01-15',
          },
  } as unknown as TeacherMarksRepository;

  const service = new TeacherMarksService(mockRepo);

  await assert.rejects(
    () =>
      service.saveCambridgeComponentMarks('tch_1', 'TEACHER', {
        examinationSeriesId: 'ser_2',
        syllabusOptionId: 'opt_1',
        academicGroupId: 'grp_1',
        entries: [{ studentId: 'stu_1', carriedForwardEntryId: 'cf_wrong_student' }],
      }),
    (err: unknown) => err instanceof BadRequestError && err.code === 'CARRY_FORWARD_OWNER_MISMATCH'
  );

  await assert.rejects(
    () =>
      service.saveCambridgeComponentMarks('tch_1', 'TEACHER', {
        examinationSeriesId: 'ser_2',
        syllabusOptionId: 'opt_1',
        academicGroupId: 'grp_1',
        entries: [{ studentId: 'stu_1', carriedForwardEntryId: 'cf_wrong_subject' }],
      }),
    (err: unknown) => err instanceof BadRequestError && err.code === 'CARRY_FORWARD_SUBJECT_MISMATCH'
  );
});

test('API-H03: parseMultipartPayloadBuffer enforces maxFiles limit and avoids unnecessary copy', () => {
  const boundary = 'lpfboundary';
  const makePart = (idx: number) =>
    `--${boundary}\r\n` +
    `Content-Disposition: form-data; name="files"; filename="doc${idx}.pdf"\r\n` +
    `Content-Type: application/pdf\r\n\r\n` +
    `%PDF-1.4\r\n`;

  const rawOk = Buffer.from(`${makePart(1)}${makePart(2)}--${boundary}--\r\n`, 'utf8');
  const parsed = parseMultipartPayloadBuffer(rawOk, boundary, 2);
  assert.equal(parsed.files.length, 2);
  assert.equal(parsed.files[0].buffer.buffer, rawOk.buffer);

  const rawTooMany = Buffer.from(
    `${makePart(1)}${makePart(2)}${makePart(3)}--${boundary}--\r\n`,
    'utf8'
  );
  assert.throws(
    () => parseMultipartPayloadBuffer(rawTooMany, boundary, 2),
    (err: unknown) => err instanceof BadRequestError && err.code === 'TOO_MANY_FILES'
  );
});

test('API-H03: StorageService.validateUploadFile returns decodedBuffer for base64 inputs to prevent double decoding', () => {
  const storage = new StorageService();
  const pdfBytes = Buffer.from('%PDF-1.4 sample', 'utf8');
  const base64Data = `data:application/pdf;base64,${pdfBytes.toString('base64')}`;

  const result = storage.validateUploadFile({
    bucket: 'materials',
    fileName: 'notes.pdf',
    base64Data,
  });

  assert.equal(result.fileName, 'notes.pdf');
  assert.equal(result.sizeBytes, pdfBytes.length);
  assert.ok(Buffer.isBuffer(result.decodedBuffer));
  assert.deepEqual(result.decodedBuffer, pdfBytes);
});
