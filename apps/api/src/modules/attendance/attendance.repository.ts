import crypto from 'node:crypto';
import { query, withTransaction } from '../../db/index';
import { generateId } from '../../lib/id';

export class AttendanceRepository {
  async getSummaryStats(today: string) {
    const stats = await query(
      `
        SELECT 
          COUNT(DISTINCT u.id)::int as total_students,
          COUNT(DISTINCT ar.student_id) FILTER (WHERE ar.date = $1 AND ar.status = 'PRESENT')::int as present_today,
          COUNT(DISTINCT ar.student_id) FILTER (WHERE ar.date = $1 AND ar.status = 'LATE')::int as late_today,
          COUNT(DISTINCT ar.student_id) FILTER (WHERE ar.date = $1 AND ar.status = 'EXCUSED')::int as excused_today,
          COUNT(DISTINCT ar.student_id) FILTER (WHERE ar.date = $1 AND ar.status = 'ABSENT')::int as absent_today,
          COUNT(ar.id)::int as total_logs
        FROM users u
        LEFT JOIN attendance_records ar ON ar.student_id = u.id
        WHERE u.role = 'STUDENT' AND u.is_active = true
      `,
      [today]
    );
    return stats.rows[0] || {};
  }

  async getDailyLogs(limit = 100) {
    const logs = await query(
      `
        SELECT 
          ar.id,
          ar.student_id as "studentId",
          u.first_name || ' ' || u.last_name as "studentName",
          u.email,
          ar.date,
          ar.status,
          ar.recorded_at as "recordedAt",
          ar.source
        FROM attendance_records ar
        JOIN users u ON u.id = ar.student_id
        ORDER BY ar.recorded_at DESC
        LIMIT $1
      `,
      [limit]
    );
    return logs.rows;
  }

  async getClassesWithAttendance() {
    const [q, termsRes] = await Promise.all([
      query(`
        WITH group_students AS (
          SELECT sga.academic_group_id, sga.academic_year_id, sga.student_id
          FROM student_group_assignments sga
          JOIN users u ON u.id = sga.student_id AND u.is_active = true
          WHERE sga.is_active = true AND sga.status = 'ACTIVE'
        ),
        student_stats AS (
          SELECT 
            gs.academic_group_id,
            gs.student_id,
            COUNT(ar.id) FILTER (WHERE ar.status IN ('PRESENT', 'LATE'))::float
              / NULLIF(COUNT(ar.id) FILTER (WHERE ar.status IN ('PRESENT', 'ABSENT', 'LATE')), 0)::float as att_rate
          FROM group_students gs
          LEFT JOIN attendance_records ar
            ON ar.student_id = gs.student_id
           AND (ar.academic_group_id = gs.academic_group_id OR ar.academic_group_id IS NULL)
           AND (ar.academic_year_id = gs.academic_year_id OR ar.academic_year_id IS NULL)
          GROUP BY gs.academic_group_id, gs.student_id
        )
        SELECT 
          g.id,
          g.custom_name as name,
          l.custom_name as level_name,
          COUNT(DISTINCT gs.student_id)::int as student_count,
          ROUND(AVG(ss.att_rate)::numeric * 100, 1)::float as average_percentage,
          COUNT(CASE WHEN ss.att_rate >= 0.8 THEN 1 END)::int as eligible_count,
          COUNT(CASE WHEN ss.att_rate < 0.8 THEN 1 END)::int as at_risk_count,
          COUNT(DISTINCT CASE WHEN ar_today.status IN ('PRESENT', 'LATE') THEN ar_today.student_id END)::int as present_today_count
        FROM academic_groups g
        JOIN academic_levels l ON g.academic_level_id = l.id
        LEFT JOIN group_students gs ON gs.academic_group_id = g.id
        LEFT JOIN student_stats ss ON ss.academic_group_id = g.id AND ss.student_id = gs.student_id
        LEFT JOIN attendance_records ar_today ON ar_today.student_id = gs.student_id AND ar_today.date = CURRENT_DATE
        GROUP BY g.id, g.custom_name, l.custom_name
        ORDER BY l.custom_name ASC, g.custom_name ASC;
      `),
      query(`
        SELECT id, name, start_date, end_date 
        FROM academic_terms 
        ORDER BY start_date ASC;
      `),
    ]);

    return {
      classes: q.rows,
      terms: termsRes.rows,
    };
  }

