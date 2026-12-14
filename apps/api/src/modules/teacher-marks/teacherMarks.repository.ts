import { query } from '../../db/index';

export class TeacherMarksRepository {
  async getAssignedSubjectsAndGroups(teacherId: string) {
    const [assignedSubjectsRes, assignedGroupsRes] = await Promise.all([
      query(
        `
          SELECT DISTINCT s.id, s.name, s.code, s.pathway
          FROM subjects s
          JOIN teacher_assignments ta ON ta.subject_id = s.id
          WHERE ta.teacher_id = $1
          ORDER BY s.name ASC
        `,
        [teacherId]
      ),
      query(
        `
          SELECT DISTINCT g.id, g.custom_name as name
          FROM academic_groups g
          JOIN teacher_assignments ta ON ta.academic_group_id = g.id
          WHERE ta.teacher_id = $1
          ORDER BY g.custom_name ASC
        `,
        [teacherId]
      ),
    ]);

    return {
      subjectList: assignedSubjectsRes.rows,
      groupList: assignedGroupsRes.rows,
    };
  }

  async isTeacherAssignedTo(
    teacherId: string,
    subjectId: string,
    academicGroupId: string
  ): Promise<boolean> {
    const res = await query(
      `SELECT id FROM teacher_assignments WHERE teacher_id = $1 AND subject_id = $2 AND academic_group_id = $3 LIMIT 1`,
      [teacherId, subjectId, academicGroupId]
    );
    return res.rows.length > 0;
  }

