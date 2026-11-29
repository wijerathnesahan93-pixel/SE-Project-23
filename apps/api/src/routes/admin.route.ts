import { Router, Request, Response, NextFunction } from 'express';
import bcrypt from 'bcryptjs';
import crypto from 'crypto';
import { USER_ROLES } from '@lpf/shared';
import { pool, query } from '../db/index';
import { requireAuth, requireRole, invalidateUserSessionsCache } from '../middleware/auth.middleware';
import { checkTeacherSuitability } from '../lib/teacher-suitability';
import { clearInstituteCache, clearCurrentTermCache } from './auth.route';

export const adminRouter = Router();

// Strictly enforce Authentication & Administrator Role across all admin endpoints
adminRouter.use(requireAuth, requireRole([USER_ROLES.ADMIN]));

// ============================================================================
// 1. GET /api/v1/admin/dashboard-overview
// Real-time fresh data for the Admin Dashboard (High Performance Parallel Aggregation)
// ============================================================================
adminRouter.get(['/dashboard-overview', '/dashboard-stats'], async (req: Request, res: Response, next: NextFunction) => {
  try {
    // 1. Execute unified metrics, group attendance, and audit logs concurrently in parallel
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
      `)
    ]);

    const m = metricsRes.rows[0] || {};
    const rawCounts = m.user_counts || {};
    const countsMap: Record<string, number> = {
      STUDENT: rawCounts.STUDENT || 0,
      TEACHER: rawCounts.TEACHER || 0,
      PARENT: rawCounts.PARENT || 0,
      ADMIN: rawCounts.ADMIN || 0,
    };

    const totalGroups = m.total_groups || 0;
    const activeYearName = m.active_period?.year_name || 'Academic Year 2026';
    const activeTermName = m.active_period?.term_name || 'Term 1';
    const institute = m.institute || { name: 'LPF Academy Dehiwala' };

    const totalParents = m.total_parents || 0;
    const linkedParents = m.linked_parents || 0;
    const parentLinkedPct = totalParents > 0 ? Math.round((linkedParents / totalParents) * 1000) / 10 : 0;

    const totalTeachers = m.total_teachers || 0;
    const allocatedTeachers = m.allocated_teachers || 0;
    const teacherAllocPct = totalTeachers > 0 ? Math.round((allocatedTeachers / totalTeachers) * 1000) / 10 : 0;

    let recentActivities = auditQuery.rows.map((a: any) => ({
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
      recentActivities = recentUsersQuery.rows.map((u: any) => ({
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
// 1.5 GET /api/v1/admin/users-init-data
// High-performance combined endpoint: fetches users, stats, classes & subjects in 1 request
// ============================================================================
adminRouter.get('/users-init-data', async (req: Request, res: Response, next: NextFunction) => {
  try {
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
      `)
    ]);

    const stats = {
      studentsActive: 0,
      teachersActive: 0,
      parentsActive: 0,
      adminsActive: 0,
    };
    statsResult.rows.forEach((r) => {
      if (r.is_active) {
        if (r.role === 'STUDENT') stats.studentsActive = r.count;
        if (r.role === 'TEACHER') stats.teachersActive = r.count;
        if (r.role === 'PARENT') stats.parentsActive = r.count;
        if (r.role === 'ADMIN') stats.adminsActive = r.count;
      }
    });

    const mappedUsers = usersResult.rows.map((u) => {
      const rolePrefix = u.role === 'STUDENT' ? 'ST' : u.role === 'TEACHER' ? 'T' : u.role === 'PARENT' ? 'P' : 'ADM';
      let allocPrimary = 'Institutional Member';
      let allocSecondary: string | undefined = undefined;

      if (u.role === 'STUDENT') {
        allocPrimary = u.group_name ? `${u.level_name || 'Academic'} - ${u.group_name}` : 'Unassigned (No Class Enrolled)';
        if (u.rfid_card_uid) allocSecondary = `RFID UID: ${u.rfid_card_uid}`;
      } else if (u.role === 'TEACHER') {
        allocPrimary = u.specialization_name ? `${u.specialization_name} (${u.specialization_code || 'CAIE'})` : (u.teacher_subjects || 'General Faculty');
        allocSecondary = 'Assigned Academic Staff';
      } else if (u.role === 'PARENT') {
        allocPrimary = u.linked_child_name ? `Parent of ${u.linked_child_name}` : 'Guardian Profile';
        allocSecondary = 'Parent Relationship';
      } else if (u.role === 'ADMIN') {
        allocPrimary = 'Full System Governance';
        allocSecondary = 'Primary Administrator';
      }
      if (!u.is_active) allocSecondary = 'Account Temporarily Suspended';

      const userCode = `LPF-${rolePrefix}-${u.id.replace(/[^0-9]/g, '').slice(-4) || '1001'}`;

      return {
        id: u.id,
        userCode,
        firstName: u.first_name,
        lastName: u.last_name,
        email: u.email,
        role: u.role,
        status: u.is_active ? 'ACTIVE' : 'INACTIVE',
        allocationPrimary: allocPrimary,
        allocationSecondary: allocSecondary,
        createdAt: u.created_at,
        specializationSubjectId: u.specialization_subject_id || null,
        specializationName: u.specialization_name || null,
        specializationCode: u.specialization_code || null,
        avatarBg: u.role === 'STUDENT' ? 'purple' : u.role === 'TEACHER' ? 'amber' : u.role === 'PARENT' ? 'emerald' : 'indigo',
        initials: `${u.first_name?.[0] || ''}${u.last_name?.[0] || ''}`.toUpperCase(),
      };
    });

    const mappedCohorts = cohortsResult.rows.map((grp, idx) => ({
      id: grp.id,
      classCode: grp.class_code,
      name: grp.name,
      stream: grp.stream,
      levelName: grp.level_name,
      cambridgeStage: grp.cambridge_stage,
      yearGroup: grp.year_group,
      badgeText: `C${idx + 1}`,
      badgeColor: grp.badge_color || (idx % 2 === 0 ? 'purple' : 'amber'),
      terms: [],
      students: [],
      subjects: [],
    }));

    res.json({
      success: true,
      data: {
        users: mappedUsers,
        stats,
        cohorts: mappedCohorts,
        subjects: subjectsResult.rows,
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
        al.custom_name as level_name,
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

    // Pagination (SEC-17: Enforce bounded queries)
    const limit = Math.min(500, Math.max(1, parseInt(req.query.limit as string, 10) || 250));
    const page = Math.max(1, parseInt(req.query.page as string, 10) || 1);
    const offset = (page - 1) * limit;

    params.push(limit, offset);
    sql += ` ORDER BY u.created_at DESC LIMIT $${params.length - 1} OFFSET $${params.length};`;

    const [result, statsQuery] = await Promise.all([
      query(sql, params),
      query(`
        SELECT role, is_active, count(*)::int as count
        FROM users
        GROUP BY role, is_active;
      `),
    ]);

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
        allocPrimary = u.group_name ? `${u.level_name || 'Academic'} - ${u.group_name}` : 'Unassigned (No Class Enrolled)';
        if (u.rfid_card_uid) {
          allocSecondary = `RFID UID: ${u.rfid_card_uid}`;
        }
      } else if (u.role === 'TEACHER') {
        allocPrimary = u.specialization_name
          ? `${u.specialization_name} (${u.specialization_code || 'CAIE'})`
          : u.teacher_subjects || 'General Faculty';
        allocSecondary = 'Assigned Academic Staff';
      } else if (u.role === 'PARENT') {
        allocPrimary = u.linked_child_name ? `Parent of ${u.linked_child_name}` : 'Guardian Profile';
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
        specializationSubjectId: u.specialization_subject_id || null,
        specializationName: u.specialization_name || null,
        specializationCode: u.specialization_code || null,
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
    const { firstName, lastName, email, role, password, allocationPrimary, allocationSecondary, classId, subjectId, linkedStudentId } = req.body;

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

    // Validate role
    const validRoles = ['ADMIN', 'TEACHER', 'STUDENT', 'PARENT'];
    if (!validRoles.includes(role)) {
      res.status(400).json({
        success: false,
        error: {
          code: 'INVALID_ROLE',
          message: `Invalid role specified. Allowed roles: ${validRoles.join(', ')}`,
        },
      });
      return;
    }

    // Hash password asynchronously with non-blocking bcrypt
    const rawPassword = password && String(password).trim().length >= 6
      ? String(password)
      : `LPF@${crypto.randomBytes(4).toString('hex')}!2026`;
    const passwordHash = await bcrypt.hash(rawPassword, 10);
    const userId = `usr_${crypto.randomUUID().replace(/-/g, '').slice(0, 16)}`;

    let qrToken = '';
    const client = await pool.connect();
    try {
      await client.query('BEGIN');

      // Insert user into PostgreSQL users table with subject specialization if teacher
      await client.query(
        `INSERT INTO users (id, email, password_hash, first_name, last_name, role, specialization_subject_id, is_active, created_at, updated_at)
         VALUES ($1, $2, $3, $4, $5, $6, $7, TRUE, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP)`,
        [userId, cleanEmail, passwordHash, String(firstName).trim(), String(lastName).trim(), role, (role === 'TEACHER' && subjectId) ? subjectId : null]
      );

      // Auto-generate or map unique Digital QR Token for Student
      if (role === 'STUDENT') {
        if (allocationSecondary) {
          if (allocationSecondary.includes('Digital QR:')) {
            qrToken = allocationSecondary.replace('Digital QR:', '').trim();
          } else if (allocationSecondary.includes('RFID UID:')) {
            qrToken = allocationSecondary.replace('RFID UID:', '').trim();
          }
        }

        if (!qrToken) {
          const randNum = Math.floor(1000 + Math.random() * 9000);
          const randSuffix = crypto.randomBytes(2).toString('hex').toUpperCase();
          qrToken = `QR-2026-ST-${randNum}-${randSuffix}`;
        }

        await client.query(
          `INSERT INTO attendance_student_mappings (id, student_id, provider, rfid_card_uid, is_active)
           VALUES ($1, $2, 'DIGITAL_QR', $3, TRUE)
           ON CONFLICT (rfid_card_uid) DO UPDATE SET student_id = EXCLUDED.student_id`,
          [`map_${crypto.randomUUID().replace(/-/g, '').slice(0, 16)}`, userId, qrToken]
        );
      }

      // Dynamic auto-linking according to role selections
      if (role === 'STUDENT' && classId) {
        const yrRes = await client.query(`SELECT id FROM academic_years WHERE is_active = true ORDER BY created_at DESC LIMIT 1`);
        const yearId = yrRes.rows[0]?.id || 'ay_2026';
        await client.query(`
          INSERT INTO student_group_assignments (id, student_id, academic_group_id, academic_year_id, is_active)
          VALUES ($1, $2, $3, $4, TRUE)
          ON CONFLICT (student_id, academic_year_id) DO UPDATE SET academic_group_id = EXCLUDED.academic_group_id, is_active = true;
        `, [`sga_${crypto.randomUUID().replace(/-/g, '').slice(0, 16)}`, userId, classId, yearId]);

        await client.query(`
          INSERT INTO subject_enrollments (id, student_id, subject_id, academic_year_id)
          SELECT 'se_' || SUBSTRING(MD5(RANDOM()::text || s.subject_id), 1, 16), $1, s.subject_id, $2
          FROM (SELECT DISTINCT subject_id FROM teacher_assignments WHERE academic_group_id = $3) s
          ON CONFLICT (student_id, subject_id, academic_year_id) DO NOTHING
        `, [userId, yearId, classId]);
      } else if (role === 'PARENT' && linkedStudentId) {
        await client.query(`
          INSERT INTO parent_student_links (id, parent_id, student_id)
          VALUES ($1, $2, $3)
          ON CONFLICT (parent_id, student_id) DO NOTHING;
        `, [`psl_${crypto.randomUUID().replace(/-/g, '').slice(0, 16)}`, userId, linkedStudentId]);
      }

      // Insert audit log
      await client.query(
        `INSERT INTO audit_logs (id, user_id, action, entity, entity_id, details)
         VALUES ($1, $2, 'USER_CREATED', 'users', $3, $4)`,
        [
          `aud_${crypto.randomUUID().replace(/-/g, '').slice(0, 16)}`,
          req.user?.id || 'usr_admin_01',
          userId,
          JSON.stringify({ email: cleanEmail, role, name: `${firstName} ${lastName}` }),
        ]
      );

      await client.query('COMMIT');
    } catch (txErr) {
      await client.query('ROLLBACK');
      throw txErr;
    } finally {
      client.release();
    }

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
        allocationPrimary: allocationPrimary || (role === 'STUDENT' ? 'Unassigned (No Class Enrolled)' : 'Institutional Member'),
        allocationSecondary: qrToken ? `Digital QR: ${qrToken}` : (allocationSecondary || undefined),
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
    const { firstName, lastName, email, role, allocationPrimary, allocationSecondary, specializationSubjectId } = req.body;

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
           specialization_subject_id = COALESCE($5, specialization_subject_id),
           updated_at = CURRENT_TIMESTAMP
       WHERE id = $6`,
      [firstName, lastName, cleanEmail, role, specializationSubjectId || null, id]
    );

    // Update audit log
    await query(
      `INSERT INTO audit_logs (id, user_id, action, entity, entity_id, details)
       VALUES ($1, $2, 'USER_UPDATED', 'users', $3, $4)`,
      [
        `aud_${crypto.randomUUID().slice(0, 16)}`,
        req.user?.id || 'usr_admin_01',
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

    // If deactivating, revoke active sessions in DB and memory cache immediately
    if (!newStatus) {
      invalidateUserSessionsCache(String(id));
      await query(`UPDATE user_sessions SET is_revoked = TRUE WHERE user_id = $1`, [id]);
    }

    // Insert audit log
    await query(
      `INSERT INTO audit_logs (id, user_id, action, entity, entity_id, details)
       VALUES ($1, $2, $3, 'users', $4, $5)`,
      [
        `aud_${crypto.randomUUID().slice(0, 16)}`,
        req.user?.id || 'usr_admin_01',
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

    const checkTarget = await query(`SELECT email, role FROM users WHERE id = $1`, [id]);
    if (checkTarget.rows.length === 0) {
      res.status(404).json({
        success: false,
        error: { code: 'NOT_FOUND', message: 'User account not found.' },
      });
      return;
    }

    const target = checkTarget.rows[0];
    if (target.email === 'admin@lpf.edu' || target.email === 'admin@lpf.lk') {
      res.status(403).json({
        success: false,
        error: { code: 'PROTECTED_ACCOUNT', message: 'Primary System Administrator cannot be deleted.' },
      });
      return;
    }

    invalidateUserSessionsCache(String(id));
    await query(`DELETE FROM users WHERE id = $1`, [id]);

    res.json({
      success: true,
      message: 'User account permanently deleted from database.',
    });
  } catch (err) {
    next(err);
  }
});

// ============================================================================
// CAMBRIDGE ACADEMIC STRUCTURE ENDPOINTS (STRICTLY CONFIGURED FOR CAMBRIDGE PATHWAY)
// 1. Academic Categories (Cambridge Stages & Programmes)
// 2. Academic Levels (Custom Academy Levels associated to Categories)
// 3. Subjects Catalog (CAIE Syllabus Codes & Active Status)
// 4. Student Enrollments & Historical Withdrawal
// 5. Academic Calendar (Years, Terms & Active Session Switches)
// ============================================================================

// 1a. GET /api/v1/admin/academic-categories
adminRouter.get('/academic-categories', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const result = await query(`
      SELECT 
        c.id,
        c.name,
        c.cambridge_stage,
        c.qualification,
        c.age_range,
        c.description,
        c.sort_order,
        c.is_active,
        c.created_at,
        c.updated_at,
        COUNT(DISTINCT l.id)::int as levels_count,
        COUNT(DISTINCT g.id)::int as groups_count
      FROM academic_categories c
      LEFT JOIN academic_levels l ON l.category_id = c.id
      LEFT JOIN academic_groups g ON g.academic_level_id = l.id
      GROUP BY c.id
      ORDER BY c.sort_order ASC, c.name ASC;
    `);

    res.json({
      success: true,
      data: { categories: result.rows },
    });
  } catch (err) {
    next(err);
  }
});

// 1b. POST /api/v1/admin/academic-categories
adminRouter.post('/academic-categories', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const { name, cambridgeStage, qualification, ageRange, description } = req.body;
    if (!name || !name.trim() || !cambridgeStage || !qualification) {
      res.status(400).json({
        success: false,
        error: { message: 'Category Name, Cambridge Stage, and Qualification are required.' },
      });
      return;
    }

    const validStages = ['EARLY_YEARS', 'PRIMARY', 'LOWER_SECONDARY', 'UPPER_SECONDARY', 'ADVANCED'];
    if (!validStages.includes(cambridgeStage)) {
      res.status(400).json({
        success: false,
        error: { message: `Invalid Cambridge Stage. Must be one of: ${validStages.join(', ')}` },
      });
      return;
    }

    const id = `cat_${Date.now().toString(36)}_${Math.random().toString(36).substring(2, 6)}`;
    const result = await query(`
      INSERT INTO academic_categories (id, name, cambridge_stage, qualification, age_range, description, sort_order, is_active)
      VALUES ($1, $2, $3, $4, $5, $6, (SELECT COALESCE(MAX(sort_order), 0) + 1 FROM academic_categories), true)
      RETURNING *;
    `, [id, name.trim(), cambridgeStage, qualification.trim(), ageRange?.trim() || null, description?.trim() || null]);

    res.status(201).json({
      success: true,
      message: 'Academic category created successfully.',
      data: result.rows[0],
    });
  } catch (err) {
    next(err);
  }
});

// 1c. PUT /api/v1/admin/academic-categories/:id
adminRouter.put('/academic-categories/:id', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const { id } = req.params;
    const { name, cambridgeStage, qualification, ageRange, description } = req.body;
    if (!name || !name.trim()) {
      res.status(400).json({ success: false, error: { message: 'Category Name is required.' } });
      return;
    }

    const result = await query(`
      UPDATE academic_categories
      SET name = $1,
          cambridge_stage = COALESCE($2, cambridge_stage),
          qualification = COALESCE($3, qualification),
          age_range = $4,
          description = $5,
          updated_at = CURRENT_TIMESTAMP
      WHERE id = $6
      RETURNING *;
    `, [name.trim(), cambridgeStage, qualification, ageRange?.trim() || null, description?.trim() || null, id]);

    if (result.rows.length === 0) {
      res.status(404).json({ success: false, error: { message: 'Academic category not found.' } });
      return;
    }

    res.json({
      success: true,
      message: 'Academic category updated successfully.',
      data: result.rows[0],
    });
  } catch (err) {
    next(err);
  }
});

// 1d. PATCH /api/v1/admin/academic-categories/:id/status
adminRouter.patch('/academic-categories/:id/status', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const { id } = req.params;
    const { isActive } = req.body;
    if (typeof isActive !== 'boolean') {
      res.status(400).json({ success: false, error: { message: 'isActive boolean is required.' } });
      return;
    }

    const result = await query(`
      UPDATE academic_categories
      SET is_active = $1, updated_at = CURRENT_TIMESTAMP
      WHERE id = $2
      RETURNING *;
    `, [isActive, id]);

    if (result.rows.length === 0) {
      res.status(404).json({ success: false, error: { message: 'Academic category not found.' } });
      return;
    }

    res.json({
      success: true,
      message: `Category ${isActive ? 'activated' : 'deactivated'} successfully.`,
      data: result.rows[0],
    });
  } catch (err) {
    next(err);
  }
});

// 2a. GET /api/v1/admin/academic-levels
adminRouter.get('/academic-levels', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const result = await query(`
      SELECT 
        l.id,
        l.custom_name,
        COALESCE(l.display_name, l.custom_name) as display_name,
        l.description,
        l.is_active,
        l.category_id,
        l.created_at,
        c.name as category_name,
        c.cambridge_stage,
        c.qualification,
        COUNT(DISTINCT g.id)::int as groups_count,
        COUNT(DISTINCT sga.student_id)::int as enrolled_students_count
      FROM academic_levels l
      LEFT JOIN academic_categories c ON c.id = l.category_id
      LEFT JOIN academic_groups g ON g.academic_level_id = l.id
      LEFT JOIN student_group_assignments sga ON sga.academic_group_id = g.id AND sga.is_active = true
      GROUP BY l.id, c.id
      ORDER BY c.sort_order ASC NULLS LAST, l.custom_name ASC;
    `);

    res.json({
      success: true,
      data: { levels: result.rows },
    });
  } catch (err) {
    next(err);
  }
});

// 2b. POST /api/v1/admin/academic-levels
adminRouter.post('/academic-levels', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const { customName, categoryId, displayName, description } = req.body;
    if (!customName || !customName.trim()) {
      res.status(400).json({ success: false, error: { message: 'Custom Level Name is required.' } });
      return;
    }

    const check = await query(`SELECT id FROM academic_levels WHERE LOWER(custom_name) = LOWER($1)`, [customName.trim()]);
    if (check.rows.length > 0) {
      res.status(409).json({ success: false, error: { message: `Academic level '${customName}' already exists.` } });
      return;
    }

    const id = `lvl_${Date.now().toString(36)}_${Math.random().toString(36).substring(2, 6)}`;
    const result = await query(`
      INSERT INTO academic_levels (id, custom_name, category_id, display_name, description, is_active)
      VALUES ($1, $2, $3, $4, $5, true)
      RETURNING *;
    `, [id, customName.trim(), categoryId || null, displayName?.trim() || customName.trim(), description?.trim() || null]);

    res.status(201).json({
      success: true,
      message: 'Academic level created successfully.',
      data: result.rows[0],
    });
  } catch (err) {
    next(err);
  }
});

// 2c. PUT /api/v1/admin/academic-levels/:id
adminRouter.put('/academic-levels/:id', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const { id } = req.params;
    const { customName, categoryId, displayName, description } = req.body;
    if (!customName || !customName.trim()) {
      res.status(400).json({ success: false, error: { message: 'Custom Level Name is required.' } });
      return;
    }

    const result = await query(`
      UPDATE academic_levels
      SET custom_name = $1,
          category_id = $2,
          display_name = $3,
          description = $4
      WHERE id = $5
      RETURNING *;
    `, [customName.trim(), categoryId || null, displayName?.trim() || customName.trim(), description?.trim() || null, id]);

    if (result.rows.length === 0) {
      res.status(404).json({ success: false, error: { message: 'Academic level not found.' } });
      return;
    }

    res.json({
      success: true,
      message: 'Academic level updated successfully.',
      data: result.rows[0],
    });
  } catch (err) {
    next(err);
  }
});

// 2d. PATCH /api/v1/admin/academic-levels/:id/status
adminRouter.patch('/academic-levels/:id/status', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const { id } = req.params;
    const { isActive } = req.body;
    if (typeof isActive !== 'boolean') {
      res.status(400).json({ success: false, error: { message: 'isActive boolean is required.' } });
      return;
    }

    const result = await query(`
      UPDATE academic_levels
      SET is_active = $1
      WHERE id = $2
      RETURNING *;
    `, [isActive, id]);

    if (result.rows.length === 0) {
      res.status(404).json({ success: false, error: { message: 'Academic level not found.' } });
      return;
    }

    res.json({
      success: true,
      message: `Level ${isActive ? 'activated' : 'deactivated'} successfully.`,
      data: result.rows[0],
    });
  } catch (err) {
    next(err);
  }
});

// 3a. PATCH /api/v1/admin/subjects/:id/status
adminRouter.patch('/subjects/:id/status', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const { id } = req.params;
    const { isActive } = req.body;
    if (typeof isActive !== 'boolean') {
      res.status(400).json({ success: false, error: { message: 'isActive boolean is required.' } });
      return;
    }

    const result = await query(`
      UPDATE subjects
      SET is_active = $1
      WHERE id = $2
      RETURNING *;
    `, [isActive, id]);

    if (result.rows.length === 0) {
      res.status(404).json({ success: false, error: { message: 'Subject not found.' } });
      return;
    }

    res.json({
      success: true,
      message: `Subject ${isActive ? 'activated' : 'deactivated'} successfully.`,
      data: result.rows[0],
    });
  } catch (err) {
    next(err);
  }
});

// 3b. GET /api/v1/admin/subjects/:id/enrollments
adminRouter.get('/subjects/:id/enrollments', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const { id: subjectId } = req.params;

    const [subjInfo, studentsRes, teachersRes] = await Promise.all([
      query(`SELECT id, name, code, key_stage, exam_board, is_active FROM subjects WHERE id = $1`, [subjectId]),
      query(`
        SELECT 
          u.id as student_id,
          u.first_name,
          u.last_name,
          u.email,
          se.status as enrollment_status,
          se.created_at as enrolled_at,
          se.withdrawn_at,
          COALESCE(g.custom_name, 'Unassigned Cohort') as cohort_name,
          COALESCE(l.custom_name, 'General Level') as level_name
        FROM subject_enrollments se
        JOIN users u ON u.id = se.student_id
        LEFT JOIN student_group_assignments sga ON sga.student_id = u.id AND sga.is_active = true
        LEFT JOIN academic_groups g ON g.id = sga.academic_group_id
        LEFT JOIN academic_levels l ON l.id = g.academic_level_id
        WHERE se.subject_id = $1
        ORDER BY se.status ASC, u.first_name ASC;
      `, [subjectId]),
      query(`
        SELECT 
          ta.id as assignment_id,
          ta.academic_group_id,
          u.id as teacher_id,
          CONCAT(u.first_name, ' ', u.last_name) as teacher_name,
          u.email as teacher_email,
          g.custom_name as class_cohort_name
        FROM teacher_assignments ta
        LEFT JOIN users u ON u.id = ta.teacher_id
        LEFT JOIN academic_groups g ON g.id = ta.academic_group_id
        WHERE ta.subject_id = $1
        ORDER BY g.custom_name ASC;
      `, [subjectId]),
    ]);

    if (subjInfo.rows.length === 0) {
      res.status(404).json({ success: false, error: { message: 'Subject not found.' } });
      return;
    }

    res.json({
      success: true,
      data: {
        subject: subjInfo.rows[0],
        students: studentsRes.rows,
        teachers: teachersRes.rows,
      },
    });
  } catch (err) {
    next(err);
  }
});

// 4a. GET /api/v1/admin/enrollments
adminRouter.get('/enrollments', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const { subjectId, classId, status, search } = req.query;
    let sql = `
      SELECT 
        se.id,
        se.student_id,
        se.subject_id,
        se.academic_year_id,
        se.status,
        se.withdrawn_at,
        se.created_at,
        u.first_name,
        u.last_name,
        u.email,
        s.name as subject_name,
        s.code as subject_code,
        s.key_stage,
        g.id as class_id,
        g.custom_name as class_name,
        ay.year_name
      FROM subject_enrollments se
      JOIN users u ON u.id = se.student_id
      JOIN subjects s ON s.id = se.subject_id
      LEFT JOIN academic_years ay ON ay.id = se.academic_year_id
      LEFT JOIN student_group_assignments sga ON sga.student_id = u.id AND sga.is_active = true
      LEFT JOIN academic_groups g ON g.id = sga.academic_group_id
      WHERE 1=1
    `;
    const params: any[] = [];
    if (subjectId) {
      params.push(subjectId);
      sql += ` AND se.subject_id = $${params.length}`;
    }
    if (classId) {
      params.push(classId);
      sql += ` AND g.id = $${params.length}`;
    }
    if (status) {
      params.push(status);
      sql += ` AND se.status = $${params.length}`;
    }
    if (search) {
      params.push(`%${search}%`);
      sql += ` AND (u.first_name ILIKE $${params.length} OR u.last_name ILIKE $${params.length} OR u.email ILIKE $${params.length} OR s.name ILIKE $${params.length})`;
    }
    sql += ` ORDER BY se.created_at DESC;`;

    const result = await query(sql, params);
    res.json({
      success: true,
      data: { enrollments: result.rows },
    });
  } catch (err) {
    next(err);
  }
});

// 4b. POST /api/v1/admin/enrollments/enrol
adminRouter.post('/enrollments/enrol', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const { studentId, subjectId } = req.body;
    if (!studentId || !subjectId) {
      res.status(400).json({ success: false, error: { message: 'studentId and subjectId are required.' } });
      return;
    }

    const yrRes = await query(`SELECT id FROM academic_years WHERE is_active = true LIMIT 1`);
    const yearId = yrRes.rows[0]?.id || 'ay_2026';
    const id = `se_${crypto.randomUUID().replace(/-/g, '').slice(0, 16)}`;

    // Upsert or reactivate with status ACTIVE
    await query(`
      INSERT INTO subject_enrollments (id, student_id, subject_id, academic_year_id, status, withdrawn_at)
      VALUES ($1, $2, $3, $4, 'ACTIVE', NULL)
      ON CONFLICT (student_id, subject_id, academic_year_id)
      DO UPDATE SET status = 'ACTIVE', withdrawn_at = NULL;
    `, [id, studentId, subjectId, yearId]);

    res.status(201).json({
      success: true,
      message: 'Student enrolled in subject successfully.',
    });
  } catch (err) {
    next(err);
  }
});

// 4c. POST /api/v1/admin/enrollments/withdraw
adminRouter.post('/enrollments/withdraw', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const { studentId, subjectId } = req.body;
    if (!studentId || !subjectId) {
      res.status(400).json({ success: false, error: { message: 'studentId and subjectId are required.' } });
      return;
    }

    await query(`
      UPDATE subject_enrollments
      SET status = 'WITHDRAWN', withdrawn_at = CURRENT_TIMESTAMP
      WHERE student_id = $1 AND subject_id = $2;
    `, [studentId, subjectId]);

    res.json({
      success: true,
      message: 'Student withdrawn from subject. Historical academic records and past marks preserved.',
    });
  } catch (err) {
    next(err);
  }
});

// 5a. GET /api/v1/admin/academic-calendar
adminRouter.get('/academic-calendar', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const [yearsRes, termsRes] = await Promise.all([
      query(`
        SELECT 
          y.id,
          y.year_name,
          TO_CHAR(y.start_date, 'YYYY-MM-DD') as start_date,
          TO_CHAR(y.end_date, 'YYYY-MM-DD') as end_date,
          y.is_active,
          y.created_at,
          COUNT(t.id)::int as terms_count
        FROM academic_years y
        LEFT JOIN academic_terms t ON t.academic_year_id = y.id
        GROUP BY y.id
        ORDER BY y.created_at DESC;
      `),
      query(`
        SELECT 
          t.id,
          t.academic_year_id,
          t.name,
          TO_CHAR(t.start_date, 'YYYY-MM-DD') as start_date,
          TO_CHAR(t.end_date, 'YYYY-MM-DD') as end_date,
          t.status,
          t.cycle_code,
          t.date_note,
          t.is_current_session,
          y.year_name
        FROM academic_terms t
        JOIN academic_years y ON y.id = t.academic_year_id
        ORDER BY t.start_date ASC;
      `),
    ]);

    res.json({
      success: true,
      data: {
        academicYears: yearsRes.rows,
        terms: termsRes.rows,
      },
    });
  } catch (err) {
    next(err);
  }
});

// 5b. POST /api/v1/admin/academic-years
adminRouter.post('/academic-years', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const { yearName, startDate, endDate } = req.body;
    if (!yearName || !startDate || !endDate) {
      res.status(400).json({ success: false, error: { message: 'Year name, start date, and end date are required.' } });
      return;
    }

    if (new Date(startDate) >= new Date(endDate)) {
      res.status(400).json({ success: false, error: { message: 'Start date must be before end date.' } });
      return;
    }

    const id = `ay_${Date.now().toString(36)}`;
    const result = await query(`
      INSERT INTO academic_years (id, year_name, start_date, end_date, is_active)
      VALUES ($1, $2, $3, $4, false)
      RETURNING *;
    `, [id, yearName.trim(), startDate, endDate]);

    res.status(201).json({
      success: true,
      message: 'Academic year created successfully.',
      data: result.rows[0],
    });
  } catch (err) {
    next(err);
  }
});

// 5c. PATCH /api/v1/admin/academic-years/:id/active
adminRouter.patch('/academic-years/:id/active', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const { id } = req.params;
    const exists = await query(`SELECT id FROM academic_years WHERE id = $1`, [id]);
    if (exists.rowCount === 0) {
      res.status(404).json({ success: false, error: { message: 'Academic year not found.' } });
      return;
    }
    const client = await pool.connect();
    try {
      await client.query('BEGIN');
      await client.query(`UPDATE academic_years SET is_active = (id = $1);`, [id]);
      await client.query(`UPDATE institute_settings SET active_academic_year_id = $1;`, [id]);
      await client.query('COMMIT');
    } catch (txErr) {
      await client.query('ROLLBACK');
      throw txErr;
    } finally {
      client.release();
    }

    res.json({
      success: true,
      message: 'Active academic year updated successfully.',
    });
  } catch (err) {
    next(err);
  }
});

// 5d. POST /api/v1/admin/academic-years/:id/terms
adminRouter.post('/academic-years/:id/terms', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const { id: academicYearId } = req.params;
    const { name, startDate, endDate, cycleCode, dateNote } = req.body;

    if (!name || !startDate || !endDate) {
      res.status(400).json({ success: false, error: { message: 'Term name, start date, and end date are required.' } });
      return;
    }

    if (new Date(startDate) >= new Date(endDate)) {
      res.status(400).json({ success: false, error: { message: 'Start date must be before end date.' } });
      return;
    }

    // Check year boundaries
    const yrCheck = await query(`SELECT start_date, end_date FROM academic_years WHERE id = $1`, [academicYearId]);
    if (yrCheck.rows.length === 0) {
      res.status(404).json({ success: false, error: { message: 'Academic year not found.' } });
      return;
    }

    // Check for overlap within the same academic year
    const overlapCheck = await query(`
      SELECT name FROM academic_terms
      WHERE academic_year_id = $1
        AND (
          (start_date <= $2 AND end_date >= $2)
          OR (start_date <= $3 AND end_date >= $3)
          OR (start_date >= $2 AND end_date <= $3)
        )
      LIMIT 1;
    `, [academicYearId, startDate, endDate]);

    if (overlapCheck.rows.length > 0) {
      res.status(400).json({
        success: false,
        error: { message: `Term dates overlap with existing term: '${overlapCheck.rows[0].name}'.` },
      });
      return;
    }

    const termId = `term_${Date.now().toString(36)}_${Math.random().toString(36).substring(2, 6)}`;
    const result = await query(`
      INSERT INTO academic_terms (id, academic_year_id, name, start_date, end_date, cycle_code, date_note, status, is_current_session)
      VALUES ($1, $2, $3, $4, $5, $6, $7, 'upcoming', false)
      RETURNING *;
    `, [termId, academicYearId, name.trim(), startDate, endDate, cycleCode || null, dateNote || null]);

    clearCurrentTermCache();

    res.status(201).json({
      success: true,
      message: 'Academic term created successfully.',
      data: result.rows[0],
    });
  } catch (err) {
    next(err);
  }
});

// 5e. PATCH /api/v1/admin/academic-terms/:id/active
adminRouter.patch('/academic-terms/:id/active', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const { id } = req.params;
    const exists = await query(`SELECT id FROM academic_terms WHERE id = $1`, [id]);
    if (exists.rowCount === 0) {
      res.status(404).json({ success: false, error: { message: 'Academic term not found.' } });
      return;
    }
    await query(
      `UPDATE academic_terms SET is_current_session = (id = $1), status = CASE WHEN id = $1 THEN 'in-progress' ELSE status END;`,
      [id]
    );
    clearCurrentTermCache();

    res.json({
      success: true,
      message: 'Active academic term session updated successfully.',
    });
  } catch (err) {
    next(err);
  }
});


// ============================================================================
// 7. GET /api/v1/admin/classes
// Fetch all class cohorts with academic terms and enrolled student rosters
// ============================================================================
adminRouter.get('/classes', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const groupsRes = await query(`
      SELECT 
        g.id,
        g.custom_name as name,
        COALESCE(g.class_code, 'LPF-CLS-' || SUBSTRING(g.id, 5, 2)) as class_code,
        COALESCE(g.stream, 'General Primary') as stream,
        COALESCE(l.custom_name, 'Cambridge International') as level_name,
        COALESCE(g.cambridge_stage, 'ADVANCED') as cambridge_stage,
        COALESCE(g.year_group, 'Year 12') as year_group,
        COALESCE(g.badge_color, 'purple') as badge_color,
        g.created_at
      FROM academic_groups g
      LEFT JOIN academic_levels l ON l.id = g.academic_level_id
      ORDER BY g.created_at ASC
    `);

    const groups = groupsRes.rows;

    const groupIds = groups.map((g) => g.id);
    const termsByGroup: Record<string, any[]> = {};
    const studentsByGroup: Record<string, any[]> = {};
    const subjectsByGroup: Record<string, any[]> = {};

    if (groupIds.length > 0) {
      // Parallel batch query instead of N+1 sequential round-trips
      const [termsRes, studentsRes, subjectsRes] = await Promise.all([
        query(
          `SELECT 
            id,
            academic_group_id,
            name as term_name,
            COALESCE(cycle_code, 'Cycle Code: Term ' || ROW_NUMBER() OVER(PARTITION BY academic_group_id ORDER BY start_date ASC)) as cycle_code,
            TO_CHAR(start_date, 'DD Mon YYYY') || ' - ' || TO_CHAR(end_date, 'DD Mon YYYY') as date_range,
            COALESCE(date_note, 'Term Opening to Vacation') as date_note,
            COALESCE(status, 'in-progress') as status,
            COALESCE(is_current_session, false) as is_current_session,
            ROW_NUMBER() OVER(PARTITION BY academic_group_id ORDER BY start_date ASC) as term_number
          FROM academic_terms
          WHERE academic_group_id = ANY($1)
          ORDER BY start_date ASC`,
          [groupIds]
        ),
        query(
          `SELECT 
            sga.academic_group_id,
            u.id,
            u.first_name,
            u.last_name,
            u.email,
            COALESCE(m.rfid_card_uid, '') as rfid_uid,
            CASE WHEN sga.is_active THEN 'enrolled' ELSE 'inactive' END as status
          FROM student_group_assignments sga
          JOIN users u ON u.id = sga.student_id AND u.is_active = true
          LEFT JOIN attendance_student_mappings m ON m.student_id = u.id AND m.is_active = true
          WHERE sga.academic_group_id = ANY($1) AND sga.is_active = true
          ORDER BY sga.created_at DESC`,
          [groupIds]
        ),
        query(
          `SELECT 
            ta.academic_group_id,
            s.id,
            s.name,
            s.code,
            s.key_stage,
            s.exam_board,
            s.pathway,
            ta.id as assignment_id,
            ta.teacher_id,
            CONCAT(u.first_name, ' ', u.last_name) as teacher_name,
            u.email as teacher_email
          FROM teacher_assignments ta
          JOIN subjects s ON s.id = ta.subject_id
          LEFT JOIN users u ON u.id = ta.teacher_id
          WHERE ta.academic_group_id = ANY($1)
          ORDER BY s.name ASC`,
          [groupIds]
        ),
      ]);

      termsRes.rows.forEach((t) => {
        if (!termsByGroup[t.academic_group_id]) termsByGroup[t.academic_group_id] = [];
        termsByGroup[t.academic_group_id].push({
          id: t.id,
          termNumber: Number(t.term_number),
          termName: t.term_name,
          cycleCode: t.cycle_code,
          dateRange: t.date_range,
          dateNote: t.date_note,
          status: t.status,
          isCurrentSession: t.is_current_session,
        });
      });

      const colors = ['purple', 'indigo', 'pink', 'blue'];
      studentsRes.rows.forEach((s, sIdx) => {
        if (!studentsByGroup[s.academic_group_id]) studentsByGroup[s.academic_group_id] = [];
        studentsByGroup[s.academic_group_id].push({
          id: s.id,
          userCode: `LPF-ST-${s.id.replace(/[^0-9]/g, '').slice(-4) || String(1000 + sIdx)}`,
          firstName: s.first_name,
          lastName: s.last_name,
          email: s.email,
          rfidUid: s.rfid_uid,
          status: s.status,
          initials: `${s.first_name?.[0] || ''}${s.last_name?.[0] || ''}`.toUpperCase(),
          avatarBg: colors[sIdx % colors.length] || 'purple',
        });
      });

      subjectsRes.rows.forEach((s) => {
        if (!subjectsByGroup[s.academic_group_id]) subjectsByGroup[s.academic_group_id] = [];
        subjectsByGroup[s.academic_group_id].push({
          id: s.id,
          name: s.name,
          code: s.code,
          keyStage: s.key_stage,
          examBoard: s.exam_board,
          pathway: s.pathway,
          assignmentId: s.assignment_id,
          teacherId: s.teacher_id,
          teacherName: s.teacher_name?.trim() ? s.teacher_name : null,
          teacherEmail: s.teacher_email || null,
        });
      });
    }

    const cohorts = groups.map((grp, idx) => {
      const terms = termsByGroup[grp.id] || [];
      const students = studentsByGroup[grp.id] || [];
      const subjects = subjectsByGroup[grp.id] || [];

      return {
        id: grp.id,
        classCode: grp.class_code,
        name: grp.name,
        stream: grp.stream,
        levelName: grp.level_name,
        cambridgeStage: grp.cambridge_stage,
        yearGroup: grp.year_group,
        enrolledCount: students.length,
        termsSummary: terms.length > 0 ? `Term ${terms.map((_t, i) => i + 1).join(', ')}` : 'No Terms Yet',
        badgeText: `C${idx + 1}`,
        badgeColor: grp.badge_color || (idx % 2 === 0 ? 'purple' : 'amber'),
        terms,
        students,
        subjects,
      };
    });

    res.json({
      success: true,
      data: {
        cohorts,
      },
    });
  } catch (err) {
    next(err);
  }
});

// ============================================================================
// 8. POST /api/v1/admin/classes
// Create a new class cohort
// ============================================================================
adminRouter.post('/classes', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const { name, classCode, stream, levelName, cambridgeStage, yearGroup, selectedSubjectIds } = req.body;
    if (!name || !classCode) {
      res.status(400).json({ success: false, error: { message: 'Class name and code are required.' } });
      return;
    }

    const cStage = cambridgeStage || 'ADVANCED';
    const yGroup = yearGroup || 'Year 12';
    const cStream = stream || (cStage === 'PRIMARY' ? 'General Foundation' : cStage === 'LOWER_SECONDARY' ? 'General Bridging' : cStage === 'IGCSE' ? 'Cambridge ICE Curriculum' : 'STEM & Physical Sciences');
    const lvlName = levelName || (cStage === 'PRIMARY' ? 'Cambridge Primary (Years 1–6)' : cStage === 'LOWER_SECONDARY' ? 'Cambridge Lower Secondary (Years 7–9)' : cStage === 'IGCSE' ? 'Cambridge Upper Secondary / IGCSE (Years 10–11)' : 'Cambridge Advanced / Sixth Form (Years 12–13)');

    const groupId = `grp_${crypto.randomUUID().replace(/-/g, '').slice(0, 16)}`;
    const badgeColors = ['purple', 'amber', 'indigo', 'green', 'blue'];
    const initialSubjects: any[] = [];
    let nextIdx = 1;
    let badgeColor = 'purple';

    const client = await pool.connect();
    try {
      await client.query('BEGIN');

      let levelId = 'lvl_cam_advanced';
      const lvlCheck = await client.query(`SELECT id FROM academic_levels WHERE custom_name = $1`, [lvlName]);
      if (lvlCheck.rows.length > 0) {
        levelId = lvlCheck.rows[0].id;
      } else {
        levelId = `lvl_${crypto.randomUUID().replace(/-/g, '').slice(0, 16)}`;
        await client.query(`INSERT INTO academic_levels (id, custom_name) VALUES ($1, $2)`, [levelId, lvlName]);
      }

      const countRes = await client.query(`SELECT COUNT(*)::int as count FROM academic_groups`);
      nextIdx = (countRes.rows[0]?.count || 0) + 1;
      badgeColor = badgeColors[(nextIdx - 1) % badgeColors.length] || 'purple';

      await client.query(`
        INSERT INTO academic_groups (id, academic_level_id, custom_name, class_code, stream, badge_color, cambridge_stage, year_group)
        VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
      `, [groupId, levelId, name.trim(), classCode.trim().toUpperCase(), cStream, badgeColor, cStage, yGroup]);

      // If initial subjects selected, map them to this group
      if (Array.isArray(selectedSubjectIds) && selectedSubjectIds.length > 0) {
        const yrRes = await client.query(`SELECT id FROM academic_years WHERE is_active = true ORDER BY created_at DESC LIMIT 1`);
        const yearId = yrRes.rows[0]?.id || 'ay_2026';

        const sInfo = await client.query(
          `SELECT id, name, code, key_stage, exam_board, pathway FROM subjects WHERE id = ANY($1)`,
          [selectedSubjectIds]
        );

        const assignValues: any[] = [];
        const assignClauses = sInfo.rows.map((s, idx) => {
          const assignId = `ta_${crypto.randomUUID().replace(/-/g, '').slice(0, 16)}`;
          const offset = idx * 4;
          assignValues.push(assignId, s.id, groupId, yearId);
          initialSubjects.push({
            id: s.id,
            name: s.name,
            code: s.code,
            keyStage: s.key_stage,
            examBoard: s.exam_board,
            pathway: s.pathway,
            assignmentId: assignId,
            teacherId: null,
            teacherName: null,
            teacherEmail: null,
          });
          return `($${offset + 1}, $${offset + 2}, $${offset + 3}, $${offset + 4})`;
        });

        if (assignClauses.length > 0) {
          await client.query(
            `INSERT INTO teacher_assignments (id, subject_id, academic_group_id, academic_year_id)
             VALUES ${assignClauses.join(', ')}
             ON CONFLICT DO NOTHING`,
            assignValues
          );
        }
      }

      await client.query('COMMIT');
    } catch (txErr) {
      await client.query('ROLLBACK');
      throw txErr;
    } finally {
      client.release();
    }

    res.status(201).json({
      success: true,
      data: {
        id: groupId,
        classCode: classCode.toUpperCase(),
        name,
        stream: cStream,
        levelName: lvlName,
        cambridgeStage: cStage,
        yearGroup: yGroup,
        enrolledCount: 0,
        termsSummary: 'No Terms Yet',
        badgeText: `C${nextIdx}`,
        badgeColor,
        terms: [],
        students: [],
        subjects: initialSubjects,
      },
    });
  } catch (err) {
    next(err);
  }
});

// ============================================================================
// 9. PUT /api/v1/admin/classes/:id
// Update an existing class cohort
// ============================================================================
adminRouter.put('/classes/:id', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const { id } = req.params;
    const { name, classCode, stream, cambridgeStage, yearGroup } = req.body;

    const upd = await query(`
      UPDATE academic_groups 
      SET custom_name = COALESCE($1, custom_name),
          class_code = COALESCE($2, class_code),
          stream = COALESCE($3, stream),
          cambridge_stage = COALESCE($4, cambridge_stage),
          year_group = COALESCE($5, year_group)
      WHERE id = $6
    `, [name || null, classCode ? classCode.toUpperCase() : null, stream || null, cambridgeStage || null, yearGroup || null, id]);

    if (upd.rowCount === 0) {
      res.status(404).json({ success: false, error: { message: 'Class cohort not found.' } });
      return;
    }

    res.json({ success: true, message: 'Class cohort updated successfully.' });
  } catch (err) {
    next(err);
  }
});

// ============================================================================
// 10. DELETE /api/v1/admin/classes/:id
// Delete a class cohort permanently
// ============================================================================
adminRouter.delete('/classes/:id', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const { id } = req.params;
    const del = await query(`DELETE FROM academic_groups WHERE id = $1`, [id]);
    if (del.rowCount === 0) {
      res.status(404).json({ success: false, error: { message: 'Class cohort not found.' } });
      return;
    }
    res.json({ success: true, message: 'Class cohort deleted successfully.' });
  } catch (err) {
    next(err);
  }
});

// ============================================================================
// 11. POST /api/v1/admin/classes/:id/terms
// Add an academic term to a class cohort
// ============================================================================
adminRouter.post('/classes/:id/terms', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const { id } = req.params;
    const { termName, cycleCode, startDate, endDate, dateNote, status, isCurrentSession } = req.body;
    const termStatus = status || 'in-progress';
    const isCurrent = Boolean(isCurrentSession);

    if (!termName || !cycleCode || !startDate || !endDate) {
      res.status(400).json({ success: false, error: { code: 'VALIDATION_ERROR', message: 'Term name, cycle code, start date, and end date are required.' } });
      return;
    }
    if (!['in-progress', 'upcoming', 'completed'].includes(termStatus) || (isCurrent && termStatus !== 'in-progress')) {
      res.status(400).json({ success: false, error: { code: 'VALIDATION_ERROR', message: 'Only an in-progress term can be selected as the current term.' } });
      return;
    }

    const yrRes = await query(`SELECT id FROM academic_years WHERE is_active = true ORDER BY created_at DESC LIMIT 1`);
    const yearId = yrRes.rows[0]?.id;
    if (!yearId) {
      res.status(409).json({ success: false, error: { code: 'ACTIVE_ACADEMIC_YEAR_REQUIRED', message: 'Create or activate an academic year before adding a term.' } });
      return;
    }

    const termId = `term_${Date.now()}`;
    const client = await pool.connect();
    try {
      await client.query('BEGIN');
      const hasExistingCurrent = await client.query(
        'SELECT id FROM academic_terms WHERE academic_group_id = $1 AND is_current_session = true',
        [id]
      );
      const shouldBeCurrent = isCurrent || (hasExistingCurrent.rows.length === 0 && termStatus === 'in-progress');

      if (shouldBeCurrent) {
        await client.query('UPDATE academic_terms SET is_current_session = false WHERE academic_group_id = $1', [id]);
      }
      await client.query(`
        INSERT INTO academic_terms (id, academic_year_id, academic_group_id, name, start_date, end_date, cycle_code, date_note, status, is_current_session)
        VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10)
      `, [termId, yearId, id, termName, startDate, endDate, cycleCode, dateNote || 'Term Opening to Vacation', termStatus, shouldBeCurrent]);
      await client.query('COMMIT');
    } catch (error) {
      await client.query('ROLLBACK');
      throw error;
    } finally {
      client.release();
    }

    res.status(201).json({
      success: true,
      message: 'Term added successfully.',
      data: { id: termId, label: `${termName} - ${new Date(startDate).getFullYear()}` },
    });
  } catch (err) {
    next(err);
  }
});

adminRouter.patch('/classes/:id/terms/:termId', async (req: Request, res: Response, next: NextFunction) => {
  const { id, termId } = req.params;
  const { termName, cycleCode, dateNote, status, isCurrentSession } = req.body;
  const termStatus = status || 'in-progress';
  const isCurrent = Boolean(isCurrentSession);

  if (!['in-progress', 'upcoming', 'completed'].includes(termStatus) || (isCurrent && termStatus !== 'in-progress')) {
    res.status(400).json({ success: false, error: { code: 'VALIDATION_ERROR', message: 'Only an in-progress term can be selected as the current term.' } });
    return;
  }

  try {
    const client = await pool.connect();
    try {
      await client.query('BEGIN');
      const existingTerm = await client.query(
        'SELECT id FROM academic_terms WHERE id = $1 AND academic_group_id = $2 FOR UPDATE',
        [termId, id]
      );
      if (existingTerm.rowCount === 0) {
        await client.query('ROLLBACK');
        res.status(404).json({ success: false, error: { code: 'TERM_NOT_FOUND', message: 'The term was not found for this class.' } });
        return;
      }

      if (isCurrent) {
        await client.query(
          'UPDATE academic_terms SET is_current_session = false WHERE academic_group_id = $1 AND id <> $2',
          [id, termId]
        );
      }

      await client.query(`
        UPDATE academic_terms
        SET name = COALESCE($1, name),
            cycle_code = COALESCE($2, cycle_code),
            date_note = COALESCE($3, date_note),
            status = $4,
            is_current_session = $5
        WHERE id = $6 AND academic_group_id = $7
      `, [termName || null, cycleCode || null, dateNote || null, termStatus, isCurrent, termId, id]);
      await client.query('COMMIT');
      res.json({ success: true, message: 'Term updated successfully.' });
    } catch (err) {
      try {
        await client.query('ROLLBACK');
      } catch {}
      throw err;
    } finally {
      client.release();
    }
  } catch (err) {
    next(err);
  }
});

// ============================================================================
// 12. POST /api/v1/admin/classes/:id/enrol
// Enrol a student into a class cohort
// ============================================================================
adminRouter.post('/classes/:id/enrol', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const { id } = req.params;
    const { firstName, lastName, email, rfidUid } = req.body;

    if (!email || !String(email).trim()) {
      res.status(400).json({ success: false, error: { message: 'Student email is required.' } });
      return;
    }

    const cleanEmail = String(email).trim().toLowerCase();
    const client = await pool.connect();
    try {
      await client.query('BEGIN');

      const grpExists = await client.query(`SELECT id FROM academic_groups WHERE id = $1`, [id]);
      if (grpExists.rows.length === 0) {
        await client.query('ROLLBACK');
        res.status(404).json({ success: false, error: { message: 'Class cohort not found.' } });
        return;
      }

      let studentId = '';
      const userCheck = await client.query(`SELECT id FROM users WHERE LOWER(email) = $1`, [cleanEmail]);
      if (userCheck.rows.length > 0) {
        studentId = userCheck.rows[0].id;
      } else {
        if (!firstName || !lastName) {
          await client.query('ROLLBACK');
          res.status(400).json({ success: false, error: { message: 'First name and last name are required for a new student.' } });
          return;
        }
        studentId = `usr_stu_${crypto.randomUUID().replace(/-/g, '').slice(0, 14)}`;
        const tempPassword = `LPF#${crypto.randomBytes(4).toString('hex')}!2026`;
        const passwordHash = await bcrypt.hash(tempPassword, 10);
        await client.query(`
          INSERT INTO users (id, first_name, last_name, email, password_hash, role, is_active)
          VALUES ($1, $2, $3, $4, $5, 'STUDENT', true)
        `, [studentId, String(firstName).trim(), String(lastName).trim(), cleanEmail, passwordHash]);
      }

      let finalQr = rfidUid && String(rfidUid).trim() ? String(rfidUid).trim() : '';
      if (!finalQr) {
        const existingMap = await client.query(`SELECT rfid_card_uid FROM attendance_student_mappings WHERE student_id = $1`, [studentId]);
        if (existingMap.rows.length > 0) {
          finalQr = existingMap.rows[0].rfid_card_uid;
        } else {
          const randNum = Math.floor(1000 + Math.random() * 9000);
          const randSuffix = crypto.randomBytes(2).toString('hex').toUpperCase();
          finalQr = `QR-2026-ST-${randNum}-${randSuffix}`;
        }
      }

      await client.query(`
        INSERT INTO attendance_student_mappings (id, student_id, provider, rfid_card_uid, is_active)
        VALUES ($1, $2, 'DIGITAL_QR', $3, true)
        ON CONFLICT (rfid_card_uid) DO UPDATE SET student_id = EXCLUDED.student_id
      `, [`rfid_${crypto.randomUUID().replace(/-/g, '').slice(0, 16)}`, studentId, finalQr]);

      const yrRes = await client.query(`SELECT id FROM academic_years WHERE is_active = true LIMIT 1`);
      const yearId = yrRes.rows[0]?.id || 'ay_2026';
      const sgaId = `sga_${crypto.randomUUID().replace(/-/g, '').slice(0, 16)}`;

      await client.query(`
        INSERT INTO student_group_assignments (id, student_id, academic_group_id, academic_year_id, is_active)
        VALUES ($1, $2, $3, $4, true)
        ON CONFLICT (student_id, academic_year_id) DO UPDATE SET academic_group_id = EXCLUDED.academic_group_id, is_active = true
      `, [sgaId, studentId, id, yearId]);

      await client.query(`
        INSERT INTO subject_enrollments (id, student_id, subject_id, academic_year_id)
        SELECT 'se_' || SUBSTRING(MD5(RANDOM()::text || s.subject_id), 1, 16), $1, s.subject_id, $2
        FROM (SELECT DISTINCT subject_id FROM teacher_assignments WHERE academic_group_id = $3) s
        ON CONFLICT (student_id, subject_id, academic_year_id) DO NOTHING
      `, [studentId, yearId, id]);

      await client.query('COMMIT');
    } catch (txErr) {
      await client.query('ROLLBACK');
      throw txErr;
    } finally {
      client.release();
    }

    res.status(201).json({ success: true, message: 'Student enrolled successfully.' });
  } catch (err) {
    next(err);
  }
});

