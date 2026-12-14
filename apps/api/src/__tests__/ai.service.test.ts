import test from 'node:test';
import assert from 'node:assert/strict';
import { ForbiddenError, BadRequestError } from '../core/AppError';
import { AiService } from '../modules/ai/ai.service';
import type { AiRepository } from '../modules/ai/ai.repository';

test('AiService blocks STUDENT when an active IN_PROGRESS MCQ attempt exists (GAP-05)', async () => {
  const mockRepo = {
    hasActiveMcqAttempt: async () => true,
  } as unknown as AiRepository;

  const service = new AiService(mockRepo);

  await assert.rejects(
    () =>
      service.sendMessage({
        conversationId: 'c_123',
        studentId: 'stu_1',
        requesterRole: 'STUDENT',
        prompt: 'What is the answer to question 1?',
      }),
    (err: unknown) => {
      assert.ok(err instanceof ForbiddenError);
      assert.equal(err.statusCode, 403);
      assert.equal(err.code, 'AI_SUSPENDED_DURING_EXAM');
      return true;
    }
  );
});

test('AiService blocks empty prompts with BadRequestError', async () => {
  const mockRepo = {
    hasActiveMcqAttempt: async () => false,
  } as unknown as AiRepository;

  const service = new AiService(mockRepo);

  await assert.rejects(
    () =>
      service.sendMessage({
        conversationId: 'c_123',
        studentId: 'stu_1',
        requesterRole: 'STUDENT',
        prompt: '   ',
      }),
    (err: unknown) => {
      assert.ok(err instanceof BadRequestError);
      assert.equal(err.statusCode, 400);
      return true;
    }
  );
});

test('AiService returns suggested prompts when no active MCQ attempt exists', async () => {
  const mockRepo = {
    hasActiveMcqAttempt: async () => false,
    getTopWeakTopics: async () => [{ topic_name: 'Binary Arithmetic' }],
  } as unknown as AiRepository;

  const service = new AiService(mockRepo);
  const result = await service.getSuggestedPrompts('stu_1', 'STUDENT');

  assert.equal(result.suggestions.length, 4);
  assert.match(result.suggestions[0], /Binary Arithmetic/);
});
