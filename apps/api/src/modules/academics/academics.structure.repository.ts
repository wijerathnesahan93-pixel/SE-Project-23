import crypto from 'node:crypto';
import { query, withTransaction } from '../../db/index';

export class AcademicsStructureRepository {
  async listCategories() {
    const res = await query(`
      SELECT 
        c.id, c.name, c.cambridge_stage, c.qualification, c.age_range,
        c.description, c.sort_order, c.is_active, c.created_at, c.updated_at,
        COUNT(DISTINCT l.id)::int as levels_count,
        COUNT(DISTINCT g.id)::int as groups_count
      FROM academic_categories c
      LEFT JOIN academic_levels l ON l.category_id = c.id
      LEFT JOIN academic_groups g ON g.academic_level_id = l.id
      GROUP BY c.id
      ORDER BY c.sort_order ASC, c.name ASC;
    `);
    return res.rows;
  }

  async createCategory(params: {
    id: string;
    name: string;
    cambridgeStage: string;
    qualification: string;
    ageRange: string | null;
    description: string | null;
  }) {
    const res = await query(
      `
        INSERT INTO academic_categories (id, name, cambridge_stage, qualification, age_range, description, sort_order, is_active)
        VALUES ($1, $2, $3, $4, $5, $6, (SELECT COALESCE(MAX(sort_order), 0) + 1 FROM academic_categories), true)
        RETURNING *;
      `,
      [
        params.id,
        params.name,
        params.cambridgeStage,
        params.qualification,
        params.ageRange,
        params.description,
      ]
    );
    return res.rows[0];
  }

  async updateCategory(
    id: string,
    params: {
      name: string;
      cambridgeStage?: string;
      qualification?: string;
      ageRange: string | null;
      description: string | null;
    }
  ) {
    const res = await query(
      `
        UPDATE academic_categories
        SET name = $1,
            cambridge_stage = COALESCE($2, cambridge_stage),
            qualification = COALESCE($3, qualification),
            age_range = $4,
            description = $5,
            updated_at = CURRENT_TIMESTAMP
        WHERE id = $6
        RETURNING *;
      `,
      [
        params.name,
        params.cambridgeStage,
        params.qualification,
        params.ageRange,
        params.description,
        id,
      ]
    );
    return res.rows[0] || null;
  }

  async setCategoryStatus(id: string, isActive: boolean) {
    const res = await query(
      `
        UPDATE academic_categories
        SET is_active = $1, updated_at = CURRENT_TIMESTAMP
        WHERE id = $2
        RETURNING *;
      `,
      [isActive, id]
    );
    return res.rows[0] || null;
  }

  async listLevels() {
    const res = await query(`
      SELECT 
        l.id, l.custom_name,
        COALESCE(l.display_name, l.custom_name) as display_name,
        l.description, l.is_active, l.category_id, l.created_at,
        c.name as category_name, c.cambridge_stage, c.qualification,
        COUNT(DISTINCT g.id)::int as groups_count,
        COUNT(DISTINCT sga.student_id)::int as enrolled_students_count
      FROM academic_levels l
      LEFT JOIN academic_categories c ON c.id = l.category_id
      LEFT JOIN academic_groups g ON g.academic_level_id = l.id
      LEFT JOIN student_group_assignments sga ON sga.academic_group_id = g.id AND sga.is_active = true
      GROUP BY l.id, c.id
      ORDER BY c.sort_order ASC NULLS LAST, l.custom_name ASC;
    `);
    return res.rows;
  }

  async findLevelByName(customName: string) {
    const res = await query(
      `SELECT id FROM academic_levels WHERE LOWER(TRIM(custom_name)) = LOWER(TRIM($1))`,
      [customName]
    );
    return res.rows[0] || null;
  }

