import test from 'node:test';
import assert from 'node:assert/strict';
import { ForbiddenError, BadRequestError } from '../core/AppError';
import { AiService } from '../modules/ai/ai.service';
import { AiRepository } from '../modules/ai/ai.repository';
import {
  generateGeminiTutoringReply,
  resetGeminiModelCooldowns,
} from '../services/gemini.service';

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

test('AiRepository.getStudentTutoringContext resolves learning materials via subtopics -> topics -> subjects', async () => {
  const executedQueries: string[] = [];
  const repo = new AiRepository(async (sql) => {
    executedQueries.push(sql);
    return { rows: [] };
  });

  await repo.getStudentTutoringContext('stu_1', 'conv_1');

  assert.equal(executedQueries.length, 6);
  const materialsSql = executedQueries.find((q) => q.includes('FROM learning_materials lm'));
  assert.ok(materialsSql, 'Expected learning_materials query to be executed');
  assert.doesNotMatch(materialsSql, /\blm\.subject_id\b/);
  assert.doesNotMatch(materialsSql, /\blm\.topic_id\b/);
  assert.match(materialsSql, /JOIN\s+subtopics\s+st\s+ON\s+st\.id\s*=\s*lm\.subtopic_id/i);
  assert.match(materialsSql, /JOIN\s+topics\s+t\s+ON\s+t\.id\s*=\s*st\.topic_id/i);
  assert.match(materialsSql, /JOIN\s+subjects\s+s\s+ON\s+s\.id\s*=\s*t\.subject_id/i);
});

test('generateGeminiTutoringReply cools down overloaded models and promotes healthy fallback on subsequent calls', async () => {
  const prevKey = process.env.GEMINI_API_KEY;
  process.env.GEMINI_API_KEY = 'test-key';
  resetGeminiModelCooldowns();

  try {
    const firstCallModels: string[] = [];
    const reply1 = await generateGeminiTutoringReply(
      { prompt: 'Explain binary', model: 'gemini-3.5-flash' },
      async (model) => {
        firstCallModels.push(model);
        if (model === 'gemini-3.5-flash') {
          return { ok: false, statusCode: 503, error: 'High demand' };
        }
        return {
          ok: true,
          statusCode: 200,
          data: { candidates: [{ content: { parts: [{ text: 'Binary uses base 2.' }] } }] },
        };
      }
    );

    assert.equal(reply1, 'Binary uses base 2.');
    assert.deepEqual(firstCallModels, ['gemini-3.5-flash', 'gemini-3.5-flash-lite']);

    const secondCallModels: string[] = [];
    const reply2 = await generateGeminiTutoringReply(
      { prompt: 'Follow up', model: 'gemini-3.5-flash' },
      async (model) => {
        secondCallModels.push(model);
        return {
          ok: true,
          statusCode: 200,
          data: { candidates: [{ content: { parts: [{ text: 'Follow-up OK.' }] } }] },
        };
      }
    );

    assert.equal(reply2, 'Follow-up OK.');
    assert.deepEqual(secondCallModels, ['gemini-3.5-flash-lite']);
  } finally {
    resetGeminiModelCooldowns();
    if (prevKey === undefined) {
      delete process.env.GEMINI_API_KEY;
    } else {
      process.env.GEMINI_API_KEY = prevKey;
    }
  }
});