  async getClassRosterWithAttendance(classId: string) {
    const [classRes, rosterRes] = await Promise.all([
      query(
        `
          SELECT g.id, g.custom_name as name, l.custom_name as level_name
          FROM academic_groups g
          JOIN academic_levels l ON g.academic_level_id = l.id
          WHERE g.id = $1;
        `,
        [classId]
      ),
      query(
        `
          SELECT 
            u.id as student_id, u.first_name, u.last_name, u.email,
            COALESCE(rfid.rfid_card_uid, 'NO_CARD_MAPPED') as rfid_card_uid,
            COUNT(ar.id)::int as total_days,
            COUNT(CASE WHEN ar.status = 'PRESENT' THEN 1 END)::int as present_days,
            COUNT(CASE WHEN ar.status = 'LATE' THEN 1 END)::int as late_days,
            COUNT(CASE WHEN ar.status = 'ABSENT' THEN 1 END)::int as absent_days,
            COUNT(CASE WHEN ar.status = 'EXCUSED' THEN 1 END)::int as excused_days,
            COUNT(CASE WHEN ar.status IN ('PRESENT', 'LATE') THEN 1 END)::int as attended_days,
            ROUND(
              (COUNT(CASE WHEN ar.status IN ('PRESENT', 'LATE') THEN 1 END)::numeric
                / NULLIF(COUNT(CASE WHEN ar.status IN ('PRESENT', 'ABSENT', 'LATE') THEN 1 END), 0)::numeric) * 100,
              1
            )::float as percentage,
            MAX(CASE WHEN ar.date = CURRENT_DATE THEN ar.status ELSE NULL END) as today_status,
            MAX(CASE WHEN ar.date = CURRENT_DATE AND ar.status IN ('PRESENT', 'LATE') THEN ar.recorded_at ELSE NULL END) as today_recorded_at
          FROM student_group_assignments sga
          JOIN users u ON u.id = sga.student_id AND u.is_active = true
          LEFT JOIN attendance_student_mappings rfid ON rfid.student_id = u.id AND rfid.is_active = true
          LEFT JOIN attendance_records ar ON ar.student_id = u.id
          WHERE sga.academic_group_id = $1 AND sga.is_active = true
          GROUP BY u.id, u.first_name, u.last_name, u.email, rfid.rfid_card_uid
          ORDER BY u.last_name ASC, u.first_name ASC;
        `,
        [classId]
      ),
    ]);

    return {
      classInfo: classRes.rows[0] || null,
      roster: rosterRes.rows,
    };
  }

  async getStudentHistory(studentId: string) {
    const [userRes, recordsRes] = await Promise.all([
      query(
        `
          SELECT u.id, u.first_name, u.last_name, u.email, rfid.rfid_card_uid
          FROM users u
          LEFT JOIN attendance_student_mappings rfid ON rfid.student_id = u.id AND rfid.is_active = true
          WHERE u.id = $1;
        `,
        [studentId]
      ),
      query(
        `
          SELECT ar.id, ar.date, ar.status, ar.source, ar.recorded_at, ar.remarks
          FROM attendance_records ar
          WHERE ar.student_id = $1
          ORDER BY ar.date DESC
          LIMIT 60;
        `,
        [studentId]
      ),
    ]);

    return {
      student: userRes.rows[0] || null,
      records: recordsRes.rows,
    };
  }

  async resolveStudentIdByCode(rawCode: string): Promise<string | null> {
    const mapRes = await query(
      `SELECT student_id FROM attendance_student_mappings WHERE UPPER(rfid_card_uid) = UPPER($1) LIMIT 1`,
      [rawCode]
    );
    if (mapRes.rows.length > 0) {
      return mapRes.rows[0].student_id;
    }

    const userRes = await query(
      `SELECT id FROM users WHERE (id = $1 OR UPPER(email) = UPPER($1)) AND role = 'STUDENT' AND is_active = true LIMIT 1`,
      [rawCode]
    );
    if (userRes.rows.length > 0) {
      return userRes.rows[0].id;
    }

    return null;
  }

