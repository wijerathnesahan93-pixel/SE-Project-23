import crypto from 'node:crypto';
import { USER_ROLES } from '@lpf/shared';
import {
  BadRequestError,
  ForbiddenError,
  NotFoundError,
} from '../../core/AppError';
import { generateGeminiTutoringReply } from '../../services/gemini.service';
import { AiRepository, aiRepository } from './ai.repository';

/**
 * Business Logic Layer for the Student AI Learning Assistant.
 * Enforces GAP-05: AI assistance is strictly blocked during active MCQ attempts.
 */
export class AiService {
  constructor(private readonly repository: AiRepository) {}

  private async assertNoActiveMcqAttempt(studentId: string, requesterRole: string): Promise<void> {
    if (requesterRole === USER_ROLES.ADMIN) {
      return;
    }
    const isExamInProgress = await this.repository.hasActiveMcqAttempt(studentId);
    if (isExamInProgress) {
      throw new ForbiddenError(
        'AI Learning Assistant is temporarily locked while you have an active MCQ assignment in progress.',
        'AI_SUSPENDED_DURING_EXAM'
      );
    }
  }

  async listConversations(studentId: string) {
    return this.repository.listConversations(studentId);
  }

  async createConversation(studentId: string, subjectId?: string | null, title?: string) {
    const conversationId = `c_${crypto.randomUUID().replace(/-/g, '').slice(0, 30)}`;
    const initialTitle = title && title.trim() ? title.trim() : 'New Study Session';
    return this.repository.createConversation(
      conversationId,
      studentId,
      subjectId || null,
      initialTitle
    );
  }

  async getConversationThread(conversationId: string, studentId: string, requesterRole: string) {
    const conversation = await this.repository.findConversationById(
      conversationId,
      studentId,
      requesterRole
    );
    if (!conversation) {
      throw new NotFoundError('Conversation thread not found or access denied.');
    }

    const messages = await this.repository.getConversationMessages(conversationId);
    return { conversation, messages };
  }