  async getTopicPerformance(subjectId: string, targetGroupId: string | null) {
    const topicsRes = await query(
      `
        WITH topic_evidence AS (
          SELECT
            COALESCE(mq.topic_id, a.topic_id) AS topic_id,
            sub.student_id,
            sub.id AS submission_id,
            a.id AS assignment_id,
            ROUND(
              (SUM(CASE WHEN msa.is_correct THEN COALESCE(mq.allocated_marks, 1) ELSE 0 END)
              / NULLIF(SUM(COALESCE(mq.allocated_marks, 1)), 0)) * 100,
              2
            ) AS topic_pct
          FROM submissions sub
          JOIN assignments a ON a.id = sub.assignment_id
          JOIN mcq_submission_answers msa ON msa.submission_id = sub.id
          JOIN mcq_questions mq ON mq.id = msa.question_id
          WHERE a.subject_id = $1
            AND ($2::varchar IS NULL OR a.academic_group_id = $2)
            AND sub.status = 'GRADED'
            AND a.assignment_type = 'MCQ'
          GROUP BY COALESCE(mq.topic_id, a.topic_id), sub.student_id, sub.id, a.id

          UNION ALL

          SELECT
            a.topic_id,
            sub.student_id,
            sub.id AS submission_id,
            a.id AS assignment_id,
            sub.final_percentage AS topic_pct
          FROM submissions sub
          JOIN assignments a ON a.id = sub.assignment_id
          WHERE a.subject_id = $1
            AND ($2::varchar IS NULL OR a.academic_group_id = $2)
            AND sub.status = 'GRADED'
            AND (
              a.assignment_type <> 'MCQ'
              OR NOT EXISTS (
                SELECT 1 FROM mcq_submission_answers msa WHERE msa.submission_id = sub.id
              )
            )
        )
        SELECT 
          t.id as topic_id, t.name as topic_name,
          COALESCE(ROUND(AVG(te.topic_pct), 1), 0)::numeric as avg_mastery,
          COUNT(DISTINCT te.student_id)::int as total_students,
          COUNT(DISTINCT CASE WHEN te.topic_pct < 50 THEN te.student_id END)::int as weak_students_count,
          COUNT(DISTINCT COALESCE(te.assignment_id, a.id))::int as assessments_count,
          COUNT(te.submission_id)::int as graded_submissions_count
        FROM topics t
        LEFT JOIN topic_evidence te ON te.topic_id = t.id
        LEFT JOIN assignments a ON a.topic_id = t.id AND ($2::varchar IS NULL OR a.academic_group_id = $2)
        WHERE t.subject_id = $1
        GROUP BY t.id, t.name
        ORDER BY avg_mastery ASC, t.name ASC
      `,
      [subjectId, targetGroupId]
    );

    const activeTopicIds = topicsRes.rows
      .filter((r) => Number(r.graded_submissions_count) > 0)
      .map((r) => r.topic_id);

    const strugglingByTopic = new Map<string, any[]>();
    const studentsByTopic = new Map<string, any[]>();
    if (activeTopicIds.length > 0) {
      const studentsRes = await query(
        `
          WITH topic_evidence AS (
            SELECT
              COALESCE(mq.topic_id, a.topic_id) AS topic_id,
              sub.student_id,
              sub.id AS submission_id,
              a.title AS assignment_title,
              ROUND(
                (SUM(CASE WHEN msa.is_correct THEN COALESCE(mq.allocated_marks, 1) ELSE 0 END)
                / NULLIF(SUM(COALESCE(mq.allocated_marks, 1)), 0)) * 100,
                2
              ) AS topic_pct
            FROM submissions sub
            JOIN assignments a ON a.id = sub.assignment_id
            JOIN mcq_submission_answers msa ON msa.submission_id = sub.id
            JOIN mcq_questions mq ON mq.id = msa.question_id
            WHERE a.subject_id = $1
              AND ($2::varchar IS NULL OR a.academic_group_id = $2)
              AND sub.status = 'GRADED'
              AND a.assignment_type = 'MCQ'
            GROUP BY COALESCE(mq.topic_id, a.topic_id), sub.student_id, sub.id, a.title

            UNION ALL

            SELECT
              a.topic_id,
              sub.student_id,
              sub.id AS submission_id,
              a.title AS assignment_title,
              sub.final_percentage AS topic_pct
            FROM submissions sub
            JOIN assignments a ON a.id = sub.assignment_id
            WHERE a.subject_id = $1
              AND ($2::varchar IS NULL OR a.academic_group_id = $2)
              AND sub.status = 'GRADED'
              AND (
                a.assignment_type <> 'MCQ'
                OR NOT EXISTS (
                  SELECT 1 FROM mcq_submission_answers msa WHERE msa.submission_id = sub.id
                )
              )
          )
          SELECT 
            te.topic_id, u.id,
            CONCAT(u.first_name, ' ', u.last_name) as name,
            u.email,
            ROUND(AVG(te.topic_pct), 1)::numeric as score,
            COUNT(te.submission_id)::int as completed_tasks,
            MAX(te.assignment_title) as last_assessment
          FROM topic_evidence te
          JOIN users u ON te.student_id = u.id
          WHERE te.topic_id = ANY($3)
          GROUP BY te.topic_id, u.id, u.first_name, u.last_name, u.email
          ORDER BY te.topic_id, score ASC
        `,
        [subjectId, targetGroupId, activeTopicIds]
      );

      for (const s of studentsRes.rows) {
        const allArr = studentsByTopic.get(s.topic_id) || [];
        allArr.push(s);
        studentsByTopic.set(s.topic_id, allArr);

        if (Number(s.score) < 50) {
          const weakArr = strugglingByTopic.get(s.topic_id) || [];
          if (weakArr.length < 20) {
            weakArr.push(s);
            strugglingByTopic.set(s.topic_id, weakArr);
          }
        }
      }
    }

    return { topics: topicsRes.rows, strugglingByTopic, studentsByTopic };
  }

  async getMarksMeta(teacherId: string, isAdmin = false) {
    const [yearsRes, termsRes, groupsRes, subjectsRes] = await Promise.all([
      query(`SELECT id, year_name as name, is_active FROM academic_years ORDER BY year_name DESC`),
      query(`SELECT id, academic_year_id, name FROM academic_terms ORDER BY start_date ASC`),
      isAdmin
        ? query(`SELECT id, custom_name as name FROM academic_groups ORDER BY custom_name ASC`)
        : query(
            `
              SELECT DISTINCT g.id, g.custom_name as name
              FROM academic_groups g
              JOIN teacher_assignments ta ON ta.academic_group_id = g.id AND ta.teacher_id = $1
              ORDER BY g.custom_name ASC
            `,
            [teacherId]
          ),
      isAdmin
        ? query(`SELECT id, name, code FROM subjects ORDER BY name ASC`)
        : query(
            `
              SELECT DISTINCT s.id, s.name, s.code
              FROM subjects s
              JOIN teacher_assignments ta ON ta.subject_id = s.id AND ta.teacher_id = $1
              ORDER BY s.name ASC
            `,
            [teacherId]
          ),
    ]);

    return {
      years: yearsRes.rows,
      terms: termsRes.rows,
      groups: groupsRes.rows,
      subjects: subjectsRes.rows,
    };
  }

