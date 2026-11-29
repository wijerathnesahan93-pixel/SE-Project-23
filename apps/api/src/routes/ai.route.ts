import { Router, Request, Response, NextFunction } from 'express';
import crypto from 'node:crypto';
import { USER_ROLES, APIResponse } from '@lpf/shared';
import { query, pool } from '../db/index';
import { requireAuth, requireRole } from '../middleware/auth.middleware';
import { generateGeminiTutoringReply } from '../services/gemini.service';

export const aiRouter = Router();

// Protect all AI routes strictly to Students and Admin previews
aiRouter.use(requireAuth, requireRole([USER_ROLES.STUDENT, USER_ROLES.ADMIN]));

function resolveStudentId(req: Request): string {
  if (req.user?.role === USER_ROLES.STUDENT) {
    return req.user.id;
  }
  if (req.user?.role === USER_ROLES.ADMIN && req.query.studentId) {
    return req.query.studentId as string;
  }
  return req.user?.id || '';
}

// ----------------------------------------------------------------------------
// 1. GET /api/v1/student/ai/conversations
// Lists active study sessions for the authenticated student
// ----------------------------------------------------------------------------
aiRouter.get('/conversations', async (req: Request, res: Response<APIResponse>, next: NextFunction) => {
  try {
    const studentId = resolveStudentId(req);
    if (!studentId) {
      res.status(401).json({ success: false, error: { code: 'UNAUTHORIZED', message: 'Authentication required.' } });
      return;
    }

    const [conversationsRes, subjectsRes] = await Promise.all([
      query(`
        SELECT c.id, c.title, c.subject_id, c.created_at, c.updated_at,
               s.name as subject_name, s.code as subject_code,
               COUNT(m.id)::int as message_count,
               (
                 SELECT content FROM ai_chat_messages 
                 WHERE conversation_id = c.id 
                 ORDER BY created_at DESC LIMIT 1
               ) as last_message
        FROM ai_chat_conversations c
        LEFT JOIN subjects s ON s.id = c.subject_id
        LEFT JOIN ai_chat_messages m ON m.conversation_id = c.id
        WHERE c.student_id = $1
        GROUP BY c.id, s.name, s.code
        ORDER BY c.updated_at DESC
      `, [studentId]),
      // Also fetch enrolled subjects for filter dropdown
      query(`
        SELECT DISTINCT s.id, s.name, s.code
        FROM subject_enrollments se
        JOIN subjects s ON se.subject_id = s.id
        WHERE se.student_id = $1
        ORDER BY s.name ASC
      `, [studentId]),
    ]);

    res.json({
      success: true,
      data: {
        conversations: conversationsRes.rows,
        enrolledSubjects: subjectsRes.rows,
      },
    });
  } catch (error) {
    next(error);
  }
});

// ----------------------------------------------------------------------------
// 2. POST /api/v1/student/ai/conversations
// Creates a new conversation thread
// ----------------------------------------------------------------------------
aiRouter.post('/conversations', async (req: Request, res: Response<APIResponse>, next: NextFunction) => {
  try {
    const studentId = resolveStudentId(req);
    if (!studentId) {
      res.status(401).json({ success: false, error: { code: 'UNAUTHORIZED', message: 'Authentication required.' } });
      return;
    }

    const { subjectId, title } = req.body;
    const conversationId = `c_${crypto.randomUUID().replace(/-/g, '').slice(0, 30)}`;
    const initialTitle = (title && title.trim()) ? title.trim() : 'New Study Session';

    const insertRes = await query(`
      INSERT INTO ai_chat_conversations (id, student_id, subject_id, title, created_at, updated_at)
      VALUES ($1, $2, $3, $4, NOW(), NOW())
      RETURNING id, title, subject_id, created_at, updated_at
    `, [conversationId, studentId, subjectId || null, initialTitle]);

    res.json({
      success: true,
      data: insertRes.rows[0],
    });
  } catch (error) {
    next(error);
  }
});

// ----------------------------------------------------------------------------
// 3. GET /api/v1/student/ai/conversations/:id
// Fetches full message history for a specific thread
// ----------------------------------------------------------------------------
aiRouter.get('/conversations/:id', async (req: Request, res: Response<APIResponse>, next: NextFunction) => {
  try {
    const studentId = resolveStudentId(req);
    const { id } = req.params;

    const convRes = await query(`
      SELECT c.id, c.title, c.subject_id, c.created_at, c.updated_at,
             s.name as subject_name, s.code as subject_code
      FROM ai_chat_conversations c
      LEFT JOIN subjects s ON s.id = c.subject_id
      WHERE c.id = $1 AND (c.student_id = $2 OR $3 = 'ADMIN')
      LIMIT 1
    `, [id, studentId, req.user?.role || 'STUDENT']);

    if (convRes.rows.length === 0) {
      res.status(404).json({
        success: false,
        error: { code: 'NOT_FOUND', message: 'Conversation thread not found or access denied.' },
      });
      return;
    }

    const messagesRes = await query(`
      SELECT id, sender, content, created_at
      FROM ai_chat_messages
      WHERE conversation_id = $1
      ORDER BY created_at ASC
    `, [id]);

    res.json({
      success: true,
      data: {
        conversation: convRes.rows[0],
        messages: messagesRes.rows,
      },
    });
  } catch (error) {
    next(error);
  }
});

