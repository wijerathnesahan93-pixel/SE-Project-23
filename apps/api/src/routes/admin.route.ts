import { Router, Request, Response, NextFunction } from 'express';
import bcrypt from 'bcryptjs';
import crypto from 'crypto';
import { query } from '../db/index';

export const adminRouter = Router();

// ============================================================================
// 1. GET /api/v1/admin/dashboard-overview
// Real-time fresh data for the Admin Dashboard
// ============================================================================
adminRouter.get('/dashboard-overview', async (req: Request, res: Response, next: NextFunction) => {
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

// ============================================================================
// 2. GET /api/v1/admin/users
// Retrieve real users from PostgreSQL database with filters
// ============================================================================
adminRouter.get('/users', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const { role, status, q } = req.query;

    let sql = `
      SELECT 
        u.id,
        u.email,
        u.first_name,
        u.last_name,
        u.role,
        u.is_active,
        u.created_at,
        rfid.rfid_card_uid,
        ag.custom_name as group_name,
        al.custom_name as level_name
      FROM users u
      LEFT JOIN attendance_student_mappings rfid ON rfid.student_id = u.id AND rfid.is_active = true
      LEFT JOIN student_group_assignments sga ON sga.student_id = u.id AND sga.is_active = true
      LEFT JOIN academic_groups ag ON ag.id = sga.academic_group_id
      LEFT JOIN academic_levels al ON al.id = ag.academic_level_id
      WHERE 1=1
    `;
    const params: any[] = [];

    // Role filter
    if (role && role !== 'ALL') {
      params.push(role);
      sql += ` AND u.role = $${params.length}`;
    }

    // Status filter
    if (status && status !== 'ALL') {
      const isActive = status === 'ACTIVE';
      params.push(isActive);
      sql += ` AND u.is_active = $${params.length}`;
    }

    // Search query
    if (q && typeof q === 'string' && q.trim()) {
      const term = `%${q.trim().toLowerCase()}%`;
      params.push(term);
      const idx = params.length;
      sql += ` AND (LOWER(u.first_name) LIKE $${idx} OR LOWER(u.last_name) LIKE $${idx} OR LOWER(u.email) LIKE $${idx} OR LOWER(COALESCE(rfid.rfid_card_uid, '')) LIKE $${idx})`;
    }

    sql += ` ORDER BY u.created_at DESC;`;

    const result = await query(sql, params);

    // Stats counts by role
    const statsQuery = await query(`
      SELECT role, is_active, count(*)::int as count
      FROM users
      GROUP BY role, is_active;
    `);

    const stats = {
      studentsActive: 0,
      teachersActive: 0,
      parentsActive: 0,
      adminsActive: 0,
    };

    statsQuery.rows.forEach((r) => {
      if (r.is_active) {
        if (r.role === 'STUDENT') stats.studentsActive = r.count;
        if (r.role === 'TEACHER') stats.teachersActive = r.count;
        if (r.role === 'PARENT') stats.parentsActive = r.count;
        if (r.role === 'ADMIN') stats.adminsActive = r.count;
      }
    });

    const mappedUsers = result.rows.map((u) => {
      const rolePrefix =
        u.role === 'STUDENT' ? 'ST' : u.role === 'TEACHER' ? 'T' : u.role === 'PARENT' ? 'P' : 'ADM';
      
      // Determine academic allocation / meta lines
      let allocPrimary = 'Institutional Member';
      let allocSecondary: string | undefined = undefined;

      if (u.role === 'STUDENT') {
        allocPrimary = u.group_name ? `${u.level_name || 'Academic'} - ${u.group_name}` : '2026 A/L Combined Stream';
        if (u.rfid_card_uid) {
          allocSecondary = `RFID UID: ${u.rfid_card_uid}`;
        }
      } else if (u.role === 'TEACHER') {
        allocPrimary = 'Faculty Department';
        allocSecondary = 'Assigned Academic Staff';
      } else if (u.role === 'PARENT') {
        allocPrimary = 'Guardian Profile';
        allocSecondary = 'Parent Relationship';
      } else if (u.role === 'ADMIN') {
        allocPrimary = 'Full System Governance';
        allocSecondary = 'Primary Administrator';
      }

      if (!u.is_active) {
        allocSecondary = 'Account Temporarily Suspended';
      }

      // Format code, e.g. LPF-ST-0284 or from id
      const userCode = `LPF-${rolePrefix}-${u.id.replace(/[^0-9]/g, '').slice(-4) || '1001'}`;

      return {
        id: u.id,
        userCode,
        firstName: u.first_name,
        lastName: u.last_name,
        email: u.email,
        role: u.role,
        allocationPrimary: allocPrimary,
        allocationSecondary: allocSecondary,
        status: u.is_active ? 'ACTIVE' : 'INACTIVE',
        rfidUid: u.rfid_card_uid,
        createdAt: u.created_at,
      };
    });

    res.json({
      success: true,
      data: {
        users: mappedUsers,
        stats,
        total: mappedUsers.length,
      },
    });
  } catch (err) {
    next(err);
  }
});

