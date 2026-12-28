import { query, withTransaction } from '../../db/index';

export interface ConversationSummaryRow {
  id: string;
  title: string;
  subject_id: string | null;
  created_at: string;
  updated_at: string;
  subject_name: string | null;
  subject_code: string | null;
  message_count: number;
  last_message: string | null;
}

export interface EnrolledSubjectRow {
  id: string;
  name: string;
  code: string;
}

export interface ConversationDetailRow {
  id: string;
  title: string;
  subject_id: string | null;
  created_at?: string;
  updated_at?: string;
  subject_name: string | null;
  subject_code: string | null;
}

export interface ChatMessageRow {
  id?: string;
  sender: string;
  content: string;
  created_at?: string;
}

export interface StudentAcademicProfileRow {
  id: string;
  first_name: string;
  last_name: string;
  class_name: string;
  cambridge_stage: string;
}

export interface AuthorizedMaterialRow {
  subject_name: string;
  topic_name: string;
  subtopic_name: string;
  material_title: string;
  description: string | null;
}

export interface RecentMistakeRow {
  assignment_title: string;
  question_text: string;
  selected_option: string;
  correct_option: string;
  solution_rationale: string | null;
  topic_name: string | null;
}

export interface WeakTopicRow {
  topic_name: string;
  avg_score?: string;
}

export type AiDbQueryFn = (text: string, params?: any[]) => Promise<{ rows: any[] }>;

/**
 * Data Access Layer for the Student AI Learning Assistant.
 * Enforces strict separation between PostgreSQL and LLM prompting.
 */
export class AiRepository {
  constructor(private readonly dbQuery: AiDbQueryFn = query) {}

  async hasActiveMcqAttempt(studentId: string): Promise<boolean> {
    const res = await this.dbQuery(
      `
        SELECT 1
        FROM submissions sub
        JOIN assignments a ON a.id = sub.assignment_id
        WHERE sub.student_id = $1
          AND sub.status = 'IN_PROGRESS'
          AND a.assignment_type = 'MCQ'
          AND (a.deadline IS NULL OR a.deadline > NOW())
        LIMIT 1
      `,
      [studentId]
    );
    return res.rows.length > 0;
  }

  async listConversations(studentId: string): Promise<{
    conversations: ConversationSummaryRow[];
    enrolledSubjects: EnrolledSubjectRow[];
  }> {
    const [conversationsRes, subjectsRes] = await Promise.all([
      this.dbQuery(
        `
          SELECT c.id, c.title, c.subject_id, c.created_at, c.updated_at,
                 s.name as subject_name, s.code as subject_code,
                 COALESCE(msg_agg.message_count, 0) as message_count,
                 msg_agg.last_message
          FROM ai_chat_conversations c
          LEFT JOIN subjects s ON s.id = c.subject_id
          LEFT JOIN LATERAL (
            SELECT
              COUNT(*)::int as message_count,
              (ARRAY_AGG(m.content ORDER BY m.created_at DESC))[1] as last_message
            FROM ai_chat_messages m
            WHERE m.conversation_id = c.id
          ) msg_agg ON TRUE
          WHERE c.student_id = $1
          ORDER BY c.updated_at DESC
        `,
        [studentId]
      ),
      this.dbQuery(
        `
          SELECT DISTINCT s.id, s.name, s.code
          FROM subject_enrollments se
          JOIN subjects s ON se.subject_id = s.id AND COALESCE(s.is_active, TRUE) = TRUE
          WHERE se.student_id = $1 AND se.status = 'ACTIVE'
          ORDER BY s.name ASC
        `,
        [studentId]
      ),
    ]);

    return {
      conversations: conversationsRes.rows as ConversationSummaryRow[],
      enrolledSubjects: subjectsRes.rows as EnrolledSubjectRow[],
    };
  }