  async createLevel(params: {
    id: string;
    customName: string;
    categoryId: string | null;
    displayName: string;
    description: string | null;
  }) {
    const res = await query(
      `
        INSERT INTO academic_levels (id, custom_name, category_id, display_name, description, is_active)
        VALUES ($1, $2, $3, $4, $5, true)
        RETURNING *;
      `,
      [
        params.id,
        params.customName,
        params.categoryId,
        params.displayName,
        params.description,
      ]
    );
    return res.rows[0];
  }

  async updateLevel(
    id: string,
    params: {
      customName: string;
      categoryId: string | null;
      displayName: string;
      description: string | null;
    }
  ) {
    const res = await query(
      `
        UPDATE academic_levels
        SET custom_name = $1, category_id = $2, display_name = $3, description = $4
        WHERE id = $5
        RETURNING *;
      `,
      [params.customName, params.categoryId, params.displayName, params.description, id]
    );
    return res.rows[0] || null;
  }

  async setLevelStatus(id: string, isActive: boolean) {
    const res = await query(
      `UPDATE academic_levels SET is_active = $1 WHERE id = $2 RETURNING *;`,
      [isActive, id]
    );
    return res.rows[0] || null;
  }

  async setSubjectStatus(id: string, isActive: boolean) {
    const res = await query(
      `UPDATE subjects SET is_active = $1 WHERE id = $2 RETURNING *;`,
      [isActive, id]
    );
    return res.rows[0] || null;
  }

  async getSubjectEnrollments(subjectId: string) {
    const [subjInfo, studentsRes, teachersRes] = await Promise.all([
      query(
        `SELECT id, name, code, key_stage, exam_board, is_active FROM subjects WHERE id = $1`,
        [subjectId]
      ),
      query(
        `
          SELECT 
            u.id as student_id, u.first_name, u.last_name, u.email,
            se.status as enrollment_status, se.created_at as enrolled_at, se.withdrawn_at,
            COALESCE(g.custom_name, 'Unassigned Cohort') as cohort_name,
            COALESCE(l.custom_name, 'General Level') as level_name
          FROM subject_enrollments se
          JOIN users u ON u.id = se.student_id
          LEFT JOIN student_group_assignments sga ON sga.student_id = u.id AND sga.is_active = true
          LEFT JOIN academic_groups g ON g.id = sga.academic_group_id
          LEFT JOIN academic_levels l ON l.id = g.academic_level_id
          WHERE se.subject_id = $1
          ORDER BY se.status ASC, u.first_name ASC;
        `,
        [subjectId]
      ),
      query(
        `
          SELECT 
            ta.id as assignment_id, ta.academic_group_id, u.id as teacher_id,
            CONCAT(u.first_name, ' ', u.last_name) as teacher_name,
            u.email as teacher_email, g.custom_name as class_cohort_name
          FROM teacher_assignments ta
          LEFT JOIN users u ON u.id = ta.teacher_id
          LEFT JOIN academic_groups g ON g.id = ta.academic_group_id
          WHERE ta.subject_id = $1
          ORDER BY g.custom_name ASC;
        `,
        [subjectId]
      ),
    ]);

    return {
      subject: subjInfo.rows[0] || null,
      students: studentsRes.rows,
      teachers: teachersRes.rows,
    };
  }