// ============================================================================
// 3. POST /api/v1/admin/users
// Create and permanently save a new user in PostgreSQL
// ============================================================================
adminRouter.post('/users', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const { firstName, lastName, email, role, password, allocationPrimary, allocationSecondary } = req.body;

    if (!firstName || !lastName || !email || !role) {
      res.status(400).json({
        success: false,
        error: {
          code: 'VALIDATION_ERROR',
          message: 'First Name, Last Name, Email, and Role are required.',
        },
      });
      return;
    }

    const cleanEmail = String(email).trim().toLowerCase();

    // Check email uniqueness
    const existsCheck = await query(`SELECT id FROM users WHERE LOWER(email) = $1`, [cleanEmail]);
    if (existsCheck.rowCount && existsCheck.rowCount > 0) {
      res.status(409).json({
        success: false,
        error: {
          code: 'EMAIL_ALREADY_EXISTS',
          message: `A user account with email "${cleanEmail}" is already registered.`,
        },
      });
      return;
    }

    // Hash password
    const rawPassword = password || 'Password@123';
    const passwordHash = bcrypt.hashSync(rawPassword, 10);
    const userId = `usr_${crypto.randomUUID().replace(/-/g, '').slice(0, 16)}`;

    // Insert user into PostgreSQL users table
    await query(
      `INSERT INTO users (id, email, password_hash, first_name, last_name, role, is_active, created_at, updated_at)
       VALUES ($1, $2, $3, $4, $5, $6, TRUE, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP)`,
      [userId, cleanEmail, passwordHash, String(firstName).trim(), String(lastName).trim(), role]
    );

    // If RFID UID is present in allocationSecondary or separate field, insert mapping
    let rfidUid: string | undefined = undefined;
    if (allocationSecondary && allocationSecondary.includes('RFID UID:')) {
      rfidUid = allocationSecondary.replace('RFID UID:', '').trim();
    }

    if (rfidUid && role === 'STUDENT') {
      await query(
        `INSERT INTO attendance_student_mappings (id, student_id, provider, rfid_card_uid, is_active)
         VALUES ($1, $2, 'COMMERCIAL_RFID', $3, TRUE)
         ON CONFLICT (rfid_card_uid) DO NOTHING`,
        [`map_${crypto.randomUUID().slice(0, 16)}`, userId, rfidUid]
      );
    }

    // Insert audit log
    await query(
      `INSERT INTO audit_logs (id, user_id, action, entity, entity_id, details)
       VALUES ($1, $2, 'USER_CREATED', 'users', $3, $4)`,
      [
        `aud_${crypto.randomUUID().slice(0, 16)}`,
        userId,
        userId,
        JSON.stringify({ email: cleanEmail, role, name: `${firstName} ${lastName}` }),
      ]
    );

    const rolePrefix = role === 'STUDENT' ? 'ST' : role === 'TEACHER' ? 'T' : role === 'PARENT' ? 'P' : 'ADM';
    const userCode = `LPF-${rolePrefix}-${userId.slice(-4)}`;

    res.status(201).json({
      success: true,
      data: {
        id: userId,
        userCode,
        firstName,
        lastName,
        email: cleanEmail,
        role,
        allocationPrimary: allocationPrimary || '2026 A/L Combined Stream',
        allocationSecondary: rfidUid ? `RFID UID: ${rfidUid}` : undefined,
        status: 'ACTIVE',
        createdAt: new Date().toISOString(),
      },
    });
  } catch (err) {
    next(err);
  }
});