  async sendMessage(params: {
    conversationId: string;
    studentId: string;
    requesterRole: string;
    prompt: string;
  }) {
    const trimmedPrompt = params.prompt?.trim();
    if (!trimmedPrompt) {
      throw new BadRequestError('Message prompt cannot be empty.', 'VALIDATION_ERROR');
    }

    // GAP-05 Guardrail: Prevent AI usage during active MCQ attempts
    await this.assertNoActiveMcqAttempt(params.studentId, params.requesterRole);

    const conversation = await this.repository.findConversationById(
      params.conversationId,
      params.studentId,
      params.requesterRole
    );
    if (!conversation) {
      throw new NotFoundError('Conversation thread not found or access denied.');
    }

    const context = await this.repository.getStudentTutoringContext(
      params.studentId,
      params.conversationId
    );

    const studentUser = context.student || {
      first_name: 'Student',
      last_name: '',
      class_name: 'Year 12-A',
      cambridge_stage: 'ADVANCED',
    };
    const weakTopicNames = context.weakTopics
      .map((r) => `${r.topic_name} (${r.avg_score}%)`)
      .join(', ');

    const history = context.recentHistory.map((m) => ({
      role: m.sender as 'student' | 'assistant',
      content: m.content,
    }));

    const activeSubjectText = conversation.subject_name
      ? `Active Subject Scope: ${conversation.subject_name} (${conversation.subject_code})`
      : `Enrolled Subjects: ${
          context.enrolledSubjects.map((s) => `${s.name} (${s.code})`).join(', ') ||
          'General Cambridge Curriculum'
        }`;

    const systemInstruction = `
You are the "IntelliLearn Academic Assistant", an expert, friendly Cambridge International tutor for LPF Academy of Higher Education.

Student Profile:
- Candidate Name: ${studentUser.first_name} ${studentUser.last_name || ''}
- Academic Level: ${studentUser.class_name} (${studentUser.cambridge_stage})
- ${activeSubjectText}
- Identified Focus / Weak Areas: ${weakTopicNames || 'None flagged yet; reinforce foundational syllabus mastery'}

Core Pedagogical Directives:
1. Pure Human-Readable Math & Typography (CRITICAL):
   - NEVER use raw LaTeX syntax like $$, \\text{...}, \\times, \\div, or \\approx.
   - For all mathematical formulas and calculations, use standard Unicode symbols: '×' (multiply), '÷' (divide), '≈' (approx), '+' (plus), '-' (minus), '=' (equals).
   - Example of required formula format: File Size (bits) = Width (pixels) × Height (pixels) × Color Depth (bits)
   - Example of required calculation format: Total Bytes = 3,200,000 ÷ 8 = 400,000 Bytes
   - Write numbers as plain digits (0, 1, 1024), never inside dollar signs like $0$ or $1$.
2. Step-by-Step Clean Formatting:
   - When solving or walking through problems, format steps with clean bold headers:
     **Step 1: Calculate the total number of pixels**
     Total Pixels = 500 × 400 = 200,000 pixels
   - NEVER leave dangling asterisks like 'Step 1: ...*'. Ensure every asterisk is paired or omitted.
3. Socratic Teaching: Do NOT just give direct homework answers. Guide the student with clear conceptual breakdowns, real-world analogies, and step-by-step reasoning.
4. Cambridge CAIE Standards: Format terms according to official Cambridge International syllabus conventions (pseudocode, logic gate symbols, structured definitions).
5. Engaging Layout:
   - Warm greeting and crisp definition.
   - Bullet points with bold keywords.
   - Standard code blocks with language tag for code/pseudocode.
   - End with a clearly labeled "🎯 Quick Practice Check:" with 1 thoughtful question or quick challenge.
6. Tone: Encouraging, intellectually sharp, clean, and highly readable. Avoid excessive empty lines or messy symbols.
`.trim();

    const assistantReply = await generateGeminiTutoringReply({
      systemInstruction,
      history,
      prompt: trimmedPrompt,
    });

    const userMsgId = `m_${crypto.randomUUID().replace(/-/g, '').slice(0, 30)}`;
    const assistantMsgId = `m_${crypto.randomUUID().replace(/-/g, '').slice(0, 30)}`;

    let updatedTitle = conversation.title;
    let newTitleToPersist: string | null = null;
    if (conversation.title === 'New Study Session' || !conversation.title) {
      const cleanPromptWords = trimmedPrompt
        .replace(/[^a-zA-Z0-9 ]/g, '')
        .split(/\s+/)
        .slice(0, 5)
        .join(' ');
      updatedTitle = cleanPromptWords.length > 3 ? cleanPromptWords : 'Study Session';
      newTitleToPersist = updatedTitle;
    }

    await this.repository.persistChatExchange({
      conversationId: params.conversationId,
      userMsgId,
      assistantMsgId,
      prompt: trimmedPrompt,
      assistantReply,
      newTitle: newTitleToPersist,
    });

    const now = new Date().toISOString();
    return {
      userMessage: {
        id: userMsgId,
        sender: 'student',
        content: trimmedPrompt,
        created_at: now,
      },
      assistantMessage: {
        id: assistantMsgId,
        sender: 'assistant',
        content: assistantReply,
        created_at: now,
      },
      conversationTitle: updatedTitle,
    };
  }

  async deleteConversation(conversationId: string, studentId: string, requesterRole: string) {
    const deleted = await this.repository.deleteConversation(
      conversationId,
      studentId,
      requesterRole
    );
    if (!deleted) {
      throw new NotFoundError('Conversation not found or access denied.');
    }
    return { deletedId: conversationId };
  }

  async getSuggestedPrompts(studentId: string, requesterRole: string) {
    await this.assertNoActiveMcqAttempt(studentId, requesterRole);

    const weakTopics = await this.repository.getTopWeakTopics(studentId, 2);
    const suggestions: string[] = [];

    if (weakTopics.length > 0) {
      suggestions.push(
        `Review ${weakTopics[0].topic_name} fundamentals and walk me through a practice example.`
      );
      if (weakTopics.length > 1) {
        suggestions.push(`Explain key misconceptions in ${weakTopics[1].topic_name}.`);
      }
    }

    if (suggestions.length < 4) {
      suggestions.push(
        "Explain 2's Complement representation and negative binary numbers with a step-by-step example."
      );
    }
    if (suggestions.length < 4) {
      suggestions.push(
        'Quiz me with 3 Cambridge AS Level practice MCQs on Logic Gates and truth tables.'
      );
    }
    if (suggestions.length < 4) {
      suggestions.push(
        'Compare the Von Neumann architecture vs Harvard architecture with key differences.'
      );
    }

    return { suggestions };
  }
}

export const aiService = new AiService(aiRepository);