  async listEnrollments(filters: {
    subjectId?: string;
    classId?: string;
    status?: string;
    search?: string;
  }) {
    let sql = `
      SELECT 
        se.id, se.student_id, se.subject_id, se.academic_year_id, se.status,
        se.withdrawn_at, se.created_at,
        u.first_name, u.last_name, u.email,
        s.name as subject_name, s.code as subject_code, s.key_stage,
        g.id as class_id, g.custom_name as class_name, ay.year_name
      FROM subject_enrollments se
      JOIN users u ON u.id = se.student_id
      JOIN subjects s ON s.id = se.subject_id
      LEFT JOIN academic_years ay ON ay.id = se.academic_year_id
      LEFT JOIN student_group_assignments sga ON sga.student_id = u.id AND sga.is_active = true
      LEFT JOIN academic_groups g ON g.id = sga.academic_group_id
      WHERE 1=1
    `;
    const params: any[] = [];
    if (filters.subjectId) {
      params.push(filters.subjectId);
      sql += ` AND se.subject_id = $${params.length}`;
    }
    if (filters.classId) {
      params.push(filters.classId);
      sql += ` AND g.id = $${params.length}`;
    }
    if (filters.status) {
      params.push(filters.status);
      sql += ` AND se.status = $${params.length}`;
    }
    if (filters.search) {
      params.push(`%${filters.search}%`);
      sql += ` AND (u.first_name ILIKE $${params.length} OR u.last_name ILIKE $${params.length} OR u.email ILIKE $${params.length} OR s.name ILIKE $${params.length})`;
    }
    sql += ` ORDER BY se.created_at DESC;`;

    const res = await query(sql, params);
    return res.rows;
  }

  async enrolStudentInSubject(studentId: string, subjectId: string) {
    const yrRes = await query(`SELECT id FROM academic_years WHERE is_active = true LIMIT 1`);
    const yearId = yrRes.rows[0]?.id || 'ay_2026';
    const id = `se_${crypto.randomUUID().replace(/-/g, '').slice(0, 16)}`;

    await query(
      `
        INSERT INTO subject_enrollments (id, student_id, subject_id, academic_year_id, status, withdrawn_at)
        VALUES ($1, $2, $3, $4, 'ACTIVE', NULL)
        ON CONFLICT (student_id, subject_id, academic_year_id)
        DO UPDATE SET status = 'ACTIVE', withdrawn_at = NULL;
      `,
      [id, studentId, subjectId, yearId]
    );
  }

  async withdrawStudentFromSubject(studentId: string, subjectId: string) {
    await query(
      `
        UPDATE subject_enrollments
        SET status = 'WITHDRAWN', withdrawn_at = CURRENT_TIMESTAMP
        WHERE student_id = $1 AND subject_id = $2;
      `,
      [studentId, subjectId]
    );
  }

  async getCalendarData() {
    const [yearsRes, termsRes] = await Promise.all([
      query(`
        SELECT 
          y.id, y.year_name,
          TO_CHAR(y.start_date, 'YYYY-MM-DD') as start_date,
          TO_CHAR(y.end_date, 'YYYY-MM-DD') as end_date,
          y.is_active, y.created_at,
          COUNT(t.id)::int as terms_count
        FROM academic_years y
        LEFT JOIN academic_terms t ON t.academic_year_id = y.id
        GROUP BY y.id
        ORDER BY y.created_at DESC;
      `),
      query(`
        SELECT 
          t.id, t.academic_year_id, t.name,
          TO_CHAR(t.start_date, 'YYYY-MM-DD') as start_date,
          TO_CHAR(t.end_date, 'YYYY-MM-DD') as end_date,
          t.status, t.cycle_code, t.date_note, t.is_current_session, y.year_name
        FROM academic_terms t
        JOIN academic_years y ON y.id = t.academic_year_id
        ORDER BY t.start_date ASC;
      `),
    ]);
    return { academicYears: yearsRes.rows, terms: termsRes.rows };
  }

  async createAcademicYear(id: string, yearName: string, startDate: string, endDate: string) {
    const res = await query(
      `
        INSERT INTO academic_years (id, year_name, start_date, end_date, is_active)
        VALUES ($1, $2, $3, $4, false)
        RETURNING *;
      `,
      [id, yearName, startDate, endDate]
    );
    return res.rows[0];
  }

  async findAcademicYearById(id: string) {
    const res = await query(
      `SELECT id, start_date, end_date FROM academic_years WHERE id = $1`,
      [id]
    );
    return res.rows[0] || null;
  }

  async activateAcademicYear(id: string) {
    await withTransaction(async (client) => {
      await client.query(`UPDATE academic_years SET is_active = (id = $1);`, [id]);
      await client.query(`UPDATE institute_settings SET active_academic_year_id = $1;`, [id]);
    });
  }

