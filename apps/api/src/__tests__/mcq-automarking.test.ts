import test from 'node:test';
import assert from 'node:assert/strict';
import { BadRequestError } from '../core/AppError';
import { StudentAssignmentsService } from '../modules/student-assignments/studentAssignments.service';
import type { StudentAssignmentsRepository } from '../modules/student-assignments/studentAssignments.repository';

test('StudentAssignmentsService deterministically auto-marks MCQ submissions and assigns diagnostic tier', async () => {
  let persistedPayload: any = null;

  const mockRepo = {
    findPublishedMcqForSubmission: async () => ({
      id: 'asg_1',
      title: 'Binary Logic Quiz',
      max_mark: '10',
      deadline: new Date(Date.now() + 60_000).toISOString(),
      topic_name: 'Logic Gates',
    }),
    findSubmissionByAssignmentAndStudent: async () => null,
    getMcqAnswerKeys: async () => [
      { id: 'q1', sort_order: 1, correct_option: 'A', allocated_marks: '2' },
      { id: 'q2', sort_order: 2, correct_option: 'C', allocated_marks: '2' },
      { id: 'q3', sort_order: 3, correct_option: 'B', allocated_marks: '1' },
    ],
    persistMcqSubmissionTransaction: async (payload: any) => {
      persistedPayload = payload;
    },
  } as unknown as StudentAssignmentsRepository;

  const service = new StudentAssignmentsService(mockRepo);
  const result = await service.submitMcq('asg_1', 'stu_1', {
    q1: 'a',
    q2: 'C',
    q3: 'D',
  });

  assert.equal(result.score, 4);
  assert.equal(result.totalMarks, 5);
  assert.equal(result.percentage, 80);
  assert.equal(result.correctCount, 2);
  assert.equal(result.totalQuestions, 3);
  assert.equal(result.tierColor, 'green');
  assert.ok(persistedPayload);
  assert.equal(persistedPayload.validRecords.length, 3);
});

test('StudentAssignmentsService rejects MCQ submission after deadline', async () => {
  const mockRepo = {
    findPublishedMcqForSubmission: async () => ({
      id: 'asg_expired',
      title: 'Expired Quiz',
      max_mark: '10',
      deadline: new Date(Date.now() - 60_000).toISOString(),
      topic_name: 'Logic Gates',
    }),
  } as unknown as StudentAssignmentsRepository;

  const service = new StudentAssignmentsService(mockRepo);

  await assert.rejects(
    () => service.submitMcq('asg_expired', 'stu_1', { q1: 'A' }),
    (err: unknown) => {
      assert.ok(err instanceof BadRequestError);
      assert.equal(err.code, 'DEADLINE_EXPIRED');
      return true;
    }
  );
});

test('StudentAssignmentsService enforces single attempt on MCQ submissions', async () => {
  const mockRepo = {
    findPublishedMcqForSubmission: async () => ({
      id: 'asg_1',
      title: 'Binary Logic Quiz',
      max_mark: '10',
      deadline: new Date(Date.now() + 60_000).toISOString(),
      topic_name: 'Logic Gates',
    }),
    findSubmissionByAssignmentAndStudent: async () => ({ id: 'sub_existing' }),
  } as unknown as StudentAssignmentsRepository;

  const service = new StudentAssignmentsService(mockRepo);

  await assert.rejects(
    () => service.submitMcq('asg_1', 'stu_1', { q1: 'A' }),
    (err: unknown) => {
      assert.ok(err instanceof BadRequestError);
      assert.equal(err.code, 'ALREADY_SUBMITTED');
      return true;
    }
  );
});