// ----------------------------------------------------------------------------
// 4. POST /api/v1/student/ai/conversations/:id/messages
// Receives user prompt, injects student academic context, queries Gemini, and logs
// ----------------------------------------------------------------------------
aiRouter.post('/conversations/:id/messages', async (req: Request, res: Response<APIResponse>, next: NextFunction) => {
  try {
    const studentId = resolveStudentId(req);
    const { id } = req.params;
    const { prompt } = req.body;

    if (!prompt || typeof prompt !== 'string' || prompt.trim() === '') {
      res.status(400).json({
        success: false,
        error: { code: 'VALIDATION_ERROR', message: 'Message prompt cannot be empty.' },
      });
      return;
    }

    // 1. Verify conversation ownership
    const convRes = await query(`
      SELECT c.id, c.title, c.subject_id,
             s.name as subject_name, s.code as subject_code
      FROM ai_chat_conversations c
      LEFT JOIN subjects s ON s.id = c.subject_id
      WHERE c.id = $1 AND (c.student_id = $2 OR $3 = 'ADMIN')
      LIMIT 1
    `, [id, studentId, req.user?.role || 'STUDENT']);

    if (convRes.rows.length === 0) {
      res.status(404).json({
        success: false,
        error: { code: 'NOT_FOUND', message: 'Conversation thread not found or access denied.' },
      });
      return;
    }
    const conversation = convRes.rows[0];

    // 2-4. Fetch Student Academic Profile, Enrolled Subjects, Weak Topics, and recent 8 messages concurrently
    const [studentRes, enrolledSubjectsRes, weakTopicsRes, historyRes] = await Promise.all([
      query(`
        SELECT u.id, u.first_name, u.last_name,
               COALESCE(ag.custom_name, 'Year 12-A (AL)') as class_name,
               COALESCE(ag.cambridge_stage, 'ADVANCED') as cambridge_stage
        FROM users u
        LEFT JOIN student_group_assignments sga ON sga.student_id = u.id AND sga.is_active = true
        LEFT JOIN academic_groups ag ON ag.id = sga.academic_group_id
        WHERE u.id = $1 LIMIT 1
      `, [studentId]),
      query(`
        SELECT s.id, s.name, s.code
        FROM subject_enrollments se
        JOIN subjects s ON se.subject_id = s.id
        WHERE se.student_id = $1
      `, [studentId]),
      query(`
        SELECT t.name as topic_name, AVG(s.final_percentage)::numeric(5,1) as avg_score
        FROM submissions s
        JOIN assignments a ON a.id = s.assignment_id
        LEFT JOIN topics t ON t.id = a.topic_id
        WHERE s.student_id = $1 AND s.status IN ('GRADED', 'SUBMITTED') AND t.name IS NOT NULL
        GROUP BY t.name
        HAVING AVG(s.final_percentage) < 50
      `, [studentId]),
      query(`
        SELECT sender, content
        FROM (
          SELECT sender, content, created_at
          FROM ai_chat_messages
          WHERE conversation_id = $1
          ORDER BY created_at DESC
          LIMIT 8
        ) recent
        ORDER BY created_at ASC
      `, [id]),
    ]);

    const studentUser = studentRes.rows[0] || { first_name: 'Student', last_name: '', class_name: 'Year 12-A', cambridge_stage: 'ADVANCED' };
    const enrolledSubjects = enrolledSubjectsRes.rows;
    const weakTopicNames = weakTopicsRes.rows.map((r: any) => `${r.topic_name} (${r.avg_score}%)`).join(', ');

    const history = historyRes.rows.map((m: any) => ({
      role: m.sender as 'student' | 'assistant',
      content: m.content,
    }));

    // 5. Construct Cambridge Pedagogical System Instruction
    const activeSubjectText = conversation.subject_name
      ? `Active Subject Scope: ${conversation.subject_name} (${conversation.subject_code})`
      : `Enrolled Subjects: ${enrolledSubjects.map((s: any) => `${s.name} (${s.code})`).join(', ') || 'General Cambridge Curriculum'}`;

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

    // 6. Query Google Gemini Model before persisting messages so failures leave no orphaned prompts
    const assistantReply = await generateGeminiTutoringReply({
      systemInstruction,
      history,
      prompt: prompt.trim(),
    });

    // 7. Persist both messages and update conversation atomically
    const userMsgId = `m_${crypto.randomUUID().replace(/-/g, '').slice(0, 30)}`;
    const assistantMsgId = `m_${crypto.randomUUID().replace(/-/g, '').slice(0, 30)}`;
    let updatedTitle = conversation.title;

    const client = await pool.connect();
    try {
      await client.query('BEGIN');
      await client.query(`
        INSERT INTO ai_chat_messages (id, conversation_id, sender, content, created_at)
        VALUES ($1, $2, 'student', $3, NOW())
      `, [userMsgId, id, prompt.trim()]);

      await client.query(`
        INSERT INTO ai_chat_messages (id, conversation_id, sender, content, created_at)
        VALUES ($1, $2, 'assistant', $3, NOW())
      `, [assistantMsgId, id, assistantReply]);

      if (conversation.title === 'New Study Session' || !conversation.title) {
        const cleanPromptWords = prompt.trim().replace(/[^a-zA-Z0-9 ]/g, '').split(/\s+/).slice(0, 5).join(' ');
        updatedTitle = cleanPromptWords.length > 3 ? cleanPromptWords : 'Study Session';
        await client.query(`
          UPDATE ai_chat_conversations
          SET title = $1, updated_at = NOW()
          WHERE id = $2
        `, [updatedTitle, id]);
      } else {
        await client.query(`
          UPDATE ai_chat_conversations
          SET updated_at = NOW()
          WHERE id = $1
        `, [id]);
      }
      await client.query('COMMIT');
    } catch (txErr) {
      await client.query('ROLLBACK');
      throw txErr;
    } finally {
      client.release();
    }

    res.json({
      success: true,
      data: {
        userMessage: {
          id: userMsgId,
          sender: 'student',
          content: prompt.trim(),
          created_at: new Date().toISOString(),
        },
        assistantMessage: {
          id: assistantMsgId,
          sender: 'assistant',
          content: assistantReply,
          created_at: new Date().toISOString(),
        },
        conversationTitle: updatedTitle,
      },
    });
  } catch (error: any) {
    console.error('[AI Route Error]:', error);
    res.status(500).json({
      success: false,
      error: { code: 'AI_SERVICE_ERROR', message: error.message || 'Failed to process AI tutoring response.' },
    });
  }
});

