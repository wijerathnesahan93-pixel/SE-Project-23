import { query, withTransaction } from '../../db/index';
import { generateId } from '../../lib/id';

export interface UserAuthRow {
  id: string;
  email: string;
  password_hash: string;
  first_name: string;
  last_name: string;
  role: string;
  is_active: boolean;
}

export interface CurrentTermRow {
  id: string;
  name: string;
  year: number;
}

export interface InstituteSettingsRow {
  id: string;
  name: string;
  logo_url: string | null;
  primary_color: string | null;
  address: string | null;
  telephone: string | null;
  hotline: string | null;
  email: string | null;
  website: string | null;
  motto: string | null;
}

export interface PasswordResetTokenRow {
  id: string;
  user_id: string;
  token_hash: string;
  attempt_count: number;
}

/**
 * Data Access Layer for Identity, Session Management, and Public Institute Context.
 */
export class AuthRepository {
  async findUserByEmail(cleanEmail: string): Promise<UserAuthRow | null> {
    const userRes = await query(
      `SELECT id, email, password_hash, first_name, last_name, role, is_active 
       FROM users 
       WHERE LOWER(email) = $1`,
      [cleanEmail]
    );
    return (userRes.rows[0] as UserAuthRow) || null;
  }

  async createSession(params: {
    sessionId: string;
    userId: string;
    tokenHash: string;
    ipAddress: string;
    userAgent: string;
    expiresAt: Date;
  }): Promise<void> {
    await query(
      `INSERT INTO user_sessions (id, user_id, token_hash, ip_address, user_agent, is_revoked, expires_at)
       VALUES ($1, $2, $3, $4, $5, FALSE, $6)`,
      [
        params.sessionId,
        params.userId,
        params.tokenHash,
        params.ipAddress,
        params.userAgent,
        params.expiresAt,
      ]
    );
  }

  async revokeSessionByTokenHash(tokenHash: string): Promise<void> {
    await query(
      `UPDATE user_sessions 
       SET is_revoked = TRUE 
       WHERE token_hash = $1`,
      [tokenHash]
    );
  }

  async logAuthAudit(params: {
    userId: string;
    action: 'LOGIN_SUCCESS' | 'LOGOUT';
    ipAddress?: string;
  }): Promise<void> {
    try {
      await query(
        `INSERT INTO audit_logs (id, user_id, action, entity, entity_id, ip_address)
         VALUES ($1, $2, $3, 'users', $2, $4)`,
        [
          generateId('aud'),
          params.userId,
          params.action,
          params.ipAddress || null,
        ]
      );
    } catch (err) {
      console.error('[AuthAudit]: Failed to persist auth audit log:', err);
    }
  }

  async findCurrentTermForStudent(studentId: string): Promise<CurrentTermRow | null> {
    const res = await query(
      `
        SELECT t.id, t.name, EXTRACT(YEAR FROM t.start_date)::int AS year, t.start_date, t.created_at
        FROM academic_terms t
        WHERE t.academic_group_id IN (
          SELECT sga.academic_group_id
          FROM student_group_assignments sga
          WHERE sga.student_id = $1 AND sga.is_active = true
        )
          AND COALESCE(t.status, 'in-progress') <> 'completed'
        ORDER BY 
          t.is_current_session DESC,
          (CURRENT_DATE BETWEEN t.start_date AND t.end_date) DESC,
          CASE COALESCE(t.status, 'in-progress')
            WHEN 'in-progress' THEN 0
            WHEN 'upcoming' THEN 1
            ELSE 2
          END ASC,
          t.start_date DESC,
          t.created_at DESC
        LIMIT 1
      `,
      [studentId]
    );
    return (res.rows[0] as CurrentTermRow) || null;
  }

  async findCurrentTermForTeacher(teacherId: string): Promise<CurrentTermRow | null> {
    const res = await query(
      `
        SELECT t.id, t.name, EXTRACT(YEAR FROM t.start_date)::int AS year, t.start_date, t.created_at
        FROM academic_terms t
        WHERE t.academic_group_id IN (
          SELECT ta.academic_group_id
          FROM teacher_assignments ta
          WHERE ta.teacher_id = $1
        )
          AND COALESCE(t.status, 'in-progress') <> 'completed'
        ORDER BY 
          t.is_current_session DESC,
          (CURRENT_DATE BETWEEN t.start_date AND t.end_date) DESC,
          CASE COALESCE(t.status, 'in-progress')
            WHEN 'in-progress' THEN 0
            WHEN 'upcoming' THEN 1
            ELSE 2
          END ASC,
          t.start_date DESC,
          t.created_at DESC
        LIMIT 1
      `,
      [teacherId]
    );
    return (res.rows[0] as CurrentTermRow) || null;
  }