  async resolveDefaultFilters(
    teacherId: string,
    filters: { yearId?: string; termId?: string; groupId?: string; subjectId?: string }
  ) {
    const [yRes, gRes, sRes] = await Promise.all([
      !filters.yearId
        ? query('SELECT id FROM academic_years ORDER BY is_active DESC, year_name DESC LIMIT 1')
        : Promise.resolve(null),
      !filters.groupId
        ? query(
            `
              SELECT g.id FROM academic_groups g
              LEFT JOIN teacher_assignments ta ON ta.academic_group_id = g.id AND ta.teacher_id = $1
              ORDER BY (ta.id IS NOT NULL) DESC, g.custom_name ASC LIMIT 1
            `,
            [teacherId]
          )
        : Promise.resolve(null),
      !filters.subjectId
        ? query(
            `
              SELECT s.id FROM subjects s
              LEFT JOIN teacher_assignments ta ON ta.subject_id = s.id AND ta.teacher_id = $1
              ORDER BY (ta.id IS NOT NULL) DESC, s.name ASC LIMIT 1
            `,
            [teacherId]
          )
        : Promise.resolve(null),
    ]);

    const targetYearId = filters.yearId || yRes?.rows[0]?.id;
    let targetTermId = filters.termId;
    if (!targetTermId && targetYearId) {
      const tRes = await query(
        'SELECT id FROM academic_terms WHERE academic_year_id = $1 ORDER BY start_date ASC LIMIT 1',
        [targetYearId]
      );
      targetTermId = tRes.rows[0]?.id;
    }

    return {
      targetYearId,
      targetTermId,
      targetGroupId: filters.groupId || gRes?.rows[0]?.id,
      targetSubjectId: filters.subjectId || sRes?.rows[0]?.id,
    };
  }

  async fetchPhysicalMarksStudents(
    groupId: string,
    termId: string | null,
    subjectId: string | null
  ) {
    const studentsRes = await query(
      `
        SELECT 
          u.id as student_id, u.first_name, u.last_name, u.email,
          pem.awarded_mark, pem.updated_at as mark_updated_at
        FROM users u
        JOIN student_group_assignments sga ON sga.student_id = u.id AND sga.is_active = true
        LEFT JOIN physical_exam_marks pem ON pem.student_id = u.id 
          AND pem.academic_group_id = $1 
          AND ($2::text IS NULL OR pem.academic_term_id = $2)
          AND ($3::text IS NULL OR pem.subject_id = $3)
        WHERE sga.academic_group_id = $1 AND u.role = 'STUDENT'
        ORDER BY u.first_name ASC, u.last_name ASC
      `,
      [groupId, termId, subjectId]
    );

    const students = studentsRes.rows;
    const studentIds = students.map((st: any) => st.student_id);

    if (studentIds.length === 0) {
      return { students, courseworkRows: [], attendanceRows: [] };
    }

    const [cwRes, attBulkRes] = await Promise.all([
      query(
        `
          SELECT
            sub.student_id,
            ROUND(AVG(sub.final_percentage) FILTER (WHERE a.assignment_type = 'MCQ'))::int as avg_mcq,
            ROUND(AVG(sub.final_percentage) FILTER (WHERE a.assignment_type = 'ESSAY'))::int as avg_essay
          FROM submissions sub
          JOIN assignments a ON a.id = sub.assignment_id
          WHERE sub.student_id = ANY($1)
            AND sub.status = 'GRADED'
            AND ($2::text IS NULL OR a.subject_id = $2)
          GROUP BY sub.student_id
        `,
        [studentIds, subjectId]
      ),
      query(
        `
          SELECT
            student_id,
            COUNT(id)::int as total_records,
            COUNT(CASE WHEN status = 'PRESENT' THEN 1 END)::int as present_records
          FROM attendance_records
          WHERE student_id = ANY($1)
          GROUP BY student_id
        `,
        [studentIds]
      ),
    ]);

    return {
      students,
      courseworkRows: cwRes.rows,
      attendanceRows: attBulkRes.rows,
    };
  }