// ----------------------------------------------------------------------------
// 5. DELETE /api/v1/student/ai/conversations/:id
// Deletes a conversation session and all its messages
// ----------------------------------------------------------------------------
aiRouter.delete('/conversations/:id', async (req: Request, res: Response<APIResponse>, next: NextFunction) => {
  try {
    const studentId = resolveStudentId(req);
    const { id } = req.params;

    const delRes = await query(`
      DELETE FROM ai_chat_conversations
      WHERE id = $1 AND (student_id = $2 OR $3 = 'ADMIN')
      RETURNING id
    `, [id, studentId, req.user?.role || 'STUDENT']);

    if (delRes.rows.length === 0) {
      res.status(404).json({
        success: false,
        error: { code: 'NOT_FOUND', message: 'Conversation not found or access denied.' },
      });
      return;
    }

    res.json({
      success: true,
      data: { deletedId: id },
    });
  } catch (error) {
    next(error);
  }
});

// ----------------------------------------------------------------------------
// 6. GET /api/v1/student/ai/suggested-prompts
// Generates contextual prompts based on student enrolled subjects and weak topics
// ----------------------------------------------------------------------------
aiRouter.get('/suggested-prompts', async (req: Request, res: Response<APIResponse>, next: NextFunction) => {
  try {
    const studentId = resolveStudentId(req);
    
    // Look up student weak topics
    const weakRes = await query(`
      SELECT t.name as topic_name
      FROM submissions s
      JOIN assignments a ON a.id = s.assignment_id
      LEFT JOIN topics t ON t.id = a.topic_id
      WHERE s.student_id = $1 AND s.status IN ('GRADED', 'SUBMITTED') AND t.name IS NOT NULL
      GROUP BY t.name
      HAVING AVG(s.final_percentage) < 50
      LIMIT 2
    `, [studentId]);

    const suggestions: string[] = [];

    if (weakRes.rows.length > 0) {
      suggestions.push(`Review ${weakRes.rows[0].topic_name} fundamentals and walk me through a practice example.`);
      if (weakRes.rows.length > 1) {
        suggestions.push(`Explain key misconceptions in ${weakRes.rows[1].topic_name}.`);
      }
    }

    // Default Cambridge suggestions
    if (suggestions.length < 4) {
      suggestions.push("Explain 2's Complement representation and negative binary numbers with a step-by-step example.");
    }
    if (suggestions.length < 4) {
      suggestions.push("Quiz me with 3 Cambridge AS Level practice MCQs on Logic Gates and truth tables.");
    }
    if (suggestions.length < 4) {
      suggestions.push("Compare the Von Neumann architecture vs Harvard architecture with key differences.");
    }

    res.json({
      success: true,
      data: { suggestions },
    });
  } catch (error) {
    next(error);
  }
});
