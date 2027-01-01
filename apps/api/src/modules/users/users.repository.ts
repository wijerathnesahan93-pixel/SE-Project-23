import crypto from 'node:crypto';
import { ConflictError } from '../../core/AppError';
import { query, withTransaction } from '../../db/index';
import { generateId } from '../../lib/id';

export class UsersRepository {
  async fetchUsersInitData() {
    const [usersResult, statsResult, cohortsResult, subjectsResult] = await Promise.all([
      query(`
        SELECT 
          u.id, u.email, u.first_name, u.last_name, u.role, u.is_active, u.created_at,
          u.specialization_subject_id,
          rfid.rfid_card_uid, ag.custom_name as group_name, al.custom_name as level_name,
          s_spec.name as specialization_name, s_spec.code as specialization_code,
          (
            SELECT STRING_AGG(DISTINCT s.name, ', ')
            FROM teacher_assignments ta
            JOIN subjects s ON s.id = ta.subject_id
            WHERE ta.teacher_id = u.id
          ) as teacher_subjects,
          (
            SELECT CONCAT(stu.first_name, ' ', stu.last_name)
            FROM parent_student_links psl
            JOIN users stu ON stu.id = psl.student_id
            WHERE psl.parent_id = u.id
            LIMIT 1
          ) as linked_child_name
        FROM users u
        LEFT JOIN subjects s_spec ON s_spec.id = u.specialization_subject_id
        LEFT JOIN attendance_student_mappings rfid ON rfid.student_id = u.id AND rfid.is_active = true
        LEFT JOIN student_group_assignments sga ON sga.student_id = u.id AND sga.is_active = true
        LEFT JOIN academic_groups ag ON ag.id = sga.academic_group_id
        LEFT JOIN academic_levels al ON al.id = ag.academic_level_id
        ORDER BY u.created_at DESC;
      `),
      query(`
        SELECT role, is_active, count(*)::int as count
        FROM users
        GROUP BY role, is_active;
      `),
      query(`
        SELECT 
          g.id, g.custom_name as name,
          COALESCE(g.class_code, 'LPF-CLS-' || SUBSTRING(g.id, 5, 2)) as class_code,
          COALESCE(g.stream, 'General Primary') as stream,
          COALESCE(l.custom_name, 'Cambridge International') as level_name,
          COALESCE(g.cambridge_stage, 'ADVANCED') as cambridge_stage,
          COALESCE(g.year_group, 'Year 12') as year_group,
          COALESCE(g.badge_color, 'purple') as badge_color
        FROM academic_groups g
        LEFT JOIN academic_levels l ON l.id = g.academic_level_id
        ORDER BY g.created_at ASC;
      `),
      query(`
        SELECT s.id, s.name, s.code, s.key_stage, s.exam_board, s.pathway
        FROM subjects s
        ORDER BY s.name ASC;
      `),
    ]);

    return {
      users: usersResult.rows,
      stats: statsResult.rows,
      cohorts: cohortsResult.rows,
      subjects: subjectsResult.rows,
    };
  }

