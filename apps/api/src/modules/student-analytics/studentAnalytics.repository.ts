import { query, withTransaction } from '../../db';

export class StudentAnalyticsRepository {
  async findStudentAcademicYears(studentId: string) {
    const res = await query(
      `
        SELECT
          sga.academic_year_id,
          COALESCE(ay.year_name, 'Academic Year') AS year_name,
          ay.start_date,
          ay.end_date,
          COALESCE(ay.is_active, FALSE) AS year_is_active,
          sga.academic_group_id,
          ag.custom_name AS class_name,
          al.custom_name AS level_name,
          sga.status AS enrollment_status,
          sga.is_active AS enrollment_is_active,
          sga.enrolled_at,
          sga.left_at
        FROM student_group_assignments sga
        LEFT JOIN academic_years ay ON ay.id = sga.academic_year_id
        LEFT JOIN academic_groups ag ON ag.id = sga.academic_group_id
        LEFT JOIN academic_levels al ON al.id = ag.academic_level_id
        WHERE sga.student_id = $1
        ORDER BY sga.is_active DESC, COALESCE(ay.start_date, sga.enrolled_at) DESC, sga.enrolled_at DESC
      `,
      [studentId]
    );
    return res.rows;
  }

  async fetchDashboardOverviewData(studentId: string, academicYearId?: string) {
    const sgaFilter = academicYearId
      ? 'sga.student_id = $1 AND sga.academic_year_id = $2'
      : 'sga.student_id = $1 AND sga.is_active = true';
    const sgaStuFilter = academicYearId
      ? 'sga_stu.student_id = $1 AND sga_stu.academic_year_id = $2'
      : 'sga_stu.student_id = $1 AND sga_stu.is_active = true';
    const seFilter = academicYearId
      ? 'se.student_id = $1 AND se.academic_year_id = $2'
      : "se.student_id = $1 AND se.status = 'ACTIVE'";
    const baseParams = academicYearId ? [studentId, academicYearId] : [studentId];

    const [userRes, attRes, subjRes, asgRes, perfRes] = await Promise.all([
      query(
        `
          SELECT 
            u.id, u.first_name, u.last_name, u.email,
            ag.id as group_id, ag.custom_name as group_name, ag.class_code,
            al.custom_name as level_name
          FROM users u
          LEFT JOIN student_group_assignments sga ON ${academicYearId ? 'sga.student_id = u.id AND sga.academic_year_id = $2' : 'sga.student_id = u.id AND sga.is_active = true'}
          LEFT JOIN academic_groups ag ON ag.id = sga.academic_group_id
          LEFT JOIN academic_levels al ON al.id = ag.academic_level_id
          WHERE u.id = $1
          ORDER BY sga.is_active DESC
          LIMIT 1
        `,
        baseParams
      ),
      query(
        academicYearId
          ? `
              SELECT 
                count(*)::int as total_records,
                count(CASE WHEN status = 'PRESENT' THEN 1 END)::int as present_count,
                count(CASE WHEN status = 'LATE' THEN 1 END)::int as late_count,
                count(CASE WHEN status = 'EXCUSED' THEN 1 END)::int as excused_count,
                count(CASE WHEN status = 'ABSENT' THEN 1 END)::int as absent_count,
                MAX(CASE WHEN date = CURRENT_DATE THEN status ELSE NULL END) as today_status
              FROM attendance_records
              WHERE student_id = $1 AND academic_year_id = $2
            `
          : `
              SELECT 
                count(*)::int as total_records,
                count(CASE WHEN status = 'PRESENT' THEN 1 END)::int as present_count,
                count(CASE WHEN status = 'LATE' THEN 1 END)::int as late_count,
                count(CASE WHEN status = 'EXCUSED' THEN 1 END)::int as excused_count,
                count(CASE WHEN status = 'ABSENT' THEN 1 END)::int as absent_count,
                MAX(CASE WHEN date = CURRENT_DATE THEN status ELSE NULL END) as today_status
              FROM attendance_records
              WHERE student_id = $1
            `,
        baseParams
      ),
      query(
        `
          SELECT 
            s.id, s.name, s.code, s.description, s.cover_image_url,
            COALESCE(STRING_AGG(DISTINCT CASE WHEN u.id IS NOT NULL THEN CONCAT(u.first_name, ' ', u.last_name) END, ', '), 'Unassigned') as teacher_name,
            (SELECT count(*)::int FROM topics t WHERE t.subject_id = s.id) as topics_count
          FROM subjects s
          INNER JOIN (
            SELECT se.subject_id
            FROM subject_enrollments se
            WHERE ${seFilter}
            UNION
            SELECT ta.subject_id
            FROM student_group_assignments sga
            JOIN teacher_assignments ta ON ta.academic_group_id = sga.academic_group_id
            LEFT JOIN subject_enrollments se ON ${seFilter} AND se.subject_id = ta.subject_id
            WHERE ${sgaFilter}
              AND (${academicYearId ? 'TRUE' : "(se.status IS NULL OR se.status = 'ACTIVE')"})
          ) enr ON enr.subject_id = s.id
          LEFT JOIN student_group_assignments sga_stu ON ${sgaStuFilter}
          LEFT JOIN teacher_assignments ta ON ta.subject_id = s.id AND (sga_stu.academic_group_id IS NULL OR ta.academic_group_id = sga_stu.academic_group_id)
          LEFT JOIN users u ON u.id = ta.teacher_id
          WHERE COALESCE(s.is_active, TRUE) = TRUE
          GROUP BY s.id, s.name, s.code, s.description, s.cover_image_url
          ORDER BY s.name ASC
        `,
        baseParams
      ),
      query(
        `
          SELECT 
            a.id, a.title, a.assignment_type, a.deadline, a.max_mark,
            s.name as subject_name, t.name as topic_name,
            sub.id as submission_id, sub.status as submission_status
          FROM assignments a
          JOIN subjects s ON s.id = a.subject_id AND COALESCE(s.is_active, TRUE) = TRUE
          INNER JOIN (
            SELECT se.subject_id FROM subject_enrollments se WHERE ${seFilter}
            UNION
            SELECT ta.subject_id
            FROM student_group_assignments sga
            JOIN teacher_assignments ta ON ta.academic_group_id = sga.academic_group_id
            LEFT JOIN subject_enrollments se ON ${seFilter} AND se.subject_id = ta.subject_id
            WHERE ${sgaFilter}
              AND (${academicYearId ? 'TRUE' : "(se.status IS NULL OR se.status = 'ACTIVE')"})
          ) enr ON enr.subject_id = a.subject_id
          LEFT JOIN topics t ON t.id = a.topic_id
          LEFT JOIN submissions sub ON sub.assignment_id = a.id AND sub.student_id = $1
          WHERE a.is_published = true
            ${academicYearId ? 'AND a.academic_group_id IN (SELECT sga.academic_group_id FROM student_group_assignments sga WHERE sga.student_id = $1 AND sga.academic_year_id = $2)' : "AND (sub.status IS NULL OR sub.status != 'GRADED')"}
          ORDER BY a.deadline ASC
          LIMIT 6
        `,
        baseParams
      ),
      query(
        `
          WITH graded_subs AS (
            SELECT
              sub.id AS submission_id,
              a.subject_id,
              a.topic_id AS fallback_topic_id,
              a.assignment_type,
              sub.final_percentage
            FROM submissions sub
            JOIN assignments a ON a.id = sub.assignment_id
            WHERE sub.student_id = $1 AND sub.status = 'GRADED'
              ${academicYearId ? 'AND a.academic_group_id IN (SELECT sga.academic_group_id FROM student_group_assignments sga WHERE sga.student_id = $1 AND sga.academic_year_id = $2)' : ''}
          ),
          mcq_evidence AS (
            -- Per-question topic percentages for MCQ submissions (US-053)
            SELECT
              COALESCE(mq.topic_id, gs.fallback_topic_id) AS topic_id,
              gs.subject_id,
              gs.submission_id,
              ROUND(
                (SUM(CASE WHEN msa.is_correct THEN COALESCE(mq.allocated_marks, 1) ELSE 0 END)
                / NULLIF(SUM(COALESCE(mq.allocated_marks, 1)), 0)) * 100,
                2
              ) AS topic_pct
            FROM graded_subs gs
            JOIN mcq_submission_answers msa ON msa.submission_id = gs.submission_id
            JOIN mcq_questions mq ON mq.id = msa.question_id
            WHERE gs.assignment_type = 'MCQ'
            GROUP BY COALESCE(mq.topic_id, gs.fallback_topic_id), gs.subject_id, gs.submission_id
          ),
          topic_evidence AS (
            SELECT topic_id, subject_id, submission_id, topic_pct FROM mcq_evidence

            UNION ALL

            -- Essay/File submissions & legacy MCQ submissions without answer rows
            SELECT
              gs.fallback_topic_id AS topic_id,
              gs.subject_id,
              gs.submission_id,
              gs.final_percentage AS topic_pct
            FROM graded_subs gs
            LEFT JOIN (SELECT DISTINCT submission_id FROM mcq_evidence) me
              ON me.submission_id = gs.submission_id
            WHERE gs.assignment_type <> 'MCQ' OR me.submission_id IS NULL
          )
          SELECT
            t.id AS topic_id, t.name AS topic_name, s.name AS subject_name,
            ROUND(AVG(te.topic_pct)::numeric, 2)::float8 AS avg_percentage
          FROM topic_evidence te
          JOIN topics t ON t.id = te.topic_id
          JOIN subjects s ON s.id = te.subject_id
          GROUP BY t.id, t.name, s.name
          ORDER BY avg_percentage ASC
        `,
        baseParams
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

  async findEnrolledSubjects(studentId: string, academicYearId?: string) {
    const sgaFilter = academicYearId
      ? 'sga.student_id = $1 AND sga.academic_year_id = $2'
      : 'sga.student_id = $1 AND sga.is_active = true';
    const sgaStuFilter = academicYearId
      ? 'sga_stu.student_id = $1 AND sga_stu.academic_year_id = $2'
      : 'sga_stu.student_id = $1 AND sga_stu.is_active = true';
    const seFilter = academicYearId
      ? 'se.student_id = $1 AND se.academic_year_id = $2'
      : "se.student_id = $1 AND se.status = 'ACTIVE'";
    const params = academicYearId ? [studentId, academicYearId] : [studentId];

    const subjRes = await query(
      `
        SELECT 
          s.id, s.name, s.code, s.description, s.cover_image_url,
          COALESCE(STRING_AGG(DISTINCT CASE WHEN u.id IS NOT NULL THEN CONCAT(u.first_name, ' ', u.last_name) END, ', '), 'Unassigned') as teacher_name,
          COALESCE(STRING_AGG(DISTINCT u.email, ', '), '') as teacher_email,
          (SELECT count(*)::int FROM topics t WHERE t.subject_id = s.id) as topics_count
        FROM subjects s
        INNER JOIN (
          SELECT se.subject_id
          FROM subject_enrollments se
          WHERE ${seFilter}
          UNION
          SELECT ta.subject_id
          FROM student_group_assignments sga
          JOIN teacher_assignments ta ON ta.academic_group_id = sga.academic_group_id
          LEFT JOIN subject_enrollments se ON ${seFilter} AND se.subject_id = ta.subject_id
          WHERE ${sgaFilter}
            AND (${academicYearId ? 'TRUE' : "(se.status IS NULL OR se.status = 'ACTIVE')"})
        ) enr ON enr.subject_id = s.id
        LEFT JOIN student_group_assignments sga_stu ON ${sgaStuFilter}
        LEFT JOIN teacher_assignments ta ON ta.subject_id = s.id AND (sga_stu.academic_group_id IS NULL OR ta.academic_group_id = sga_stu.academic_group_id)
        LEFT JOIN users u ON u.id = ta.teacher_id
        WHERE COALESCE(s.is_active, TRUE) = TRUE
        GROUP BY s.id, s.name, s.code, s.description, s.cover_image_url
        ORDER BY s.name ASC
      `,
      params
    );
    return subjRes.rows;
  }

  async fetchAttendanceData(
    studentId: string,
    year: number,
    month: number,
    termId?: string,
    academicYearId?: string
  ) {
    const termsRes = academicYearId
      ? await query(
          `
            SELECT at.id, at.name, at.start_date, at.end_date, at.is_current_session
            FROM academic_terms at
            WHERE (at.academic_year_id = $2 OR at.academic_year_id IS NULL)
              AND (
                at.academic_group_id IN (
                  SELECT sga.academic_group_id FROM student_group_assignments sga
                  WHERE sga.student_id = $1 AND sga.academic_year_id = $2
                ) OR at.academic_group_id IS NULL
              )
            ORDER BY at.is_current_session DESC, at.start_date DESC
          `,
          [studentId, academicYearId]
        )
      : await query(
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

    const monthStart = `${year}-${String(month).padStart(2, '0')}-01`;
    const nextMonthYear = month === 12 ? year + 1 : year;
    const nextMonth = month === 12 ? 1 : month + 1;
    const monthEnd = `${nextMonthYear}-${String(nextMonth).padStart(2, '0')}-01`;

    const [records, summaryRes, studentBadgeRes] = await Promise.all([
      query(
        `
          SELECT date, status, COALESCE(remarks, '') as notes,
                 EXTRACT(DAY FROM date)::int as day_number
          FROM attendance_records
          WHERE student_id = $1
            AND date >= $2::date
            AND date < $3::date
          ORDER BY date ASC
        `,
        [studentId, monthStart, monthEnd]
      ),
      query(
        `
          SELECT 
            COUNT(*) FILTER (WHERE status = 'PRESENT')::int as present_count,
            COUNT(*) FILTER (WHERE status = 'LATE')::int as late_count,
            COUNT(*) FILTER (WHERE status = 'EXCUSED')::int as excused_count,
            COUNT(*) FILTER (WHERE status = 'ABSENT')::int as unexcused_count,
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

  async fetchStudentProfileAndTerms(studentId: string, academicYearId?: string) {
    const studentRes = await query(
      `
        SELECT u.id, u.first_name, u.last_name, u.email,
               COALESCE(ag.id, '') as group_id,
               COALESCE(ag.custom_name, 'Year 12-A (AL)') as class_name,
               COALESCE(ag.cambridge_stage, 'ADVANCED') as cambridge_stage,
               COALESCE(al.custom_name, 'Cambridge Advanced / Sixth Form') as level_name
        FROM users u
        LEFT JOIN student_group_assignments sga
          ON ${academicYearId ? 'sga.student_id = u.id AND sga.academic_year_id = $2' : 'sga.student_id = u.id AND sga.is_active = true'}
        LEFT JOIN academic_groups ag ON ag.id = sga.academic_group_id
        LEFT JOIN academic_levels al ON al.id = ag.academic_level_id
        WHERE u.id = $1
        ORDER BY sga.is_active DESC
        LIMIT 1
      `,
      academicYearId ? [studentId, academicYearId] : [studentId]
    );
    const stUser = studentRes.rows[0] || null;

    const termsRes = academicYearId
      ? await query(
          `
            SELECT id, name, cycle_code, start_date, end_date, is_current_session, status
            FROM academic_terms
            WHERE (academic_year_id = $2 OR academic_year_id IS NULL)
              AND (academic_group_id = $1 OR academic_group_id IS NULL)
            ORDER BY start_date ASC
          `,
          [stUser?.group_id || null, academicYearId]
        )
      : await query(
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
        WHERE student_id = $1 AND academic_term_id = $2 AND status = 'RELEASED'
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
    const [enrolledSubjRes, courseworkRes, physicalRes, attRes, instRes, boundariesRes] =
      await Promise.all([
        query(
          `
            SELECT DISTINCT s.id, s.name, s.code, COALESCE(s.credit_hours, 4) as credit_hours,
                   COALESCE(CONCAT(tu.first_name, ' ', tu.last_name), 'Faculty Specialist') as teacher_name
            FROM subjects s
            INNER JOIN (
              SELECT se.subject_id
              FROM subject_enrollments se
              WHERE se.student_id = $1 AND se.status = 'ACTIVE'
              UNION
              SELECT ta.subject_id
              FROM student_group_assignments sga
              JOIN teacher_assignments ta ON ta.academic_group_id = sga.academic_group_id
              LEFT JOIN subject_enrollments se ON se.student_id = $1 AND se.subject_id = ta.subject_id
              WHERE sga.student_id = $1 AND sga.is_active = true
                AND (se.status IS NULL OR se.status = 'ACTIVE')
            ) enr ON enr.subject_id = s.id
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
            SELECT pem.subject_id,
                   ROUND((pem.awarded_mark / NULLIF(pem.max_mark, 0)) * 100, 1)::numeric as exam_percentage,
                   pem.awarded_grade_snapshot,
                   pem.is_locked
            FROM physical_exam_marks pem
            WHERE pem.student_id = $1
              AND ($2::varchar IS NULL OR pem.academic_term_id = $2)
          `,
          [studentId, termId]
        ),
        query(
          `
            SELECT 
              COUNT(*) FILTER (WHERE ar.status = 'PRESENT')::int as present_count,
              COUNT(*) FILTER (WHERE ar.status = 'LATE')::int as late_count,
              COUNT(*) FILTER (WHERE ar.status = 'ABSENT')::int as absent_count,
              COUNT(*) FILTER (WHERE ar.status = 'EXCUSED')::int as excused_count,
              COUNT(ar.id)::int as total_records
            FROM attendance_records ar
            LEFT JOIN academic_terms at_sel ON at_sel.id = $2
            WHERE ar.student_id = $1
              AND ($2::varchar IS NULL OR (at_sel.id IS NOT NULL AND ar.date BETWEEN at_sel.start_date AND at_sel.end_date))
          `,
          [studentId, termId]
        ),
        query(
          `
            SELECT name, address, telephone, email, signatory_name, signatory_title, active_academic_year_id
            FROM institute_settings
            LIMIT 1
          `
        ),
        query(
          `
            SELECT gsb.grade_label, gsb.min_percentage, gsb.grade_points, gsb.is_passing, gsb.descriptor
            FROM grading_schemes gs
            JOIN grading_scheme_boundaries gsb ON gsb.scheme_id = gs.id
            WHERE gs.code = 'INTERNAL_TERM_REPORT' AND gs.is_active = true
            ORDER BY gsb.min_percentage DESC
          `
        ),
      ]);

    return {
      enrolledSubjects: enrolledSubjRes.rows,
      coursework: courseworkRes.rows,
      physicalExams: physicalRes.rows,
      attendance: attRes.rows[0] || null,
      institute: instRes.rows[0] || null,
      reportBoundaries: boundariesRes.rows,
    };
  }

  async lockPhysicalMarksForTerm(studentIds: string[], academicTermId: string) {
    if (studentIds.length === 0) return;
    await query(
      `
        UPDATE physical_exam_marks
        SET is_locked = TRUE, updated_at = CURRENT_TIMESTAMP
        WHERE academic_term_id = $1 AND student_id = ANY($2::varchar[])
      `,
      [academicTermId, studentIds]
    );
  }

  async fetchReleasedCambridgeResults(studentId: string) {
    const res = await query(
      `
        SELECT
          sqr.id,
          sqr.awarded_grade,
          sqr.total_weighted_mark,
          sqr.pum_score,
          sqr.is_ungraded,
          sqr.fallback_as_awarded,
          sqr.status,
          sqr.released_at,
          sqr.result_snapshot_json,
          es.id AS series_id,
          es.name AS series_name,
          es.series_code,
          so.id AS option_id,
          so.option_code,
          so.title AS option_title,
          so.qualification_type,
          so.assessment_route AS tier,
          so.max_grade_cap,
          s.id AS subject_id,
          s.name AS subject_name,
          s.code AS syllabus_code
        FROM student_qualification_results sqr
        JOIN student_exam_entries see ON see.id = sqr.student_exam_entry_id
        JOIN examination_series es ON es.id = see.examination_series_id
        JOIN syllabus_options so ON so.id = see.syllabus_option_id
        JOIN subjects s ON s.id = so.subject_id
        WHERE see.student_id = $1 AND sqr.status = 'RELEASED'
        ORDER BY es.series_date DESC, s.name ASC
      `,
      [studentId]
    );
    return res.rows;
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

  async releaseTermReportsAtomically(params: {
    academicTermId: string;
    status: 'GENERATED' | 'RELEASED';
    reports: Array<{
      id: string;
      studentId: string;
      academicYearId: string;
      academicGroupId: string;
      reportDataJson: Record<string, any>;
    }>;
  }) {
    if (params.reports.length === 0) return;
    await withTransaction(async (client) => {
      for (const r of params.reports) {
        await client.query(
          `
            INSERT INTO term_reports (
              id, student_id, academic_year_id, academic_term_id, academic_group_id,
              report_data_json, status, generated_at, released_at
            )
            VALUES (
              $1, $2, $3, $4, $5, $6::jsonb, $7::varchar, CURRENT_TIMESTAMP,
              CASE WHEN $7::varchar = 'RELEASED' THEN CURRENT_TIMESTAMP ELSE NULL END
            )
            ON CONFLICT (student_id, academic_term_id)
            DO UPDATE SET
              report_data_json = EXCLUDED.report_data_json,
              status = EXCLUDED.status,
              generated_at = CURRENT_TIMESTAMP,
              released_at = CASE WHEN EXCLUDED.status = 'RELEASED' THEN COALESCE(term_reports.released_at, CURRENT_TIMESTAMP) ELSE term_reports.released_at END
          `,
          [
            r.id,
            r.studentId,
            r.academicYearId,
            params.academicTermId,
            r.academicGroupId,
            JSON.stringify(r.reportDataJson),
            params.status,
          ]
        );
      }

      if (params.status === 'RELEASED') {
        await client.query(
          `
            UPDATE physical_exam_marks
            SET is_locked = TRUE, updated_at = CURRENT_TIMESTAMP
            WHERE academic_term_id = $1 AND student_id = ANY($2::varchar[])
          `,
          [params.academicTermId, params.reports.map((r) => r.studentId)]
        );
      }
    });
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

  async fetchPerformanceData(studentId: string, academicYearId?: string) {
    const params = academicYearId ? [studentId, academicYearId] : [studentId];
    const sgaFilter = academicYearId
      ? 'sga.student_id = $1 AND sga.academic_year_id = $2'
      : 'sga.student_id = $1 AND sga.is_active = true';
    const seFilter = academicYearId
      ? 'se.student_id = $1 AND se.academic_year_id = $2'
      : "se.student_id = $1 AND se.status = 'ACTIVE'";

    const [topicsRes, termsRes, subjRes, allGradedSubsRes, allPhysicalMarksRes] =
      await Promise.all([
        query(
          `
            WITH graded_subs AS (
              SELECT
                sub.id AS submission_id,
                a.subject_id,
                a.topic_id AS fallback_topic_id,
                a.assignment_type,
                sub.final_percentage
              FROM submissions sub
              JOIN assignments a ON a.id = sub.assignment_id
              WHERE sub.student_id = $1 AND sub.status = 'GRADED'
                ${academicYearId ? 'AND a.academic_group_id IN (SELECT sga.academic_group_id FROM student_group_assignments sga WHERE sga.student_id = $1 AND sga.academic_year_id = $2)' : ''}
            ),
            mcq_evidence AS (
              SELECT
                COALESCE(mq.topic_id, gs.fallback_topic_id) AS topic_id,
                gs.subject_id,
                gs.submission_id,
                ROUND(
                  (SUM(CASE WHEN msa.is_correct THEN COALESCE(mq.allocated_marks, 1) ELSE 0 END)
                  / NULLIF(SUM(COALESCE(mq.allocated_marks, 1)), 0)) * 100,
                  2
                ) AS topic_pct
              FROM graded_subs gs
              JOIN mcq_submission_answers msa ON msa.submission_id = gs.submission_id
              JOIN mcq_questions mq ON mq.id = msa.question_id
              WHERE gs.assignment_type = 'MCQ'
              GROUP BY COALESCE(mq.topic_id, gs.fallback_topic_id), gs.subject_id, gs.submission_id
            ),
            topic_evidence AS (
              SELECT topic_id, subject_id, submission_id, topic_pct FROM mcq_evidence

              UNION ALL

              SELECT
                gs.fallback_topic_id AS topic_id,
                gs.subject_id,
                gs.submission_id,
                gs.final_percentage AS topic_pct
              FROM graded_subs gs
              LEFT JOIN (SELECT DISTINCT submission_id FROM mcq_evidence) me
                ON me.submission_id = gs.submission_id
              WHERE gs.assignment_type <> 'MCQ' OR me.submission_id IS NULL
            )
            SELECT
              t.id AS topic_id, t.name AS topic_name, s.name AS subject_name,
              ROUND(AVG(te.topic_pct)::numeric, 2)::float8 AS percentage,
              COUNT(DISTINCT te.submission_id)::int AS assessments_count
            FROM topic_evidence te
            JOIN topics t ON t.id = te.topic_id
            JOIN subjects s ON s.id = te.subject_id
            GROUP BY t.id, t.name, s.name
            ORDER BY percentage ASC
          `,
          params
        ),
        query(
          `
            SELECT t.id, t.name, t.start_date, t.end_date, t.status, t.is_current_session,
                   EXTRACT(YEAR FROM t.start_date)::int as year
            FROM academic_terms t
            WHERE ${academicYearId ? '(t.academic_year_id = $2 OR t.academic_year_id IS NULL) AND' : ''} (
              t.academic_group_id IS NULL
               OR t.academic_group_id IN (
                 SELECT sga.academic_group_id
                 FROM student_group_assignments sga
                 WHERE ${sgaFilter}
               )
            )
            ORDER BY t.start_date ASC
          `,
          params
        ),
        query(
          `
            SELECT DISTINCT s.id, s.name, s.code
            FROM subjects s
            INNER JOIN (
              SELECT se.subject_id FROM subject_enrollments se WHERE ${seFilter}
              UNION
              SELECT ta.subject_id
              FROM student_group_assignments sga
              JOIN teacher_assignments ta ON ta.academic_group_id = sga.academic_group_id
              LEFT JOIN subject_enrollments se ON ${seFilter} AND se.subject_id = ta.subject_id
              WHERE ${sgaFilter}
                AND (${academicYearId ? 'TRUE' : "(se.status IS NULL OR se.status = 'ACTIVE')"})
            ) enr ON enr.subject_id = s.id
            WHERE COALESCE(s.is_active, TRUE) = TRUE
            ORDER BY s.name ASC
          `,
          params
        ),
        query(
          `
            SELECT a.subject_id, a.academic_term_id, a.created_at, sub.final_percentage
            FROM assignments a
            JOIN submissions sub ON sub.assignment_id = a.id
            WHERE sub.student_id = $1 AND sub.status = 'GRADED'
              ${academicYearId ? 'AND a.academic_group_id IN (SELECT sga.academic_group_id FROM student_group_assignments sga WHERE sga.student_id = $1 AND sga.academic_year_id = $2)' : ''}
          `,
          params
        ),
        query(
          `
            SELECT subject_id, academic_term_id, awarded_mark, max_mark
            FROM physical_exam_marks
            WHERE student_id = $1
              ${academicYearId ? 'AND academic_year_id = $2' : ''}
          `,
          params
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