// ============================================================================
// 13. DELETE /api/v1/admin/classes/:id/unmap/:studentId
// Unmap a student from a class cohort
// ============================================================================
adminRouter.delete(['/classes/:id/unmap/:studentId', '/classes/:id/enrol/:studentId'], async (req: Request, res: Response, next: NextFunction) => {
  try {
    const { id, studentId } = req.params;
    await query(`
      DELETE FROM student_group_assignments 
      WHERE academic_group_id = $1 AND student_id = $2
    `, [id, studentId]);

    res.json({ success: true, message: 'Student unmapped from class successfully.' });
  } catch (err) {
    next(err);
  }
});


// ============================================================================
// 14. GET /api/v1/admin/parent-student-links
// Retrieve parent-student relationship mappings with aggregated linked students
// ============================================================================
adminRouter.get(['/parent-student-links', '/parent-student'], async (req: Request, res: Response, next: NextFunction) => {
  try {
    // Parallel batch query for links, candidate parents & students, and academic classes
    const [linksRes, candidatesRes, groupsRes] = await Promise.all([
      query(`
        SELECT 
          psl.id AS link_id,
          psl.created_at AS link_created_at,
          p.id AS parent_id,
          p.first_name AS parent_first_name,
          p.last_name AS parent_last_name,
          p.email AS parent_email,
          s.id AS student_id,
          s.first_name AS student_first_name,
          s.last_name AS student_last_name,
          s.email AS student_email,
          ag.custom_name AS academic_group_name,
          al.custom_name AS academic_level_name
        FROM parent_student_links psl
        JOIN users p ON p.id = psl.parent_id
        JOIN users s ON s.id = psl.student_id
        LEFT JOIN student_group_assignments sga ON sga.student_id = s.id AND sga.is_active = true
        LEFT JOIN academic_groups ag ON ag.id = sga.academic_group_id
        LEFT JOIN academic_levels al ON al.id = ag.academic_level_id
        ORDER BY psl.created_at DESC;
      `),
      query(`
        SELECT 
          u.id, 
          u.first_name, 
          u.last_name, 
          u.email, 
          u.role,
          ag.custom_name as academic_group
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
      `)
    ]);

    // Aggregate by parent
    const parentMap = new Map<string, any>();
    linksRes.rows.forEach((r) => {
      const pId = r.parent_id;
      if (!parentMap.has(pId)) {
        const pName = `${r.parent_first_name} ${r.parent_last_name}`;
        const parts = pName.split(' ');
        const initials = ((parts[0]?.[0] || 'P') + (parts[1]?.[0] || parts[0]?.[1] || 'A')).toUpperCase();
        parentMap.set(pId, {
          id: `rel_${pId}`,
          parentId: pId,
          parentName: pName,
          parentInitials: initials,
          parentEmail: r.parent_email,
          parentPhone: '+94 77 123 4567',
          linkedStudents: [],
          academicGroupDisplay: r.academic_group_name || r.academic_level_name || 'Year 10-A Cambridge IGCSE',
          linkStatus: 'Verified Link',
          verified: true,
          createdAt: r.link_created_at,
        });
      }

      const pObj = parentMap.get(pId);
      const sName = `${r.student_first_name} ${r.student_last_name}`;
      const sParts = sName.split(' ');
      const sInitials = ((sParts[0]?.[0] || 'S') + (sParts[1]?.[0] || '')).toUpperCase();
      pObj.linkedStudents.push({
        linkId: r.link_id,
        studentId: r.student_id,
        studentCode: `LPF-ST-${r.student_id.replace(/[^0-9]/g, '').slice(-4) || '1001'}`,
        studentName: sName,
        studentEmail: r.student_email,
        studentInitials: sInitials,
        academicGroup: r.academic_group_name || r.academic_level_name || 'Unassigned',
      });
      if (pObj.linkedStudents.length > 1) {
        pObj.linkStatus = `${pObj.linkedStudents.length} Children OK`;
      }
    });

    const candidateParents: any[] = [];
    const candidateStudents: any[] = [];
    for (const u of candidatesRes.rows) {
      if (u.role === 'PARENT') {
        candidateParents.push({
          id: u.id,
          userCode: `LPF-P-${u.id.replace(/[^0-9]/g, '').slice(-4) || String(1001 + candidateParents.length).padStart(4, '0')}`,
          firstName: u.first_name,
          lastName: u.last_name,
          email: u.email,
          role: u.role,
        });
      } else if (u.role === 'STUDENT') {
        candidateStudents.push({
          id: u.id,
          userCode: `LPF-ST-${u.id.replace(/[^0-9]/g, '').slice(-4) || String(1001 + candidateStudents.length).padStart(4, '0')}`,
          firstName: u.first_name,
          lastName: u.last_name,
          email: u.email,
          role: u.role,
          academicGroup: u.academic_group || 'Unassigned',
        });
      }
    }

    const availableGroups = groupsRes.rows.map((g: any) => g.name).filter(Boolean);

    res.json({
      success: true,
      data: {
        relationships: Array.from(parentMap.values()),
        candidateParents,
        candidateStudents,
        availableGroups,
      },
    });
  } catch (err) {
    next(err);
  }
});

