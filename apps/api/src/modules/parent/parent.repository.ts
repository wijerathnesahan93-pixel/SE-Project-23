import { query } from '../../db';

export class ParentRepository {
  async isParentLinkedToStudent(parentId: string, studentId: string): Promise<boolean> {
    if (!parentId || !studentId) return false;
    const res = await query(
      `SELECT id FROM parent_student_links WHERE parent_id = $1 AND student_id = $2 LIMIT 1`,
      [parentId, studentId]
    );
    return res.rows.length > 0;
  }

  async findLinkedChildren(parentId: string) {
    const res = await query(
      `
        SELECT 
          s.id, s.first_name, s.last_name, s.email, s.is_active,
          COALESCE(ag.id, '') as academic_group_id,
          COALESCE(ag.custom_name, 'Cambridge Cohort') as class_name,
          COALESCE(ag.cambridge_stage, 'ADVANCED') as cambridge_stage,
          COALESCE(al.custom_name, 'Cambridge Senior Secondary') as level_name,
          asm.rfid_card_uid,
          (
            SELECT COUNT(DISTINCT se.subject_id)::int 
            FROM subject_enrollments se 
            WHERE se.student_id = s.id AND se.status = 'ACTIVE'
          ) as enrolled_subjects_count
        FROM parent_student_links psl
        JOIN users s ON s.id = psl.student_id
        LEFT JOIN student_group_assignments sga ON sga.student_id = s.id AND sga.is_active = true
        LEFT JOIN academic_groups ag ON ag.id = sga.academic_group_id
        LEFT JOIN academic_levels al ON al.id = ag.academic_level_id
        LEFT JOIN attendance_student_mappings asm ON asm.student_id = s.id AND asm.is_active = true
        WHERE psl.parent_id = $1
        ORDER BY s.first_name ASC
      `,
      [parentId]
    );
    return res.rows;
  }

  async fetchChildDashboardData(studentId: string) {
    const [studentRes, attRes, recentAttRes, recentAsgRes, topicSummaryRes, reportRes] =
      await Promise.all([
        query(
          `
            SELECT 
              s.id, s.first_name, s.last_name, s.email, s.is_active,
              COALESCE(ag.custom_name, 'Cambridge Cohort') as class_name,
              COALESCE(ag.cambridge_stage, 'ADVANCED') as cambridge_stage,
              COALESCE(al.custom_name, 'Senior Secondary') as level_name,
              asm.rfid_card_uid
            FROM users s
            LEFT JOIN student_group_assignments sga ON sga.student_id = s.id AND sga.is_active = true
            LEFT JOIN academic_groups ag ON ag.id = sga.academic_group_id
            LEFT JOIN academic_levels al ON al.id = ag.academic_level_id
            LEFT JOIN attendance_student_mappings asm ON asm.student_id = s.id AND asm.is_active = true
            WHERE s.id = $1
            LIMIT 1
          `,
          [studentId]
        ),
        query(
          `
            SELECT 
              COUNT(*)::int as total_held,
              COUNT(*) FILTER (WHERE status = 'PRESENT')::int as present_count,
              COUNT(*) FILTER (WHERE status = 'LATE')::int as late_count,
              COUNT(*) FILTER (WHERE status = 'EXCUSED' OR (status = 'ABSENT' AND (remarks ILIKE '%excuse%' OR remarks ILIKE '%medical%')))::int as excused_count,
              COUNT(*) FILTER (WHERE status = 'ABSENT' AND NOT (remarks ILIKE '%excuse%' OR remarks ILIKE '%medical%'))::int as unexcused_count
            FROM attendance_records
            WHERE student_id = $1
          `,
          [studentId]
        ),
        query(
          `
            SELECT id, date, status, source, remarks, recorded_at
            FROM attendance_records
            WHERE student_id = $1
            ORDER BY date DESC
            LIMIT 5
          `,
          [studentId]
        ),
        query(
          `
            SELECT 
              sub.id as submission_id, sub.status as submission_status,
              sub.final_score, sub.final_percentage, sub.final_feedback, sub.graded_at,
              a.id as assignment_id, a.title as assignment_title, a.assignment_type, a.max_mark,
              s.name as subject_name, t.name as topic_name,
              COALESCE(CONCAT(u.first_name, ' ', u.last_name), 'Faculty Evaluator') as teacher_name
            FROM submissions sub
            JOIN assignments a ON a.id = sub.assignment_id
            JOIN subjects s ON s.id = a.subject_id
            LEFT JOIN topics t ON t.id = a.topic_id
            LEFT JOIN users u ON u.id = sub.graded_by
            WHERE sub.student_id = $1 AND sub.status = 'GRADED'
            ORDER BY sub.graded_at DESC NULLS LAST, sub.updated_at DESC
            LIMIT 5
          `,
          [studentId]
        ),
        query(
          `
            SELECT ROUND(AVG(sub.final_percentage))::int as avg_percentage
            FROM submissions sub
            JOIN assignments a ON a.id = sub.assignment_id
            WHERE sub.student_id = $1 AND sub.status = 'GRADED'
            GROUP BY a.topic_id
          `,
          [studentId]
        ),
        query(
          `
            SELECT tr.id, tr.status, tr.released_at, at.name as term_name
            FROM term_reports tr
            JOIN academic_terms at ON at.id = tr.academic_term_id
            WHERE tr.student_id = $1
            ORDER BY tr.released_at DESC NULLS LAST, tr.generated_at DESC
            LIMIT 1
          `,
          [studentId]
        ),
      ]);

    return {
      student: studentRes.rows[0],
      attendanceStats: attRes.rows[0],
      recentAttendance: recentAttRes.rows,
      recentAssignments: recentAsgRes.rows,
      topicSummary: topicSummaryRes.rows,
      latestReport: reportRes.rows[0] || null,
    };
  }