  async deleteAcademicYear(id: string): Promise<'NOT_FOUND' | 'ACTIVE' | 'IN_USE' | 'DELETED'> {
    return withTransaction(async (client) => {
      const existing = await client.query(
        `SELECT id, is_active FROM academic_years WHERE id = $1`,
        [id]
      );
      if (existing.rowCount === 0) return 'NOT_FOUND';
      if (existing.rows[0].is_active) return 'ACTIVE';

      const depRes = await client.query(
        `SELECT
           EXISTS(SELECT 1 FROM academic_terms WHERE academic_year_id = $1) AS has_terms,
           EXISTS(SELECT 1 FROM academic_groups WHERE academic_year_id = $1) AS has_groups,
           EXISTS(SELECT 1 FROM student_group_assignments WHERE academic_year_id = $1) AS has_enrollments,
           EXISTS(SELECT 1 FROM physical_exam_marks WHERE academic_year_id = $1) AS has_marks,
           EXISTS(SELECT 1 FROM term_reports WHERE academic_year_id = $1) AS has_reports,
           EXISTS(SELECT 1 FROM student_promotions WHERE from_academic_year_id = $1 OR to_academic_year_id = $1) AS has_promotions`,
        [id]
      );
      const deps = depRes.rows[0];
      if (
        deps?.has_terms ||
        deps?.has_groups ||
        deps?.has_enrollments ||
        deps?.has_marks ||
        deps?.has_reports ||
        deps?.has_promotions
      ) {
        return 'IN_USE';
      }

      await client.query(`DELETE FROM academic_years WHERE id = $1`, [id]);
      return 'DELETED';
    });
  }

  async findOverlappingTerm(academicYearId: string, startDate: string, endDate: string) {
    const res = await query(
      `
        SELECT name FROM academic_terms
        WHERE academic_year_id = $1
          AND (
            (start_date <= $2 AND end_date >= $2)
            OR (start_date <= $3 AND end_date >= $3)
            OR (start_date >= $2 AND end_date <= $3)
          )
        LIMIT 1;
      `,
      [academicYearId, startDate, endDate]
    );
    return res.rows[0] || null;
  }

  async createTermForYear(params: {
    termId: string;
    academicYearId: string;
    name: string;
    startDate: string;
    endDate: string;
    cycleCode: string | null;
    dateNote: string | null;
  }) {
    const res = await query(
      `
        INSERT INTO academic_terms (id, academic_year_id, name, start_date, end_date, cycle_code, date_note, status, is_current_session)
        VALUES ($1, $2, $3, $4, $5, $6, $7, 'upcoming', false)
        RETURNING *;
      `,
      [
        params.termId,
        params.academicYearId,
        params.name,
        params.startDate,
        params.endDate,
        params.cycleCode,
        params.dateNote,
      ]
    );
    return res.rows[0];
  }

  async findAcademicTermById(id: string) {
    const res = await query(`SELECT id, academic_year_id FROM academic_terms WHERE id = $1`, [id]);
    return res.rows[0] || null;
  }

  async deleteAcademicTerm(id: string): Promise<'NOT_FOUND' | 'IN_USE' | 'DELETED'> {
    return withTransaction(async (client) => {
      const exists = await client.query(`SELECT id FROM academic_terms WHERE id = $1`, [id]);
      if (exists.rowCount === 0) return 'NOT_FOUND';

      const depRes = await client.query(
        `SELECT
           EXISTS(SELECT 1 FROM assignments WHERE academic_term_id = $1) AS has_assignments,
           EXISTS(SELECT 1 FROM physical_exam_marks WHERE academic_term_id = $1) AS has_marks,
           EXISTS(SELECT 1 FROM term_reports WHERE academic_term_id = $1) AS has_reports`,
        [id]
      );
      const deps = depRes.rows[0];
      if (deps?.has_assignments || deps?.has_marks || deps?.has_reports) {
        return 'IN_USE';
      }

      await client.query(`DELETE FROM academic_terms WHERE id = $1`, [id]);
      return 'DELETED';
    });
  }

