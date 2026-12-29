import test from 'node:test';
import assert from 'node:assert/strict';
import { BadRequestError, ForbiddenError, NotFoundError } from '../core/AppError';
import { StudentAssignmentsService } from '../modules/student-assignments/studentAssignments.service';
import type { StudentAssignmentsRepository } from '../modules/student-assignments/studentAssignments.repository';

test('M2-STU-01: submitEssay enforces required inputs, enrollment access, deadline, and safe coursework URLs', async () => {
  let deadlineValue = new Date(Date.now() + 86_400_000).toISOString();

  const mockRepo = {
    findPublishedAssignmentByIds: async (normId: string) =>
      normId === 'asg_1'
        ? {
            id: 'asg_1',
            subject_id: 'sbj_phy',
            academic_group_id: 'grp_10a',
            deadline: deadlineValue,
          }
        : null,
    isStudentEnrolledInSubject: async (studentId: string, subjectId: string) =>
      studentId === 'stu_1' && subjectId === 'sbj_phy',
    isStudentEnrolledInGroup: async (studentId: string, groupId: string) =>
      studentId === 'stu_1' && groupId === 'grp_10a',
  } as unknown as StudentAssignmentsRepository;

  const service = new StudentAssignmentsService(mockRepo);

  await assert.rejects(
    () => service.submitEssay('asg_1', 'stu_1', {}),
    (err: unknown) => err instanceof BadRequestError && err.code === 'INVALID_INPUT'
  );

  await assert.rejects(
    () => service.submitEssay('asg_missing', 'stu_1', { fileName: 'essay.pdf' }),
    (err: unknown) => err instanceof NotFoundError
  );

  await assert.rejects(
    () => service.submitEssay('asg_1', 'stu_other', { fileName: 'essay.pdf' }),
    (err: unknown) => err instanceof ForbiddenError
  );

  deadlineValue = new Date(Date.now() - 86_400_000).toISOString();
  await assert.rejects(
    () => service.submitEssay('asg_1', 'stu_1', { fileName: 'essay.pdf' }),
    (err: unknown) => err instanceof BadRequestError && err.code === 'DEADLINE_EXPIRED'
  );

  deadlineValue = new Date(Date.now() + 86_400_000).toISOString();
  await assert.rejects(
    () =>
      service.submitEssay('asg_1', 'stu_1', {
        fileName: 'essay.pdf',
        fileUrl: 'http://evil.example.com/essay.pdf',
      }),
    (err: unknown) => err instanceof BadRequestError && err.code === 'INVALID_FILE_URL'
  );
});

test('M2-STU-02: getSubjectWeeks enforces enrollment and maps syllabus weeks', async () => {
  const mockRepo = {
    isStudentEnrolledInSubject: async (studentId: string, subjectId: string) =>
      studentId === 'stu_1' && subjectId === 'sbj_phy',
    findSubjectWeeks: async () => [
      {
        week_id: 'wk_1',
        week_number: 1,
        week_title: 'Week 1: Kinematics',
        start_date: '2026-01-05',
        end_date: '2026-01-11',
        topics_count: 2,
      },
    ],
  } as unknown as StudentAssignmentsRepository;

  const service = new StudentAssignmentsService(mockRepo);

  await assert.rejects(
    () => service.getSubjectWeeks('sbj_phy', 'stu_other'),
    (err: unknown) => err instanceof ForbiddenError
  );

  const res = await service.getSubjectWeeks('sbj_phy', 'stu_1');
  assert.equal(res.weeks.length, 1);
  assert.deepEqual(res.weeks[0], {
    id: 'wk_1',
    weekNumber: 1,
    title: 'Week 1: Kinematics',
    startDate: '2026-01-05',
    endDate: '2026-01-11',
    topicsCount: 2,
  });
});

test('M2-STU-03: getSubjectMaterials enforces enrollment, handles missing subject, and groups topics/subtopics/files', async () => {
  let returnMissing = false;
  const mockRepo = {
    isStudentEnrolledInSubject: async (studentId: string, subjectId: string) =>
      studentId === 'stu_1' && subjectId === 'sbj_phy',
    fetchSubjectMaterialsData: async () =>
      returnMissing
        ? null
        : {
            subject: { id: 'sbj_phy', name: 'Physics', code: 'PHY-10' },
            topics: [
              { id: 'top_1', name: 'Kinematics', week_number: 1, week_id: 'wk_1', week_title: 'W1' },
            ],
            subtopics: [{ id: 'sub_1', topic_id: 'top_1', name: 'Speed & Velocity' }],
            files: [
              {
                id: 'fil_1',
                subtopic_id: 'sub_1',
                title: 'Kinematics Notes.pdf',
                file_url: '/uploads/materials/notes.pdf',
                file_size_bytes: 1024,
                mime_type: 'application/pdf',
                created_at: '2026-01-10T00:00:00Z',
              },
            ],
            activeTasks: [],
          },
  } as unknown as StudentAssignmentsRepository;

  const service = new StudentAssignmentsService(mockRepo);

  await assert.rejects(
    () => service.getSubjectMaterials('sbj_phy', 'stu_other', null),
    (err: unknown) => err instanceof ForbiddenError
  );

  returnMissing = true;
  await assert.rejects(
    () => service.getSubjectMaterials('sbj_phy', 'stu_1', null),
    (err: unknown) => err instanceof NotFoundError
  );

  returnMissing = false;
  const res = await service.getSubjectMaterials('sbj_phy', 'stu_1', null);
  assert.equal(res.subject.name, 'Physics');
  assert.equal(res.topics.length, 1);
  assert.equal(res.topics[0].subtopics.length, 1);
  assert.equal(res.topics[0].subtopics[0].materials.length, 1);
  assert.equal(res.topics[0].subtopics[0].materials[0].format, 'PDF');
});