  async findUsers(filters: {
    role?: string;
    status?: string;
    q?: string;
    limit: number;
    offset: number;
  }) {
    let sql = `
      SELECT 
        u.id, u.email, u.first_name, u.last_name, u.role, u.is_active, u.created_at,
        COUNT(*) OVER()::int as total_count,
        rfid.rfid_card_uid, ag.custom_name as group_name, al.custom_name as level_name,
        (
          SELECT STRING_AGG(DISTINCT s.name, ', ')
          FROM teacher_assignments ta
          JOIN subjects s ON s.id = ta.subject_id
          WHERE ta.teacher_id = u.id
        ) as teacher_subjects,
        (
          SELECT CONCAT(stu.first_name, ' ', stu.last_name)
          FROM parent_student_links psl
          JOIN users stu ON stu.id = psl.student_id
          WHERE psl.parent_id = u.id
          LIMIT 1
        ) as linked_child_name,
        u.specialization_subject_id,
        s_spec.name as specialization_name,
        s_spec.code as specialization_code
      FROM users u
      LEFT JOIN subjects s_spec ON s_spec.id = u.specialization_subject_id
      LEFT JOIN attendance_student_mappings rfid ON rfid.student_id = u.id AND rfid.is_active = true
      LEFT JOIN student_group_assignments sga ON sga.student_id = u.id AND sga.is_active = true
      LEFT JOIN academic_groups ag ON ag.id = sga.academic_group_id
      LEFT JOIN academic_levels al ON al.id = ag.academic_level_id
      WHERE 1=1
    `;
    const params: unknown[] = [];

    if (filters.role && filters.role !== 'ALL') {
      params.push(filters.role);
      sql += ` AND u.role = $${params.length}`;
    }

    if (filters.status && filters.status !== 'ALL') {
      params.push(filters.status === 'ACTIVE');
      sql += ` AND u.is_active = $${params.length}`;
    }

    if (filters.q && filters.q.trim()) {
      const term = `%${filters.q.trim().toLowerCase()}%`;
      params.push(term);
      const idx = params.length;
      sql += ` AND (LOWER(u.first_name) LIKE $${idx} OR LOWER(u.last_name) LIKE $${idx} OR LOWER(u.email) LIKE $${idx} OR LOWER(COALESCE(rfid.rfid_card_uid, '')) LIKE $${idx})`;
    }

    params.push(filters.limit, filters.offset);
    sql += ` ORDER BY u.created_at DESC LIMIT $${params.length - 1} OFFSET $${params.length};`;

    const [result, statsQuery] = await Promise.all([
      query(sql, params),
      query(`SELECT role, is_active, count(*)::int as count FROM users GROUP BY role, is_active;`),
    ]);

    const total =
      result.rows.length > 0 && result.rows[0].total_count !== undefined
        ? Number(result.rows[0].total_count)
        : 0;

    return {
      users: result.rows,
      stats: statsQuery.rows,
      total,
    };
  }

  async findUserByEmail(cleanEmail: string) {
    const res = await query(`SELECT id FROM users WHERE LOWER(email) = $1`, [cleanEmail]);
    return res.rows[0] || null;
  }

  async findUserById(id: string) {
    const res = await query(`SELECT id, email, role, is_active FROM users WHERE id = $1`, [id]);
    return res.rows[0] || null;
  }

  async findEmailCollision(cleanEmail: string, excludeUserId: string) {
    const res = await query(
      `SELECT id FROM users WHERE LOWER(email) = $1 AND id != $2`,
      [cleanEmail, excludeUserId]
    );
    return (res.rowCount ?? 0) > 0;
  }

