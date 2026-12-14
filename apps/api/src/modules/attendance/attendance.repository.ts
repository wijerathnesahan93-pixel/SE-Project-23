import crypto from 'node:crypto';
import { pool, query } from '../../db/index';

export class AttendanceRepository {
  async getSummaryStats(today: string) {
    const stats = await query(
      `
        SELECT 
          COUNT(DISTINCT u.id)::int as total_students,
          COUNT(DISTINCT ar.student_id) FILTER (WHERE ar.date = $1 AND ar.status = 'PRESENT')::int as present_today,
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
          SELECT sga.academic_group_id, sga.student_id
          FROM student_group_assignments sga
          JOIN users u ON u.id = sga.student_id AND u.is_active = true
          WHERE sga.is_active = true
        ),
        student_stats AS (
          SELECT 
            gs.academic_group_id,
            gs.student_id,
            COUNT(ar.id) FILTER (WHERE ar.status = 'PRESENT')::float / GREATEST(COUNT(ar.id), 1)::float as att_rate
          FROM group_students gs
          LEFT JOIN attendance_records ar ON ar.student_id = gs.student_id
          GROUP BY gs.academic_group_id, gs.student_id
        )
        SELECT 
          g.id,
          g.custom_name as name,
          l.custom_name as level_name,
          COUNT(DISTINCT gs.student_id)::int as student_count,
          COALESCE(ROUND(AVG(ss.att_rate)::numeric * 100, 1), 0)::float as average_percentage,
          COUNT(CASE WHEN ss.att_rate >= 0.8 THEN 1 END)::int as eligible_count,
          COUNT(CASE WHEN ss.att_rate < 0.8 AND ss.student_id IS NOT NULL THEN 1 END)::int as at_risk_count,
          COUNT(DISTINCT CASE WHEN ar_today.status = 'PRESENT' THEN ar_today.student_id END)::int as present_today_count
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
            COUNT(CASE WHEN ar.status = 'PRESENT' THEN 1 END)::int as attended_days,
            COALESCE(
              ROUND(
                (COUNT(CASE WHEN ar.status = 'PRESENT' THEN 1 END)::numeric / GREATEST(COUNT(ar.id), 1)::numeric) * 100, 
                1
              ),
              0
            )::float as percentage,
            MAX(CASE WHEN ar.date = CURRENT_DATE THEN ar.status ELSE 'ABSENT' END) as today_status,
            MAX(CASE WHEN ar.date = CURRENT_DATE AND ar.status = 'PRESENT' THEN ar.recorded_at ELSE NULL END) as today_recorded_at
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
      `SELECT id FROM users WHERE id = $1 OR UPPER(email) = UPPER($1) LIMIT 1`,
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
        SELECT id, status, recorded_at 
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
    const client = await pool.connect();
    try {
      await client.query('BEGIN');

      const upsertRes = await client.query(
        `
          INSERT INTO attendance_records (id, student_id, date, status, source, remarks, recorded_at)
          VALUES ($1, $2, COALESCE($3::date, CURRENT_DATE), $4, $5, $6, CURRENT_TIMESTAMP)
          ON CONFLICT (student_id, date) DO UPDATE 
          SET status = EXCLUDED.status, 
              source = EXCLUDED.source, 
              remarks = EXCLUDED.remarks, 
              recorded_at = CURRENT_TIMESTAMP
          RETURNING id, student_id, date, status, source, remarks, recorded_at;
        `,
        [
          params.recordId,
          params.studentId,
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
          `aud_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
          params.actorUserId,
          record.id,
          JSON.stringify({
            studentId: params.studentId,
            date: record.date,
            status: params.status,
            source: params.source,
            remarks: params.remarks,
            alreadyMarked: params.alreadyMarked,
          }),
        ]
      );

      await client.query('COMMIT');
      return record;
    } catch (err) {
      await client.query('ROLLBACK');
      throw err;
    } finally {
      client.release();
    }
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
    const client = await pool.connect();
    try {
      await client.query('BEGIN');

      for (let i = 0; i < studentIds.length; i++) {
        const sId = studentIds[i];
        const isPresent = i < presentCount;
        const recordId = `att_${crypto.randomUUID().replace(/-/g, '').slice(0, 24)}`;
        const status = isPresent ? 'PRESENT' : 'ABSENT';
        const source = isPresent ? 'TAP_SIMULATOR' : 'SYSTEM';
        const remarks = isPresent ? 'Virtual Gate Tap Check-in' : 'Absent (No QR Scan)';

        await client.query(
          `
            INSERT INTO attendance_records (id, student_id, date, status, source, remarks, recorded_at)
            VALUES ($1, $2, $3, $4, $5, $6, CURRENT_TIMESTAMP)
            ON CONFLICT (student_id, date) DO UPDATE 
            SET status = EXCLUDED.status, 
                source = EXCLUDED.source, 
                remarks = EXCLUDED.remarks, 
                recorded_at = CURRENT_TIMESTAMP;
          `,
          [recordId, sId, date, status, source, remarks]
        );
      }

      await client.query('COMMIT');
    } catch (err) {
      await client.query('ROLLBACK');
      throw err;
    } finally {
      client.release();
    }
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
            COUNT(CASE WHEN ar.status = 'PRESENT' THEN 1 END)::int as attended_days,
            COALESCE(ROUND((COUNT(CASE WHEN ar.status = 'PRESENT' THEN 1 END)::numeric / GREATEST(COUNT(ar.id), 1)::numeric) * 100, 1), 0)::float as percentage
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
