import { ConflictError } from '../../core/AppError';
import { query, withTransaction } from '../../db/index';
import { generateId } from '../../lib/id';

export class TeacherAssignmentsRepository {
  async listAssignmentsData(teacherId: string) {
    const [assignRes, groupCountRes, subsRes] = await Promise.all([
      query(
        `
          SELECT 
            a.id, a.title, a.instructions, a.assignment_type, a.deadline, a.max_mark,
            a.is_published, a.published_at, a.created_at,
            a.question_paper_name, a.question_paper_url, a.question_paper_size,
            s.id as subject_id, s.name as subject_name, s.code as subject_code,
            g.id as group_id, g.custom_name as group_name,
            t.id as topic_id, t.name as topic_name
          FROM assignments a
          JOIN subjects s ON a.subject_id = s.id
          JOIN academic_groups g ON a.academic_group_id = g.id
          JOIN topics t ON a.topic_id = t.id
          LEFT JOIN academic_terms tm ON tm.id = a.academic_term_id
          WHERE COALESCE(s.is_active, TRUE) = TRUE
            AND EXISTS (
              SELECT 1 FROM teacher_assignments ta
              WHERE ta.subject_id = a.subject_id
                AND ta.academic_group_id = a.academic_group_id
                AND ta.teacher_id = $1
                AND (tm.academic_year_id IS NULL OR ta.academic_year_id = tm.academic_year_id)
            )
          ORDER BY a.created_at DESC
        `,
        [teacherId]
      ),
      query(`
        SELECT academic_group_id, count(student_id)::int as count
        FROM student_group_assignments
        WHERE is_active = true AND status = 'ACTIVE'
        GROUP BY academic_group_id
      `),
      query(
        `
          SELECT 
            sub.assignment_id,
            count(sub.id)::int as total_subs,
            count(CASE WHEN sub.status = 'GRADED' THEN 1 END)::int as graded_subs
          FROM submissions sub
          JOIN assignments a ON a.id = sub.assignment_id
          LEFT JOIN academic_terms tm ON tm.id = a.academic_term_id
          WHERE EXISTS (
            SELECT 1 FROM teacher_assignments ta
            WHERE ta.subject_id = a.subject_id
              AND ta.academic_group_id = a.academic_group_id
              AND ta.teacher_id = $1
              AND (tm.academic_year_id IS NULL OR ta.academic_year_id = tm.academic_year_id)
          )
          GROUP BY sub.assignment_id
        `,
        [teacherId]
      ),
    ]);

    return {
      assignments: assignRes.rows,
      groupCounts: groupCountRes.rows,
      submissionStats: subsRes.rows,
    };
  }

  async findCurrentTermIdForGroup(academicGroupId: string): Promise<string | null> {
    // Phase 1: Prefer canonical institutional current term for the active academic year,
    // falling back to a group-scoped current term if any legacy row still exists.
    const termRes = await query(
      `
        SELECT t.id
        FROM academic_terms t
        JOIN academic_years y ON y.id = t.academic_year_id
        WHERE (t.academic_group_id IS NULL OR t.academic_group_id = $1)
          AND t.is_current_session = true
          AND COALESCE(t.status, 'in-progress') = 'in-progress'
        ORDER BY y.is_active DESC, (t.academic_group_id IS NULL) DESC, t.start_date DESC, t.created_at DESC
        LIMIT 1
      `,
      [academicGroupId]
    );
    return termRes.rows[0]?.id || null;
  }

  async findOrCreateTopic(subjectId: string, topicName?: string): Promise<string> {
    if (topicName) {
      const topRes = await query(
        'SELECT id FROM topics WHERE subject_id = $1 AND LOWER(name) = LOWER($2) LIMIT 1',
        [subjectId, topicName.trim()]
      );
      if (topRes.rows.length > 0) return topRes.rows[0].id;
      const newId = generateId('top');
      await query('INSERT INTO topics (id, subject_id, name) VALUES ($1, $2, $3)', [
        newId,
        subjectId,
        topicName.trim(),
      ]);
      return newId;
    }

    const fallbackTop = await query('SELECT id FROM topics WHERE subject_id = $1 LIMIT 1', [
      subjectId,
    ]);
    if (fallbackTop.rows.length > 0) return fallbackTop.rows[0].id;

    const newId = generateId('top');
    await query('INSERT INTO topics (id, subject_id, name) VALUES ($1, $2, $3)', [
      newId,
      subjectId,
      'General Curriculum',
    ]);
    return newId;
  }