  async batchUpsertPhysicalMarks(params: {
    academicYearId: string;
    academicTermId: string;
    academicGroupId: string;
    subjectId: string;
    teacherId: string;
    entries: Array<{ id: string; studentId: string; rawMark: number }>;
  }) {
    await query(
      `
        INSERT INTO physical_exam_marks (
          id, academic_year_id, academic_term_id, academic_group_id, subject_id,
          student_id, awarded_mark, max_mark, recorded_by, created_at, updated_at
        )
        SELECT
          u.id, $1, $2, $3, $4,
          u.student_id, u.raw_mark, 100.00, $5, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP
        FROM unnest($6::varchar[], $7::varchar[], $8::numeric[]) AS u(id, student_id, raw_mark)
        ON CONFLICT (academic_term_id, subject_id, student_id)
        DO UPDATE SET
          awarded_mark = EXCLUDED.awarded_mark,
          academic_group_id = EXCLUDED.academic_group_id,
          academic_year_id = EXCLUDED.academic_year_id,
          recorded_by = EXCLUDED.recorded_by,
          updated_at = CURRENT_TIMESTAMP
      `,
      [
        params.academicYearId,
        params.academicTermId,
        params.academicGroupId,
        params.subjectId,
        params.teacherId,
        params.entries.map((e) => e.id),
        params.entries.map((e) => e.studentId),
        params.entries.map((e) => e.rawMark),
      ]
    );
  }

  async fetchTeacherAttendanceData(params: {
    teacherId: string;
    isAdmin: boolean;
    groupId?: string;
    termId?: string;
  }) {
    const [groupsRes, termsRes] = await Promise.all([
      params.isAdmin
        ? query(`SELECT id, custom_name AS name FROM academic_groups ORDER BY custom_name ASC`)
        : query(
            `SELECT DISTINCT g.id, g.custom_name AS name
             FROM academic_groups g
             JOIN teacher_assignments ta ON ta.academic_group_id = g.id
             WHERE ta.teacher_id = $1
             ORDER BY g.custom_name ASC`,
            [params.teacherId]
          ),
      query(
        `SELECT id, name, start_date, end_date, is_current_session
         FROM academic_terms
         ORDER BY is_current_session DESC, start_date DESC`
      ),
    ]);

    const groups = groupsRes.rows;
    const terms = termsRes.rows;
    const selectedGroup =
      groups.find((g: any) => g.id === params.groupId) ||
      (params.groupId ? null : groups[0]) ||
      null;
    const selectedTerm =
      terms.find((t: any) => t.id === params.termId) ||
      terms.find((t: any) => t.is_current_session) ||
      terms[0] ||
      null;

    if (!selectedGroup) {
      return { groups, terms, selectedGroup: null, selectedTerm, roster: [] };
    }

    const rosterRes = await query(
      `
        SELECT
          u.id AS student_id,
          u.first_name,
          u.last_name,
          u.email,
          COUNT(ar.id) FILTER (WHERE ar.status = 'PRESENT')::int AS present_days,
          COUNT(ar.id) FILTER (WHERE ar.status = 'ABSENT')::int AS absent_days,
          COUNT(ar.id) FILTER (WHERE ar.status = 'EXCUSED')::int AS excused_days,
          COUNT(ar.id)::int AS total_days,
          MAX(ar.date) AS last_date
        FROM student_group_assignments sga
        JOIN users u ON u.id = sga.student_id AND u.is_active = TRUE
        LEFT JOIN attendance_records ar
          ON ar.student_id = u.id
         AND ($2::date IS NULL OR ar.date >= $2::date)
         AND ($3::date IS NULL OR ar.date <= $3::date)
        WHERE sga.academic_group_id = $1 AND sga.is_active = TRUE
        GROUP BY u.id, u.first_name, u.last_name, u.email
        ORDER BY u.first_name ASC, u.last_name ASC
      `,
      [
        selectedGroup.id,
        selectedTerm?.start_date || null,
        selectedTerm?.end_date || null,
      ]
    );

    return {
      groups,
      terms,
      selectedGroup,
      selectedTerm,
      roster: rosterRes.rows,
    };
  }
}

export const teacherMarksRepository = new TeacherMarksRepository();
