import { query } from '../../db';

export class StudentAnalyticsRepository {
  async fetchDashboardOverviewData(studentId: string) {
    const [userRes, attRes, subjRes, asgRes, perfRes] = await Promise.all([
      query(
        `
          SELECT 
            u.id, u.first_name, u.last_name, u.email,
            ag.id as group_id, ag.custom_name as group_name, ag.class_code,
            al.custom_name as level_name
          FROM users u
          LEFT JOIN student_group_assignments sga ON sga.student_id = u.id AND sga.is_active = true
          LEFT JOIN academic_groups ag ON ag.id = sga.academic_group_id
          LEFT JOIN academic_levels al ON al.id = ag.academic_level_id
          WHERE u.id = $1
          LIMIT 1
        `,
        [studentId]
      ),
      query(
        `
          SELECT 
            count(*)::int as total_records,
            count(CASE WHEN status = 'PRESENT' THEN 1 END)::int as present_count
          FROM attendance_records
          WHERE student_id = $1
        `,
        [studentId]
      ),
      query(
        `
          SELECT 
            s.id, s.name, s.code, s.description, s.cover_image_url,
            COALESCE(STRING_AGG(DISTINCT CASE WHEN u.id IS NOT NULL THEN CONCAT(u.first_name, ' ', u.last_name) END, ', '), 'Unassigned') as teacher_name,
            (SELECT count(*)::int FROM topics t WHERE t.subject_id = s.id) as topics_count
          FROM subjects s
          INNER JOIN (
            SELECT se.subject_id, NULL::varchar as group_id
            FROM subject_enrollments se
            WHERE se.student_id = $1 AND se.status = 'ACTIVE'
            UNION
            SELECT ta.subject_id, sga.academic_group_id as group_id
            FROM student_group_assignments sga
            JOIN teacher_assignments ta ON ta.academic_group_id = sga.academic_group_id
            LEFT JOIN subject_enrollments se ON se.student_id = $1 AND se.subject_id = ta.subject_id
            WHERE sga.student_id = $1 AND sga.is_active = true
              AND (se.status IS NULL OR se.status = 'ACTIVE')
          ) enr ON enr.subject_id = s.id
          LEFT JOIN teacher_assignments ta ON ta.subject_id = s.id AND (ta.academic_group_id = enr.group_id OR enr.group_id IS NULL)
          LEFT JOIN users u ON u.id = ta.teacher_id
          GROUP BY s.id, s.name, s.code, s.description, s.cover_image_url
          ORDER BY s.name ASC
        `,
        [studentId]
      ),
      query(
        `
          SELECT 
            a.id, a.title, a.assignment_type, a.deadline, a.max_mark,
            s.name as subject_name, t.name as topic_name,
            sub.id as submission_id, sub.status as submission_status
          FROM assignments a
          JOIN subjects s ON s.id = a.subject_id
          INNER JOIN (
            SELECT se.subject_id FROM subject_enrollments se WHERE se.student_id = $1
            UNION
            SELECT ta.subject_id
            FROM student_group_assignments sga
            JOIN teacher_assignments ta ON ta.academic_group_id = sga.academic_group_id
            WHERE sga.student_id = $1 AND sga.is_active = true
          ) enr ON enr.subject_id = a.subject_id
          LEFT JOIN topics t ON t.id = a.topic_id
          LEFT JOIN submissions sub ON sub.assignment_id = a.id AND sub.student_id = $1
          WHERE a.is_published = true AND (sub.status IS NULL OR sub.status != 'GRADED')
          ORDER BY a.deadline ASC
          LIMIT 6
        `,
        [studentId]
      ),
      query(
        `
          WITH topic_evidence AS (
            -- Per-question topic percentages for MCQ submissions (US-053)
            SELECT
              COALESCE(mq.topic_id, a.topic_id) AS topic_id,
              a.subject_id,
              sub.id AS submission_id,
              ROUND(
                (SUM(CASE WHEN msa.is_correct THEN COALESCE(mq.allocated_marks, 1) ELSE 0 END)
                / NULLIF(SUM(COALESCE(mq.allocated_marks, 1)), 0)) * 100,
                2
              ) AS topic_pct
            FROM submissions sub
            JOIN assignments a ON a.id = sub.assignment_id
            JOIN mcq_submission_answers msa ON msa.submission_id = sub.id
            JOIN mcq_questions mq ON mq.id = msa.question_id
            WHERE sub.student_id = $1 AND sub.status = 'GRADED' AND a.assignment_type = 'MCQ'
            GROUP BY COALESCE(mq.topic_id, a.topic_id), a.subject_id, sub.id

            UNION ALL

            -- Essay/File submissions & legacy MCQ submissions without answer rows
            SELECT
              a.topic_id,
              a.subject_id,
              sub.id AS submission_id,
              sub.final_percentage AS topic_pct
            FROM submissions sub
            JOIN assignments a ON a.id = sub.assignment_id
            WHERE sub.student_id = $1
              AND sub.status = 'GRADED'
              AND (
                a.assignment_type <> 'MCQ'
                OR NOT EXISTS (
                  SELECT 1 FROM mcq_submission_answers msa WHERE msa.submission_id = sub.id
                )
              )
          )
          SELECT
            t.id AS topic_id, t.name AS topic_name, s.name AS subject_name,
            ROUND(AVG(te.topic_pct))::int AS avg_percentage
          FROM topic_evidence te
          JOIN topics t ON t.id = te.topic_id
          JOIN subjects s ON s.id = te.subject_id
          GROUP BY t.id, t.name, s.name
          ORDER BY avg_percentage ASC
        `,
        [studentId]
      ),
    ]);

    return {
      user: userRes.rows[0] || null,
      attendance: attRes.rows[0] || null,
      subjects: subjRes.rows,
      upcomingAssignments: asgRes.rows,
      topicPerformance: perfRes.rows,
    };
  }

