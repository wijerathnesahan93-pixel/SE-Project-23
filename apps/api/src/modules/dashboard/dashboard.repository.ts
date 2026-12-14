import { query } from '../../db/index';

export interface DashboardMetricsRow {
  user_counts: Record<string, number> | null;
  total_groups: number | null;
  active_period: { year_name: string; term_name: string | null } | null;
  institute: { name: string; email?: string; address?: string } | null;
  linked_parents: number | null;
  total_parents: number | null;
  allocated_teachers: number | null;
  total_teachers: number | null;
}

export interface GroupAttendanceRow {
  id: string;
  level_name: string;
  group_name: string;
  student_count: number;
  present_count: number;
}

export interface AuditActivityRow {
  id: string;
  action: string;
  entity: string;
  details: unknown;
  created_at: string;
  first_name: string | null;
  last_name: string | null;
  role: string | null;
}

export interface RecentUserRow {
  id: string;
  first_name: string;
  last_name: string;
  email: string;
  role: string;
  created_at: string;
}

/**
 * Data Access Layer for Admin Dashboard aggregations.
 * Pure SQL execution without business formatting or HTTP dependencies.
 */
export class DashboardRepository {
  async fetchAdminOverviewData(): Promise<{
    metrics: DashboardMetricsRow;
    groups: GroupAttendanceRow[];
    auditLogs: AuditActivityRow[];
  }> {
    const [metricsRes, groupsQuery, auditQuery] = await Promise.all([
      query(`
        SELECT
          (SELECT json_object_agg(role, count) FROM (SELECT role, count(*)::int as count FROM users WHERE is_active = true GROUP BY role) r) as user_counts,
          (SELECT count(*)::int FROM academic_groups) as total_groups,
          (SELECT row_to_json(ay) FROM (SELECT y.year_name, t.name as term_name FROM academic_years y LEFT JOIN academic_terms t ON t.academic_year_id = y.id WHERE y.is_active = true ORDER BY t.created_at ASC LIMIT 1) ay) as active_period,
          (SELECT row_to_json(inst) FROM (SELECT name, email, address FROM institute_settings LIMIT 1) inst) as institute,
          (SELECT count(DISTINCT parent_id)::int FROM parent_student_links) as linked_parents,
          (SELECT count(*)::int FROM users WHERE role = 'PARENT' AND is_active = true) as total_parents,
          (SELECT count(DISTINCT teacher_id)::int FROM teacher_assignments) as allocated_teachers,
          (SELECT count(*)::int FROM users WHERE role = 'TEACHER' AND is_active = true) as total_teachers
      `),
      query(`
        SELECT 
          g.id,
          l.custom_name as level_name,
          g.custom_name as group_name,
          COUNT(DISTINCT CASE WHEN u.is_active = true THEN sga.student_id END)::int as student_count,
          COUNT(DISTINCT CASE WHEN ar.status = 'PRESENT' AND u.is_active = true THEN ar.student_id END)::int as present_count
        FROM academic_groups g
        JOIN academic_levels l ON g.academic_level_id = l.id
        LEFT JOIN student_group_assignments sga ON sga.academic_group_id = g.id AND sga.is_active = true
        LEFT JOIN users u ON u.id = sga.student_id AND u.is_active = true
        LEFT JOIN attendance_records ar ON ar.student_id = sga.student_id AND ar.date = CURRENT_DATE
        GROUP BY g.id, l.custom_name, g.custom_name
        ORDER BY l.custom_name ASC, g.custom_name ASC;
      `),
      query(`
        SELECT a.id, a.action, a.entity, a.details, a.created_at,
               u.first_name, u.last_name, u.role
        FROM audit_logs a
        LEFT JOIN users u ON u.id = a.user_id
        ORDER BY a.created_at DESC
        LIMIT 5;
      `),
    ]);

    return {
      metrics: (metricsRes.rows[0] || {}) as DashboardMetricsRow,
      groups: groupsQuery.rows as GroupAttendanceRow[],
      auditLogs: auditQuery.rows as AuditActivityRow[],
    };
  }

  async fetchRecentRegisteredUsers(limit = 4): Promise<RecentUserRow[]> {
    const recentUsersQuery = await query(
      `
        SELECT id, first_name, last_name, email, role, created_at
        FROM users
        ORDER BY created_at DESC
        LIMIT $1;
      `,
      [limit]
    );

    return recentUsersQuery.rows as RecentUserRow[];
  }
}

export const dashboardRepository = new DashboardRepository();