// ============================================================================
// 15. POST /api/v1/admin/parent-student-links
// Create new parent-student relationship mappings
// ============================================================================
adminRouter.post('/parent-student-links', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const { parentId, parentName, parentEmail, studentIds, studentNames, academicGroup } = req.body;
    let actualParentId = parentId;

    // If manual parent creation is required
    if (!actualParentId || actualParentId.startsWith('parent_manual_')) {
      actualParentId = `usr_p_${Date.now()}`;
      const nameParts = (parentName || 'Parent User').split(' ');
      const fName = nameParts[0] || 'Parent';
      const lName = nameParts.slice(1).join(' ') || 'User';
      const email = parentEmail || `${fName.toLowerCase()}.${lName.toLowerCase() || 'parent'}@gmail.com`;
      const tempHash = await bcrypt.hash('Parent@LPF2026!', 10);

      await query(`
        INSERT INTO users (id, first_name, last_name, email, password_hash, role, is_active)
        VALUES ($1, $2, $3, $4, $5, 'PARENT', true)
        ON CONFLICT (email) DO UPDATE SET is_active = true
        RETURNING id;
      `, [actualParentId, fName, lName, email, tempHash]);
    }

    // Strictly link system registered students
    const studentsToLink: string[] = Array.isArray(studentIds) ? [...studentIds].filter(Boolean) : [];

    // Insert into parent_student_links
    for (const sId of studentsToLink) {
      const linkId = `psl_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
      await query(`
        INSERT INTO parent_student_links (id, parent_id, student_id)
        VALUES ($1, $2, $3)
        ON CONFLICT (parent_id, student_id) DO NOTHING;
      `, [linkId, actualParentId, sId]);
    }

    res.status(201).json({
      success: true,
      message: 'Parent-student link established successfully.',
      data: { parentId: actualParentId, linkedCount: studentsToLink.length },
    });
  } catch (err) {
    next(err);
  }
});

// ============================================================================
// 16. PUT /api/v1/admin/parent-student-links/:parentId
// Update or synchronize links for a parent
// ============================================================================
adminRouter.put('/parent-student-links/:parentId', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const { parentId } = req.params;
    const { unlinkStudentId, addStudentId, addStudentIds } = req.body;

    if (unlinkStudentId) {
      await query(`
        DELETE FROM parent_student_links 
        WHERE parent_id = $1 AND student_id = $2;
      `, [parentId, unlinkStudentId]);
    }

    const studentsToAdd: string[] = [];
    if (addStudentId && typeof addStudentId === 'string') studentsToAdd.push(addStudentId);
    if (Array.isArray(addStudentIds)) studentsToAdd.push(...addStudentIds.filter(Boolean));

    for (const sid of studentsToAdd) {
      const linkId = `psl_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
      await query(`
        INSERT INTO parent_student_links (id, parent_id, student_id)
        VALUES ($1, $2, $3)
        ON CONFLICT (parent_id, student_id) DO NOTHING;
      `, [linkId, parentId, sid]);
    }

    res.json({ success: true, message: 'Parent relationship updated successfully.' });
  } catch (err) {
    next(err);
  }
});

