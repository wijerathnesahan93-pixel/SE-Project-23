import { query, withTransaction } from '../../db/index';
import { generateId } from '../../lib/id';

export async function getTopicPerformanceQuery(subjectId: string, targetGroupId: string | null) {
  const combinedRes = await query(
    `
      WITH graded_subs AS (
        SELECT
          sub.id AS submission_id,
          sub.student_id,
          a.id AS assignment_id,
          a.title AS assignment_title,
          a.topic_id AS fallback_topic_id,
          a.assignment_type,
          sub.final_percentage
        FROM submissions sub
        JOIN assignments a ON a.id = sub.assignment_id
        WHERE a.subject_id = $1
          AND ($2::varchar IS NULL OR a.academic_group_id = $2)
          AND sub.status = 'GRADED'
      ),
      mcq_evidence AS (
        SELECT
          COALESCE(mq.topic_id, gs.fallback_topic_id) AS topic_id,
          gs.student_id,
          gs.submission_id,
          gs.assignment_id,
          gs.assignment_title,
          ROUND(
            (SUM(CASE WHEN msa.is_correct THEN COALESCE(mq.allocated_marks, 1) ELSE 0 END)
            / NULLIF(SUM(COALESCE(mq.allocated_marks, 1)), 0)) * 100,
            2
          ) AS topic_pct
        FROM graded_subs gs
        JOIN mcq_submission_answers msa ON msa.submission_id = gs.submission_id
        JOIN mcq_questions mq ON mq.id = msa.question_id
        WHERE gs.assignment_type = 'MCQ'
        GROUP BY COALESCE(mq.topic_id, gs.fallback_topic_id), gs.student_id, gs.submission_id, gs.assignment_id, gs.assignment_title
      ),
      topic_evidence AS (
        SELECT topic_id, student_id, submission_id, assignment_id, assignment_title, topic_pct FROM mcq_evidence

        UNION ALL

        SELECT
          gs.fallback_topic_id AS topic_id,
          gs.student_id,
          gs.submission_id,
          gs.assignment_id,
          gs.assignment_title,
          gs.final_percentage AS topic_pct
        FROM graded_subs gs
        LEFT JOIN (SELECT DISTINCT submission_id FROM mcq_evidence) me
          ON me.submission_id = gs.submission_id
        WHERE gs.assignment_type <> 'MCQ' OR me.submission_id IS NULL
      ),
      student_topic_scores AS (
        SELECT
          te.topic_id,
          u.id,
          CONCAT(u.first_name, ' ', u.last_name) AS name,
          u.email,
          ROUND(AVG(te.topic_pct), 1)::numeric AS score,
          COUNT(te.submission_id)::int AS completed_tasks,
          MAX(te.assignment_title) AS last_assessment
        FROM topic_evidence te
        JOIN users u ON te.student_id = u.id
        GROUP BY te.topic_id, u.id, u.first_name, u.last_name, u.email
      ),
      topic_assignments AS (
        SELECT topic_id, COUNT(DISTINCT id)::int AS asg_count
        FROM assignments
        WHERE subject_id = $1 AND ($2::varchar IS NULL OR academic_group_id = $2)
        GROUP BY topic_id
      ),
      topic_summary AS (
        SELECT
          t.id AS topic_id,
          t.name AS topic_name,
          COALESCE(ROUND(AVG(te.topic_pct), 1), 0)::numeric AS avg_mastery,
          COUNT(DISTINCT te.student_id)::int AS total_students,
          COUNT(DISTINCT CASE WHEN te.topic_pct < 50 THEN te.student_id END)::int AS weak_students_count,
          GREATEST(COUNT(DISTINCT te.assignment_id), COALESCE(MAX(ta.asg_count), 0))::int AS assessments_count,
          COUNT(te.submission_id)::int AS graded_submissions_count
        FROM topics t
        LEFT JOIN topic_evidence te ON te.topic_id = t.id
        LEFT JOIN topic_assignments ta ON ta.topic_id = t.id
        WHERE t.subject_id = $1
        GROUP BY t.id, t.name
      )
      SELECT
        ts.topic_id,
        ts.topic_name,
        ts.avg_mastery,
        ts.total_students,
        ts.weak_students_count,
        ts.assessments_count,
        ts.graded_submissions_count,
        COALESCE(
          (
            SELECT JSONB_AGG(
              JSONB_BUILD_OBJECT(
                'topic_id', sts.topic_id,
                'id', sts.id,
                'name', sts.name,
                'email', sts.email,
                'score', sts.score,
                'completed_tasks', sts.completed_tasks,
                'last_assessment', sts.last_assessment
              )
              ORDER BY sts.score ASC
            )
            FROM student_topic_scores sts
            WHERE sts.topic_id = ts.topic_id
          ),
          '[]'::jsonb
        ) AS students
      FROM topic_summary ts
      ORDER BY ts.avg_mastery ASC, ts.topic_name ASC
    `,
    [subjectId, targetGroupId]
  );

  const strugglingByTopic = new Map<string, Array<Record<string, unknown>>>();
  const studentsByTopic = new Map<string, Array<Record<string, unknown>>>();
  const topics = combinedRes.rows.map((r: Record<string, unknown>) => {
    const topicId = String(r.topic_id);
    const students = Array.isArray(r.students)
      ? (r.students as Array<Record<string, unknown>>)
      : [];
    if (students.length > 0) {
      studentsByTopic.set(topicId, students);
      const weak = students.filter((s) => Number(s.score) < 50).slice(0, 20);
      if (weak.length > 0) {
        strugglingByTopic.set(topicId, weak);
      }
    }
    return {
      topic_id: topicId,
      topic_name: String(r.topic_name || ''),
      avg_mastery: r.avg_mastery,
      total_students: r.total_students,
      weak_students_count: r.weak_students_count,
      assessments_count: r.assessments_count,
      graded_submissions_count: r.graded_submissions_count,
    };
  });

  return { topics, strugglingByTopic, studentsByTopic };
}

