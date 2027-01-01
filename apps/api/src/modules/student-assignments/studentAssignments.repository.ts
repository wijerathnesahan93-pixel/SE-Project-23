import { BadRequestError } from '../../core/AppError';
import { query, withTransaction } from '../../db';
import { generateId } from '../../lib/id';

export class StudentAssignmentsRepository {
  async findStudentActiveGroupIds(studentId: string, academicYearId?: string): Promise<string[]> {
    const groupRes = academicYearId
      ? await query(
          `
            SELECT academic_group_id 
            FROM student_group_assignments 
            WHERE student_id = $1 AND academic_year_id = $2
          `,
          [studentId, academicYearId]
        )
      : await query(
          `
            SELECT academic_group_id 
            FROM student_group_assignments 
            WHERE student_id = $1 AND is_active = true
          `,
          [studentId]
        );
    return groupRes.rows.map((r) => r.academic_group_id);
  }

  async listPublishedAssignments(
    studentId: string,
    groupIds: string[],
    academicYearId?: string
  ) {
    const enrollmentPredicate = academicYearId
      ? `(
          EXISTS (
            SELECT 1 FROM subject_enrollments se
            WHERE se.student_id = $1 AND se.subject_id = a.subject_id AND se.academic_year_id = $3
          )
          OR EXISTS (
            SELECT 1 FROM teacher_assignments ta
            WHERE ta.academic_group_id = a.academic_group_id
              AND ta.subject_id = a.subject_id
              AND ta.academic_year_id = $3
          )
          OR sub.id IS NOT NULL
        )`
      : `EXISTS (
          SELECT 1 FROM subject_enrollments se
          WHERE se.student_id = $1 AND se.subject_id = a.subject_id AND se.status = 'ACTIVE'
        )`;

    const sql = `
      SELECT 
        a.id, a.title, a.instructions, a.assignment_type, a.deadline, a.max_mark,
        a.is_published, a.published_at,
        s.id as subject_id, s.name as subject_name, s.code as subject_code,
        t.id as topic_id, t.name as topic_name,
        ag.id as academic_group_id, ag.custom_name as academic_group_name,
        u.first_name as teacher_first_name, u.last_name as teacher_last_name,
        sub.id as submission_id, sub.status as submission_status,
        sub.final_score, sub.final_percentage, sub.final_feedback, sub.created_at as submitted_at,
        (SELECT count(*)::int FROM mcq_questions mq WHERE mq.assignment_id = a.id) as question_count,
        (
          SELECT count(*)::int
          FROM mcq_submission_answers msa
          WHERE msa.submission_id = sub.id AND msa.is_correct = true
        ) as correct_answers_count,
        latest_ver.submitted_file_name,
        latest_ver.student_submission_note
      FROM assignments a
      JOIN subjects s ON a.subject_id = s.id AND COALESCE(s.is_active, TRUE) = TRUE
      JOIN topics t ON a.topic_id = t.id
      JOIN academic_groups ag ON a.academic_group_id = ag.id
      LEFT JOIN users u ON a.created_by = u.id
      LEFT JOIN submissions sub ON sub.assignment_id = a.id AND sub.student_id = $1
      LEFT JOIN LATERAL (
        SELECT
          sv.note_text AS student_submission_note,
          (
            SELECT sf.file_name
            FROM submission_files sf
            WHERE sf.submission_version_id = sv.id
            ORDER BY sf.uploaded_at DESC
            LIMIT 1
          ) AS submitted_file_name
        FROM submission_versions sv
        WHERE sv.submission_id = sub.id
        ORDER BY sv.attempt_number DESC
        LIMIT 1
      ) latest_ver ON TRUE
      WHERE a.is_published = true
        AND a.academic_group_id = ANY($2)
        AND ${enrollmentPredicate}
      ORDER BY a.deadline ASC
    `;

    const params = academicYearId
      ? [studentId || null, groupIds, academicYearId]
      : [studentId || null, groupIds];
    const res = await query(sql, params);
    return res.rows;
  }