  async findChildSubjects(studentId: string) {
    const res = await query(
      `
        SELECT 
          s.id, s.name, s.code,
          COALESCE(s.key_stage, 'CAMBRIDGE_AL') as stage,
          COALESCE(CONCAT(t.first_name, ' ', t.last_name), 'Faculty Specialist') as instructor_name,
          COALESCE(t.email, 'faculty@lpf.lk') as instructor_email,
          CONCAT('LPF-T-', UPPER(SUBSTRING(COALESCE(t.id, '0104'), GREATEST(1, LENGTH(COALESCE(t.id, '0104')) - 3)))) as faculty_id,
          (
            SELECT tpc.name 
            FROM topics tpc 
            JOIN assignments a ON a.topic_id = tpc.id 
            WHERE a.subject_id = s.id 
            ORDER BY a.created_at DESC 
            LIMIT 1
          ) as recent_topic,
          (
            SELECT sub.final_percentage
            FROM submissions sub
            JOIN assignments a ON a.id = sub.assignment_id
            WHERE a.subject_id = s.id AND sub.student_id = $1 AND sub.status = 'GRADED'
            ORDER BY sub.graded_at DESC NULLS LAST
            LIMIT 1
          ) as last_score,
          (
            SELECT ROUND(AVG(sub.final_percentage))::int
            FROM submissions sub
            JOIN assignments a ON a.id = sub.assignment_id
            WHERE a.subject_id = s.id AND sub.student_id = $1 AND sub.status = 'GRADED'
          ) as topic_avg_percentage,
          (
            SELECT COUNT(*)::int
            FROM submissions sub
            JOIN assignments a ON a.id = sub.assignment_id
            WHERE a.subject_id = s.id AND sub.student_id = $1 AND sub.status = 'GRADED'
          ) as assessments_count
        FROM subjects s
        JOIN subject_enrollments se ON se.subject_id = s.id AND se.student_id = $1 AND se.status = 'ACTIVE'
        LEFT JOIN student_group_assignments sga ON sga.student_id = $1 AND sga.is_active = true
        LEFT JOIN teacher_assignments ta ON ta.subject_id = s.id AND (sga.academic_group_id IS NULL OR ta.academic_group_id = sga.academic_group_id)
        LEFT JOIN users t ON t.id = ta.teacher_id
        WHERE COALESCE(s.is_active, TRUE) = TRUE
        ORDER BY s.name ASC
      `,
      [studentId]
    );
    return res.rows;
  }