  async activateAcademicTerm(id: string) {
    await withTransaction(async (client) => {
      const termRes = await client.query(
        `SELECT academic_year_id, start_date FROM academic_terms WHERE id = $1 LIMIT 1`,
        [id]
      );
      const row = termRes.rows[0];
      if (!row?.academic_year_id) return;

      await client.query(
        `UPDATE academic_terms
         SET is_current_session = (id = $1),
             status = CASE
               WHEN id = $1 THEN 'in-progress'
               WHEN start_date < $3 THEN 'completed'
               ELSE 'upcoming'
             END
         WHERE academic_year_id = $2;`,
        [id, row.academic_year_id, row.start_date]
      );
    });
  }

  async listPromotions(filters: {
    fromYearId?: string;
    toYearId?: string;
    studentId?: string;
  }) {
    let sql = `
      SELECT
        sp.id, sp.student_id, sp.from_academic_year_id, sp.to_academic_year_id,
        sp.from_group_id, sp.to_group_id, sp.outcome, sp.notes, sp.promoted_by, sp.promoted_at,
        CONCAT(u.first_name, ' ', u.last_name) AS student_name,
        u.email AS student_email,
        fy.year_name AS from_year_name,
        ty.year_name AS to_year_name,
        fg.custom_name AS from_group_name,
        tg.custom_name AS to_group_name
      FROM student_promotions sp
      JOIN users u ON u.id = sp.student_id
      LEFT JOIN academic_years fy ON fy.id = sp.from_academic_year_id
      LEFT JOIN academic_years ty ON ty.id = sp.to_academic_year_id
      LEFT JOIN academic_groups fg ON fg.id = sp.from_group_id
      LEFT JOIN academic_groups tg ON tg.id = sp.to_group_id
      WHERE 1=1
    `;
    const params: unknown[] = [];
    if (filters.fromYearId) {
      params.push(filters.fromYearId);
      sql += ` AND sp.from_academic_year_id = $${params.length}`;
    }
    if (filters.toYearId) {
      params.push(filters.toYearId);
      sql += ` AND sp.to_academic_year_id = $${params.length}`;
    }
    if (filters.studentId) {
      params.push(filters.studentId);
      sql += ` AND sp.student_id = $${params.length}`;
    }
    sql += ` ORDER BY sp.promoted_at DESC LIMIT 500;`;
    const res = await query(sql, params);
    return res.rows;
  }