  async createAssignment(params: {
    assignmentId: string;
    subjectId: string;
    academicGroupId: string;
    termId: string;
    topicId: string;
    title: string;
    instructions: string;
    assignmentType: string;
    deadline: Date;
    maxMark: number;
    isPublished: boolean;
    publishedAt: Date | null;
    teacherId: string;
    questionPaperName: string | null;
    questionPaperUrl: string | null;
    questionPaperSize: number | null;
  }) {
    await query(
      `
        INSERT INTO assignments (
          id, subject_id, academic_group_id, academic_term_id, topic_id,
          title, instructions, assignment_type, deadline, max_mark,
          is_published, published_at, created_by,
          question_paper_name, question_paper_url, question_paper_size
        ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15, $16)
      `,
      [
        params.assignmentId,
        params.subjectId,
        params.academicGroupId,
        params.termId,
        params.topicId,
        params.title,
        params.instructions,
        params.assignmentType,
        params.deadline,
        params.maxMark,
        params.isPublished,
        params.publishedAt,
        params.teacherId,
        params.questionPaperName,
        params.questionPaperUrl,
        params.questionPaperSize,
      ]
    );
  }

  async getAssignmentsMeta(teacherId: string) {
    const [subjectsRes, groupsRes] = await Promise.all([
      query(
        `
          SELECT DISTINCT s.id, s.name, s.code, s.description
          FROM teacher_assignments ta
          JOIN subjects s ON ta.subject_id = s.id
          WHERE ta.teacher_id = $1
          ORDER BY s.name ASC
        `,
        [teacherId]
      ),
      query(
        `
          SELECT DISTINCT g.id, g.custom_name as name, ta.subject_id
          FROM teacher_assignments ta
          JOIN academic_groups g ON ta.academic_group_id = g.id
          WHERE ta.teacher_id = $1
          ORDER BY g.custom_name ASC
        `,
        [teacherId]
      ),
    ]);

    const subjectIds = subjectsRes.rows.map((s) => s.id);
    let topics: any[] = [];
    if (subjectIds.length > 0) {
      const topRes = await query(
        `SELECT id, subject_id, name, created_at FROM topics WHERE subject_id = ANY($1) ORDER BY created_at ASC`,
        [subjectIds]
      );
      topics = topRes.rows;
    }

    return {
      subjects: subjectsRes.rows,
      assignedClasses: groupsRes.rows,
      topics,
    };
  }

  async getAssignmentDetail(id: string) {
    const assignRes = await query(
      `
        SELECT 
          a.id, a.subject_id, a.academic_group_id, a.academic_term_id, a.topic_id,
          a.title, a.instructions, a.assignment_type, a.deadline, a.max_mark,
          a.is_published, a.published_at, a.question_paper_name, a.question_paper_url,
          a.question_paper_size, a.created_by, a.created_at,
          s.name as subject_name, s.code as subject_code,
          g.custom_name as group_name, t.name as topic_name
        FROM assignments a
        JOIN subjects s ON a.subject_id = s.id
        JOIN academic_groups g ON a.academic_group_id = g.id
        JOIN topics t ON a.topic_id = t.id
        WHERE a.id = $1
      `,
      [id]
    );

    const row = assignRes.rows[0] || null;
    if (!row) return null;

    const topicsRes = await query(
      `SELECT id, subject_id, name, created_at FROM topics WHERE subject_id = $1 ORDER BY created_at ASC`,
      [row.subject_id]
    );

    return { row, availableTopics: topicsRes.rows };
  }

