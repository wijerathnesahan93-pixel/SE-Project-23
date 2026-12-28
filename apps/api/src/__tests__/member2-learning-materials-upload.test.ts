import test from 'node:test';
import assert from 'node:assert/strict';
import { BadRequestError, ForbiddenError, NotFoundError } from '../core/AppError';
import { TeacherMaterialsService } from '../modules/teacher-materials/teacherMaterials.service';
import type { TeacherMaterialsRepository } from '../modules/teacher-materials/teacherMaterials.repository';

test('M2-UPL-01: createMaterial validates required fields, teacher assignment, max file count, and URL safety', async () => {
  const mockRepo = {
    isTeacherAssignedToSubject: async (teacherId: string, subjectId: string) =>
      teacherId === 'tch_1' && subjectId === 'sbj_phy',
  } as unknown as TeacherMaterialsRepository;

  const service = new TeacherMaterialsService(mockRepo);

  await assert.rejects(
    () =>
      service.createMaterial('tch_1', 'TEACHER', {
        subjectId: 'sbj_phy',
        topicName: 'Waves',
        subtopicName: 'Refraction',
        files: [],
      }),
    (err: unknown) => err instanceof BadRequestError
  );

  await assert.rejects(
    () =>
      service.createMaterial('tch_other', 'TEACHER', {
        subjectId: 'sbj_phy',
        topicName: 'Waves',
        subtopicName: 'Refraction',
        files: [{ fileName: 'notes.pdf', fileUrl: '/uploads/materials/notes.pdf' }],
      }),
    (err: unknown) => err instanceof ForbiddenError
  );

  await assert.rejects(
    () =>
      service.createMaterial('tch_1', 'TEACHER', {
        subjectId: 'sbj_phy',
        topicName: 'Waves',
        subtopicName: 'Refraction',
        files: Array.from({ length: 21 }, (_, idx) => ({
          fileName: `doc-${idx}.pdf`,
          fileUrl: `/uploads/materials/doc-${idx}.pdf`,
        })),
      }),
    (err: unknown) => err instanceof BadRequestError
  );

  await assert.rejects(
    () =>
      service.createMaterial('tch_1', 'TEACHER', {
        subjectId: 'sbj_phy',
        topicName: 'Waves',
        subtopicName: 'Refraction',
        files: [{ fileName: 'notes.pdf', fileUrl: 'http://evil.example.com/notes.pdf' }],
      }),
    (err: unknown) => err instanceof BadRequestError && err.code === 'INVALID_FILE_URL'
  );
});

test('M2-UPL-02: updateMaterial and deleteMaterial enforce existence and teacher ownership/subject access', async () => {
  let deletedId: string | null = null;
  let updatedPayload: { id: string; title: string; description: string } | null = null;

  const mockRepo = {
    findMaterialAuthMeta: async (id: string) =>
      id === 'mat_1'
        ? {
            id: 'mat_1',
            uploaded_by: 'tch_1',
            subject_id: 'sbj_phy',
            academic_group_id: 'grp_10a',
          }
        : null,
    isTeacherAssignedToSubject: async (teacherId: string) => teacherId === 'tch_1',
    updateMaterial: async (id: string, title: string, description: string) => {
      updatedPayload = { id, title, description };
    },
    deleteMaterial: async (id: string) => {
      deletedId = id;
    },
  } as unknown as TeacherMaterialsRepository;

  const service = new TeacherMaterialsService(mockRepo);

  await assert.rejects(
    () => service.updateMaterial('mat_missing', 'tch_1', 'TEACHER', { title: 'Updated' }),
    (err: unknown) => err instanceof NotFoundError
  );

  await assert.rejects(
    () => service.updateMaterial('mat_1', 'tch_other', 'TEACHER', { title: 'Updated' }),
    (err: unknown) => err instanceof ForbiddenError
  );

  const upRes = await service.updateMaterial('mat_1', 'tch_1', 'TEACHER', {
    title: '  Wave Optics Notes  ',
    description: '  Chapter 4  ',
  });
  assert.equal(upRes.title, 'Wave Optics Notes');
  assert.deepEqual(updatedPayload, {
    id: 'mat_1',
    title: 'Wave Optics Notes',
    description: 'Chapter 4',
  });

  await assert.rejects(
    () => service.deleteMaterial('mat_1', 'tch_other', 'TEACHER'),
    (err: unknown) => err instanceof ForbiddenError
  );

  await service.deleteMaterial('mat_1', 'tch_1', 'TEACHER');
  assert.equal(deletedId, 'mat_1');
});