  async createConversation(
    id: string,
    studentId: string,
    subjectId: string | null,
    title: string
  ): Promise<{ id: string; title: string; subject_id: string | null; created_at: string; updated_at: string }> {
    const insertRes = await this.dbQuery(
      `
        INSERT INTO ai_chat_conversations (id, student_id, subject_id, title, created_at, updated_at)
        VALUES ($1, $2, $3, $4, NOW(), NOW())
        RETURNING id, title, subject_id, created_at, updated_at
      `,
      [id, studentId, subjectId, title]
    );
    return insertRes.rows[0];
  }

  async findConversationById(
    conversationId: string,
    studentId: string,
    requesterRole: string
  ): Promise<ConversationDetailRow | null> {
    const convRes = await this.dbQuery(
      `
        SELECT c.id, c.title, c.subject_id, c.created_at, c.updated_at,
               s.name as subject_name, s.code as subject_code
        FROM ai_chat_conversations c
        LEFT JOIN subjects s ON s.id = c.subject_id
        WHERE c.id = $1 AND (c.student_id = $2 OR $3 = 'ADMIN')
        LIMIT 1
      `,
      [conversationId, studentId, requesterRole]
    );
    return (convRes.rows[0] as ConversationDetailRow) || null;
  }

  async getConversationMessages(conversationId: string): Promise<ChatMessageRow[]> {
    const messagesRes = await this.dbQuery(
      `
        SELECT id, sender, content, created_at
        FROM ai_chat_messages
        WHERE conversation_id = $1
        ORDER BY created_at ASC
      `,
      [conversationId]
    );
    return messagesRes.rows as ChatMessageRow[];
  }

  async getStudentTutoringContext(
    studentId: string,
    conversationId: string
  ): Promise<{
    student: StudentAcademicProfileRow | null;
    enrolledSubjects: EnrolledSubjectRow[];
    weakTopics: WeakTopicRow[];
    recentHistory: ChatMessageRow[];
    materials?: AuthorizedMaterialRow[];
    recentMistakes?: RecentMistakeRow[];
  }> {
    const [
      studentRes,
      enrolledSubjectsRes,
      weakTopicsRes,
      historyRes,
      materialsRes,
      mistakesRes,
    ] = await Promise.all([
        this.dbQuery(
          `
          SELECT u.id, u.first_name, u.last_name,
                 COALESCE(ag.custom_name, 'Year 12-A (AL)') as class_name,
                 COALESCE(ag.cambridge_stage, 'ADVANCED') as cambridge_stage
          FROM users u
          LEFT JOIN student_group_assignments sga ON sga.student_id = u.id AND sga.is_active = true
          LEFT JOIN academic_groups ag ON ag.id = sga.academic_group_id
          WHERE u.id = $1 LIMIT 1
        `,
          [studentId]
        ),
        this.dbQuery(
          `
          SELECT s.id, s.name, s.code
          FROM subject_enrollments se
          JOIN subjects s ON se.subject_id = s.id
          WHERE se.student_id = $1 AND se.status = 'ACTIVE'
        `,
          [studentId]
        ),
        this.dbQuery(
          `
          SELECT t.name as topic_name, AVG(s.final_percentage)::numeric(5,1) as avg_score
          FROM submissions s
          JOIN assignments a ON a.id = s.assignment_id
          LEFT JOIN topics t ON t.id = a.topic_id
          WHERE s.student_id = $1 AND s.status IN ('GRADED', 'SUBMITTED') AND t.name IS NOT NULL
          GROUP BY t.name
          HAVING AVG(s.final_percentage) < 50
        `,
          [studentId]
        ),
        this.dbQuery(
          `
          SELECT sender, content
          FROM (
            SELECT sender, content, created_at
            FROM ai_chat_messages
            WHERE conversation_id = $1
            ORDER BY created_at DESC
            LIMIT 8
          ) recent
          ORDER BY created_at ASC
        `,
          [conversationId]
        ),
        this.dbQuery(
          `
          SELECT
            s.name AS subject_name,
            t.name AS topic_name,
            st.name AS subtopic_name,
            lm.title AS material_title,
            lm.description
          FROM learning_materials lm
          JOIN subtopics st ON st.id = lm.subtopic_id
          JOIN topics t ON t.id = st.topic_id
          JOIN subjects s ON s.id = t.subject_id
          JOIN subject_enrollments se
            ON se.subject_id = t.subject_id
           AND se.student_id = $1
           AND se.status = 'ACTIVE'
          WHERE (
            lm.academic_group_id IS NULL
            OR lm.academic_group_id IN (
              SELECT academic_group_id
              FROM student_group_assignments
              WHERE student_id = $1 AND is_active = true
            )
          )
          ORDER BY lm.created_at DESC
          LIMIT 25
        `,
          [studentId]
        ),
        this.dbQuery(
          `
          SELECT
            a.title AS assignment_title,
            mq.question_text,
            msa.selected_option,
            mq.correct_option,
            mq.solution_rationale,
            t.name AS topic_name
          FROM mcq_submission_answers msa
          JOIN submissions sub ON sub.id = msa.submission_id
          JOIN assignments a ON a.id = sub.assignment_id
          JOIN mcq_questions mq ON mq.id = msa.question_id
          LEFT JOIN topics t ON t.id = COALESCE(mq.topic_id, a.topic_id)
          WHERE sub.student_id = $1
            AND sub.status = 'GRADED'
            AND msa.is_correct = FALSE
          ORDER BY sub.graded_at DESC NULLS LAST, sub.created_at DESC
          LIMIT 8
        `,
          [studentId]
        ),
      ]);

    return {
      student: (studentRes.rows[0] as StudentAcademicProfileRow) || null,
      enrolledSubjects: enrolledSubjectsRes.rows as EnrolledSubjectRow[],
      weakTopics: weakTopicsRes.rows as WeakTopicRow[],
      recentHistory: historyRes.rows as ChatMessageRow[],
      materials: materialsRes.rows as AuthorizedMaterialRow[],
      recentMistakes: mistakesRes.rows as RecentMistakeRow[],
    };
  }