  async findAssignmentAuthMeta(id: string) {
    const res = await query(
      `SELECT id, title, topic_id, max_mark, created_by, subject_id, academic_group_id,
              academic_term_id, assignment_type, is_published
       FROM assignments WHERE id = $1`,
      [id]
    );
    return res.rows[0] || null;
  }

  async isTermReportReleasedForStudent(studentId: string, academicTermId?: string | null): Promise<boolean> {
    if (!studentId || !academicTermId) return false;
    const res = await query(
      `SELECT 1 FROM term_reports
       WHERE student_id = $1 AND academic_term_id = $2 AND status = 'RELEASED'
       LIMIT 1`,
      [studentId, academicTermId]
    );
    return res.rows.length > 0;
  }

  async isTeacherAssignedTo(
    teacherId: string,
    subjectId: string,
    academicGroupId: string,
    academicYearId?: string
  ): Promise<boolean> {
    if (academicYearId) {
      const res = await query(
        `SELECT 1 FROM teacher_assignments
         WHERE teacher_id = $1 AND subject_id = $2 AND academic_group_id = $3 AND academic_year_id = $4
         LIMIT 1`,
        [teacherId, subjectId, academicGroupId, academicYearId]
      );
      return res.rows.length > 0;
    }

    const res = await query(
      `SELECT 1
       FROM teacher_assignments ta
       JOIN academic_years ay ON ay.id = ta.academic_year_id
       WHERE ta.teacher_id = $1
         AND ta.subject_id = $2
         AND ta.academic_group_id = $3
         AND ay.is_active = TRUE
       LIMIT 1`,
      [teacherId, subjectId, academicGroupId]
    );
    return res.rows.length > 0;
  }

  async updateAssignment(
    id: string,
    params: {
      title?: string;
      instructions?: string;
      deadline: Date | null;
      maxMark?: number;
      isPublished?: boolean;
    }
  ) {
    await query(
      `
        UPDATE assignments
        SET 
          title = COALESCE($1, title),
          instructions = COALESCE($2, instructions),
          deadline = COALESCE($3, deadline),
          max_mark = COALESCE($4, max_mark),
          is_published = COALESCE($5, is_published),
          published_at = CASE WHEN $5 = true AND published_at IS NULL THEN CURRENT_TIMESTAMP ELSE published_at END
        WHERE id = $6
      `,
      [
        params.title,
        params.instructions,
        params.deadline,
        params.maxMark,
        params.isPublished,
        id,
      ]
    );
  }

  async deleteAssignment(id: string) {
    await query('DELETE FROM assignments WHERE id = $1', [id]);
  }

  async getMcqQuestions(assignmentId: string) {
    const res = await query(
      `
        SELECT 
          q.id, q.assignment_id, q.topic_id, q.title, q.question_text,
          q.option_a, q.option_b, q.option_c, q.option_d,
          q.correct_option, q.allocated_marks, q.image_url, q.sort_order,
          q.solution_rationale, t.name as topic_name
        FROM mcq_questions q
        LEFT JOIN topics t ON q.topic_id = t.id
        WHERE q.assignment_id = $1
        ORDER BY q.sort_order ASC
      `,
      [assignmentId]
    );
    return res.rows;
  }

  async countSubmissionsForAssignment(assignmentId: string): Promise<number> {
    const subCheck = await query(
      'SELECT count(*)::int as count FROM submissions WHERE assignment_id = $1',
      [assignmentId]
    );
    return subCheck.rows[0]?.count || 0;
  }