  async fetchMcqAttemptData(assignmentId: string, studentId: string) {
    const [asgRes, subRes, qRes] = await Promise.all([
      query(
        `
          SELECT 
            a.id, a.title, a.instructions, a.assignment_type, a.deadline, a.max_mark, a.is_published,
            s.id as subject_id, s.name as subject_name, s.code as subject_code,
            t.id as topic_id, t.name as topic_name,
            ag.id as academic_group_id, ag.custom_name as academic_group_name
          FROM assignments a
          JOIN subjects s ON a.subject_id = s.id
          JOIN topics t ON a.topic_id = t.id
          JOIN academic_groups ag ON a.academic_group_id = ag.id
          WHERE a.id = $1 AND a.is_published = true AND a.assignment_type = 'MCQ'
        `,
        [assignmentId]
      ),
      studentId
        ? query(
            `SELECT id, status, final_score, final_percentage, created_at FROM submissions WHERE assignment_id = $1 AND student_id = $2`,
            [assignmentId, studentId]
          )
        : Promise.resolve({ rows: [] as any[] }),
      // Strictly omit correct_option and solution_rationale for exam integrity
      query(
        `
          SELECT id, sort_order, title, question_text, allocated_marks, image_url,
                 option_a, option_b, option_c, option_d
          FROM mcq_questions
          WHERE assignment_id = $1
          ORDER BY sort_order ASC
        `,
        [assignmentId]
      ),
    ]);

    return {
      assignment: asgRes.rows[0] || null,
      existingSubmission: subRes.rows[0] || null,
      questions: qRes.rows,
    };
  }

  async findPublishedMcqForSubmission(assignmentId: string) {
    const res = await query(
      `
        SELECT a.id, a.subject_id, a.academic_group_id, a.title, a.max_mark, a.deadline, t.name as topic_name
        FROM assignments a
        JOIN topics t ON a.topic_id = t.id
        WHERE a.id = $1 AND a.is_published = true AND a.assignment_type = 'MCQ'
      `,
      [assignmentId]
    );
    return res.rows[0] || null;
  }

  async findSubmissionByAssignmentAndStudent(assignmentId: string, studentId: string) {
    const res = await query(
      `SELECT id, status FROM submissions WHERE assignment_id = $1 AND student_id = $2`,
      [assignmentId, studentId]
    );
    return res.rows[0] || null;
  }

  async ensureInProgressMcqSubmission(assignmentId: string, studentId: string) {
    const subId = generateId('sub');
    await query(
      `
        INSERT INTO submissions (
          id, assignment_id, student_id, status, current_attempt_number, created_at, updated_at
        )
        VALUES ($1, $2, $3, 'IN_PROGRESS', 1, NOW(), NOW())
        ON CONFLICT (assignment_id, student_id) DO NOTHING
      `,
      [subId, assignmentId, studentId]
    );
  }

  async getMcqAnswerKeys(assignmentId: string) {
    const res = await query(
      `
        SELECT id, sort_order, correct_option, allocated_marks, title
        FROM mcq_questions
        WHERE assignment_id = $1
        ORDER BY sort_order ASC
      `,
      [assignmentId]
    );
    return res.rows;
  }

  async persistMcqSubmissionTransaction(params: {
    subId: string;
    assignmentId: string;
    studentId: string;
    earnedMarks: number;
    percentageFormatted: string;
    feedbackNote: string;
    validRecords: Array<{ questionId: string; selectedOption: string; isCorrect: boolean }>;
  }): Promise<string> {
    return withTransaction(async (client) => {
      const upsertRes = await client.query(
        `
          INSERT INTO submissions (
            id, assignment_id, student_id, status, current_attempt_number,
            final_score, final_percentage, final_feedback, graded_at, created_at, updated_at
          )
          VALUES ($1, $2, $3, 'GRADED', 1, $4, $5, $6, NOW(), NOW(), NOW())
          ON CONFLICT (assignment_id, student_id)
          DO UPDATE SET
            status = 'GRADED',
            final_score = EXCLUDED.final_score,
            final_percentage = EXCLUDED.final_percentage,
            final_feedback = EXCLUDED.final_feedback,
            graded_at = NOW(),
            updated_at = NOW()
          WHERE submissions.status = 'IN_PROGRESS'
          RETURNING id
        `,
        [
          params.subId,
          params.assignmentId,
          params.studentId,
          params.earnedMarks,
          params.percentageFormatted,
          params.feedbackNote,
        ]
      );
      if (!upsertRes.rowCount || !upsertRes.rows[0]?.id) {
        throw new BadRequestError(
          'You have already completed and submitted this MCQ assessment.',
          'ALREADY_SUBMITTED'
        );
      }
      const effectiveSubId = String(upsertRes.rows[0].id);

      if (params.validRecords.length > 0) {
        await client.query(`DELETE FROM mcq_submission_answers WHERE submission_id = $1`, [
          effectiveSubId,
        ]);
        const values: unknown[] = [];
        const valueClauses = params.validRecords.map((rec, i) => {
          const offset = i * 5;
          const ansId = generateId('ans');
          values.push(ansId, effectiveSubId, rec.questionId, rec.selectedOption, rec.isCorrect);
          return `($${offset + 1}, $${offset + 2}, $${offset + 3}, $${offset + 4}, $${offset + 5})`;
        });

        await client.query(
          `INSERT INTO mcq_submission_answers (id, submission_id, question_id, selected_option, is_correct)
           VALUES ${valueClauses.join(', ')}`,
          values
        );
      }

      return effectiveSubId;
    });
  }