// ============================================================================
// 17. DELETE /api/v1/admin/parent-student-links/:parentId
// Unlink all students from a parent
// ============================================================================
adminRouter.delete('/parent-student-links/:parentId', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const { parentId } = req.params;
    await query(`
      DELETE FROM parent_student_links 
      WHERE parent_id = $1;
    `, [parentId]);

    res.json({ success: true, message: 'Parent relationship unlinked successfully.' });
  } catch (err) {
    next(err);
  }
});


// ============================================================================
// 18. GET /api/v1/admin/subjects
// Get all Cambridge subjects with assigned teacher counts
// ============================================================================
adminRouter.get('/subjects', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const { keyStage } = req.query;
    let sql = `
      SELECT 
        s.id,
        s.name,
        s.code,
        s.description,
        s.exam_board,
        s.key_stage,
        s.key_stage as "keyStage",
        s.exam_board as "examBoard",
        s.pathway,
        s.assessment_model,
        s.grading_scale,
        s.credit_hours,
        s.cover_image_url,
        s.created_at,
        COUNT(DISTINCT ta.teacher_id)::int as teacher_count,
        COALESCE(STRING_AGG(DISTINCT CONCAT(u.first_name, ' ', u.last_name), ', '), '') as teacher_names
      FROM subjects s
      LEFT JOIN teacher_assignments ta ON ta.subject_id = s.id AND ta.teacher_id IS NOT NULL
      LEFT JOIN users u ON u.id = ta.teacher_id
      WHERE 1=1
    `;
    const params: any[] = [];
    if (keyStage && keyStage !== 'ALL') {
      params.push(keyStage);
      sql += ` AND s.key_stage = $${params.length}`;
    }
    sql += ` GROUP BY s.id ORDER BY s.key_stage ASC, s.name ASC;`;

    const result = await query(sql, params);
    res.json({
      success: true,
      data: {
        subjects: result.rows,
        total: result.rows.length,
      },
    });
  } catch (err) {
    next(err);
  }
});