  async promoteStudentsBatchTransaction(params: {
    fromAcademicYearId: string;
    toAcademicYearId: string;
    fromGroupId: string;
    defaultToGroupId: string | null;
    adminId: string;
    decisions: Array<{
      studentId: string;
      outcome: 'PROMOTED' | 'RETAINED' | 'GRADUATED';
      toGroupId?: string | null;
      notes?: string | null;
    }>;
  }) {
    return withTransaction(async (client) => {
      const processed: Array<{
        studentId: string;
        outcome: string;
        toGroupId: string | null;
      }> = [];

      for (const decision of params.decisions) {
        const targetGroupId =
          decision.outcome === 'GRADUATED'
            ? null
            : decision.toGroupId || params.defaultToGroupId || null;

        // 1. Mark previous year's enrollment as completed/promoted while preserving all historical records
        const nextOldStatus = decision.outcome === 'PROMOTED' ? 'PROMOTED' : 'COMPLETED';
        await client.query(
          `UPDATE student_group_assignments
           SET is_active = FALSE, status = $1, left_at = CURRENT_TIMESTAMP
           WHERE student_id = $2 AND academic_year_id = $3 AND academic_group_id = $4 AND is_active = TRUE`,
          [nextOldStatus, decision.studentId, params.fromAcademicYearId, params.fromGroupId]
        );

        // 2. For PROMOTED / RETAINED, enroll student into target year & group
        if (targetGroupId && decision.outcome !== 'GRADUATED') {
          await client.query(
            `UPDATE student_group_assignments
             SET is_active = FALSE, status = 'TRANSFERRED', left_at = CURRENT_TIMESTAMP
             WHERE student_id = $1 AND academic_year_id = $2 AND is_active = TRUE AND academic_group_id <> $3`,
            [decision.studentId, params.toAcademicYearId, targetGroupId]
          );

          const existingTarget = await client.query(
            `SELECT id FROM student_group_assignments
             WHERE student_id = $1 AND academic_year_id = $2 AND academic_group_id = $3 AND is_active = TRUE
             LIMIT 1`,
            [decision.studentId, params.toAcademicYearId, targetGroupId]
          );

          const newSgaId =
            existingTarget.rows[0]?.id ||
            `sga_${crypto.randomUUID().replace(/-/g, '').slice(0, 16)}`;

          if (!existingTarget.rows[0]) {
            await client.query(
              `INSERT INTO student_group_assignments (id, student_id, academic_group_id, academic_year_id, is_active, status, enrolled_at)
               VALUES ($1, $2, $3, $4, TRUE, 'ACTIVE', CURRENT_TIMESTAMP)`,
              [newSgaId, decision.studentId, targetGroupId, params.toAcademicYearId]
            );
          }

          // Auto-enroll in core subjects offered by target class (from class_subjects or teacher_assignments)
          await client.query(
            `INSERT INTO subject_enrollments (id, student_id, subject_id, academic_year_id, class_enrollment_id, academic_group_id, status, withdrawn_at)
             SELECT 'se_' || SUBSTRING(MD5(RANDOM()::text || subj.subject_id), 1, 16), $1, subj.subject_id, $2, $4, $3, 'ACTIVE', NULL
             FROM (
               SELECT DISTINCT subject_id FROM class_subjects WHERE academic_group_id = $3 AND is_active = TRUE AND is_elective = FALSE
               UNION
               SELECT DISTINCT subject_id FROM teacher_assignments WHERE academic_group_id = $3 AND academic_year_id = $2
             ) subj
             ON CONFLICT (student_id, subject_id, academic_year_id)
             DO UPDATE SET status = 'ACTIVE', withdrawn_at = NULL, class_enrollment_id = EXCLUDED.class_enrollment_id, academic_group_id = EXCLUDED.academic_group_id`,
            [decision.studentId, params.toAcademicYearId, targetGroupId, newSgaId]
          );
        }

        // 3. Record immutable promotion audit row
        const promoId = `prm_${crypto.randomUUID().replace(/-/g, '').slice(0, 16)}`;
        await client.query(
          `INSERT INTO student_promotions (
             id, student_id, from_academic_year_id, to_academic_year_id,
             from_group_id, to_group_id, outcome, notes, promoted_by, promoted_at
           ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, CURRENT_TIMESTAMP)
           ON CONFLICT (student_id, from_academic_year_id, to_academic_year_id)
           DO UPDATE SET
             from_group_id = EXCLUDED.from_group_id,
             to_group_id = EXCLUDED.to_group_id,
             outcome = EXCLUDED.outcome,
             notes = EXCLUDED.notes,
             promoted_by = EXCLUDED.promoted_by,
             promoted_at = CURRENT_TIMESTAMP`,
          [
            promoId,
            decision.studentId,
            params.fromAcademicYearId,
            params.toAcademicYearId,
            params.fromGroupId,
            targetGroupId,
            decision.outcome,
            decision.notes || null,
            params.adminId,
          ]
        );

        processed.push({
          studentId: decision.studentId,
          outcome: decision.outcome,
          toGroupId: targetGroupId,
        });
      }

      return processed;
    });
  }
}

export const academicsStructureRepository = new AcademicsStructureRepository();