  async findCurrentTermForParent(parentId: string): Promise<CurrentTermRow | null> {
    const res = await query(
      `
        SELECT t.id, t.name, EXTRACT(YEAR FROM t.start_date)::int AS year, t.start_date, t.created_at
        FROM academic_terms t
        WHERE t.academic_group_id IN (
          SELECT sga.academic_group_id
          FROM parent_student_links psl
          JOIN student_group_assignments sga ON sga.student_id = psl.student_id AND sga.is_active = true
          WHERE psl.parent_id = $1
        )
          AND COALESCE(t.status, 'in-progress') <> 'completed'
        ORDER BY 
          t.is_current_session DESC,
          (CURRENT_DATE BETWEEN t.start_date AND t.end_date) DESC,
          CASE COALESCE(t.status, 'in-progress')
            WHEN 'in-progress' THEN 0
            WHEN 'upcoming' THEN 1
            ELSE 2
          END ASC,
          t.start_date DESC,
          t.created_at DESC
        LIMIT 1
      `,
      [parentId]
    );
    if (res.rows[0]) {
      return res.rows[0] as CurrentTermRow;
    }
    return this.findCurrentTermForAdmin();
  }

  async findCurrentTermForAdmin(): Promise<CurrentTermRow | null> {
    const res = await query(
      `
        SELECT id, name, EXTRACT(YEAR FROM start_date)::int AS year, start_date, created_at
        FROM academic_terms
        WHERE COALESCE(status, 'in-progress') <> 'completed'
        ORDER BY 
          is_current_session DESC,
          (CURRENT_DATE BETWEEN start_date AND end_date) DESC,
          CASE COALESCE(status, 'in-progress')
            WHEN 'in-progress' THEN 0
            WHEN 'upcoming' THEN 1
            ELSE 2
          END ASC,
          start_date DESC,
          created_at DESC
        LIMIT 1
      `
    );
    return (res.rows[0] as CurrentTermRow) || null;
  }

  async findInstituteSettings(): Promise<InstituteSettingsRow | null> {
    const instRes = await query(`
      SELECT id, name, logo_url, primary_color, address, telephone, hotline, email, website, motto
      FROM institute_settings
      LIMIT 1;
    `);
    return (instRes.rows[0] as InstituteSettingsRow) || null;
  }

  async createPasswordResetOtp(params: {
    id: string;
    userId: string;
    tokenHash: string;
    expiresAt: Date;
  }): Promise<void> {
    await withTransaction(async (client) => {
      await client.query(
        `UPDATE password_reset_tokens
         SET used_at = CURRENT_TIMESTAMP
         WHERE user_id = $1 AND used_at IS NULL`,
        [params.userId]
      );
      await client.query(
        `INSERT INTO password_reset_tokens (id, user_id, token_hash, expires_at, attempt_count)
         VALUES ($1, $2, $3, $4, 0)`,
        [params.id, params.userId, params.tokenHash, params.expiresAt]
      );
    });
  }

  async deletePasswordResetTokenById(id: string): Promise<void> {
    await query(`DELETE FROM password_reset_tokens WHERE id = $1`, [id]);
  }

  async findLatestActivePasswordResetTokenByUserId(
    userId: string
  ): Promise<PasswordResetTokenRow | null> {
    const res = await query(
      `SELECT id, user_id, token_hash, COALESCE(attempt_count, 0)::int AS attempt_count
       FROM password_reset_tokens
       WHERE user_id = $1
         AND used_at IS NULL
         AND expires_at > CURRENT_TIMESTAMP
       ORDER BY created_at DESC
       LIMIT 1`,
      [userId]
    );
    return (res.rows[0] as PasswordResetTokenRow) || null;
  }

  async recordFailedPasswordResetAttempt(
    resetTokenId: string,
    maxAttempts: number
  ): Promise<number> {
    const res = await query(
      `UPDATE password_reset_tokens
       SET attempt_count = COALESCE(attempt_count, 0) + 1,
           used_at = CASE
             WHEN COALESCE(attempt_count, 0) + 1 >= $2 THEN CURRENT_TIMESTAMP
             ELSE used_at
           END
       WHERE id = $1
       RETURNING COALESCE(attempt_count, 0)::int AS attempt_count`,
      [resetTokenId, maxAttempts]
    );
    return res.rows[0]?.attempt_count ?? maxAttempts;
  }

  async completePasswordReset(params: {
    resetTokenId: string;
    userId: string;
    newPasswordHash: string;
    ipAddress: string;
  }): Promise<void> {
    await withTransaction(async (client) => {
      await client.query(`UPDATE users SET password_hash = $1, updated_at = CURRENT_TIMESTAMP WHERE id = $2`, [
        params.newPasswordHash,
        params.userId,
      ]);
      await client.query(
        `UPDATE password_reset_tokens SET used_at = CURRENT_TIMESTAMP WHERE id = $1 OR (user_id = $2 AND used_at IS NULL)`,
        [params.resetTokenId, params.userId]
      );
      await client.query(`UPDATE user_sessions SET is_revoked = TRUE WHERE user_id = $1`, [params.userId]);
      await client.query(
        `INSERT INTO audit_logs (id, user_id, action, entity, entity_id, ip_address, details)
         VALUES ($1, $2, 'PASSWORD_RESET_COMPLETED', 'users', $3, $4, $5)`,
        [
          generateId('aud'),
          params.userId,
          params.userId,
          params.ipAddress,
          JSON.stringify({ revokedAllSessions: true }),
        ]
      );
    });
  }

  async updatePasswordHash(userId: string, newPasswordHash: string): Promise<void> {
    await query(`UPDATE users SET password_hash = $1, updated_at = CURRENT_TIMESTAMP WHERE id = $2`, [
      newPasswordHash,
      userId,
    ]);
  }
}

export const authRepository = new AuthRepository();