// ============================================================================
// 18b. POST /api/v1/admin/subjects
// Create a new custom or curriculum subject
// ============================================================================
adminRouter.post('/subjects', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const { name, code, description, keyStage, examBoard, coverImageUrl } = req.body;
    if (!name || !code) {
      res.status(400).json({ success: false, error: { message: 'Subject name and code are required.' } });
      return;
    }
    const cleanCode = code.trim().toUpperCase();
    const id = `sbj_${Date.now().toString(36)}_${Math.random().toString(36).substring(2, 6)}`;

    const check = await query(`SELECT id FROM subjects WHERE UPPER(code) = $1`, [cleanCode]);
    if (check.rows.length > 0) {
      res.status(409).json({ success: false, error: { message: `Subject code '${cleanCode}' already exists.` } });
      return;
    }

    const result = await query(`
      INSERT INTO subjects (id, name, code, description, key_stage, exam_board, cover_image_url)
      VALUES ($1, $2, $3, $4, $5, $6, $7)
      RETURNING *;
    `, [id, name.trim(), cleanCode, description || null, keyStage || 'KS1_KS2', examBoard || 'CUSTOM', coverImageUrl || null]);

    res.status(201).json({
      success: true,
      data: result.rows[0],
      message: 'New subject created successfully.',
    });
  } catch (err) {
    next(err);
  }
});