  async createUserTransaction(params: {
    userId: string;
    cleanEmail: string;
    passwordHash: string;
    firstName: string;
    lastName: string;
    role: string;
    subjectId?: string;
    qrToken: string;
    classId?: string;
    linkedStudentId?: string;
    actorUserId: string;
  }) {
    await withTransaction(async (client) => {
      await client.query(
        `INSERT INTO users (id, email, password_hash, first_name, last_name, role, specialization_subject_id, is_active, created_at, updated_at)
         VALUES ($1, $2, $3, $4, $5, $6, $7, TRUE, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP)`,
        [
          params.userId,
          params.cleanEmail,
          params.passwordHash,
          params.firstName,
          params.lastName,
          params.role,
          params.role === 'TEACHER' && params.subjectId ? params.subjectId : null,
        ]
      );

      if (params.role === 'STUDENT' && params.qrToken) {
        await client.query(
          `INSERT INTO attendance_student_mappings (id, student_id, provider, rfid_card_uid, is_active)
           VALUES ($1, $2, 'DIGITAL_QR', $3, TRUE)
           ON CONFLICT (rfid_card_uid) DO UPDATE SET student_id = EXCLUDED.student_id`,
          [`map_${crypto.randomUUID().replace(/-/g, '').slice(0, 16)}`, params.userId, params.qrToken]
        );
      }

      if (params.role === 'STUDENT' && params.classId) {
        const yrRes = await client.query(
          `SELECT id FROM academic_years WHERE is_active = true ORDER BY created_at DESC LIMIT 1`
        );
        const yearId = yrRes.rows[0]?.id || 'ay_2026';
        const sgaId = `sga_${crypto.randomUUID().replace(/-/g, '').slice(0, 16)}`;

        await client.query(
          `UPDATE student_group_assignments
           SET is_active = FALSE, status = 'TRANSFERRED', left_at = CURRENT_TIMESTAMP
           WHERE student_id = $1 AND academic_year_id = $2 AND is_active = TRUE AND academic_group_id <> $3`,
          [params.userId, yearId, params.classId]
        );

        const existingSga = await client.query(
          `SELECT id FROM student_group_assignments
           WHERE student_id = $1 AND academic_year_id = $2 AND academic_group_id = $3 AND is_active = TRUE
           LIMIT 1`,
          [params.userId, yearId, params.classId]
        );

        const effectiveSgaId = existingSga.rows[0]?.id || sgaId;
        if (!existingSga.rows[0]) {
          await client.query(
            `INSERT INTO student_group_assignments (id, student_id, academic_group_id, academic_year_id, is_active, status, enrolled_at)
             VALUES ($1, $2, $3, $4, TRUE, 'ACTIVE', CURRENT_TIMESTAMP)`,
            [effectiveSgaId, params.userId, params.classId, yearId]
          );
        }

        await client.query(
          `INSERT INTO subject_enrollments (id, student_id, subject_id, academic_year_id, class_enrollment_id, academic_group_id)
           SELECT 'se_' || SUBSTRING(MD5(RANDOM()::text || s.subject_id), 1, 16), $1, s.subject_id, $2, $4, $3
           FROM (SELECT DISTINCT subject_id FROM teacher_assignments WHERE academic_group_id = $3 AND academic_year_id = $2) s
           ON CONFLICT (student_id, subject_id, academic_year_id)
           DO UPDATE SET status = 'ACTIVE', withdrawn_at = NULL, class_enrollment_id = EXCLUDED.class_enrollment_id, academic_group_id = EXCLUDED.academic_group_id`,
          [params.userId, yearId, params.classId, effectiveSgaId]
        );
      } else if (params.role === 'PARENT' && params.linkedStudentId) {
        await client.query(
          `INSERT INTO parent_student_links (id, parent_id, student_id)
           VALUES ($1, $2, $3)
           ON CONFLICT (parent_id, student_id) DO NOTHING;`,
          [
            `psl_${crypto.randomUUID().replace(/-/g, '').slice(0, 16)}`,
            params.userId,
            params.linkedStudentId,
          ]
        );
      }

      await client.query(
        `INSERT INTO audit_logs (id, user_id, action, entity, entity_id, details)
         VALUES ($1, $2, 'USER_CREATED', 'users', $3, $4)`,
        [
          `aud_${crypto.randomUUID().replace(/-/g, '').slice(0, 16)}`,
          params.actorUserId,
          params.userId,
          JSON.stringify({
            email: params.cleanEmail,
            role: params.role,
            name: `${params.firstName} ${params.lastName}`,
          }),
        ]
      );
    });
  }

  async updateUserWithAudit(params: {
    id: string;
    firstName?: string;
    lastName?: string;
    cleanEmail: string;
    role?: string;
    specializationSubjectId?: string | null;
    actorUserId: string;
  }) {
    const hasSpecUpdate = params.specializationSubjectId !== undefined;
    await withTransaction(async (client) => {
      const prevRes = await client.query(`SELECT role FROM users WHERE id = $1 LIMIT 1`, [params.id]);
      const previousRole = prevRes.rows[0]?.role;

      await client.query(
        `UPDATE users 
         SET first_name = COALESCE($1, first_name),
             last_name = COALESCE($2, last_name),
             email = $3,
             role = COALESCE($4, role),
             specialization_subject_id = CASE WHEN $5::boolean THEN $6 ELSE specialization_subject_id END,
             updated_at = CURRENT_TIMESTAMP
         WHERE id = $7`,
        [
          params.firstName ?? null,
          params.lastName ?? null,
          params.cleanEmail,
          params.role ?? null,
          hasSpecUpdate,
          params.specializationSubjectId ?? null,
          params.id,
        ]
      );

      if (params.role && previousRole && params.role !== previousRole) {
        await client.query(
          `UPDATE user_sessions SET is_revoked = TRUE WHERE user_id = $1 AND is_revoked = FALSE`,
          [params.id]
        );
      }

      await client.query(
        `INSERT INTO audit_logs (id, user_id, action, entity, entity_id, details)
         VALUES ($1, $2, 'USER_UPDATED', 'users', $3, $4)`,
        [
          generateId('aud'),
          params.actorUserId,
          params.id,
          JSON.stringify({
            email: params.cleanEmail,
            role: params.role,
            name: `${params.firstName || ''} ${params.lastName || ''}`.trim(),
          }),
        ]
      );
    });
  }

