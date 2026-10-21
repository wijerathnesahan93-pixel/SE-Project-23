import { Router } from 'express';
import { query } from '../db/index';

export const adminRouter = Router();

// GET /api/v1/admin/dashboard-overview
// Real-time fresh data for the Admin Dashboard
adminRouter.get('/dashboard-overview', async (req, res, next) => {
  try {
    // 1. Live counts by role from users table
    const userCountsQuery = await query(`
      SELECT role, count(*)::int as count 
      FROM users 
      WHERE is_active = true 
      GROUP BY role;
    `);
    const countsMap: Record<string, number> = { STUDENT: 0, TEACHER: 0, PARENT: 0, ADMIN: 0 };
    userCountsQuery.rows.forEach((r) => {
      countsMap[r.role] = r.count;
    });

    // 2. Academic Groups Count
    const groupsCountQuery = await query(`SELECT count(*)::int as count FROM academic_groups;`);
    const totalGroups = groupsCountQuery.rows[0]?.count || 0;

    // 3. Active Year and Term
    const activePeriodQuery = await query(`
      SELECT y.year_name, t.name as term_name
      FROM academic_years y
      LEFT JOIN academic_terms t ON t.academic_year_id = y.id
      WHERE y.is_active = true
      ORDER BY t.created_at ASC
      LIMIT 1;
    `);
    const activeYearName = activePeriodQuery.rows[0]?.year_name || 'Academic Year 2026';
    const activeTermName = activePeriodQuery.rows[0]?.term_name || 'Term 1';

    // 4. Institute Info
    const instituteQuery = await query(`SELECT name, email, address FROM institute_settings LIMIT 1;`);
    const institute = instituteQuery.rows[0] || { name: 'LPF Academy Dehiwala' };

    // 5. Parent-Student Link Percentage
    const parentLinkQuery = await query(`
      SELECT 
        COUNT(DISTINCT parent_id)::int as linked_parents,
        (SELECT COUNT(*)::int FROM users WHERE role = 'PARENT' AND is_active = true) as total_parents
      FROM parent_student_links;
    `);
    const totalParents = parentLinkQuery.rows[0]?.total_parents || 0;
    const linkedParents = parentLinkQuery.rows[0]?.linked_parents || 0;
    const parentLinkedPct = totalParents > 0 ? Math.round((linkedParents / totalParents) * 1000) / 10 : 0;

    // 6. Teacher Allocation Percentage
    const teacherAllocQuery = await query(`
      SELECT 
        COUNT(DISTINCT teacher_id)::int as allocated_teachers,
        (SELECT COUNT(*)::int FROM users WHERE role = 'TEACHER' AND is_active = true) as total_teachers
      FROM teacher_assignments;
    `);
    const totalTeachers = teacherAllocQuery.rows[0]?.total_teachers || 0;
    const allocatedTeachers = teacherAllocQuery.rows[0]?.allocated_teachers || 0;
    const teacherAllocPct = totalTeachers > 0 ? Math.round((allocatedTeachers / totalTeachers) * 1000) / 10 : 0;

    // 7. Academic Groups with Real Enrollment and Real Attendance
    const groupsQuery = await query(`
      SELECT 
        g.id,
        l.custom_name as level_name,
        g.custom_name as group_name,
        COUNT(DISTINCT sga.student_id)::int as student_count,
        COUNT(DISTINCT CASE WHEN ar.status = 'PRESENT' THEN ar.student_id END)::int as present_count
      FROM academic_groups g
      JOIN academic_levels l ON g.academic_level_id = l.id
      LEFT JOIN student_group_assignments sga ON sga.academic_group_id = g.id
      LEFT JOIN attendance_records ar ON ar.student_id = sga.student_id AND ar.date = CURRENT_DATE
      GROUP BY g.id, l.custom_name, g.custom_name
      ORDER BY l.custom_name ASC, g.custom_name ASC;
    `);

    // 8. Recent Real Activities (from audit_logs or recent user registrations)
    const auditQuery = await query(`
      SELECT a.id, a.action, a.entity, a.details, a.created_at,
             u.first_name, u.last_name, u.role
      FROM audit_logs a
      LEFT JOIN users u ON u.id = a.user_id
      ORDER BY a.created_at DESC
      LIMIT 5;
    `);

    let recentActivities = auditQuery.rows.map((a) => ({
      id: a.id,
      title: a.action.replace(/_/g, ' '),
      subtitle: a.details ? JSON.stringify(a.details) : `${a.entity} action by ${a.first_name || 'Admin'}`,
      type: a.action,
      created_at: a.created_at,
    }));

    if (recentActivities.length === 0) {
      const recentUsersQuery = await query(`
        SELECT id, first_name, last_name, email, role, created_at
        FROM users
        ORDER BY created_at DESC
        LIMIT 4;
      `);
      recentActivities = recentUsersQuery.rows.map((u) => ({
        id: u.id,
        title: `User Account Registered`,
        subtitle: `${u.first_name} ${u.last_name} (${u.email}) - ${u.role}`,
        type: u.role,
        created_at: u.created_at,
      }));
    }

    res.json({
      success: true,
      data: {
        stats: {
          students: {
            count: countsMap.STUDENT,
            statusBadge: '100% Active',
            subtext: `Across ${totalGroups} custom academic group${totalGroups === 1 ? '' : 's'}`,
          },
          teachers: {
            count: countsMap.TEACHER,
            statusBadge: `${teacherAllocPct}% Allocated`,
            subtext: 'Teacher to Subject to Group mapping',
          },
          parents: {
            count: countsMap.PARENT,
            statusBadge: `${parentLinkedPct}% Linked`,
            subtext: 'Parent-student relationships active',
          },
          groups: {
            count: `${totalGroups} Groups`,
            statusBadge: 'Configured',
            subtext: 'Custom academy naming scheme',
          },
        },
        activePeriod: {
          yearName: activeYearName,
          termName: activeTermName,
          instituteName: institute.name,
        },
        academicGroups: groupsQuery.rows.map((g) => {
          const sCount = g.student_count;
          const pCount = g.present_count;
          const turnoutPct = sCount > 0 ? Math.round((pCount / sCount) * 1000) / 10 : 0;
          return {
            id: g.id,
            displayName: `${g.level_name} - ${g.group_name}`,
            levelName: g.level_name,
            groupName: g.group_name,
            studentCount: sCount,
            presentCount: pCount,
            turnoutDisplay: sCount > 0 ? `${pCount} (${turnoutPct}%)` : '0 (0.0%)',
            statusDisplay: sCount > 0 ? (pCount > 0 ? 'Active Turnout' : 'Check-in Pending') : 'No Students Enrolled',
          };
        }),
        recentActivities,
      },
    });
  } catch (err) {
    next(err);
  }
});