// ============================================================================
// 18c. PATCH /api/v1/admin/subjects/:id
// Update subject cover image or details
// ============================================================================
adminRouter.patch('/subjects/:id', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const { id } = req.params;
    const { name, description, coverImageUrl, keyStage, examBoard } = req.body;

    const fields: string[] = [];
    const values: any[] = [];

    if (name) {
      values.push(name.trim());
      fields.push(`name = $${values.length}`);
    }
    if (description !== undefined) {
      values.push(description);
      fields.push(`description = $${values.length}`);
    }
    if (coverImageUrl !== undefined) {
      values.push(coverImageUrl);
      fields.push(`cover_image_url = $${values.length}`);
    }
    if (keyStage) {
      values.push(keyStage);
      fields.push(`key_stage = $${values.length}`);
    }
    if (examBoard) {
      values.push(examBoard);
      fields.push(`exam_board = $${values.length}`);
    }

    if (fields.length === 0) {
      res.status(400).json({ success: false, error: { message: 'No fields provided to update.' } });
      return;
    }

    values.push(id);
    const result = await query(
      `UPDATE subjects SET ${fields.join(', ')} WHERE id = $${values.length} RETURNING *;`,
      values
    );

    if (result.rows.length === 0) {
      res.status(404).json({ success: false, error: { message: 'Subject not found.' } });
      return;
    }

    res.json({
      success: true,
      data: result.rows[0],
      message: 'Subject updated successfully.',
    });
  } catch (err) {
    next(err);
  }
});

// ============================================================================
// 18d. POST /api/v1/admin/subjects/:id/assign-teacher
// Assign a teacher to a subject (optionally linked to a class cohort)
// ============================================================================
adminRouter.post('/subjects/:id/assign-teacher', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const { id: subjectId } = req.params;
    const { teacherId, classId } = req.body;

    if (!teacherId) {
      res.status(400).json({ success: false, error: { message: 'teacherId is required.' } });
      return;
    }

    // 1. Update teacher specialization in users table
    await query(`UPDATE users SET specialization_subject_id = $1 WHERE id = $2 AND role = 'TEACHER'`, [subjectId, teacherId]);

    // 2. If classId provided, assign to that class cohort in teacher_assignments
    if (classId) {
      const yrRes = await query(`SELECT id FROM academic_years WHERE is_active = true ORDER BY created_at DESC LIMIT 1`);
      const yearId = yrRes.rows[0]?.id || 'ay_2026';
      const assignId = `ta_${crypto.randomUUID().replace(/-/g, '').slice(0, 16)}`;

      await query(`
        INSERT INTO teacher_assignments (id, teacher_id, subject_id, academic_group_id, academic_year_id)
        VALUES ($1, $2, $3, $4, $5)
        ON CONFLICT (academic_group_id, subject_id, academic_year_id)
        DO UPDATE SET teacher_id = EXCLUDED.teacher_id;
      `, [assignId, teacherId, subjectId, classId, yearId]);

      // Auto-enroll all students in that class cohort into this subject
      const enrolledStudents = await query(`
        SELECT student_id FROM student_group_assignments WHERE academic_group_id = $1 AND is_active = true
      `, [classId]);

      for (const row of enrolledStudents.rows) {
        const seId = `se_${crypto.randomUUID().replace(/-/g, '').slice(0, 16)}`;
        await query(`
          INSERT INTO subject_enrollments (id, student_id, subject_id, academic_year_id)
          VALUES ($1, $2, $3, $4)
          ON CONFLICT (student_id, subject_id, academic_year_id) DO NOTHING
        `, [seId, row.student_id, subjectId, yearId]);
      }
    } else {
      // If no specific class provided, link to all active academic groups for this key stage or assign generally
      const yrRes = await query(`SELECT id FROM academic_years WHERE is_active = true ORDER BY created_at DESC LIMIT 1`);
      const yearId = yrRes.rows[0]?.id || 'ay_2026';
      
      const firstClass = await query(`SELECT id FROM academic_groups LIMIT 1`);
      if (firstClass.rows.length > 0) {
        const targetClassId = firstClass.rows[0].id;
        const assignId = `ta_${crypto.randomUUID().replace(/-/g, '').slice(0, 16)}`;
        await query(`
          INSERT INTO teacher_assignments (id, teacher_id, subject_id, academic_group_id, academic_year_id)
          VALUES ($1, $2, $3, $4, $5)
          ON CONFLICT (academic_group_id, subject_id, academic_year_id)
          DO UPDATE SET teacher_id = EXCLUDED.teacher_id;
        `, [assignId, teacherId, subjectId, targetClassId, yearId]);
      }
    }

    res.json({
      success: true,
      message: 'Teacher assigned to subject successfully.',
    });
  } catch (err) {
    next(err);
  }
});

// ============================================================================
// 19. POST /api/v1/admin/classes/:id/subjects
// Add a subject to a class cohort and optionally assign a teacher
// ============================================================================
adminRouter.post('/classes/:id/subjects', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const { id: academic_group_id } = req.params;
    const { subjectId, teacherId } = req.body;

    if (!subjectId) {
      res.status(400).json({ success: false, error: { message: 'subjectId is required.' } });
      return;
    }

    // 1. Fetch cohort details
    const grpRes = await query(`
      SELECT id, custom_name, cambridge_stage FROM academic_groups WHERE id = $1
    `, [academic_group_id]);

    if (grpRes.rows.length === 0) {
      res.status(404).json({ success: false, error: { message: 'Class cohort not found.' } });
      return;
    }
    const cohort = grpRes.rows[0];

    // 2. Fetch subject details
    const sbjRes = await query(`
      SELECT id, name, code, key_stage, exam_board, pathway FROM subjects WHERE id = $1
    `, [subjectId]);

    if (sbjRes.rows.length === 0) {
      res.status(404).json({ success: false, error: { message: 'Subject not found.' } });
      return;
    }
    const subject = sbjRes.rows[0];

    // 3. Stage compatibility validation
    const STAGE_KEY_MAP: Record<string, string> = {
      PRIMARY: 'KS1_KS2',
      LOWER_SECONDARY: 'KS3',
      IGCSE: 'KS4',
      ADVANCED: 'KS5',
    };
    if (cohort.cambridge_stage && subject.key_stage) {
      const expectedKeyStage = STAGE_KEY_MAP[cohort.cambridge_stage];
      if (expectedKeyStage && subject.key_stage !== expectedKeyStage) {
        res.status(400).json({
          success: false,
          error: {
            code: 'INCOMPATIBLE_STAGE',
            message: `Subject "${subject.name}" (${subject.key_stage}) does not belong to Cambridge Stage "${cohort.cambridge_stage}" (expected ${expectedKeyStage}).`,
          },
        });
        return;
      }
    }

    // 4. Teacher suitability check
    if (teacherId) {
      const teachRes = await query(`
        SELECT u.id, CONCAT(u.first_name, ' ', u.last_name) as name, u.email,
               u.specialization_subject_id, s.name as spec_name, s.code as spec_code, s.pathway as spec_pathway
        FROM users u
        LEFT JOIN subjects s ON s.id = u.specialization_subject_id
        WHERE u.id = $1 AND u.role = 'TEACHER'
      `, [teacherId]);

      if (teachRes.rows.length === 0) {
        res.status(404).json({ success: false, error: { message: 'Teacher not found or is not a registered teacher.' } });
        return;
      }

      const teacher = teachRes.rows[0];
      const suitability = checkTeacherSuitability(
        {
          id: teacher.id,
          name: teacher.name,
          email: teacher.email,
          specialization_subject_id: teacher.specialization_subject_id,
          spec_name: teacher.spec_name,
          spec_code: teacher.spec_code,
          spec_pathway: teacher.spec_pathway,
        },
        {
          id: subject.id,
          name: subject.name,
          code: subject.code,
          key_stage: subject.key_stage,
          pathway: subject.pathway,
        }
      );

      if (!suitability.isSuitable) {
        res.status(400).json({
          success: false,
          error: {
            code: 'UNSUITABLE_TEACHER',
            message: suitability.reason || `Teacher ${teacher.name} is not qualified to teach ${subject.name}.`,
          },
        });
        return;
      }
    }

    const yrRes = await query(`SELECT id FROM academic_years WHERE is_active = true ORDER BY created_at DESC LIMIT 1`);
    const yearId = yrRes.rows[0]?.id || 'ay_2026';

    const client = await pool.connect();
    try {
      await client.query('BEGIN');

      const existingAssign = await client.query(
        `SELECT id, teacher_id FROM teacher_assignments
         WHERE academic_group_id = $1 AND subject_id = $2 AND academic_year_id = $3
         ORDER BY created_at ASC LIMIT 1`,
        [academic_group_id, subjectId, yearId]
      );

      if (existingAssign.rows.length > 0) {
        if (teacherId) {
          await client.query(
            `UPDATE teacher_assignments SET teacher_id = $1 WHERE id = $2`,
            [teacherId, existingAssign.rows[0].id]
          );
        }
      } else {
        const assignId = `ta_${crypto.randomUUID().replace(/-/g, '').slice(0, 16)}`;
        await client.query(
          `INSERT INTO teacher_assignments (id, teacher_id, subject_id, academic_group_id, academic_year_id)
           VALUES ($1, $2, $3, $4, $5)`,
          [assignId, teacherId || null, subjectId, academic_group_id, yearId]
        );
      }

      // Auto-enroll all currently enrolled students of this class cohort into this subject
      await client.query(`
        INSERT INTO subject_enrollments (id, student_id, subject_id, academic_year_id)
        SELECT 'se_' || SUBSTRING(MD5(RANDOM()::text || sga.student_id), 1, 16), sga.student_id, $2, $3
        FROM student_group_assignments sga
        WHERE sga.academic_group_id = $1 AND sga.is_active = true
        ON CONFLICT (student_id, subject_id, academic_year_id) DO NOTHING
      `, [academic_group_id, subjectId, yearId]);

      await client.query('COMMIT');
    } catch (txErr) {
      await client.query('ROLLBACK');
      throw txErr;
    } finally {
      client.release();
    }

    const sInfo = await query(`
      SELECT 
        s.id, s.name, s.code, s.key_stage, s.exam_board, s.pathway,
        ta.id as assignment_id, ta.teacher_id,
        CONCAT(u.first_name, ' ', u.last_name) as teacher_name,
        u.email as teacher_email
      FROM teacher_assignments ta
      JOIN subjects s ON s.id = ta.subject_id
      LEFT JOIN users u ON u.id = ta.teacher_id
      WHERE ta.academic_group_id = $1 AND ta.subject_id = $2 AND ta.academic_year_id = $3 LIMIT 1
    `, [academic_group_id, subjectId, yearId]);

    res.status(201).json({
      success: true,
      message: 'Subject added to class successfully.',
      data: sInfo.rows[0],
    });
  } catch (err) {
    next(err);
  }
});