// ============================================================================
// 4. PUT /api/v1/admin/users/:id
// Edit existing user details in PostgreSQL
// ============================================================================
adminRouter.put('/users/:id', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const { id } = req.params;
    const { firstName, lastName, email, role, allocationPrimary, allocationSecondary } = req.body;

    const userCheck = await query(`SELECT id, email, role FROM users WHERE id = $1`, [id]);
    if (userCheck.rowCount === 0) {
      res.status(404).json({
        success: false,
        error: { code: 'USER_NOT_FOUND', message: 'User account not found.' },
      });
      return;
    }

    const cleanEmail = email ? String(email).trim().toLowerCase() : userCheck.rows[0].email;

    // Check if new email collides with another user
    if (cleanEmail !== userCheck.rows[0].email) {
      const emailCheck = await query(`SELECT id FROM users WHERE LOWER(email) = $1 AND id != $2`, [cleanEmail, id]);
      if (emailCheck.rowCount && emailCheck.rowCount > 0) {
        res.status(409).json({
          success: false,
          error: { code: 'EMAIL_ALREADY_EXISTS', message: 'Email address already in use by another account.' },
        });
        return;
      }
    }

    await query(
      `UPDATE users 
       SET first_name = COALESCE($1, first_name),
           last_name = COALESCE($2, last_name),
           email = $3,
           role = COALESCE($4, role),
           updated_at = CURRENT_TIMESTAMP
       WHERE id = $5`,
      [firstName, lastName, cleanEmail, role, id]
    );

    // Update audit log
    await query(
      `INSERT INTO audit_logs (id, user_id, action, entity, entity_id, details)
       VALUES ($1, $2, 'USER_UPDATED', 'users', $3, $4)`,
      [
        `aud_${crypto.randomUUID().slice(0, 16)}`,
        id,
        id,
        JSON.stringify({ email: cleanEmail, role, name: `${firstName} ${lastName}` }),
      ]
    );

    res.json({
      success: true,
      data: {
        id,
        firstName,
        lastName,
        email: cleanEmail,
        role: role || userCheck.rows[0].role,
        allocationPrimary,
        allocationSecondary,
        status: 'ACTIVE',
      },
    });
  } catch (err) {
    next(err);
  }
});

// ============================================================================
// 5. PATCH /api/v1/admin/users/:id/status
// Toggle user activation status (Active <-> Inactive)
// ============================================================================
adminRouter.patch('/users/:id/status', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const { id } = req.params;

    // Prevent deactivating primary super admin
    if (id === 'usr_admin_01') {
      res.status(403).json({
        success: false,
        error: { code: 'PROTECTED_ACCOUNT', message: 'Primary System Administrator cannot be deactivated.' },
      });
      return;
    }

    const userCheck = await query(`SELECT id, is_active, email FROM users WHERE id = $1`, [id]);
    if (userCheck.rowCount === 0) {
      res.status(404).json({
        success: false,
        error: { code: 'USER_NOT_FOUND', message: 'User account not found.' },
      });
      return;
    }

    const currentStatus = userCheck.rows[0].is_active;
    const newStatus = !currentStatus;

    await query(`UPDATE users SET is_active = $1, updated_at = CURRENT_TIMESTAMP WHERE id = $2`, [newStatus, id]);

    // If deactivating, revoke active sessions
    if (!newStatus) {
      await query(`UPDATE user_sessions SET is_revoked = TRUE WHERE user_id = $1`, [id]);
    }

    // Insert audit log
    await query(
      `INSERT INTO audit_logs (id, user_id, action, entity, entity_id, details)
       VALUES ($1, $2, $3, 'users', $4, $5)`,
      [
        `aud_${crypto.randomUUID().slice(0, 16)}`,
        id,
        newStatus ? 'USER_ACTIVATED' : 'USER_DEACTIVATED',
        id,
        JSON.stringify({ email: userCheck.rows[0].email, newStatus }),
      ]
    );

    res.json({
      success: true,
      data: {
        id,
        isActive: newStatus,
        status: newStatus ? 'ACTIVE' : 'INACTIVE',
      },
    });
  } catch (err) {
    next(err);
  }
});

// ============================================================================
// 6. DELETE /api/v1/admin/users/:id
// Delete user permanently from database
// ============================================================================
adminRouter.delete('/users/:id', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const { id } = req.params;

    if (id === 'usr_admin_01') {
      res.status(403).json({
        success: false,
        error: { code: 'PROTECTED_ACCOUNT', message: 'Primary System Administrator cannot be deleted.' },
      });
      return;
    }

    await query(`DELETE FROM users WHERE id = $1`, [id]);

    res.json({
      success: true,
      message: 'User account permanently deleted.',
    });
  } catch (err) {
    next(err);
  }
});