  async findPublishedAssignmentByIds(normalizedId: string, rawId: string) {
    const res = await query(
      `
        SELECT id, subject_id, academic_group_id, title, assignment_type, deadline 
        FROM assignments 
        WHERE (id = $1 OR id = $2) AND is_published = true
      `,
      [normalizedId, rawId]
    );
    return res.rows[0] || null;
  }

  async persistEssaySubmissionTransaction(params: {
    realAsgId: string;
    rawId: string;
    studentId: string;
    cleanFileName: string;
    safeUrl: string;
    safeSize: number;
    mimeType?: string;
    noteText: string;
  }) {
    return withTransaction(async (client) => {
      let subId = '';
      let attemptNum = 1;

      const checkSub = await client.query(
        `
          SELECT id, status, current_attempt_number 
          FROM submissions 
          WHERE (assignment_id = $1 OR assignment_id = $2) AND student_id = $3
        `,
        [params.realAsgId, params.rawId, params.studentId]
      );

      if (checkSub.rows.length > 0) {
        subId = checkSub.rows[0].id;
        const maxAttRes = await client.query(
          `SELECT COALESCE(MAX(attempt_number), 0) + 1 AS next_attempt FROM submission_versions WHERE submission_id = $1`,
          [subId]
        );
        attemptNum = parseInt(maxAttRes.rows[0]?.next_attempt, 10) || 2;
        await client.query(
          `
            UPDATE submissions 
            SET status = 'SUBMITTED', current_attempt_number = $2, final_score = NULL, final_percentage = NULL, updated_at = NOW() 
            WHERE id = $1
          `,
          [subId, attemptNum]
        );
      } else {
        subId = generateId('sub');
        attemptNum = 1;
        await client.query(
          `
            INSERT INTO submissions (id, assignment_id, student_id, status, current_attempt_number, created_at, updated_at)
            VALUES ($1, $2, $3, 'SUBMITTED', 1, NOW(), NOW())
          `,
          [subId, params.realAsgId, params.studentId]
        );
      }

      const verId = generateId('ver');
      await client.query(
        `
          INSERT INTO submission_versions (id, submission_id, attempt_number, submitted_at, note_text)
          VALUES ($1, $2, $3, NOW(), $4)
        `,
        [verId, subId, attemptNum, params.noteText]
      );

      const fileId = generateId('file');
      await client.query(
        `
          INSERT INTO submission_files (id, submission_version_id, file_name, file_url, file_size_bytes, mime_type, uploaded_at)
          VALUES ($1, $2, $3, $4, $5, $6, NOW())
        `,
        [
          fileId,
          verId,
          params.cleanFileName,
          params.safeUrl,
          params.safeSize,
          params.mimeType || 'application/octet-stream',
        ]
      );

      return { subId, attemptNum };
    });
  }