  async findEnrolledSubjects(studentId: string) {
    const subjRes = await query(
      `
        SELECT 
          s.id, s.name, s.code, s.description, s.cover_image_url,
          COALESCE(STRING_AGG(DISTINCT CASE WHEN u.id IS NOT NULL THEN CONCAT(u.first_name, ' ', u.last_name) END, ', '), 'Unassigned') as teacher_name,
          COALESCE(STRING_AGG(DISTINCT u.email, ', '), '') as teacher_email,
          (SELECT count(*)::int FROM topics t WHERE t.subject_id = s.id) as topics_count
        FROM subjects s
        INNER JOIN (
          SELECT se.subject_id, NULL::varchar as group_id
          FROM subject_enrollments se
          WHERE se.student_id = $1 AND se.status = 'ACTIVE'
          UNION
          SELECT ta.subject_id, sga.academic_group_id as group_id
          FROM student_group_assignments sga
          JOIN teacher_assignments ta ON ta.academic_group_id = sga.academic_group_id
          LEFT JOIN subject_enrollments se ON se.student_id = $1 AND se.subject_id = ta.subject_id
          WHERE sga.student_id = $1 AND sga.is_active = true
            AND (se.status IS NULL OR se.status = 'ACTIVE')
        ) enr ON enr.subject_id = s.id
        LEFT JOIN teacher_assignments ta ON ta.subject_id = s.id AND (ta.academic_group_id = enr.group_id OR enr.group_id IS NULL)
        LEFT JOIN users u ON u.id = ta.teacher_id
        GROUP BY s.id, s.name, s.code, s.description, s.cover_image_url
        ORDER BY s.name ASC
      `,
      [studentId]
    );
    return subjRes.rows;
  }