// ============================================================================
// 20. PUT /api/v1/admin/classes/:id/subjects/:subjectId/teacher
// Assign / reassign teacher for a subject in a class cohort
// ============================================================================
adminRouter.put('/classes/:id/subjects/:subjectId/teacher', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const { id: academic_group_id, subjectId } = req.params;
    const { teacherId } = req.body;

    // Validate suitability if assigning a teacher
    if (teacherId) {
      const sbjRes = await query(`
        SELECT id, name, code, key_stage, exam_board, pathway FROM subjects WHERE id = $1
      `, [subjectId]);

      if (sbjRes.rows.length === 0) {
        res.status(404).json({ success: false, error: { message: 'Subject not found.' } });
        return;
      }
      const subject = sbjRes.rows[0];

      const teachRes = await query(`
        SELECT u.id, CONCAT(u.first_name, ' ', u.last_name) as name, u.email,
               u.specialization_subject_id, s.name as spec_name, s.code as spec_code, s.pathway as spec_pathway
        FROM users u
        LEFT JOIN subjects s ON s.id = u.specialization_subject_id
        WHERE u.id = $1 AND u.role = 'TEACHER'
      `, [teacherId]);

      if (teachRes.rows.length === 0) {
        res.status(404).json({ success: false, error: { message: 'Teacher not found or is not a registered teacher.' } });
        return;
      }

      const teacher = teachRes.rows[0];
      const suitability = checkTeacherSuitability(
        {
          id: teacher.id,
          name: teacher.name,
          email: teacher.email,
          specialization_subject_id: teacher.specialization_subject_id,
          spec_name: teacher.spec_name,
          spec_code: teacher.spec_code,
          spec_pathway: teacher.spec_pathway,
        },
        {
          id: subject.id,
          name: subject.name,
          code: subject.code,
          key_stage: subject.key_stage,
          pathway: subject.pathway,
        }
      );

      if (!suitability.isSuitable) {
        res.status(400).json({
          success: false,
          error: {
            code: 'UNSUITABLE_TEACHER',
            message: suitability.reason || `Teacher ${teacher.name} is not qualified to teach ${subject.name}.`,
          },
        });
        return;
      }
    }

    // Check if record exists
    const check = await query(`
      SELECT id FROM teacher_assignments 
      WHERE academic_group_id = $1 AND subject_id = $2;
    `, [academic_group_id, subjectId]);

    if (check.rows.length > 0) {
      await query(`
        UPDATE teacher_assignments
        SET teacher_id = $1
        WHERE academic_group_id = $2 AND subject_id = $3;
      `, [teacherId || null, academic_group_id, subjectId]);
    } else {
      const yrRes = await query(`SELECT id FROM academic_years WHERE is_active = true ORDER BY created_at DESC LIMIT 1`);
      const yearId = yrRes.rows[0]?.id || 'ay_2026';
      await query(`
        INSERT INTO teacher_assignments (id, teacher_id, subject_id, academic_group_id, academic_year_id)
        VALUES ($1, $2, $3, $4, $5);
      `, [`ta_${Date.now()}`, teacherId || null, subjectId, academic_group_id, yearId]);
    }

    res.json({
      success: true,
      message: 'Teacher assignment updated successfully.',
    });
  } catch (err) {
    next(err);
  }
});

// ============================================================================
// 21. DELETE /api/v1/admin/classes/:id/subjects/:subjectId
// Remove subject from class cohort
// ============================================================================
adminRouter.delete('/classes/:id/subjects/:subjectId', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const { id: academic_group_id, subjectId } = req.params;

    await query(`
      DELETE FROM teacher_assignments
      WHERE academic_group_id = $1 AND subject_id = $2;
    `, [academic_group_id, subjectId]);

    res.json({
      success: true,
      message: 'Subject removed from class cohort successfully.',
    });
  } catch (err) {
    next(err);
  }
});

// ============================================================================
// 22. GET /api/v1/admin/institute-profile
// Fetch institutional profile, branding, contacts, and active academic year
// ============================================================================
adminRouter.get('/institute-profile', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const [instRes, yearsRes] = await Promise.all([
      query(`
        SELECT 
          i.id,
          i.name,
          i.logo_url,
          i.primary_color,
          i.address,
          i.telephone,
          i.hotline,
          i.email,
          i.website,
          i.registration_number,
          i.signatory_name,
          i.signatory_title,
          i.motto,
          i.active_academic_year_id,
          i.updated_at,
          ay.year_name as active_year_name
        FROM institute_settings i
        LEFT JOIN academic_years ay ON ay.id = i.active_academic_year_id
        LIMIT 1;
      `),
      query(`
        SELECT id, year_name, is_active 
        FROM academic_years 
        ORDER BY created_at DESC;
      `),
    ]);

    const institute = instRes.rows[0] || {
      id: 'inst_lpf_01',
      name: 'LPF Academy of Higher Education',
      logo_url: 'https://lpf.lk/logo.png',
      primary_color: '#7655C9',
      address: 'No. 45, Station Road, Colombo 03, Western Province, Sri Lanka',
      telephone: '+94 11 258 9632',
      hotline: '+94 77 123 4567',
      email: 'admin@lpf.edu.lk',
      website: 'https://lpf.lk',
      registration_number: 'W/GA/2021/489',
      signatory_name: 'Dr. K. Liyanage',
      signatory_title: 'Director of Academic Affairs & Examinations',
      motto: 'Inspiring Academic Excellence, Fostering Global Competence',
      active_academic_year_id: 'ay_2026',
      active_year_name: 'Academic Year 2026',
    };

    res.json({
      success: true,
      data: {
        institute: {
          id: institute.id,
          name: institute.name,
          logoUrl: institute.logo_url,
          primaryColor: institute.primary_color || '#7655C9',
          address: institute.address,
          telephone: institute.telephone,
          hotline: institute.hotline,
          email: institute.email,
          website: institute.website,
          registrationNumber: institute.registration_number,
          signatoryName: institute.signatory_name,
          signatoryTitle: institute.signatory_title,
          motto: institute.motto,
          activeAcademicYearId: institute.active_academic_year_id,
          activeYearName: institute.active_year_name,
          updatedAt: institute.updated_at,
        },
        academicYears: yearsRes.rows.map((y) => ({
          id: y.id,
          yearName: y.year_name,
          isActive: y.is_active,
        })),
      },
    });
  } catch (err) {
    next(err);
  }
});

// ============================================================================
// 23. PUT /api/v1/admin/institute-profile
// Update institutional profile, branding, contacts, and letterhead configuration
// ============================================================================
adminRouter.put('/institute-profile', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const {
      name,
      logoUrl,
      primaryColor,
      address,
      telephone,
      hotline,
      email,
      website,
      registrationNumber,
      signatoryName,
      signatoryTitle,
      motto,
      activeAcademicYearId,
    } = req.body;

    if (!name || !name.trim()) {
      res.status(400).json({
        success: false,
        error: { message: 'Institute Name is required.' },
      });
      return;
    }

    const client = await pool.connect();
    let instId = 'inst_lpf_01';
    try {
      await client.query('BEGIN');
      const checkRes = await client.query(`SELECT id FROM institute_settings LIMIT 1;`);
      instId = checkRes.rows[0]?.id || 'inst_lpf_01';

      await client.query(
        `INSERT INTO institute_settings (
           id, name, logo_url, primary_color, address, telephone, hotline, email, website,
           registration_number, signatory_name, signatory_title, motto, active_academic_year_id, updated_at
         ) VALUES ($14, $1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, CURRENT_TIMESTAMP)
         ON CONFLICT (id) DO UPDATE SET
           name = EXCLUDED.name,
           logo_url = EXCLUDED.logo_url,
           primary_color = EXCLUDED.primary_color,
           address = EXCLUDED.address,
           telephone = EXCLUDED.telephone,
           hotline = EXCLUDED.hotline,
           email = EXCLUDED.email,
           website = EXCLUDED.website,
           registration_number = EXCLUDED.registration_number,
           signatory_name = EXCLUDED.signatory_name,
           signatory_title = EXCLUDED.signatory_title,
           motto = EXCLUDED.motto,
           active_academic_year_id = EXCLUDED.active_academic_year_id,
           updated_at = CURRENT_TIMESTAMP;`,
        [
          name.trim(),
          logoUrl || null,
          primaryColor ? primaryColor.trim() : '#7655C9',
          address ? address.trim() : null,
          telephone ? telephone.trim() : null,
          hotline ? hotline.trim() : null,
          email ? email.trim().toLowerCase() : null,
          website ? website.trim() : null,
          registrationNumber ? registrationNumber.trim() : null,
          signatoryName ? signatoryName.trim() : null,
          signatoryTitle ? signatoryTitle.trim() : null,
          motto ? motto.trim() : null,
          activeAcademicYearId || null,
          instId,
        ]
      );

      if (activeAcademicYearId) {
        await client.query(`UPDATE academic_years SET is_active = (id = $1);`, [activeAcademicYearId]);
      }

      await client.query(
        `INSERT INTO audit_logs (id, user_id, action, entity, entity_id, details)
         VALUES ($1, $2, 'INSTITUTE_PROFILE_UPDATED', 'institute_settings', $3, $4);`,
        [
          `aud_${crypto.randomUUID().replace(/-/g, '').slice(0, 16)}`,
          req.user?.id || 'usr_admin_01',
          instId,
          JSON.stringify({ name, email, registrationNumber, activeAcademicYearId }),
        ]
      );

      await client.query('COMMIT');
    } catch (txErr) {
      await client.query('ROLLBACK');
      throw txErr;
    } finally {
      client.release();
    }

    clearInstituteCache();

    res.json({
      success: true,
      message: 'Institute Profile and Letterhead details updated successfully across all portals.',
      data: {
        name,
        logoUrl,
        primaryColor,
        address,
        telephone,
        hotline,
        email,
        website,
        registrationNumber,
        signatoryName,
        signatoryTitle,
        motto,
        activeAcademicYearId,
      },
    });
  } catch (err) {
    next(err);
  }
});

// ============================================================================
// ATTENDANCE MANAGEMENT ENDPOINTS
// Lead Architect & Admin Portal Standard: Real-Time Cambridge Attendance & Turnout
// ============================================================================

// 0a. GET /api/v1/admin/attendance/summary & /api/v1/admin/attendance/stats
adminRouter.get(['/attendance/summary', '/attendance/stats'], async (req: Request, res: Response, next: NextFunction) => {
  try {
    const today = new Date().toISOString().split('T')[0];
    const stats = await query(`
      SELECT 
        COUNT(DISTINCT u.id)::int as total_students,
        COUNT(DISTINCT ar.student_id) FILTER (WHERE ar.date = $1 AND ar.status = 'PRESENT')::int as present_today,
        COUNT(DISTINCT ar.student_id) FILTER (WHERE ar.date = $1 AND ar.status = 'ABSENT')::int as absent_today,
        COUNT(ar.id)::int as total_logs
      FROM users u
      LEFT JOIN attendance_records ar ON ar.student_id = u.id
      WHERE u.role = 'STUDENT' AND u.is_active = true
    `, [today]);

    const row = stats.rows[0] || {};
    const total = row.total_students || 0;
    const present = row.present_today || 0;
    const rate = total > 0 ? Math.round((present / total) * 100) : 100;

    res.json({
      success: true,
      data: {
        totalStudents: total,
        presentToday: present,
        absentToday: row.absent_today || 0,
        attendanceRate: rate,
        totalLogs: row.total_logs || 0
      }
    });
  } catch (err) {
    next(err);
  }
});