  async toggleUserStatusWithAudit(params: {
    id: string;
    email: string;
    newStatus: boolean;
    actorUserId: string;
  }) {
    await withTransaction(async (client) => {
      await client.query(
        `UPDATE users SET is_active = $1, updated_at = CURRENT_TIMESTAMP WHERE id = $2`,
        [params.newStatus, params.id]
      );

      if (!params.newStatus) {
        await client.query(`UPDATE user_sessions SET is_revoked = TRUE WHERE user_id = $1`, [params.id]);
      }

      await client.query(
        `INSERT INTO audit_logs (id, user_id, action, entity, entity_id, details)
         VALUES ($1, $2, $3, 'users', $4, $5)`,
        [
          generateId('aud'),
          params.actorUserId,
          params.newStatus ? 'USER_ACTIVATED' : 'USER_DEACTIVATED',
          params.id,
          JSON.stringify({ email: params.email, newStatus: params.newStatus }),
        ]
      );
    });
  }

  async deleteUserWithAudit(id: string, email: string, actorUserId: string) {
    await withTransaction(async (client) => {
      const recordCheck = await client.query(
        `SELECT
           EXISTS(SELECT 1 FROM assignments WHERE created_by = $1) AS has_assignments,
           EXISTS(SELECT 1 FROM submissions WHERE student_id = $1) AS has_submissions,
           EXISTS(SELECT 1 FROM physical_exam_marks WHERE student_id = $1 OR recorded_by = $1) AS has_marks,
           EXISTS(SELECT 1 FROM term_reports WHERE student_id = $1) AS has_reports`,
        [id]
      );
      const flags = recordCheck.rows[0];
      if (flags?.has_assignments || flags?.has_submissions || flags?.has_marks || flags?.has_reports) {
        throw new ConflictError(
          'Cannot permanently delete a user with existing academic records, submissions, marks, or reports. Deactivate the account instead to preserve historical integrity.',
          'USER_HAS_ACADEMIC_RECORDS'
        );
      }

      await client.query(`DELETE FROM users WHERE id = $1`, [id]);
      await client.query(
        `INSERT INTO audit_logs (id, user_id, action, entity, entity_id, details)
         VALUES ($1, $2, 'USER_DELETED', 'users', $3, $4)`,
        [
          generateId('aud'),
          actorUserId,
          id,
          JSON.stringify({ deletedEmail: email }),
        ]
      );
    });
  }

  async fetchParentStudentLinksData() {
    const [linksRes, candidatesRes, groupsRes] = await Promise.all([
      query(`
        SELECT 
          psl.id AS link_id, psl.created_at AS link_created_at,
          p.id AS parent_id, p.first_name AS parent_first_name, p.last_name AS parent_last_name, p.email AS parent_email,
          s.id AS student_id, s.first_name AS student_first_name, s.last_name AS student_last_name, s.email AS student_email,
          ag.custom_name AS academic_group_name, al.custom_name AS academic_level_name
        FROM parent_student_links psl
        JOIN users p ON p.id = psl.parent_id
        JOIN users s ON s.id = psl.student_id
        LEFT JOIN student_group_assignments sga ON sga.student_id = s.id AND sga.is_active = true
        LEFT JOIN academic_groups ag ON ag.id = sga.academic_group_id
        LEFT JOIN academic_levels al ON al.id = ag.academic_level_id
        ORDER BY psl.created_at DESC;
      `),
      query(`
        SELECT u.id, u.first_name, u.last_name, u.email, u.role, ag.custom_name as academic_group
        FROM users u
        LEFT JOIN student_group_assignments sga ON sga.student_id = u.id AND sga.is_active = true
        LEFT JOIN academic_groups ag ON ag.id = sga.academic_group_id
        WHERE u.role IN ('PARENT', 'STUDENT') AND u.is_active = true
        ORDER BY u.first_name ASC;
      `),
      query(`
        SELECT id, custom_name as name, class_code 
        FROM academic_groups 
        ORDER BY custom_name ASC;
      `),
    ]);

    return {
      links: linksRes.rows,
      candidates: candidatesRes.rows,
      groups: groupsRes.rows,
    };
  }