  async replaceMcqQuestionsTransaction(
    assignmentId: string,
    defaultTopicId: string,
    questions: any[],
    isPublished?: boolean
  ) {
    await withTransaction(async (client) => {
      await client.query('DELETE FROM mcq_questions WHERE assignment_id = $1', [assignmentId]);

      if (questions.length > 0) {
        const values: unknown[] = [];
        const tuples = questions.map((q, i) => {
          const offset = i * 14;
          const qId = q.id || generateId('mcq');
          const topicId = q.topicId || defaultTopicId;
          const cleanOption = ['A', 'B', 'C', 'D'].includes(q.correctOption?.toUpperCase())
            ? q.correctOption.toUpperCase()
            : 'A';
          const cleanMarks = Number(q.allocatedMarks) > 0 ? Number(q.allocatedMarks) : 1.0;
          const cleanTitle = q.title ? String(q.title).trim() : null;
          const cleanImageUrl = q.imageUrl ? String(q.imageUrl).trim() : null;

          values.push(
            qId,
            assignmentId,
            topicId,
            cleanTitle,
            q.questionText || `Question ${i + 1}`,
            q.optionA || '',
            q.optionB || '',
            q.optionC || '',
            q.optionD || '',
            cleanOption,
            cleanMarks,
            i + 1,
            q.solutionRationale || null,
            cleanImageUrl
          );

          return `($${offset + 1}, $${offset + 2}, $${offset + 3}, $${offset + 4}, $${offset + 5}, $${offset + 6}, $${offset + 7}, $${offset + 8}, $${offset + 9}, $${offset + 10}, $${offset + 11}, $${offset + 12}, $${offset + 13}, $${offset + 14})`;
        });

        await client.query(
          `
            INSERT INTO mcq_questions (
              id, assignment_id, topic_id, title, question_text,
              option_a, option_b, option_c, option_d,
              correct_option, allocated_marks, sort_order, solution_rationale, image_url
            ) VALUES ${tuples.join(', ')}
          `,
          values
        );
      }

      if (isPublished) {
        await client.query(
          'UPDATE assignments SET is_published = true, published_at = CURRENT_TIMESTAMP WHERE id = $1',
          [assignmentId]
        );
      }
    });
  }

  async getSubmissionsWithFiles(assignmentId: string) {
    const subsRes = await query(
      `
        SELECT 
          s.id as submission_id, s.status, s.final_score, s.final_percentage,
          s.final_feedback, s.graded_at,
          u.id as student_id, u.first_name, u.last_name, u.email as student_email
        FROM submissions s
        JOIN users u ON s.student_id = u.id
        WHERE s.assignment_id = $1
        ORDER BY s.created_at ASC
      `,
      [assignmentId]
    );

    const subIds = subsRes.rows.map((r) => r.submission_id);
    const verBySub: Record<string, any> = {};
    const filesByVer: Record<string, any[]> = {};

    if (subIds.length > 0) {
      const verRes = await query(
        `SELECT DISTINCT ON (sv.submission_id)
          sv.id, sv.submission_id, sv.submitted_at, sv.teacher_feedback, sv.awarded_mark, sv.percentage
        FROM submission_versions sv
        WHERE sv.submission_id = ANY($1)
        ORDER BY sv.submission_id, sv.attempt_number DESC`,
        [subIds]
      );

      const versionIds: string[] = [];
      verRes.rows.forEach((v) => {
        verBySub[v.submission_id] = v;
        versionIds.push(v.id);
      });

      if (versionIds.length > 0) {
        const filesRes = await query(
          `SELECT id, submission_version_id, file_name, file_url, file_size_bytes, mime_type
           FROM submission_files
           WHERE submission_version_id = ANY($1)`,
          [versionIds]
        );

        filesRes.rows.forEach((f) => {
          if (!filesByVer[f.submission_version_id]) filesByVer[f.submission_version_id] = [];
          filesByVer[f.submission_version_id].push(f);
        });
      }
    }

    return { submissions: subsRes.rows, verBySub, filesByVer };
  }

  async getSubmissionDownloadInfo(subId: string) {
    const subRes = await query(
      `
        SELECT s.id, s.assignment_id, a.title as asg_title, u.first_name, u.last_name
        FROM submissions s
        JOIN assignments a ON s.assignment_id = a.id
        JOIN users u ON s.student_id = u.id
        WHERE s.id = $1
      `,
      [subId]
    );

    if (subRes.rows.length === 0) return null;

    const fileRes = await query(
      `
        SELECT sf.file_name, sf.file_url, sf.mime_type
        FROM submission_versions sv
        JOIN submission_files sf ON sf.submission_version_id = sv.id
        WHERE sv.submission_id = $1
        ORDER BY sv.attempt_number DESC
        LIMIT 1
      `,
      [subId]
    );

    return {
      submission: subRes.rows[0],
      file: fileRes.rows[0] || null,
    };
  }