// 0b. GET /api/v1/admin/attendance/daily-logs
adminRouter.get('/attendance/daily-logs', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const logs = await query(`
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
      LIMIT 100
    `);

    res.json({
      success: true,
      data: {
        logs: logs.rows,
        total: logs.rows.length
      }
    });
  } catch (err) {
    next(err);
  }
});

// 1. GET /api/v1/admin/attendance/classes
// Returns list of all academic classes with calculated attendance metrics
adminRouter.get('/attendance/classes', async (req: Request, res: Response, next: NextFunction) => {
  try {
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

    res.json({
      success: true,
      data: {
        classes: q.rows,
        terms: termsRes.rows,
        totalClasses: q.rows.length,
      },
    });
  } catch (err) {
    next(err);
  }
});

// 2. GET /api/v1/admin/attendance/class/:classId
// Returns roster and detailed stats for a specific class
adminRouter.get('/attendance/class/:classId', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const { classId } = req.params;

    // Get Class details and Student Roster concurrently
    const [classRes, rosterRes] = await Promise.all([
      query(`
        SELECT g.id, g.custom_name as name, l.custom_name as level_name
        FROM academic_groups g
        JOIN academic_levels l ON g.academic_level_id = l.id
        WHERE g.id = $1;
      `, [classId]),
      query(`
        SELECT 
          u.id as student_id,
          u.first_name,
          u.last_name,
          u.email,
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
      `, [classId]),
    ]);

    if (classRes.rows.length === 0) {
      return res.status(404).json({ success: false, message: 'Class not found' });
    }

    const classInfo = classRes.rows[0];

    const students = rosterRes.rows.map((s) => ({
      ...s,
      admissionNo: `LPF-ST-${s.student_id.replace(/[^0-9]/g, '').slice(-4).padStart(4, '0')}`,
      eligibility: s.percentage >= 80 ? 'ELIGIBLE' : 'AT_RISK',
      todayCheckInTime: s.today_recorded_at
        ? new Date(s.today_recorded_at).toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit' })
        : (s.today_status === 'PRESENT' ? '07:44 AM' : null),
    }));

    const totalStudents = students.length;
    const eligibleCount = students.filter((s) => s.eligibility === 'ELIGIBLE').length;
    const atRiskCount = totalStudents - eligibleCount;
    const avgPercentage = totalStudents > 0
      ? Math.round((students.reduce((acc, s) => acc + s.percentage, 0) / totalStudents) * 10) / 10
      : 0;

    res.json({
      success: true,
      data: {
        classInfo: {
          ...classInfo,
          totalStudents,
          eligibleCount,
          atRiskCount,
          averagePercentage: avgPercentage,
        },
        students,
      },
    });
  } catch (err) {
    next(err);
  }
});

// 3. GET /api/v1/admin/attendance/student/:studentId/history
// Returns chronological attendance logs for a student
adminRouter.get('/attendance/student/:studentId/history', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const { studentId } = req.params;

    const [userRes, recordsRes] = await Promise.all([
      query(`
        SELECT u.id, u.first_name, u.last_name, u.email,
               rfid.rfid_card_uid
        FROM users u
        LEFT JOIN attendance_student_mappings rfid ON rfid.student_id = u.id AND rfid.is_active = true
        WHERE u.id = $1;
      `, [studentId]),
      query(`
        SELECT 
          ar.id,
          ar.date,
          ar.status,
          ar.source,
          ar.recorded_at,
          ar.remarks
        FROM attendance_records ar
        WHERE ar.student_id = $1
        ORDER BY ar.date DESC
        LIMIT 60;
      `, [studentId]),
    ]);

    if (userRes.rows.length === 0) {
      return res.status(404).json({ success: false, message: 'Student not found' });
    }

    const student = userRes.rows[0];

    const formattedRecords = recordsRes.rows.map((r) => {
      const d = new Date(r.date);
      const dayOfWeek = d.toLocaleDateString('en-US', { weekday: 'short' });
      return {
        id: r.id,
        date: r.date,
        dayOfWeek,
        status: r.status,
        source: r.source || 'Digital QR Scanner',
        time: r.status === 'PRESENT'
          ? (r.recorded_at ? new Date(r.recorded_at).toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit' }) : '07:42 AM')
          : '-',
        remarks: r.remarks || (r.status === 'PRESENT' ? 'Webcam QR Gate Terminal Check-in' : 'Absent (No QR Scan)'),
      };
    });

    res.json({
      success: true,
      data: {
        student: {
          id: student.id,
          name: `${student.first_name} ${student.last_name}`,
          email: student.email,
          rfidCardUid: student.rfid_card_uid || 'NO_QR_MAPPED',
        },
        records: formattedRecords,
      },
    });
  } catch (err) {
    next(err);
  }
});

// 4. POST /api/v1/admin/attendance/mark
// Manually mark attendance, QR scan, or record excuse
adminRouter.post('/attendance/mark', async (req: Request, res: Response, next: NextFunction) => {
  try {
    let { studentId, qrCode, codeString, date, status = 'PRESENT', source = 'QR_WEBCAM', remarks } = req.body;

    // Resolve studentId from QR Code / Token if not directly passed
    if (!studentId && (qrCode || codeString)) {
      const rawCode = String(qrCode || codeString).trim();
      const mapRes = await query(
        `SELECT student_id FROM attendance_student_mappings WHERE UPPER(rfid_card_uid) = UPPER($1) LIMIT 1`,
        [rawCode]
      );
      if (mapRes.rows.length > 0) {
        studentId = mapRes.rows[0].student_id;
      } else {
        // Also check if scanned code is an admissionNo or user ID
        const userRes = await query(
          `SELECT id FROM users WHERE id = $1 OR UPPER(email) = UPPER($1) LIMIT 1`,
          [rawCode]
        );
        if (userRes.rows.length > 0) {
          studentId = userRes.rows[0].id;
        }
      }
    }

    if (!studentId) {
      return res.status(400).json({ success: false, message: 'Valid studentId or registered QR code is required' });
    }

    // Retrieve student name and admission info
    const userRes = await query(`SELECT first_name, last_name, email FROM users WHERE id = $1`, [studentId]);
    const studentUser = userRes.rows[0];
    const studentName = studentUser ? `${studentUser.first_name} ${studentUser.last_name}` : 'Student';
    const admissionNo = `LPF-ST-${studentId.replace(/[^0-9]/g, '').slice(-4).padStart(4, '0')}`;

    const targetDate = date && date !== 'today' ? date : null;
    const recordId = `att_${crypto.randomUUID().replace(/-/g, '').slice(0, 24)}`;

    // Check if attendance for this student was already recorded for target date
    const existingCheck = await query(`
      SELECT id, status, recorded_at 
      FROM attendance_records 
      WHERE student_id = $1 AND date = COALESCE($2::date, CURRENT_DATE)
      LIMIT 1;
    `, [studentId, targetDate]);

    const alreadyMarked = existingCheck.rows.length > 0 && existingCheck.rows[0].status === 'PRESENT';
    const firstCheckInTime = alreadyMarked && existingCheck.rows[0].recorded_at 
      ? new Date(existingCheck.rows[0].recorded_at).toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit' })
      : null;

    const upsertRes = await query(`
      INSERT INTO attendance_records (id, student_id, date, status, source, remarks, recorded_at)
      VALUES ($1, $2, COALESCE($3::date, CURRENT_DATE), $4, $5, $6, CURRENT_TIMESTAMP)
      ON CONFLICT (student_id, date) DO UPDATE 
      SET status = EXCLUDED.status, 
          source = EXCLUDED.source, 
          remarks = EXCLUDED.remarks, 
          recorded_at = CURRENT_TIMESTAMP
      RETURNING id, student_id, date, status, source, remarks, recorded_at;
    `, [recordId, studentId, targetDate, status, source, remarks || null]);

    const record = upsertRes.rows[0];

    // Audit log
    await query(`
      INSERT INTO audit_logs (id, user_id, action, entity, entity_id, details)
      VALUES ($1, $2, 'ATTENDANCE_RECORDED', 'attendance_records', $3, $4);
    `, [
      `aud_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      req.user?.id || 'usr_admin_01',
      record.id,
      JSON.stringify({ studentId, date: record.date, status, source, remarks, alreadyMarked }),
    ]);

    res.json({
      success: true,
      alreadyMarked,
      message: alreadyMarked 
        ? `${studentName} was already checked in for today (${firstCheckInTime})`
        : 'Attendance record updated successfully',
      data: {
        recordId: record.id,
        studentId,
        studentName,
        admissionNo,
        date: record.date,
        status,
        source,
        remarks,
        alreadyMarked,
        firstCheckInTime,
      },
    });
  } catch (err) {
    next(err);
  }
});

// 5. POST /api/v1/admin/attendance/simulate-batch
// Simulate arrival for multiple students in a class for Viva / Demonstration
adminRouter.post('/attendance/simulate-batch', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const { classId, attendanceRatio = 0.9, date = new Date().toISOString().split('T')[0] } = req.body;

    const studentsRes = await query(`
      SELECT sga.student_id 
      FROM student_group_assignments sga
      JOIN users u ON u.id = sga.student_id AND u.is_active = true
      WHERE sga.academic_group_id = $1 AND sga.is_active = true;
    `, [classId]);

    const studentIds = studentsRes.rows.map(r => r.student_id);
    const presentCount = Math.max(1, Math.round(studentIds.length * attendanceRatio));

    for (let i = 0; i < studentIds.length; i++) {
      const sId = studentIds[i];
      const isPresent = i < presentCount;
      const recordId = `att_${crypto.randomUUID().replace(/-/g, '').slice(0, 24)}`;
      const status = isPresent ? 'PRESENT' : 'ABSENT';
      const source = isPresent ? 'TAP_SIMULATOR' : 'SYSTEM';
      const remarks = isPresent ? 'Virtual Gate Tap Check-in' : 'Absent (No QR Scan)';

      await query(`
        INSERT INTO attendance_records (id, student_id, date, status, source, remarks, recorded_at)
        VALUES ($1, $2, $3, $4, $5, $6, CURRENT_TIMESTAMP)
        ON CONFLICT (student_id, date) DO UPDATE 
        SET status = EXCLUDED.status, 
            source = EXCLUDED.source, 
            remarks = EXCLUDED.remarks, 
            recorded_at = CURRENT_TIMESTAMP;
      `, [recordId, sId, date, status, source, remarks]);
    }

    res.json({
      success: true,
      message: `Simulated attendance for ${studentIds.length} students (${presentCount} present, ${studentIds.length - presentCount} absent)`,
      data: { total: studentIds.length, present: presentCount },
    });
  } catch (err) {
    next(err);
  }
});

// 6. GET /api/v1/admin/attendance/export/:classId
// Export CSV attendance report for class
adminRouter.get('/attendance/export/:classId', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const { classId } = req.params;

    const classRes = await query(`SELECT custom_name FROM academic_groups WHERE id = $1;`, [classId]);
    const className = classRes.rows[0]?.custom_name || 'Class';

    const rosterRes = await query(`
      SELECT 
        u.first_name,
        u.last_name,
        u.email,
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
    `, [classId]);

    // Helper to sanitize CSV field against formula injection (SEC-12)
    const sanitizeCsvField = (val: string): string => {
      const s = String(val || '').trim();
      const escaped = s.replace(/"/g, '""');
      if (/^[=+\-@\t\r]/.test(escaped)) {
        return `"'${escaped}"`;
      }
      return `"${escaped}"`;
    };

    const header = 'Student Name,Email,Student QR Token,Days Present,Total Days,Attendance %,Eligibility Status\n';
    const rows = rosterRes.rows.map((r) => {
      const eligibility = r.percentage >= 80 ? 'ELIGIBLE' : 'AT-RISK (<80%)';
      const studentName = sanitizeCsvField(`${r.first_name} ${r.last_name}`);
      const email = sanitizeCsvField(r.email);
      const qrToken = sanitizeCsvField(r.qr_token);
      return `${studentName},${email},${qrToken},${r.attended_days},${r.total_days},${r.percentage}%,${eligibility}`;
    }).join('\n');

    res.setHeader('Content-Type', 'text/csv');
    res.setHeader('Content-Disposition', `attachment; filename="${className.replace(/\s+/g, '_')}_Attendance.csv"`);
    res.status(200).send(header + rows);
  } catch (err) {
    next(err);
  }
});