  async fetchAttendanceData(studentId: string, year: number, month: number, termId?: string) {
    const termsRes = await query(
      `
        SELECT at.id, at.name, at.start_date, at.end_date, at.is_current_session
        FROM academic_terms at
        WHERE at.academic_group_id IN (
          SELECT sga.academic_group_id FROM student_group_assignments sga WHERE sga.student_id = $1 AND sga.is_active = true
        ) OR at.academic_group_id IS NULL
        ORDER BY at.is_current_session DESC, at.start_date DESC
      `,
      [studentId]
    );
    const terms = termsRes.rows;
    const selectedTerm =
      termId === 'ALL'
        ? null
        : terms.find((t: any) => t.id === termId) ||
          terms.find((t: any) => t.is_current_session) ||
          null;

    const [records, summaryRes, studentBadgeRes] = await Promise.all([
      query(
        `
          SELECT date, status, COALESCE(remarks, '') as notes,
                 EXTRACT(DAY FROM date)::int as day_number
          FROM attendance_records
          WHERE student_id = $1 
            AND EXTRACT(YEAR FROM date) = $2 
            AND EXTRACT(MONTH FROM date) = $3
          ORDER BY date ASC
        `,
        [studentId, year, month]
      ),
      query(
        `
          SELECT 
            COUNT(*) FILTER (WHERE status = 'PRESENT')::int as present_count,
            COUNT(*) FILTER (WHERE status = 'EXCUSED')::int as excused_count,
            COUNT(*) FILTER (WHERE status = 'UNEXCUSED' OR status = 'ABSENT')::int as unexcused_count,
            COUNT(*) FILTER (WHERE status = 'ABSENT')::int as absent_count,
            COUNT(*)::int as total_records
          FROM attendance_records
          WHERE student_id = $1
            AND ($2::date IS NULL OR date >= $2::date)
            AND ($3::date IS NULL OR date <= $3::date)
        `,
        [studentId, selectedTerm?.start_date || null, selectedTerm?.end_date || null]
      ),
      query(
        `
          SELECT 
            u.id, u.first_name, u.last_name, u.email,
            COALESCE(m.rfid_card_uid, 'QR-2026-ST-' || UPPER(SUBSTRING(u.id, 5, 8))) as rfid_card_uid,
            COALESCE(ag.custom_name, 'Cambridge Secondary') as class_name,
            COALESCE(al.custom_name, 'Cambridge International') as level_name
          FROM users u
          LEFT JOIN attendance_student_mappings m ON m.student_id = u.id AND m.is_active = true
          LEFT JOIN student_group_assignments sga ON sga.student_id = u.id AND sga.is_active = true
          LEFT JOIN academic_groups ag ON ag.id = sga.academic_group_id
          LEFT JOIN academic_levels al ON al.id = ag.academic_level_id
          WHERE u.id = $1
          LIMIT 1
        `,
        [studentId]
      ),
    ]);

    return {
      records: records.rows,
      summary: summaryRes.rows[0] || null,
      studentBadge: studentBadgeRes.rows[0] || null,
      terms,
      selectedTermId: selectedTerm ? selectedTerm.id : 'ALL',
    };
  }

  async fetchStudentProfileAndTerms(studentId: string) {
    const studentRes = await query(
      `
        SELECT u.id, u.first_name, u.last_name, u.email,
               COALESCE(ag.id, '') as group_id,
               COALESCE(ag.custom_name, 'Year 12-A (AL)') as class_name,
               COALESCE(ag.cambridge_stage, 'ADVANCED') as cambridge_stage,
               COALESCE(al.custom_name, 'Cambridge Advanced / Sixth Form') as level_name
        FROM users u
        LEFT JOIN student_group_assignments sga ON sga.student_id = u.id AND sga.is_active = true
        LEFT JOIN academic_groups ag ON ag.id = sga.academic_group_id
        LEFT JOIN academic_levels al ON al.id = ag.academic_level_id
        WHERE u.id = $1
        LIMIT 1
      `,
      [studentId]
    );
    const stUser = studentRes.rows[0] || null;

    const termsRes = await query(
      `
        SELECT id, name, cycle_code, start_date, end_date, is_current_session, status
        FROM academic_terms
        WHERE academic_group_id = $1 OR academic_group_id IS NULL
        ORDER BY start_date ASC
      `,
      [stUser?.group_id || null]
    );

    return { stUser, terms: termsRes.rows };
  }

  async findSavedTermReport(studentId: string, termId: string) {
    const savedReportRes = await query(
      `
        SELECT id, report_data_json, pdf_file_url, status, generated_at, released_at
        FROM term_reports
        WHERE student_id = $1 AND academic_term_id = $2
        LIMIT 1
      `,
      [studentId, termId]
    );
    return savedReportRes.rows[0] || null;
  }