  async fetchChildProgressData(studentId: string, subjectId?: string, type?: string) {
    let asgQuery = `
      SELECT 
        COALESCE(sub.id, CONCAT('pending_', a.id)) as submission_id,
        COALESCE(sub.status, CASE WHEN a.deadline < CURRENT_TIMESTAMP THEN 'OVERDUE' ELSE 'PENDING' END) as status,
        sub.final_score, sub.final_percentage,
        sub.final_feedback, sub.graded_at, sub.created_at as submitted_at,
        a.id as assignment_id, a.title, a.assignment_type, a.max_mark, a.deadline,
        s.id as subject_id, s.name as subject_name, t.name as topic_name,
        COALESCE(CONCAT(tu.first_name, ' ', tu.last_name), 'Faculty Evaluator') as teacher_name,
        CONCAT('LPF-T-', UPPER(SUBSTRING(COALESCE(tu.id, '0104'), GREATEST(1, LENGTH(COALESCE(tu.id, '0104')) - 3)))) as faculty_id
      FROM assignments a
      JOIN subjects s ON s.id = a.subject_id
      JOIN subject_enrollments se ON se.subject_id = s.id AND se.student_id = $1 AND se.status = 'ACTIVE'
      LEFT JOIN student_group_assignments sga ON sga.student_id = $1 AND sga.academic_group_id = a.academic_group_id AND sga.is_active = true
      LEFT JOIN submissions sub ON sub.assignment_id = a.id AND sub.student_id = $1
      LEFT JOIN topics t ON t.id = a.topic_id
      LEFT JOIN users tu ON tu.id = COALESCE(sub.graded_by, a.created_by)
      WHERE a.is_published = true
        AND (sga.id IS NOT NULL OR sub.id IS NOT NULL)
    `;
    const params: any[] = [studentId];

    if (subjectId && subjectId !== 'ALL') {
      params.push(subjectId);
      asgQuery += ` AND s.id = $${params.length}`;
    }

    if (type && type !== 'ALL') {
      params.push(type);
      asgQuery += ` AND a.assignment_type = $${params.length}`;
    }

    asgQuery += ` ORDER BY sub.graded_at DESC NULLS LAST, a.deadline DESC`;

    const [termsRes, subjectsRes, courseworkRes, examMarksRes, topicBreakdownRes, cambridgeRes] =
      await Promise.all([
        query(`
          SELECT id, name, cycle_code, is_current_session 
          FROM academic_terms 
          ORDER BY start_date ASC
        `),
        query(
          `
            SELECT DISTINCT s.id, s.name, s.code
            FROM subjects s
            JOIN subject_enrollments se ON se.subject_id = s.id AND se.student_id = $1 AND se.status = 'ACTIVE'
            WHERE COALESCE(s.is_active, TRUE) = TRUE
            ORDER BY s.name ASC
          `,
          [studentId]
        ),
        query(asgQuery, params),
        query(
          `
            SELECT 
              pem.id, pem.awarded_mark, pem.max_mark, pem.awarded_grade_snapshot, pem.is_locked,
              ROUND((pem.awarded_mark / NULLIF(pem.max_mark, 0) * 100), 1)::numeric as percentage,
              s.name as subject_name, at.name as term_name, pem.created_at,
              COALESCE(CONCAT(tu.first_name, ' ', tu.last_name), 'Examination Officer') as recorded_by_name
            FROM physical_exam_marks pem
            JOIN subjects s ON s.id = pem.subject_id
            JOIN academic_terms at ON at.id = pem.academic_term_id
            LEFT JOIN users tu ON tu.id = pem.recorded_by
            WHERE pem.student_id = $1
            ORDER BY pem.created_at DESC
          `,
          [studentId]
        ),
        query(
          `
            SELECT 
              t.id as topic_id, t.name as topic_name, s.name as subject_name,
              ROUND(AVG(sub.final_percentage))::int as avg_percentage,
              COUNT(sub.id)::int as assessments_count
            FROM submissions sub
            JOIN assignments a ON a.id = sub.assignment_id
            JOIN topics t ON t.id = a.topic_id
            JOIN subjects s ON s.id = a.subject_id
            WHERE sub.student_id = $1 AND sub.status = 'GRADED'
            GROUP BY t.id, t.name, s.name
            ORDER BY avg_percentage ASC
          `,
          [studentId]
        ),
        this.fetchReleasedCambridgeResults(studentId),
      ]);

    return {
      terms: termsRes.rows,
      subjects: subjectsRes.rows,
      coursework: courseworkRes.rows,
      examMarks: examMarksRes.rows,
      topicBreakdown: topicBreakdownRes.rows,
      cambridgeResults: cambridgeRes,
    };
  }