  async findSubmissionForAssignment(submissionId: string, assignmentId: string) {
    const res = await query(
      'SELECT id, assignment_id, student_id, updated_at FROM submissions WHERE id = $1 AND assignment_id = $2',
      [submissionId, assignmentId]
    );
    return res.rows[0] || null;
  }

  async gradeSubmissionTransaction(params: {
    submissionId: string;
    assignmentId: string;
    cleanMark: number;
    percentage: number;
    feedback: string;
    teacherId: string;
    expectedUpdatedAt?: string;
  }): Promise<{ updatedAt: string | Date } | boolean> {
    return withTransaction(async (client) => {
      if (params.expectedUpdatedAt) {
        const lockRes = await client.query(
          'SELECT updated_at FROM submissions WHERE id = $1 AND assignment_id = $2 FOR UPDATE',
          [params.submissionId, params.assignmentId]
        );
        if (lockRes.rows.length === 0) {
          return false;
        }
        const currentUpdatedAt = lockRes.rows[0].updated_at;
        if (currentUpdatedAt) {
          const expectedTs = Date.parse(params.expectedUpdatedAt);
          const currentTs = new Date(currentUpdatedAt).getTime();
          if (Math.abs(currentTs - expectedTs) > 1) {
            throw new ConflictError(
              'This submission was modified by another grader. Please refresh and try again.',
              'STALE_SUBMISSION_VERSION'
            );
          }
        }
      }

      const subUpd = await client.query(
        `
          UPDATE submissions
          SET status = 'GRADED', final_score = $1, final_percentage = $2,
              final_feedback = $3, graded_by = $4, graded_at = CURRENT_TIMESTAMP,
              updated_at = CURRENT_TIMESTAMP
          WHERE id = $5 AND assignment_id = $6
          RETURNING current_attempt_number, updated_at
        `,
        [
          params.cleanMark,
          params.percentage,
          params.feedback,
          params.teacherId,
          params.submissionId,
          params.assignmentId,
        ]
      );

      if (subUpd.rowCount === 0) {
        return false;
      }

      const attemptNum = subUpd.rows[0].current_attempt_number || 1;
      await client.query(
        `
          UPDATE submission_versions
          SET awarded_mark = $1, percentage = $2, teacher_feedback = $3,
              graded_by = $4, graded_at = CURRENT_TIMESTAMP
          WHERE submission_id = $5 AND attempt_number = $6
        `,
        [
          params.cleanMark,
          params.percentage,
          params.feedback,
          params.teacherId,
          params.submissionId,
          attemptNum,
        ]
      );

      return { updatedAt: subUpd.rows[0].updated_at };
    });
  }

  async getMcqAnalyticsData(assignmentId: string) {
    const [qRes, subsRes, ansRes] = await Promise.all([
      query(
        `
          SELECT id, title, question_text, sort_order, allocated_marks, option_a, option_b, option_c, option_d, correct_option
          FROM mcq_questions
          WHERE assignment_id = $1
          ORDER BY sort_order ASC
        `,
        [assignmentId]
      ),
      query(
        `
          SELECT 
            s.id as submission_id, s.final_score, s.final_percentage, s.created_at, s.updated_at,
            u.id as student_id, u.first_name, u.last_name
          FROM submissions s
          JOIN users u ON s.student_id = u.id
          WHERE s.assignment_id = $1 AND s.status = 'GRADED'
        `,
        [assignmentId]
      ),
      query(
        `
          SELECT msa.question_id as mcq_question_id, msa.selected_option, msa.is_correct
          FROM mcq_submission_answers msa
          JOIN submissions s ON msa.submission_id = s.id
          WHERE s.assignment_id = $1 AND s.status = 'GRADED'
        `,
        [assignmentId]
      ),
    ]);

    return { questions: qRes.rows, submissions: subsRes.rows, answers: ansRes.rows };
  }
}

export const teacherAssignmentsRepository = new TeacherAssignmentsRepository();