  async getStudentSubmissionDownloadInfo(
    rawId: string,
    normalizedId: string,
    studentId: string
  ) {
    const subRes = await query(
      `
        SELECT s.id, s.assignment_id, a.title as asg_title, u.first_name, u.last_name
        FROM submissions s
        JOIN assignments a ON s.assignment_id = a.id
        JOIN users u ON s.student_id = u.id
        WHERE (s.assignment_id = $1 OR s.assignment_id = $2) AND s.student_id = $3
      `,
      [rawId, normalizedId, studentId]
    );

    if (subRes.rows.length === 0) return null;

    const subId = subRes.rows[0].id;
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

  async fetchAssignmentResult(assignmentId: string, studentId: string) {
    const asgRes = await query(
      `
        SELECT 
          a.id, a.subject_id, a.academic_group_id, a.is_published,
          a.title, a.instructions, a.assignment_type, a.max_mark,
          s.name as subject_name, s.code as subject_code, t.name as topic_name,
          u.first_name as teacher_first_name, u.last_name as teacher_last_name,
          sub.id as submission_id, sub.status as submission_status,
          sub.final_score, sub.final_percentage, sub.final_feedback, sub.created_at as submitted_at,
          (
            SELECT sv.note_text
            FROM submission_versions sv
            WHERE sv.submission_id = sub.id
            ORDER BY sv.attempt_number DESC
            LIMIT 1
          ) as student_submission_note,
          (
            SELECT sf.file_name
            FROM submission_versions sv
            JOIN submission_files sf ON sf.submission_version_id = sv.id
            WHERE sv.submission_id = sub.id
            ORDER BY sv.attempt_number DESC, sf.uploaded_at DESC
            LIMIT 1
          ) as submitted_file_name
        FROM assignments a
        JOIN subjects s ON a.subject_id = s.id
        JOIN topics t ON a.topic_id = t.id
        LEFT JOIN users u ON a.created_by = u.id
        LEFT JOIN submissions sub ON sub.assignment_id = a.id AND sub.student_id = $1
        WHERE a.id = $2
      `,
      [studentId, assignmentId]
    );

    const row = asgRes.rows[0] || null;
    if (!row) return null;

    let mcqRows: any[] = [];
    if (row.assignment_type === 'MCQ' && row.submission_id) {
      const qRes = await query(
        `
          SELECT 
            q.id, q.sort_order, q.title, q.question_text, q.allocated_marks,
            q.option_a, q.option_b, q.option_c, q.option_d, q.correct_option,
            COALESCE(q.solution_rationale, q.explanation, '') as solution_rationale,
            ans.selected_option, ans.is_correct
          FROM mcq_questions q
          LEFT JOIN mcq_submission_answers ans ON ans.question_id = q.id AND ans.submission_id = $1
          WHERE q.assignment_id = $2
          ORDER BY q.sort_order ASC
        `,
        [row.submission_id, assignmentId]
      );
      mcqRows = qRes.rows;
    }

    return { row, mcqRows };
  }

  async isStudentEnrolledInSubject(
    studentId: string,
    subjectId: string,
    academicYearId?: string
  ): Promise<boolean> {
    const enrollmentCheck = academicYearId
      ? await query(
          `
            SELECT 1
            FROM subject_enrollments se
            JOIN subjects s ON s.id = se.subject_id AND COALESCE(s.is_active, TRUE) = TRUE
            WHERE se.student_id = $1 AND se.subject_id = $2 AND se.academic_year_id = $3
            UNION
            SELECT 1 FROM student_group_assignments sga
            JOIN teacher_assignments ta
              ON ta.academic_group_id = sga.academic_group_id
             AND (ta.academic_year_id = $3 OR ta.academic_year_id IS NULL)
            JOIN subjects s ON s.id = ta.subject_id AND COALESCE(s.is_active, TRUE) = TRUE
            WHERE sga.student_id = $1 AND sga.academic_year_id = $3 AND ta.subject_id = $2
            LIMIT 1;
          `,
          [studentId, subjectId, academicYearId]
        )
      : await query(
          `
            SELECT 1
            FROM subject_enrollments se
            JOIN subjects s ON s.id = se.subject_id AND COALESCE(s.is_active, TRUE) = TRUE
            WHERE se.student_id = $1 AND se.subject_id = $2 AND se.status = 'ACTIVE'
            UNION
            SELECT 1 FROM student_group_assignments sga
            JOIN teacher_assignments ta ON ta.academic_group_id = sga.academic_group_id
            JOIN subjects s ON s.id = ta.subject_id AND COALESCE(s.is_active, TRUE) = TRUE
            LEFT JOIN subject_enrollments se ON se.student_id = $1 AND se.subject_id = $2
            WHERE sga.student_id = $1 AND sga.is_active = true AND ta.subject_id = $2
              AND (se.status IS NULL OR se.status = 'ACTIVE')
            LIMIT 1;
          `,
          [studentId, subjectId]
        );
    return enrollmentCheck.rows.length > 0;
  }

  async findSubjectWeeks(subjectId: string) {
    const weeksRes = await query(
      `
        SELECT aw.id as week_id, aw.week_number, aw.title as week_title,
               aw.start_date, aw.end_date, COUNT(t.id)::int as topics_count
        FROM academic_weeks aw
        LEFT JOIN topics t ON t.week_number = aw.week_number AND t.subject_id = $1
        WHERE aw.academic_term_id IN (
          SELECT DISTINCT a.academic_term_id FROM assignments a WHERE a.subject_id = $1
        ) OR aw.academic_term_id = (SELECT id FROM academic_terms WHERE is_current_session = true LIMIT 1)
           OR aw.academic_term_id = 'term_global_t1'
        GROUP BY aw.id, aw.week_number, aw.title, aw.start_date, aw.end_date
        ORDER BY aw.week_number ASC;
      `,
      [subjectId]
    );
    return weeksRes.rows;
  }

  async fetchSubjectMaterialsData(
    subjectId: string,
    studentId: string,
    weekFilter: number | null,
    academicYearId?: string
  ) {
    const sgaJoinCond = academicYearId
      ? 'sga_stu.student_id = $2 AND sga_stu.academic_year_id = $3'
      : 'sga_stu.student_id = $2 AND sga_stu.is_active = true';
    const subjParams = academicYearId
      ? [subjectId, studentId || null, academicYearId]
      : [subjectId, studentId || null];

    const [subjRes, topicsRes, activeTasksRes, sgaRes] = await Promise.all([
      query(
        `
          SELECT s.id, s.name, s.code, s.description,
                 COALESCE(STRING_AGG(DISTINCT CASE WHEN u.id IS NOT NULL THEN CONCAT(u.first_name, ' ', u.last_name) END, ', '), 'Unassigned') as teacher_name
          FROM subjects s
          LEFT JOIN student_group_assignments sga_stu
            ON ${sgaJoinCond}
          LEFT JOIN teacher_assignments ta
            ON ta.subject_id = s.id
           AND (sga_stu.academic_group_id IS NULL OR ta.academic_group_id = sga_stu.academic_group_id)
          LEFT JOIN users u ON u.id = ta.teacher_id
          WHERE s.id = $1
          GROUP BY s.id, s.name, s.code, s.description
          LIMIT 1
        `,
        subjParams
      ),
      query(
        `
          SELECT t.id, t.name, t.week_number, t.academic_week_id, t.created_at,
                 aw.title as week_title, aw.start_date as week_start_date, aw.end_date as week_end_date
          FROM topics t
          LEFT JOIN academic_weeks aw ON aw.id = t.academic_week_id
          WHERE t.subject_id = $1 AND ($2::int IS NULL OR t.week_number = $2)
          ORDER BY COALESCE(t.week_number, 999) ASC, t.created_at ASC
        `,
        [subjectId, weekFilter]
      ),
      query(
        `
          SELECT a.id, a.title, a.assignment_type, a.deadline, a.topic_id, a.academic_group_id
          FROM assignments a
          WHERE a.subject_id = $1 AND a.is_published = true
          ORDER BY a.deadline ASC
        `,
        [subjectId]
      ),
      studentId
        ? academicYearId
          ? query(
              'SELECT academic_group_id FROM student_group_assignments WHERE student_id = $1 AND academic_year_id = $2 LIMIT 1',
              [studentId, academicYearId]
            )
          : query(
              'SELECT academic_group_id FROM student_group_assignments WHERE student_id = $1 AND is_active = true LIMIT 1',
              [studentId]
            )
        : Promise.resolve({ rows: [] as any[] }),
    ]);

    if (subjRes.rows.length === 0) return null;

    const topicIds = topicsRes.rows.map((t: any) => t.id);
    const studentGroupId: string | null = sgaRes.rows[0]?.academic_group_id || null;
    let subtopics: any[] = [];
    let files: any[] = [];

    if (topicIds.length > 0) {
      let filesSql = `
        SELECT lm.subtopic_id, lmf.id, lmf.file_name as title, lmf.file_url, lmf.mime_type, lmf.file_size_bytes, lmf.created_at,
               CONCAT(u.first_name, ' ', u.last_name) as uploader_name
        FROM subtopics st
        JOIN learning_materials lm ON lm.subtopic_id = st.id
        JOIN learning_material_files lmf ON lmf.material_id = lm.id
        LEFT JOIN users u ON u.id = lm.created_by
        WHERE st.topic_id = ANY($1)
      `;
      const filesParams: any[] = [topicIds];
      if (studentGroupId) {
        filesSql += ` AND (lm.academic_group_id = $2 OR lm.academic_group_id IS NULL)`;
        filesParams.push(studentGroupId);
      }
      filesSql += ` ORDER BY lmf.created_at DESC`;

      const [subtopicsRes, filesRes] = await Promise.all([
        query(
          `SELECT st.id, st.topic_id, st.name FROM subtopics st WHERE st.topic_id = ANY($1) ORDER BY st.created_at ASC`,
          [topicIds]
        ),
        query(filesSql, filesParams),
      ]);
      subtopics = subtopicsRes.rows;
      files = filesRes.rows;
    }

    const scopedActiveTasks = studentGroupId
      ? activeTasksRes.rows.filter(
          (t: { academic_group_id?: string | null }) =>
            !t.academic_group_id || t.academic_group_id === studentGroupId
        )
      : activeTasksRes.rows;

    return {
      subject: subjRes.rows[0],
      topics: topicsRes.rows,
      activeTasks: scopedActiveTasks,
      subtopics,
      files,
    };
  }
}

export const studentAssignmentsRepository = new StudentAssignmentsRepository();