  async fetchDynamicReportInputs(
    studentId: string,
    groupId: string | null,
    termId: string | null = null
  ) {
    const [enrolledSubjRes, courseworkRes, physicalRes, attRes, instRes] = await Promise.all([
      query(
        `
          SELECT DISTINCT s.id, s.name, s.code, COALESCE(s.credit_hours, 4) as credit_hours,
                 COALESCE(CONCAT(tu.first_name, ' ', tu.last_name), 'Faculty Specialist') as teacher_name
          FROM subjects s
          JOIN subject_enrollments se ON se.subject_id = s.id AND se.student_id = $1 AND se.status = 'ACTIVE'
          LEFT JOIN teacher_assignments ta ON ta.subject_id = s.id AND (ta.academic_group_id = $2 OR $2 IS NULL)
          LEFT JOIN users tu ON tu.id = ta.teacher_id
          ORDER BY s.name ASC
        `,
        [studentId, groupId]
      ),
      query(
        `
          SELECT a.subject_id,
                 ROUND(AVG(sub.final_percentage))::int as avg_percentage,
                 COUNT(sub.id)::int as assessments_count
          FROM submissions sub
          JOIN assignments a ON a.id = sub.assignment_id
          WHERE sub.student_id = $1
            AND sub.status = 'GRADED'
            AND ($2::varchar IS NULL OR a.academic_term_id = $2)
          GROUP BY a.subject_id
        `,
        [studentId, termId]
      ),
      query(
        `
          SELECT pem.subject_id, pem.percentage::numeric as exam_percentage
          FROM physical_exam_marks pem
          WHERE pem.student_id = $1
            AND ($2::varchar IS NULL OR pem.academic_term_id = $2)
        `,
        [studentId, termId]
      ),
      query(
        `
          SELECT 
            COUNT(*) FILTER (WHERE status = 'PRESENT')::int as present_count,
            COUNT(*) FILTER (WHERE status = 'ABSENT')::int as absent_count,
            COUNT(*) FILTER (WHERE status = 'EXCUSED')::int as excused_count,
            COUNT(*)::int as total_records
          FROM attendance_records
          WHERE student_id = $1
        `,
        [studentId]
      ),
      query(
        `
          SELECT name, address, telephone, email, signatory_name, signatory_title, active_academic_year_id
          FROM institute_settings
          LIMIT 1
        `
      ),
    ]);

    return {
      enrolledSubjects: enrolledSubjRes.rows,
      coursework: courseworkRes.rows,
      physicalExams: physicalRes.rows,
      attendance: attRes.rows[0] || null,
      institute: instRes.rows[0] || null,
    };
  }

  async upsertTermReportRow(params: {
    id: string;
    studentId: string;
    academicYearId: string;
    academicTermId: string;
    academicGroupId: string;
    reportDataJson: Record<string, any>;
    status: 'GENERATED' | 'RELEASED';
  }) {
    const res = await query(
      `
        INSERT INTO term_reports (
          id, student_id, academic_year_id, academic_term_id, academic_group_id,
          report_data_json, status, generated_at, released_at
        )
        VALUES (
          $1, $2, $3, $4, $5, $6::jsonb, $7, CURRENT_TIMESTAMP,
          CASE WHEN $7 = 'RELEASED' THEN CURRENT_TIMESTAMP ELSE NULL END
        )
        ON CONFLICT (student_id, academic_term_id)
        DO UPDATE SET
          report_data_json = EXCLUDED.report_data_json,
          status = EXCLUDED.status,
          generated_at = CURRENT_TIMESTAMP,
          released_at = CASE WHEN EXCLUDED.status = 'RELEASED' THEN COALESCE(term_reports.released_at, CURRENT_TIMESTAMP) ELSE term_reports.released_at END
        RETURNING id, status, released_at
      `,
      [
        params.id,
        params.studentId,
        params.academicYearId,
        params.academicTermId,
        params.academicGroupId,
        JSON.stringify(params.reportDataJson),
        params.status,
      ]
    );
    return res.rows[0];
  }

  async findStudentsForTermRelease(academicGroupId?: string) {
    const res = await query(
      `
        SELECT sga.student_id, sga.academic_group_id, COALESCE(ay.id, 'ay_2026') as academic_year_id
        FROM student_group_assignments sga
        LEFT JOIN academic_years ay ON ay.is_active = true
        WHERE sga.is_active = true
          AND ($1::varchar IS NULL OR sga.academic_group_id = $1)
      `,
      [academicGroupId || null]
    );
    return res.rows;
  }

