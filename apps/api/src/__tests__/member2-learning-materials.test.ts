import test from 'node:test';
import assert from 'node:assert/strict';
import {
  BadRequestError,
  ConflictError,
  ForbiddenError,
  NotFoundError,
} from '../core/AppError';
import { TeacherMaterialsService } from '../modules/teacher-materials/teacherMaterials.service';
import type { TeacherMaterialsRepository } from '../modules/teacher-materials/teacherMaterials.repository';

test('M2-MAT-01: createTopic enforces subject assignment, rejects duplicates, and creates topic with week metadata', async () => {
  let createdArgs: Record<string, unknown> | null = null;
  const mockRepo = {
    isTeacherAssignedToSubject: async (teacherId: string, subjectId: string) =>
      teacherId === 'tch_1' && subjectId === 'sbj_phy',
    findTopicByName: async (_subjectId: string, name: string) =>
      name === 'Existing Topic' ? { id: 'top_existing' } : null,
    createTopic: async (
      id: string,
      subjectId: string,
      name: string,
      weekNumber: number | null,
      academicWeekId: string | null
    ) => {
      createdArgs = { id, subjectId, name, weekNumber, academicWeekId };
    },
  } as unknown as TeacherMaterialsRepository;

  const service = new TeacherMaterialsService(mockRepo);

  await assert.rejects(
    () => service.createTopic('tch_1', 'TEACHER', { subjectId: 'sbj_phy', name: '   ' }),
    (err: unknown) => err instanceof BadRequestError
  );

  await assert.rejects(
    () => service.createTopic('tch_other', 'TEACHER', { subjectId: 'sbj_phy', name: 'Waves' }),
    (err: unknown) => err instanceof ForbiddenError
  );

  await assert.rejects(
    () => service.createTopic('tch_1', 'TEACHER', { subjectId: 'sbj_phy', name: 'Existing Topic' }),
    (err: unknown) => err instanceof ConflictError
  );

  const res = await service.createTopic('tch_1', 'TEACHER', {
    subjectId: 'sbj_phy',
    name: '  Kinematics  ',
    weekNumber: '3',
    academicWeekId: 'wk_3',
  });

  assert.equal(res.name, 'Kinematics');
  assert.equal(res.subjectId, 'sbj_phy');
  assert.ok(createdArgs);
  assert.equal((createdArgs as Record<string, unknown>).weekNumber, 3);
  assert.equal((createdArgs as Record<string, unknown>).academicWeekId, 'wk_3');
});

test('M2-MAT-02: createSubtopic validates parent topic existence, teacher isolation, and duplicate subtopics', async () => {
  let createdSubtopic: { id: string; topicId: string; name: string } | null = null;
  const mockRepo = {
    findSubjectIdByTopicId: async (topicId: string) =>
      topicId === 'top_1' ? 'sbj_phy' : null,
    isTeacherAssignedToSubject: async (teacherId: string, subjectId: string) =>
      teacherId === 'tch_1' && subjectId === 'sbj_phy',
    findSubtopicByName: async (_topicId: string, name: string) =>
      name === 'Velocity' ? { id: 'sub_existing' } : null,
    createSubtopic: async (id: string, topicId: string, name: string) => {
      createdSubtopic = { id, topicId, name };
    },
  } as unknown as TeacherMaterialsRepository;

  const service = new TeacherMaterialsService(mockRepo);

  await assert.rejects(
    () => service.createSubtopic('tch_1', 'TEACHER', { topicId: 'top_missing', name: 'Graphs' }),
    (err: unknown) => err instanceof NotFoundError
  );

  await assert.rejects(
    () => service.createSubtopic('tch_other', 'TEACHER', { topicId: 'top_1', name: 'Graphs' }),
    (err: unknown) => err instanceof ForbiddenError
  );

  await assert.rejects(
    () => service.createSubtopic('tch_1', 'TEACHER', { topicId: 'top_1', name: 'Velocity' }),
    (err: unknown) => err instanceof ConflictError
  );

  const res = await service.createSubtopic('tch_1', 'TEACHER', {
    topicId: 'top_1',
    name: 'Acceleration',
  });
  assert.equal(res.name, 'Acceleration');
  assert.ok(createdSubtopic);
  assert.equal((createdSubtopic as unknown as { topicId: string }).topicId, 'top_1');
});

test('M2-MAT-03: deleteTopic and updateSubtopic enforce ownership and not-found checks', async () => {
  let deletedTopicId: string | null = null;
  let updatedSubtopic: { id: string; name: string } | null = null;

  const mockRepo = {
    findSubjectIdByTopicId: async (id: string) => (id === 'top_1' ? 'sbj_phy' : null),
    findSubjectIdBySubtopicId: async (id: string) => (id === 'sub_1' ? 'sbj_phy' : null),
    isTeacherAssignedToSubject: async (teacherId: string, subjectId: string) =>
      teacherId === 'tch_1' && subjectId === 'sbj_phy',
    deleteTopic: async (id: string) => {
      deletedTopicId = id;
    },
    updateSubtopic: async (id: string, name: string) => {
      updatedSubtopic = { id, name };
    },
  } as unknown as TeacherMaterialsRepository;

  const service = new TeacherMaterialsService(mockRepo);

  await assert.rejects(
    () => service.deleteTopic('top_other', 'tch_1', 'TEACHER'),
    (err: unknown) => err instanceof NotFoundError
  );

  await assert.rejects(
    () => service.deleteTopic('top_1', 'tch_unassigned', 'TEACHER'),
    (err: unknown) => err instanceof ForbiddenError
  );

  await service.deleteTopic('top_1', 'tch_1', 'TEACHER');
  assert.equal(deletedTopicId, 'top_1');

  await assert.rejects(
    () => service.updateSubtopic('sub_1', 'tch_1', 'TEACHER', { name: '' }),
    (err: unknown) => err instanceof BadRequestError
  );

  const subRes = await service.updateSubtopic('sub_1', 'tch_1', 'TEACHER', {
    name: '  Free Fall  ',
  });
  assert.equal(subRes.name, 'Free Fall');
  assert.deepEqual(updatedSubtopic, { id: 'sub_1', name: 'Free Fall' });
});