export async function getDiagnosticPdfContextQuery(teacherId: string) {
  const [teacherRes, instRes] = await Promise.all([
    query(`SELECT CONCAT(first_name, ' ', last_name) AS name FROM users WHERE id = $1 LIMIT 1`, [
      teacherId,
    ]),
    query(`SELECT name FROM institute_settings LIMIT 1`),
  ]);
  return {
    teacherName: teacherRes.rows[0]?.name || 'Academic Faculty',
    instituteName: instRes.rows[0]?.name || 'LPF Academy',
  };
}

export async function createRemedialAssignmentTransactionQuery(params: {
  teacherId: string;
  subjectId: string;
  academicGroupId: string;
  topicId?: string;
  topicName?: string;
  title: string;
  assignmentType: 'MCQ' | 'ESSAY';
  instructions: string;
  deadline: string | null;
  maxMark: number;
  studentIds?: string[];
}) {
  return withTransaction(async (client) => {
    let resolvedTopicId = params.topicId || null;
    if (!resolvedTopicId && params.topicName) {
      const existingTopic = await client.query(
        `SELECT id FROM topics WHERE subject_id = $1 AND LOWER(TRIM(name)) = LOWER(TRIM($2)) LIMIT 1`,
        [params.subjectId, params.topicName]
      );
      if (existingTopic.rows.length > 0) {
        resolvedTopicId = existingTopic.rows[0].id;
      } else {
        resolvedTopicId = generateId('top');
        await client.query(`INSERT INTO topics (id, subject_id, name) VALUES ($1, $2, $3)`, [
          resolvedTopicId,
          params.subjectId,
          params.topicName.trim(),
        ]);
      }
    }

    const termRes = await client.query(
      `SELECT id FROM academic_terms
       WHERE academic_group_id = $1 OR academic_group_id IS NULL
       ORDER BY (academic_group_id = $1) DESC, is_current_session DESC, start_date DESC
       LIMIT 1`,
      [params.academicGroupId]
    );
    const termId = termRes.rows[0]?.id || null;

    const assignmentId = generateId('asg');
    const finalDeadline =
      params.deadline || new Date(Date.now() + 7 * 86400000).toISOString();

    await client.query(
      `INSERT INTO assignments (
         id, subject_id, topic_id, academic_group_id, academic_term_id,
         title, instructions, assignment_type, max_mark, deadline,
         is_published, created_by, created_at
       ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10::timestamptz, TRUE, $11, CURRENT_TIMESTAMP)`,
      [
        assignmentId,
        params.subjectId,
        resolvedTopicId,
        params.academicGroupId,
        termId,
        params.title,
        params.instructions,
        params.assignmentType,
        params.maxMark,
        finalDeadline,
        params.teacherId,
      ]
    );

    await client.query(
      `INSERT INTO audit_logs (id, user_id, action, entity, entity_id, details)
       VALUES ($1, $2, 'REMEDIAL_ASSIGNED', 'assignments', $3, $4::jsonb)`,
      [
        generateId('aud'),
        params.teacherId,
        assignmentId,
        JSON.stringify({
          subjectId: params.subjectId,
          academicGroupId: params.academicGroupId,
          topicId: resolvedTopicId,
          targetedStudentIds: params.studentIds || [],
        }),
      ]
    );

    return { assignmentId, topicId: resolvedTopicId, academicTermId: termId };
  });
}