  async fetchChildAttendanceData(studentId: string) {
    const [statsRes, logsRes] = await Promise.all([
      query(
        `
          SELECT 
            COUNT(*)::int as total_held,
            COUNT(*) FILTER (WHERE status = 'PRESENT')::int as present_count,
            COUNT(*) FILTER (WHERE status = 'LATE')::int as late_count,
            COUNT(*) FILTER (WHERE status = 'EXCUSED' OR (status = 'ABSENT' AND (remarks ILIKE '%excuse%' OR remarks ILIKE '%medical%')))::int as excused_count,
            COUNT(*) FILTER (WHERE status = 'ABSENT' AND NOT (remarks ILIKE '%excuse%' OR remarks ILIKE '%medical%'))::int as unexcused_count
          FROM attendance_records
          WHERE student_id = $1
        `,
        [studentId]
      ),
      query(
        `
          SELECT id, date, status, source, remarks, recorded_at
          FROM attendance_records
          WHERE student_id = $1
          ORDER BY date DESC
          LIMIT 100
        `,
        [studentId]
      ),
    ]);

    return {
      stats: statsRes.rows[0],
      logs: logsRes.rows,
    };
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
          es.id AS series_id,
          es.name AS series_name,
          es.series_code,
          so.id AS option_id,
          so.option_code,
          so.option_title,
          so.qualification_type,
          so.tier,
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

  async fetchChildReportsData(studentId: string) {
    const [stuRes, reportsRes, cambridgeRes] = await Promise.all([
      query(
        `
          SELECT 
            s.id, s.first_name, s.last_name, s.email,
            COALESCE(ag.custom_name, '2026 A/L Combined Stream') as class_name,
            COALESCE(al.custom_name, 'Cambridge Advanced') as level_name
          FROM users s
          LEFT JOIN student_group_assignments sga ON sga.student_id = s.id AND sga.is_active = true
          LEFT JOIN academic_groups ag ON ag.id = sga.academic_group_id
          LEFT JOIN academic_levels al ON al.id = ag.academic_level_id
          WHERE s.id = $1
        `,
        [studentId]
      ),
      query(
        `
          SELECT 
            tr.id, tr.academic_year_id, tr.academic_term_id, tr.status,
            tr.pdf_file_url, tr.report_data_json, tr.generated_at, tr.released_at,
            at.name as term_name
          FROM term_reports tr
          JOIN academic_terms at ON at.id = tr.academic_term_id
          WHERE tr.student_id = $1 AND tr.status = 'RELEASED'
          ORDER BY tr.released_at DESC NULLS LAST, tr.generated_at DESC
        `,
        [studentId]
      ),
      this.fetchReleasedCambridgeResults(studentId),
    ]);

    return {
      student: stuRes.rows[0],
      reports: reportsRes.rows,
      cambridgeResults: cambridgeRes,
    };
  }

  async findReleasedReportById(studentId: string, reportId: string) {
    const res = await query(
      `
        SELECT tr.id, tr.academic_term_id, tr.status
        FROM term_reports tr
        WHERE tr.id = $1 AND tr.student_id = $2 AND tr.status = 'RELEASED'
        LIMIT 1
      `,
      [reportId, studentId]
    );
    return res.rows[0] || null;
  }

  async findNotifications(parentId: string) {
    const notifRes = await query(
      `
        SELECT n.id, n.title, n.message, n.type, n.link_url, n.created_at, nr.is_read
        FROM notification_recipients nr
        JOIN notifications n ON n.id = nr.notification_id
        WHERE nr.user_id = $1
        ORDER BY n.created_at DESC
        LIMIT 20
      `,
      [parentId]
    );
    return notifRes.rows;
  }

  async markAllNotificationsRead(parentId: string): Promise<void> {
    await query(
      `UPDATE notification_recipients SET is_read = true, read_at = NOW() WHERE user_id = $1`,
      [parentId]
    );
  }

  async markNotificationRead(parentId: string, notificationId: string): Promise<boolean> {
    const upd = await query(
      `UPDATE notification_recipients SET is_read = true, read_at = NOW() WHERE user_id = $1 AND notification_id = $2`,
      [parentId, notificationId]
    );
    return (upd.rowCount ?? 0) > 0;
  }
}

export const parentRepository = new ParentRepository();