  async persistChatExchange(params: {
    conversationId: string;
    userMsgId: string;
    assistantMsgId: string;
    prompt: string;
    assistantReply: string;
    newTitle: string | null;
  }): Promise<void> {
    await withTransaction(async (client) => {
      await client.query(
        `
          INSERT INTO ai_chat_messages (id, conversation_id, sender, content, created_at)
          VALUES ($1, $2, 'student', $3, NOW())
        `,
        [params.userMsgId, params.conversationId, params.prompt]
      );

      await client.query(
        `
          INSERT INTO ai_chat_messages (id, conversation_id, sender, content, created_at)
          VALUES ($1, $2, 'assistant', $3, NOW())
        `,
        [params.assistantMsgId, params.conversationId, params.assistantReply]
      );

      if (params.newTitle) {
        await client.query(
          `
            UPDATE ai_chat_conversations
            SET title = $1, updated_at = NOW()
            WHERE id = $2
          `,
          [params.newTitle, params.conversationId]
        );
      } else {
        await client.query(
          `
            UPDATE ai_chat_conversations
            SET updated_at = NOW()
            WHERE id = $1
          `,
          [params.conversationId]
        );
      }
    });
  }

  async deleteConversation(
    conversationId: string,
    studentId: string,
    requesterRole: string
  ): Promise<boolean> {
    const delRes = await this.dbQuery(
      `
        DELETE FROM ai_chat_conversations
        WHERE id = $1 AND (student_id = $2 OR $3 = 'ADMIN')
        RETURNING id
      `,
      [conversationId, studentId, requesterRole]
    );
    return delRes.rows.length > 0;
  }

  async getTopWeakTopics(studentId: string, limit = 2): Promise<WeakTopicRow[]> {
    const weakRes = await this.dbQuery(
      `
        SELECT t.name as topic_name
        FROM submissions s
        JOIN assignments a ON a.id = s.assignment_id
        LEFT JOIN topics t ON t.id = a.topic_id
        WHERE s.student_id = $1 AND s.status IN ('GRADED', 'SUBMITTED') AND t.name IS NOT NULL
        GROUP BY t.name
        HAVING AVG(s.final_percentage) < 50
        LIMIT $2
      `,
      [studentId, limit]
    );
    return weakRes.rows as WeakTopicRow[];
  }
}

export const aiRepository = new AiRepository();
