import test from 'node:test';
import assert from 'node:assert/strict';
import { BadRequestError, ForbiddenError } from '../core/AppError';
import { StorageService } from '../services/storage.service';
import { TeacherAssignmentsService } from '../modules/teacher-assignments/teacherAssignments.service';
import type { TeacherAssignmentsRepository } from '../modules/teacher-assignments/teacherAssignments.repository';
import { TeacherMarksService } from '../modules/teacher-marks/teacherMarks.service';
import type { TeacherMarksRepository } from '../modules/teacher-marks/teacherMarks.repository';
import { ParentService } from '../modules/parent/parent.service';
import type { ParentRepository } from '../modules/parent/parent.repository';

test('TeacherAssignmentsService blocks unassigned teacher from reading another teacher assignment', async () => {
  const mockRepo = {
    findAssignmentAuthMeta: async () => ({
      id: 'asg_other',
      created_by: 'tch_owner',
      subject_id: 'sbj_1',
      academic_group_id: 'grp_1',
      max_mark: '100',
      topic_id: 'top_1',
    }),
    isTeacherAssignedTo: async () => false,
  } as unknown as TeacherAssignmentsRepository;

  const service = new TeacherAssignmentsService(mockRepo);
  await assert.rejects(
    () => service.getAssignment('asg_other', 'tch_intruder', 'TEACHER'),
    (err: unknown) => err instanceof ForbiddenError
  );
  await assert.rejects(
    () => service.getQuestions('asg_other', 'tch_intruder', 'TEACHER'),
    (err: unknown) => err instanceof ForbiddenError
  );
});

test('TeacherAssignmentsService revokes access when assignment creator is unassigned from subject or group', async () => {
  const mockRepo = {
    findAssignmentAuthMeta: async () => ({
      id: 'asg_owned',
      created_by: 'tch_owner',
      subject_id: 'sbj_1',
      academic_group_id: 'grp_1',
      max_mark: '100',
      topic_id: 'top_1',
    }),
    isTeacherAssignedTo: async () => false,
  } as unknown as TeacherAssignmentsRepository;

  const service = new TeacherAssignmentsService(mockRepo);
  await assert.rejects(
    () => service.getAssignment('asg_owned', 'tch_owner', 'TEACHER'),
    (err: unknown) => err instanceof ForbiddenError
  );
});

test('TeacherMarksService blocks unassigned teacher from saving physical exam marks', async () => {
  const mockRepo = {
    isTeacherAssignedTo: async () => false,
  } as unknown as TeacherMarksRepository;

  const service = new TeacherMarksService(mockRepo);
  await assert.rejects(
    () =>
      service.savePhysicalMarks('tch_intruder', 'TEACHER', {
        academicYearId: 'ay_1',
        academicTermId: 'at_1',
        academicGroupId: 'grp_1',
        subjectId: 'sbj_1',
        marks: [{ studentId: 'stu_1', mark: 80 }],
      }),
    (err: unknown) => err instanceof ForbiddenError
  );
});

test('TeacherMarksService.getPhysicalMarks returns empty state when teacher has no assigned groups or subjects', async () => {
  const mockRepo = {
    resolveDefaultFilters: async () => ({
      targetYearId: 'ay_1',
      targetTermId: 'at_1',
      targetGroupId: null,
      targetSubjectId: null,
    }),
    fetchPhysicalMarksStudents: async () => {
      throw new Error('fetchPhysicalMarksStudents should not be called when unassigned');
    },
  } as unknown as TeacherMarksRepository;

  const service = new TeacherMarksService(mockRepo);
  const res = await service.getPhysicalMarks('tch_unassigned', 'TEACHER', {});
  assert.deepEqual(res.students, []);
  assert.deepEqual(res.stats, { total: 0, marked: 0, pending: 0 });
});

test('StorageService.validateUploadFile rejects disallowed extensions and oversized payloads', () => {
  const storage = new StorageService();
  assert.throws(
    () =>
      storage.validateUploadFile({
        bucket: 'materials',
        fileName: 'payload.exe',
        reportedSizeBytes: 1024,
      }),
    (err: unknown) => err instanceof BadRequestError && err.code === 'INVALID_FILE_TYPE'
  );

  assert.throws(
    () =>
      storage.validateUploadFile({
        bucket: 'coursework',
        fileName: 'essay.pdf',
        reportedSizeBytes: 52428801,
      }),
    (err: unknown) => err instanceof BadRequestError && err.code === 'FILE_TOO_LARGE'
  );
});

test('ParentService.getChildReports does not inject synthetic in-progress report when 1 report exists', async () => {
  const mockRepo = {
    isParentLinkedToStudent: async () => true,
    fetchChildReportsData: async () => ({
      student: {
        id: 'stu_1',
        first_name: 'Kavindi',
        last_name: 'Perera',
        class_name: 'Year 12-A',
        level_name: 'AS Level',
      },
      reports: [
        {
          id: 'tr_1',
          term_name: 'Term 1',
          status: 'RELEASED',
          released_at: new Date().toISOString(),
          pdf_file_url: null,
          report_data_json: { overallGrade: 'A', overallPercentage: 84, subjects: [] },
        },
      ],
    }),
  } as unknown as ParentRepository;

  const service = new ParentService(mockRepo);
  const res = await service.getChildReports('par_1', 'stu_1');
  assert.equal(res.reports.length, 1);
  assert.equal(res.reports[0].id, 'tr_1');
});
