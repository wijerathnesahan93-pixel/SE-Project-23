import { query } from '../../db/index';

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
}

export const authRepository = new AuthRepository();