  async findStudentBasic(studentId: string) {
    const userRes = await query(
      `SELECT first_name, last_name, email FROM users WHERE id = $1`,
      [studentId]
    );
    return userRes.rows[0] || null;
  }

  async findExistingAttendance(studentId: string, targetDate: string | null) {
    const existingCheck = await query(
      `
        SELECT id, date, status, recorded_at 
        FROM attendance_records 
        WHERE student_id = $1 AND date = COALESCE($2::date, CURRENT_DATE)
        LIMIT 1;
      `,
      [studentId, targetDate]
    );
    return existingCheck.rows[0] || null;
  }

  async upsertAttendanceWithAudit(params: {
    recordId: string;
    studentId: string;
    targetDate: string | null;
    status: string;
    source: string;
    remarks: string | null;
    actorUserId: string;
    alreadyMarked: boolean;
  }) {
    return withTransaction(async (client) => {
      // Serialize concurrent check-ins for the same (student, date) pair to prevent TOCTOU races
      await client.query(
        `SELECT pg_advisory_xact_lock(hashtext($1 || ':' || COALESCE($2::date, CURRENT_DATE)::text))`,
        [params.studentId, params.targetDate]
      );

      const existingRes = await client.query(
        `
          SELECT id, student_id, academic_year_id, academic_group_id, date, status, source, remarks, recorded_at
          FROM attendance_records
          WHERE student_id = $1 AND date = COALESCE($2::date, CURRENT_DATE)
          LIMIT 1
          FOR UPDATE;
        `,
        [params.studentId, params.targetDate]
      );

      const existing = existingRes.rows[0];
      const isQrDuplicate =
        params.source === 'QR_WEBCAM' &&
        Boolean(
          existing &&
            (existing.status === 'PRESENT' || existing.status === 'LATE') &&
            params.status === 'PRESENT'
        );
      const isDuplicatePresent =
        isQrDuplicate ||
        Boolean(existing && existing.status === 'PRESENT' && params.status === 'PRESENT');

      if (isDuplicatePresent && existing) {
        return { ...existing, alreadyMarked: true };
      }

      const enrRes = await client.query(
        `SELECT academic_year_id, academic_group_id
         FROM student_group_assignments
         WHERE student_id = $1 AND is_active = TRUE AND status = 'ACTIVE'
         ORDER BY enrolled_at DESC NULLS LAST, created_at DESC
         LIMIT 1`,
        [params.studentId]
      );
      const activeYearId = enrRes.rows[0]?.academic_year_id || null;
      const activeGroupId = enrRes.rows[0]?.academic_group_id || null;

      const upsertRes = await client.query(
        `
          INSERT INTO attendance_records (id, student_id, academic_year_id, academic_group_id, date, status, source, remarks, recorded_at)
          VALUES ($1, $2, $3, $4, COALESCE($5::date, CURRENT_DATE), $6, $7, $8, CURRENT_TIMESTAMP)
          ON CONFLICT (student_id, date) DO UPDATE 
          SET status = EXCLUDED.status, 
              source = EXCLUDED.source, 
              remarks = EXCLUDED.remarks,
              academic_year_id = COALESCE(EXCLUDED.academic_year_id, attendance_records.academic_year_id),
              academic_group_id = COALESCE(EXCLUDED.academic_group_id, attendance_records.academic_group_id),
              recorded_at = CURRENT_TIMESTAMP
          RETURNING id, student_id, academic_year_id, academic_group_id, date, status, source, remarks, recorded_at;
        `,
        [
          params.recordId,
          params.studentId,
          activeYearId,
          activeGroupId,
          params.targetDate,
          params.status,
          params.source,
          params.remarks,
        ]
      );

      const record = upsertRes.rows[0];

      await client.query(
        `
          INSERT INTO audit_logs (id, user_id, action, entity, entity_id, details)
          VALUES ($1, $2, 'ATTENDANCE_RECORDED', 'attendance_records', $3, $4);
        `,
        [
          generateId('aud'),
          params.actorUserId,
          record.id,
          JSON.stringify({
            studentId: params.studentId,
            date: record.date,
            status: params.status,
            source: params.source,
            remarks: params.remarks,
            alreadyMarked: false,
          }),
        ]
      );

      return { ...record, alreadyMarked: false };
    });
  }