  async createManualParent(
    parentId: string,
    firstName: string,
    lastName: string,
    email: string,
    passwordHash: string
  ): Promise<string> {
    const existing = await query(
      `SELECT id, role, is_active FROM users WHERE LOWER(email) = LOWER($1) LIMIT 1;`,
      [email]
    );
    if (existing.rows.length > 0) {
      const row = existing.rows[0];
      if (row.role !== 'PARENT' || !row.is_active) {
        throw new ConflictError(
          'Cannot link an inactive or non-parent account using this email address.',
          'EMAIL_CONFLICT'
        );
      }
      return String(row.id);
    }

    const res = await query(
      `INSERT INTO users (id, first_name, last_name, email, password_hash, role, is_active)
       VALUES ($1, $2, $3, LOWER($4), $5, 'PARENT', true)
       RETURNING id;`,
      [parentId, firstName, lastName, email, passwordHash]
    );
    return res.rows[0]?.id || parentId;
  }

  async linkStudentsToParent(parentId: string, studentIds: string[]) {
    const cleanIds = studentIds.filter(Boolean);
    if (cleanIds.length === 0) return;
    const linkIds = cleanIds.map(() => generateId('psl'));
    await query(
      `INSERT INTO parent_student_links (id, parent_id, student_id)
       SELECT id, $2, student_id
       FROM UNNEST($1::text[], $3::text[]) AS t(id, student_id)
       ON CONFLICT (parent_id, student_id) DO NOTHING;`,
      [linkIds, parentId, cleanIds]
    );
  }

  async countActiveAdminsExcluding(excludeUserId: string): Promise<number> {
    const res = await query(
      `SELECT COUNT(*)::int AS cnt FROM users WHERE role = 'ADMIN' AND is_active = true AND id <> $1;`,
      [excludeUserId]
    );
    return Number(res.rows[0]?.cnt ?? 0);
  }

  async replaceParentStudentLinks(parentId: string, studentIds: string[]) {
    const cleanIds = Array.from(new Set(studentIds.map(String).filter(Boolean)));
    await withTransaction(async (client) => {
      if (cleanIds.length === 0) {
        await client.query(`DELETE FROM parent_student_links WHERE parent_id = $1;`, [parentId]);
        return;
      }
      await client.query(
        `DELETE FROM parent_student_links WHERE parent_id = $1 AND NOT (student_id = ANY($2::text[]));`,
        [parentId, cleanIds]
      );
      const linkIds = cleanIds.map(() => generateId('psl'));
      await client.query(
        `INSERT INTO parent_student_links (id, parent_id, student_id)
         SELECT id, $2, student_id
         FROM UNNEST($1::text[], $3::text[]) AS t(id, student_id)
         ON CONFLICT (parent_id, student_id) DO NOTHING;`,
        [linkIds, parentId, cleanIds]
      );
    });
  }

  async unlinkStudentsFromParent(parentId: string, studentIds: string[]) {
    const cleanIds = Array.from(new Set(studentIds.map(String).filter(Boolean)));
    if (cleanIds.length === 0) return;
    await query(
      `DELETE FROM parent_student_links WHERE parent_id = $1 AND student_id = ANY($2::text[]);`,
      [parentId, cleanIds]
    );
  }

  async unlinkStudentFromParent(parentId: string, studentId: string) {
    await query(
      `DELETE FROM parent_student_links WHERE parent_id = $1 AND student_id = $2;`,
      [parentId, studentId]
    );
  }

  async unlinkAllFromParent(parentId: string) {
    await query(`DELETE FROM parent_student_links WHERE parent_id = $1;`, [parentId]);
  }
}

export const usersRepository = new UsersRepository();