  async fetchPerformanceData(studentId: string) {
    const [topicsRes, termsRes, subjRes, allGradedSubsRes, allPhysicalMarksRes] =
      await Promise.all([
        query(
          `
            WITH topic_evidence AS (
              SELECT
                COALESCE(mq.topic_id, a.topic_id) AS topic_id,
                a.subject_id,
                sub.id AS submission_id,
                ROUND(
                  (SUM(CASE WHEN msa.is_correct THEN COALESCE(mq.allocated_marks, 1) ELSE 0 END)
                  / NULLIF(SUM(COALESCE(mq.allocated_marks, 1)), 0)) * 100,
                  2
                ) AS topic_pct
              FROM submissions sub
              JOIN assignments a ON a.id = sub.assignment_id
              JOIN mcq_submission_answers msa ON msa.submission_id = sub.id
              JOIN mcq_questions mq ON mq.id = msa.question_id
              WHERE sub.student_id = $1 AND sub.status = 'GRADED' AND a.assignment_type = 'MCQ'
              GROUP BY COALESCE(mq.topic_id, a.topic_id), a.subject_id, sub.id

              UNION ALL

              SELECT
                a.topic_id,
                a.subject_id,
                sub.id AS submission_id,
                sub.final_percentage AS topic_pct
              FROM submissions sub
              JOIN assignments a ON a.id = sub.assignment_id
              WHERE sub.student_id = $1
                AND sub.status = 'GRADED'
                AND (
                  a.assignment_type <> 'MCQ'
                  OR NOT EXISTS (
                    SELECT 1 FROM mcq_submission_answers msa WHERE msa.submission_id = sub.id
                  )
                )
            )
            SELECT
              t.id AS topic_id, t.name AS topic_name, s.name AS subject_name,
              ROUND(AVG(te.topic_pct))::int AS percentage,
              COUNT(DISTINCT te.submission_id)::int AS assessments_count
            FROM topic_evidence te
            JOIN topics t ON t.id = te.topic_id
            JOIN subjects s ON s.id = te.subject_id
            GROUP BY t.id, t.name, s.name
            ORDER BY percentage ASC
          `,
          [studentId]
        ),
        query(
          `
            SELECT t.id, t.name, t.start_date, t.end_date, t.status, t.is_current_session,
                   EXTRACT(YEAR FROM t.start_date)::int as year
            FROM academic_terms t
            WHERE t.academic_group_id IN (
              SELECT sga.academic_group_id
              FROM student_group_assignments sga
              WHERE sga.student_id = $1 AND sga.is_active = true
            )
            ORDER BY t.start_date ASC
          `,
          [studentId]
        ),
        query(
          `
            SELECT DISTINCT s.id, s.name, s.code
            FROM subjects s
            INNER JOIN (
              SELECT se.subject_id FROM subject_enrollments se WHERE se.student_id = $1
              UNION
              SELECT ta.subject_id
              FROM student_group_assignments sga
              JOIN teacher_assignments ta ON ta.academic_group_id = sga.academic_group_id
              WHERE sga.student_id = $1 AND sga.is_active = true
            ) enr ON enr.subject_id = s.id
            ORDER BY s.name ASC
          `,
          [studentId]
        ),
        query(
          `
            SELECT a.subject_id, a.academic_term_id, a.created_at, sub.final_percentage
            FROM assignments a
            JOIN submissions sub ON sub.assignment_id = a.id
            WHERE sub.student_id = $1 AND sub.status = 'GRADED'
          `,
          [studentId]
        ),
        query(
          `
            SELECT subject_id, academic_term_id, awarded_mark, max_mark
            FROM physical_exam_marks
            WHERE student_id = $1
          `,
          [studentId]
        ),
      ]);

    return {
      topics: topicsRes.rows,
      terms: termsRes.rows,
      subjects: subjRes.rows,
      gradedSubmissions: allGradedSubsRes.rows,
      physicalMarks: allPhysicalMarksRes.rows,
    };
  }
}

export const studentAnalyticsRepository = new StudentAnalyticsRepository();
