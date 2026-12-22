import { query, withTransaction } from '../../db/index';
import { generateId } from '../../lib/id';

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
    academicGroupId: string,
    academicYearId?: string
  ): Promise<boolean> {
    if (academicYearId) {
      const res = await query(
        `SELECT id FROM teacher_assignments
         WHERE teacher_id = $1 AND subject_id = $2 AND academic_group_id = $3 AND academic_year_id = $4
         LIMIT 1`,
        [teacherId, subjectId, academicGroupId, academicYearId]
      );
      return res.rows.length > 0;
    }

    const res = await query(
      `SELECT ta.id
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

  async findActiveEnrolledStudentIdsForClassSubject(
    academicYearId: string,
    academicGroupId: string,
    subjectId: string
  ): Promise<string[]> {
    const res = await query(
      `
        SELECT DISTINCT u.id
        FROM users u
        JOIN student_group_assignments sga
          ON sga.student_id = u.id
         AND sga.academic_group_id = $2
         AND sga.academic_year_id = $1
         AND sga.is_active = TRUE
         AND sga.status = 'ACTIVE'
        WHERE u.role = 'STUDENT'
          AND (
            NOT EXISTS (
              SELECT 1 FROM subject_enrollments se_excl
              WHERE se_excl.student_id = u.id
                AND se_excl.subject_id = $3
                AND se_excl.academic_year_id = $1
            )
            OR EXISTS (
              SELECT 1 FROM subject_enrollments se_act
              WHERE se_act.student_id = u.id
                AND se_act.subject_id = $3
                AND se_act.academic_year_id = $1
                AND se_act.status = 'ACTIVE'
            )
          )
      `,
      [academicYearId, academicGroupId, subjectId]
    );
    return res.rows.map((r: any) => String(r.id));
  }

  async getTopicPerformance(subjectId: string, targetGroupId: string | null) {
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

    const strugglingByTopic = new Map<string, any[]>();
    const studentsByTopic = new Map<string, any[]>();
    const topics = combinedRes.rows.map((r: any) => {
      const students = Array.isArray(r.students) ? r.students : [];
      if (students.length > 0) {
        studentsByTopic.set(r.topic_id, students);
        const weak = students.filter((s: any) => Number(s.score) < 50).slice(0, 20);
        if (weak.length > 0) {
          strugglingByTopic.set(r.topic_id, weak);
        }
      }
      return {
        topic_id: r.topic_id,
        topic_name: r.topic_name,
        avg_mastery: r.avg_mastery,
        total_students: r.total_students,
        weak_students_count: r.weak_students_count,
        assessments_count: r.assessments_count,
        graded_submissions_count: r.graded_submissions_count,
      };
    });

    return { topics, strugglingByTopic, studentsByTopic };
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
    filters: { yearId?: string; termId?: string; groupId?: string; subjectId?: string },
    isAdmin = false
  ) {
    const [yRes, gRes, sRes] = await Promise.all([
      !filters.yearId
        ? query('SELECT id FROM academic_years ORDER BY is_active DESC, year_name DESC LIMIT 1')
        : Promise.resolve(null),
      !filters.groupId
        ? query(
            isAdmin
              ? `
              SELECT g.id FROM academic_groups g
              LEFT JOIN teacher_assignments ta ON ta.academic_group_id = g.id AND ta.teacher_id = $1
              ORDER BY (ta.id IS NOT NULL) DESC, g.custom_name ASC LIMIT 1
            `
              : `
              SELECT g.id FROM academic_groups g
              JOIN teacher_assignments ta ON ta.academic_group_id = g.id AND ta.teacher_id = $1
              JOIN subjects s ON s.id = ta.subject_id AND COALESCE(s.is_active, TRUE) = TRUE
              WHERE ($2::text IS NULL OR ta.subject_id = $2)
              GROUP BY g.id, g.custom_name
              ORDER BY g.custom_name ASC LIMIT 1
            `,
            isAdmin ? [teacherId] : [teacherId, filters.subjectId || null]
          )
        : Promise.resolve(null),
      !filters.subjectId
        ? query(
            isAdmin
              ? `
              SELECT s.id FROM subjects s
              LEFT JOIN teacher_assignments ta ON ta.subject_id = s.id AND ta.teacher_id = $1
              WHERE COALESCE(s.is_active, TRUE) = TRUE
              ORDER BY (ta.id IS NOT NULL) DESC, s.name ASC LIMIT 1
            `
              : `
              SELECT s.id FROM subjects s
              JOIN teacher_assignments ta ON ta.subject_id = s.id AND ta.teacher_id = $1
              WHERE COALESCE(s.is_active, TRUE) = TRUE
                AND ta.academic_group_id = COALESCE(
                  $2::text,
                  (
                    SELECT g2.id FROM academic_groups g2
                    JOIN teacher_assignments ta2 ON ta2.academic_group_id = g2.id AND ta2.teacher_id = $1
                    JOIN subjects s2 ON s2.id = ta2.subject_id AND COALESCE(s2.is_active, TRUE) = TRUE
                    ORDER BY g2.custom_name ASC LIMIT 1
                  )
                )
              GROUP BY s.id, s.name
              ORDER BY s.name ASC LIMIT 1
            `,
            isAdmin ? [teacherId] : [teacherId, filters.groupId || null]
          )
        : Promise.resolve(null),
    ]);

    const targetYearId = filters.yearId || yRes?.rows[0]?.id;
    let targetTermId = filters.termId;
    if (!targetTermId && targetYearId) {
      const tRes = await query(
        `SELECT id FROM academic_terms
         WHERE academic_year_id = $1
         ORDER BY is_current_session DESC NULLS LAST, start_date ASC
         LIMIT 1`,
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
    const [studentsRes, schemeRes] = await Promise.all([
      query(
        `
          SELECT 
            u.id as student_id, u.first_name, u.last_name, u.email,
            pem.awarded_mark, pem.max_mark, pem.awarded_grade_snapshot,
            COALESCE(pem.is_locked, FALSE) as is_locked,
            pem.updated_at as mark_updated_at
          FROM users u
          JOIN student_group_assignments sga ON sga.student_id = u.id AND sga.is_active = true
          LEFT JOIN physical_exam_marks pem ON pem.student_id = u.id 
            AND pem.academic_group_id = $1 
            AND ($2::text IS NULL OR pem.academic_term_id = $2)
            AND ($3::text IS NULL OR pem.subject_id = $3)
          WHERE sga.academic_group_id = $1 AND u.role = 'STUDENT'
            AND (
              $3::text IS NULL
              OR NOT EXISTS (
                SELECT 1 FROM subject_enrollments se_excl
                WHERE se_excl.student_id = u.id AND se_excl.subject_id = $3
              )
              OR EXISTS (
                SELECT 1 FROM subject_enrollments se_act
                WHERE se_act.student_id = u.id AND se_act.subject_id = $3 AND se_act.status = 'ACTIVE'
              )
            )
          ORDER BY u.first_name ASC, u.last_name ASC
        `,
        [groupId, termId, subjectId]
      ),
      this.getActiveInternalExamScheme(),
    ]);

    const students = studentsRes.rows;
    const studentIds = students.map((st: any) => st.student_id);

    if (studentIds.length === 0) {
      return { students, courseworkRows: [], attendanceRows: [], gradingScheme: schemeRes };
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
            AND ($3::text IS NULL OR a.academic_term_id = $3)
          GROUP BY sub.student_id
        `,
        [studentIds, subjectId, termId]
      ),
      query(
        `
          SELECT
            ar.student_id,
            COUNT(*) FILTER (WHERE ar.status = 'PRESENT')::int as present_days,
            COUNT(*) FILTER (WHERE ar.status = 'LATE')::int as late_days,
            COUNT(*) FILTER (WHERE ar.status = 'ABSENT')::int as absent_days,
            COUNT(*) FILTER (WHERE ar.status = 'EXCUSED')::int as excused_days,
            COUNT(ar.id)::int as total_records
          FROM attendance_records ar
          LEFT JOIN academic_terms at_sel ON at_sel.id = $2
          WHERE ar.student_id = ANY($1)
            AND ($2::text IS NULL OR (at_sel.id IS NOT NULL AND ar.date BETWEEN at_sel.start_date AND at_sel.end_date))
          GROUP BY ar.student_id
        `,
        [studentIds, termId]
      ),
    ]);

    return {
      students,
      courseworkRows: cwRes.rows,
      attendanceRows: attBulkRes.rows,
      gradingScheme: schemeRes,
    };
  }

  async getActiveInternalExamScheme() {
    const schemeRes = await query(
      `SELECT id, code, name, version FROM grading_schemes WHERE code = 'INTERNAL_STANDARD' AND is_active = TRUE LIMIT 1`
    );
    const scheme = schemeRes.rows[0];
    if (!scheme) return null;

    const boundsRes = await query(
      `SELECT grade_label, min_percentage, grade_points, is_passing, descriptor
       FROM grading_scheme_boundaries
       WHERE scheme_id = $1
       ORDER BY min_percentage DESC`,
      [scheme.id]
    );
    return {
      id: scheme.id,
      code: scheme.code,
      name: scheme.name,
      version: Number(scheme.version) || 1,
      boundaries: boundsRes.rows.map((b: any) => ({
        gradeLabel: String(b.grade_label),
        minPercentage: Number(b.min_percentage),
        gradePoints: Number(b.grade_points) || 0,
        isPassing: Boolean(b.is_passing),
        descriptor: b.descriptor || undefined,
      })),
    };
  }

  async findLockedPhysicalMarkStudents(
    academicTermId: string,
    subjectId: string,
    studentIds: string[]
  ): Promise<string[]> {
    if (studentIds.length === 0) return [];
    const res = await query(
      `SELECT student_id FROM physical_exam_marks
       WHERE academic_term_id = $1 AND subject_id = $2 AND student_id = ANY($3::varchar[]) AND is_locked = TRUE`,
      [academicTermId, subjectId, studentIds]
    );
    return res.rows.map((r: any) => r.student_id);
  }

  async listExaminations(filters: {
    academicYearId?: string;
    academicTermId?: string;
    academicGroupId?: string;
  }) {
    let sql = `
      SELECT
        e.id, e.academic_year_id, e.academic_term_id, e.academic_group_id,
        e.title, e.exam_type, e.max_mark, TO_CHAR(e.exam_date, 'YYYY-MM-DD') AS exam_date,
        e.is_locked, e.created_at,
        t.name AS term_name,
        g.custom_name AS group_name
      FROM examinations e
      JOIN academic_terms t ON t.id = e.academic_term_id
      JOIN academic_groups g ON g.id = e.academic_group_id
      WHERE 1=1
    `;
    const params: unknown[] = [];
    if (filters.academicYearId) {
      params.push(filters.academicYearId);
      sql += ` AND e.academic_year_id = $${params.length}`;
    }
    if (filters.academicTermId) {
      params.push(filters.academicTermId);
      sql += ` AND e.academic_term_id = $${params.length}`;
    }
    if (filters.academicGroupId) {
      params.push(filters.academicGroupId);
      sql += ` AND e.academic_group_id = $${params.length}`;
    }
    sql += ` ORDER BY e.created_at ASC;`;
    const res = await query(sql, params);
    return res.rows;
  }

  async createExamination(params: {
    id: string;
    academicYearId: string;
    academicTermId: string;
    academicGroupId: string;
    title: string;
    examType: string;
    maxMark: number;
    examDate: string | null;
    createdBy: string;
  }) {
    const res = await query(
      `INSERT INTO examinations (
         id, academic_year_id, academic_term_id, academic_group_id,
         title, exam_type, max_mark, exam_date, created_by
       ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)
       RETURNING id, academic_year_id, academic_term_id, academic_group_id,
                 title, exam_type, max_mark, TO_CHAR(exam_date, 'YYYY-MM-DD') AS exam_date,
                 is_locked, created_at`,
      [
        params.id,
        params.academicYearId,
        params.academicTermId,
        params.academicGroupId,
        params.title,
        params.examType,
        params.maxMark,
        params.examDate,
        params.createdBy,
      ]
    );
    return res.rows[0];
  }

  async batchUpsertPhysicalMarks(params: {
    academicYearId: string;
    academicTermId: string;
    academicGroupId: string;
    examinationId?: string | null;
    subjectId: string;
    teacherId: string;
    maxMark: number;
    gradingSchemeId: string | null;
    entries: Array<{ id: string; studentId: string; rawMark: number; gradeSnapshot: string }>;
  }) {
    await withTransaction(async (client) => {
      let resolvedExamId = params.examinationId || null;
      if (!resolvedExamId) {
        const defaultExamRes = await client.query(
          `INSERT INTO examinations (
             id, academic_year_id, academic_term_id, academic_group_id,
             title, exam_type, max_mark, created_by
           ) VALUES ($1, $2, $3, $4, 'End-of-Term Examination', 'END_TERM', $5, $6)
           ON CONFLICT (academic_term_id, academic_group_id, title)
           DO UPDATE SET updated_at = examinations.updated_at
           RETURNING id`,
          [
            generateId('exm'),
            params.academicYearId,
            params.academicTermId,
            params.academicGroupId,
            params.maxMark,
            params.teacherId,
          ]
        );
        resolvedExamId = defaultExamRes.rows[0]?.id || null;
      }

      await client.query(
        `
          INSERT INTO physical_exam_marks (
            id, academic_year_id, academic_term_id, academic_group_id, examination_id, subject_id,
            student_id, awarded_mark, max_mark, grading_scheme_id, awarded_grade_snapshot,
            is_locked, recorded_by, created_at, updated_at
          )
          SELECT
            u.id, $1, $2, $3, $4, $5,
            u.student_id, u.raw_mark, $6, $7, u.grade_snapshot,
            FALSE, $8, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP
          FROM unnest($9::varchar[], $10::varchar[], $11::numeric[], $12::varchar[])
            AS u(id, student_id, raw_mark, grade_snapshot)
          ON CONFLICT (examination_id, subject_id, student_id) WHERE examination_id IS NOT NULL
          DO UPDATE SET
            awarded_mark = EXCLUDED.awarded_mark,
            max_mark = EXCLUDED.max_mark,
            grading_scheme_id = COALESCE(EXCLUDED.grading_scheme_id, physical_exam_marks.grading_scheme_id),
            awarded_grade_snapshot = EXCLUDED.awarded_grade_snapshot,
            academic_group_id = EXCLUDED.academic_group_id,
            academic_year_id = EXCLUDED.academic_year_id,
            recorded_by = EXCLUDED.recorded_by,
            updated_at = CURRENT_TIMESTAMP
          WHERE COALESCE(physical_exam_marks.is_locked, FALSE) = FALSE
        `,
        [
          params.academicYearId,
          params.academicTermId,
          params.academicGroupId,
          resolvedExamId,
          params.subjectId,
          params.maxMark,
          params.gradingSchemeId,
          params.teacherId,
          params.entries.map((e) => e.id),
          params.entries.map((e) => e.studentId),
          params.entries.map((e) => e.rawMark),
          params.entries.map((e) => e.gradeSnapshot),
        ]
      );

      await client.query(
        `INSERT INTO audit_logs (id, user_id, action, entity, entity_id, details)
         VALUES ($1, $2, 'PHYSICAL_MARKS_SAVED', 'physical_exam_marks', $3, $4::jsonb)`,
        [
          generateId('aud'),
          params.teacherId,
          `${params.academicTermId}:${params.subjectId}`,
          JSON.stringify({
            academicGroupId: params.academicGroupId,
            subjectId: params.subjectId,
            maxMark: params.maxMark,
            count: params.entries.length,
          }),
        ]
      );
    });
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
          COUNT(ar.id) FILTER (WHERE ar.status = 'LATE')::int AS late_days,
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

  async getDiagnosticPdfContext(teacherId: string) {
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

  async createRemedialAssignmentTransaction(params: {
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
          await client.query(
            `INSERT INTO topics (id, subject_id, name) VALUES ($1, $2, $3)`,
            [resolvedTopicId, params.subjectId, params.topicName.trim()]
          );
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

  async getCambridgeMeta(teacherId: string, isAdmin: boolean) {
    const [groupsRes, subjectsRes, seriesRes, optionsRes, compsRes] = await Promise.all([
      isAdmin
        ? query(`SELECT id, custom_name AS name, cambridge_stage FROM academic_groups ORDER BY custom_name ASC`)
        : query(
            `SELECT DISTINCT g.id, g.custom_name AS name, g.cambridge_stage
             FROM academic_groups g
             JOIN teacher_assignments ta ON ta.academic_group_id = g.id
             WHERE ta.teacher_id = $1
             ORDER BY g.custom_name ASC`,
            [teacherId]
          ),
      isAdmin
        ? query(`SELECT id, name, code, key_stage FROM subjects WHERE is_active = TRUE ORDER BY name ASC`)
        : query(
            `SELECT DISTINCT s.id, s.name, s.code, s.key_stage
             FROM subjects s
             JOIN teacher_assignments ta ON ta.subject_id = s.id
             WHERE ta.teacher_id = $1
             ORDER BY s.name ASC`,
            [teacherId]
          ),
      query(
        `SELECT id, academic_year_id, name, series_code, series_date, status
         FROM examination_series
         ORDER BY series_date DESC`
      ),
      isAdmin
        ? query(
            `SELECT so.id, so.subject_id, so.qualification_type, so.option_code, so.title,
                    so.assessment_route, so.max_grade_cap, so.pum_eligible,
                    gs.code AS scheme_code, gs.version AS scheme_version,
                    s.name AS subject_name, s.code AS subject_code
             FROM syllabus_options so
             JOIN grading_schemes gs ON gs.id = so.grading_scheme_id
             JOIN subjects s ON s.id = so.subject_id
             WHERE so.is_active = TRUE
             ORDER BY s.name ASC, so.qualification_type ASC, so.option_code ASC`
          )
        : query(
            `SELECT DISTINCT so.id, so.subject_id, so.qualification_type, so.option_code, so.title,
                    so.assessment_route, so.max_grade_cap, so.pum_eligible,
                    gs.code AS scheme_code, gs.version AS scheme_version,
                    s.name AS subject_name, s.code AS subject_code
             FROM syllabus_options so
             JOIN grading_schemes gs ON gs.id = so.grading_scheme_id
             JOIN subjects s ON s.id = so.subject_id
             JOIN teacher_assignments ta ON ta.subject_id = so.subject_id
             WHERE ta.teacher_id = $1 AND so.is_active = TRUE
             ORDER BY s.name ASC, so.qualification_type ASC, so.option_code ASC`,
            [teacherId]
          ),
      query(
        `SELECT id, syllabus_option_id, component_code, title, max_raw_mark,
                weight_factor, weighted_max_mark, component_type, is_optional,
                is_staged_as_component, sort_order
         FROM assessment_components
         ORDER BY sort_order ASC, component_code ASC`
      ),
    ]);

    const compsByOption = new Map<string, any[]>();
    for (const c of compsRes.rows) {
      const arr = compsByOption.get(c.syllabus_option_id) || [];
      arr.push({
        id: c.id,
        componentCode: c.component_code,
        title: c.title,
        maxRawMark: Number(c.max_raw_mark),
        weightFactor: Number(c.weight_factor),
        weightedMaxMark: Number(c.weighted_max_mark),
        componentType: c.component_type,
        isOptional: Boolean(c.is_optional),
        isStagedAsComponent: Boolean(c.is_staged_as_component),
      });
      compsByOption.set(c.syllabus_option_id, arr);
    }

    return {
      groups: groupsRes.rows,
      subjects: subjectsRes.rows,
      series: seriesRes.rows,
      options: optionsRes.rows.map((o: any) => ({
        id: o.id,
        subjectId: o.subject_id,
        subjectName: o.subject_name,
        subjectCode: o.subject_code,
        qualificationType: o.qualification_type,
        optionCode: o.option_code,
        title: o.title,
        assessmentRoute: o.assessment_route,
        maxGradeCap: o.max_grade_cap || null,
        pumEligible: Boolean(o.pum_eligible),
        schemeCode: o.scheme_code,
        schemeVersion: Number(o.scheme_version) || 1,
        components: compsByOption.get(o.id) || [],
      })),
    };
  }

  async findCambridgeOptionAndSeries(seriesId: string, optionId: string) {
    const [serRes, optRes, compsRes] = await Promise.all([
      query(
        `SELECT id, name, series_code, series_date, status FROM examination_series WHERE id = $1 LIMIT 1`,
        [seriesId]
      ),
      query(
        `SELECT so.*, gs.code AS scheme_code, gs.version AS scheme_version,
                s.name AS subject_name, s.code AS subject_code
         FROM syllabus_options so
         JOIN grading_schemes gs ON gs.id = so.grading_scheme_id
         JOIN subjects s ON s.id = so.subject_id
         WHERE so.id = $1 LIMIT 1`,
        [optionId]
      ),
      query(
        `SELECT id, component_code, title, max_raw_mark, weight_factor, weighted_max_mark, is_optional
         FROM assessment_components
         WHERE syllabus_option_id = $1
         ORDER BY sort_order ASC, component_code ASC`,
        [optionId]
      ),
    ]);
    return {
      series: serRes.rows[0] || null,
      option: optRes.rows[0] || null,
      components: compsRes.rows,
    };
  }

  async fetchCambridgeRosterAndThresholds(
    seriesId: string,
    optionId: string,
    groupId: string,
    subjectId: string
  ) {
    const [studentsRes, entriesRes, compMarksRes, threshRes, asFallbackRes] = await Promise.all([
      query(
        `SELECT u.id AS student_id, u.first_name, u.last_name, u.email
         FROM student_group_assignments sga
         JOIN users u ON u.id = sga.student_id AND u.is_active = TRUE
         WHERE sga.academic_group_id = $1 AND sga.is_active = TRUE
           AND (
             NOT EXISTS (
               SELECT 1 FROM subject_enrollments se_excl
               WHERE se_excl.student_id = u.id AND se_excl.subject_id = $2
             )
             OR EXISTS (
               SELECT 1 FROM subject_enrollments se_act
               WHERE se_act.student_id = u.id AND se_act.subject_id = $2 AND se_act.status = 'ACTIVE'
             )
           )
         ORDER BY u.first_name ASC, u.last_name ASC`,
        [groupId, subjectId]
      ),
      query(
        `SELECT see.id AS entry_id, see.student_id, see.entry_status, see.carried_forward_entry_id,
                cf_es.series_date AS carry_forward_series_date,
                sqr.id AS result_id, sqr.total_weighted_mark, sqr.awarded_grade, sqr.pum_score,
                sqr.is_ungraded, sqr.fallback_as_awarded, sqr.status AS result_status
         FROM student_exam_entries see
         LEFT JOIN student_qualification_results sqr ON sqr.student_exam_entry_id = see.id
         LEFT JOIN student_exam_entries cf_see ON cf_see.id = see.carried_forward_entry_id
         LEFT JOIN examination_series cf_es ON cf_es.id = cf_see.examination_series_id
         WHERE see.examination_series_id = $1 AND see.syllabus_option_id = $2`,
        [seriesId, optionId]
      ),
      query(
        `SELECT scr.student_exam_entry_id, scr.component_id, scr.raw_mark, scr.weighted_mark, scr.is_absent, scr.is_locked
         FROM student_component_results scr
         JOIN student_exam_entries see ON see.id = scr.student_exam_entry_id
         WHERE see.examination_series_id = $1 AND see.syllabus_option_id = $2`,
        [seriesId, optionId]
      ),
      query(
        `SELECT gt.grade_label, gt.min_mark, gt.pum_min, gt.pum_max, gt.threshold_version
         FROM grade_thresholds gt
         WHERE gt.examination_series_id = $1
           AND gt.syllabus_option_id = $2
           AND gt.scope_key = 'OVERALL'
           AND gt.threshold_version = (
             SELECT MAX(gt2.threshold_version)
             FROM grade_thresholds gt2
             WHERE gt2.examination_series_id = $1
               AND gt2.syllabus_option_id = $2
               AND gt2.scope_key = 'OVERALL'
           )
         ORDER BY gt.min_mark DESC`,
        [seriesId, optionId]
      ),
      query(
        `SELECT gt.grade_label, gt.min_mark, gt.pum_min, gt.pum_max
         FROM grade_thresholds gt
         JOIN syllabus_options so ON so.id = gt.syllabus_option_id
         WHERE gt.examination_series_id = $1
           AND so.subject_id = $2
           AND so.qualification_type = 'AS_LEVEL'
           AND gt.scope_key = 'OVERALL'
           AND gt.threshold_version = (
             SELECT MAX(gt2.threshold_version)
             FROM grade_thresholds gt2
             WHERE gt2.examination_series_id = gt.examination_series_id
               AND gt2.syllabus_option_id = gt.syllabus_option_id
               AND gt2.scope_key = 'OVERALL'
           )
         ORDER BY gt.min_mark DESC`,
        [seriesId, subjectId]
      ),
    ]);

    return {
      students: studentsRes.rows,
      entries: entriesRes.rows,
      componentMarks: compMarksRes.rows,
      overallThresholds: threshRes.rows.map((r: any) => ({
        gradeLabel: r.grade_label,
        minMark: Number(r.min_mark),
        pumMin: r.pum_min !== null ? Number(r.pum_min) : null,
        pumMax: r.pum_max !== null ? Number(r.pum_max) : null,
        thresholdVersion: Number(r.threshold_version) || 1,
      })),
      asFallbackThresholds: asFallbackRes.rows.map((r: any) => ({
        gradeLabel: r.grade_label,
        minMark: Number(r.min_mark),
        pumMin: r.pum_min !== null ? Number(r.pum_min) : null,
        pumMax: r.pum_max !== null ? Number(r.pum_max) : null,
      })),
    };
  }

  async findCarryForwardDate(entryId: string) {
    const res = await query(
      `SELECT es.series_date, see.student_id
       FROM student_exam_entries see
       JOIN examination_series es ON es.id = see.examination_series_id
       WHERE see.id = $1 LIMIT 1`,
      [entryId]
    );
    return res.rows[0] || null;
  }

  async saveCambridgeComponentMarksTransaction(params: {
    teacherId: string;
    seriesId: string;
    optionId: string;
    groupId: string;
    thresholdVersionUsed: number | null;
    schemeVersionUsed: number;
    componentMetaMap: Map<string, { maxRawMark: number; weightFactor: number }>;
    entries: Array<{
      studentId: string;
      carriedForwardEntryId?: string | null;
      components: Array<{ componentId: string; rawMark: number | null; isAbsent: boolean }>;
      evaluatedSummary?: {
        totalWeightedMark: number | null;
        awardedGrade: string;
        pumScore: number | null;
        isUngraded: boolean;
        fallbackAsAwarded: boolean;
      };
    }>;
  }) {
    return withTransaction(async (client) => {
      for (const entryItem of params.entries) {
        const entryRes = await client.query(
          `INSERT INTO student_exam_entries (
             id, student_id, academic_group_id, examination_series_id, syllabus_option_id,
             carried_forward_entry_id, entry_status
           ) VALUES ($1, $2, $3, $4, $5, $6, 'REGISTERED')
           ON CONFLICT (student_id, examination_series_id, syllabus_option_id) DO UPDATE SET
             academic_group_id = COALESCE(EXCLUDED.academic_group_id, student_exam_entries.academic_group_id),
             carried_forward_entry_id = COALESCE(EXCLUDED.carried_forward_entry_id, student_exam_entries.carried_forward_entry_id)
           RETURNING id`,
          [
            generateId('see'),
            entryItem.studentId,
            params.groupId,
            params.seriesId,
            params.optionId,
            entryItem.carriedForwardEntryId || null,
          ]
        );
        const entryId = entryRes.rows[0].id;

        const qualLockRes = await client.query(
          `SELECT status FROM student_qualification_results WHERE student_exam_entry_id = $1 LIMIT 1`,
          [entryId]
        );
        if (qualLockRes.rows[0]?.status === 'RELEASED') {
          throw new Error(`LOCKED_RESULT:${entryItem.studentId}`);
        }

        const compIds: string[] = [];
        const rowIds: string[] = [];
        const rawMarks: Array<number | null> = [];
        const maxRawSnapshots: number[] = [];
        const weightedMarks: Array<number | null> = [];
        const weightFactorSnapshots: number[] = [];
        const absentFlags: boolean[] = [];

        for (const comp of entryItem.components) {
          const cMeta = params.componentMetaMap.get(comp.componentId);
          if (!cMeta) continue;
          const weightedMark =
            comp.isAbsent || comp.rawMark === null
              ? null
              : Math.round(comp.rawMark * cMeta.weightFactor * 100) / 100;

          rowIds.push(generateId('scr'));
          compIds.push(comp.componentId);
          rawMarks.push(comp.isAbsent ? null : comp.rawMark);
          maxRawSnapshots.push(cMeta.maxRawMark);
          weightedMarks.push(weightedMark);
          weightFactorSnapshots.push(cMeta.weightFactor);
          absentFlags.push(comp.isAbsent);
        }

        if (compIds.length > 0) {
          await client.query(
            `INSERT INTO student_component_results (
               id, student_exam_entry_id, component_id, raw_mark,
               max_raw_mark_snapshot, weighted_mark, weight_factor_snapshot,
               is_absent, recorded_by, is_locked, updated_at
             )
             SELECT
               u.id, $1, u.component_id, u.raw_mark,
               u.max_raw_mark_snapshot, u.weighted_mark, u.weight_factor_snapshot,
               u.is_absent, $2, FALSE, CURRENT_TIMESTAMP
             FROM UNNEST(
               $3::varchar[],
               $4::varchar[],
               $5::numeric[],
               $6::numeric[],
               $7::numeric[],
               $8::numeric[],
               $9::boolean[]
             ) AS u(
               id, component_id, raw_mark,
               max_raw_mark_snapshot, weighted_mark, weight_factor_snapshot,
               is_absent
             )
             ON CONFLICT (student_exam_entry_id, component_id) DO UPDATE SET
               raw_mark = EXCLUDED.raw_mark,
               max_raw_mark_snapshot = EXCLUDED.max_raw_mark_snapshot,
               weighted_mark = EXCLUDED.weighted_mark,
               weight_factor_snapshot = EXCLUDED.weight_factor_snapshot,
               is_absent = EXCLUDED.is_absent,
               recorded_by = EXCLUDED.recorded_by,
               updated_at = CURRENT_TIMESTAMP
             WHERE student_component_results.is_locked = FALSE`,
            [
              entryId,
              params.teacherId,
              rowIds,
              compIds,
              rawMarks,
              maxRawSnapshots,
              weightedMarks,
              weightFactorSnapshots,
              absentFlags,
            ]
          );
        }
      }

      await client.query(
        `INSERT INTO audit_logs (id, user_id, action, entity, entity_id, details)
         VALUES ($1, $2, 'CAMBRIDGE_COMPONENT_MARKS_SAVED', 'examination_series', $3, $4::jsonb)`,
        [
          generateId('aud'),
          params.teacherId,
          `${params.seriesId}:${params.optionId}`,
          JSON.stringify({
            academicGroupId: params.groupId,
            entriesCount: params.entries.length,
          }),
        ]
      );
    });
  }

  async upsertDraftQualificationResult(params: {
    entryId: string;
    totalWeightedMark: number | null;
    awardedGrade: string;
    pumScore: number | null;
    isUngraded: boolean;
    fallbackAsAwarded: boolean;
    thresholdVersionUsed: number | null;
    gradingSchemeVersionUsed: number;
  }) {
    await query(
      `INSERT INTO student_qualification_results (
         id, student_exam_entry_id, total_weighted_mark, awarded_grade, pum_score,
         is_ungraded, fallback_as_awarded, threshold_version_used, grading_scheme_version_used,
         status, updated_at
       ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, 'DRAFT', CURRENT_TIMESTAMP)
       ON CONFLICT (student_exam_entry_id) DO UPDATE SET
         total_weighted_mark = EXCLUDED.total_weighted_mark,
         awarded_grade = EXCLUDED.awarded_grade,
         pum_score = EXCLUDED.pum_score,
         is_ungraded = EXCLUDED.is_ungraded,
         fallback_as_awarded = EXCLUDED.fallback_as_awarded,
         threshold_version_used = EXCLUDED.threshold_version_used,
         grading_scheme_version_used = EXCLUDED.grading_scheme_version_used,
         updated_at = CURRENT_TIMESTAMP
       WHERE student_qualification_results.status <> 'RELEASED'`,
      [
        generateId('sqr'),
        params.entryId,
        params.totalWeightedMark,
        params.awardedGrade,
        params.pumScore,
        params.isUngraded,
        params.fallbackAsAwarded,
        params.thresholdVersionUsed,
        params.gradingSchemeVersionUsed,
      ]
    );
  }
}

export const teacherMarksRepository = new TeacherMarksRepository();