  async getActiveStudentIdsInGroup(classId: string): Promise<string[]> {
    const studentsRes = await query(
      `
        SELECT sga.student_id 
        FROM student_group_assignments sga
        JOIN users u ON u.id = sga.student_id AND u.is_active = true
        WHERE sga.academic_group_id = $1 AND sga.is_active = true;
      `,
      [classId]
    );
    return studentsRes.rows.map((r) => r.student_id);
  }

  async batchSimulateAttendance(
    studentIds: string[],
    presentCount: number,
    date: string
  ): Promise<void> {
    if (studentIds.length === 0) return;
    const recordIds: string[] = [];
    const statuses: string[] = [];
    const sources: string[] = [];
    const remarksList: string[] = [];

    for (let i = 0; i < studentIds.length; i++) {
      const isPresent = i < presentCount;
      recordIds.push(`att_${crypto.randomUUID().replace(/-/g, '').slice(0, 24)}`);
      statuses.push(isPresent ? 'PRESENT' : 'ABSENT');
      sources.push(isPresent ? 'TAP_SIMULATOR' : 'SYSTEM');
      remarksList.push(isPresent ? 'Virtual Gate Tap Check-in' : 'Absent (No QR Scan)');
    }

    await withTransaction(async (client) => {
      await client.query(
        `
          INSERT INTO attendance_records (id, student_id, date, status, source, remarks, recorded_at)
          SELECT id, student_id, $3::date, status, source, remarks, CURRENT_TIMESTAMP
          FROM UNNEST($1::text[], $2::text[], $4::text[], $5::text[], $6::text[])
            AS t(id, student_id, status, source, remarks)
          ON CONFLICT (student_id, date) DO UPDATE
          SET status = EXCLUDED.status,
              source = EXCLUDED.source,
              remarks = EXCLUDED.remarks,
              recorded_at = CURRENT_TIMESTAMP;
        `,
        [recordIds, studentIds, date, statuses, sources, remarksList]
      );
    });
  }

  async getClassExportData(classId: string) {
    const [classRes, rosterRes] = await Promise.all([
      query(`SELECT custom_name FROM academic_groups WHERE id = $1;`, [classId]),
      query(
        `
          SELECT 
            u.first_name, u.last_name, u.email,
            COALESCE(rfid.rfid_card_uid, 'N/A') as qr_token,
            COUNT(ar.id)::int as total_days,
            COUNT(CASE WHEN ar.status = 'PRESENT' THEN 1 END)::int as present_days,
            COUNT(CASE WHEN ar.status = 'LATE' THEN 1 END)::int as late_days,
            COUNT(CASE WHEN ar.status = 'ABSENT' THEN 1 END)::int as absent_days,
            COUNT(CASE WHEN ar.status = 'EXCUSED' THEN 1 END)::int as excused_days,
            COUNT(CASE WHEN ar.status IN ('PRESENT', 'LATE') THEN 1 END)::int as attended_days,
            ROUND(
              (COUNT(CASE WHEN ar.status IN ('PRESENT', 'LATE') THEN 1 END)::numeric
                / NULLIF(COUNT(CASE WHEN ar.status IN ('PRESENT', 'ABSENT', 'LATE') THEN 1 END), 0)::numeric) * 100,
              1
            )::float as percentage
          FROM student_group_assignments sga
          JOIN users u ON u.id = sga.student_id AND u.is_active = true
          LEFT JOIN attendance_student_mappings rfid ON rfid.student_id = u.id AND rfid.is_active = true
          LEFT JOIN attendance_records ar ON ar.student_id = u.id
          WHERE sga.academic_group_id = $1 AND sga.is_active = true
          GROUP BY u.id, u.first_name, u.last_name, u.email, rfid.rfid_card_uid
          ORDER BY u.last_name ASC;
        `,
        [classId]
      ),
    ]);

    return {
      className: classRes.rows[0]?.custom_name || 'Class',
      roster: rosterRes.rows,
    };
  }
}

export const attendanceRepository = new AttendanceRepository();
