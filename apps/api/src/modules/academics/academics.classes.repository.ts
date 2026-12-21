import crypto from 'node:crypto';
import { ConflictError } from '../../core/AppError';
import { hashPassword } from '../../lib/passwordHash';
import { query, withTransaction } from '../../db/index';

export class AcademicsClassesRepository {
  async listClassesWithDetails() {
    const yearId = (await this.getActiveAcademicYearId()) || 'ay_2026';

    const groupsRes = await query(
      `
      SELECT 
        g.id, g.custom_name as name,
        COALESCE(g.class_code, 'LPF-CLS-' || SUBSTRING(g.id, 5, 2)) as class_code,
        COALESCE(g.stream, 'General Primary') as stream,
        COALESCE(l.custom_name, 'Cambridge International') as level_name,
        COALESCE(g.cambridge_stage, 'ADVANCED') as cambridge_stage,
        COALESCE(g.year_group, 'Year 12') as year_group,
        COALESCE(g.badge_color, 'purple') as badge_color,
        g.academic_year_id,
        g.created_at
      FROM academic_groups g
      LEFT JOIN academic_levels l ON l.id = g.academic_level_id
      WHERE g.academic_year_id = $1 OR g.academic_year_id IS NULL
      ORDER BY g.created_at ASC
    `,
      [yearId]
    );

    const groups = groupsRes.rows;
    const groupIds = groups.map((g) => g.id);

    if (groupIds.length === 0) {
      return { groups, terms: [], students: [], subjects: [], studentSubjects: [] };
    }

    const [termsRes, studentsRes, subjectsRes, studentSubjectsRes] = await Promise.all([
      query(
        `SELECT 
          id, academic_year_id, name as term_name,
          COALESCE(cycle_code, 'Cycle Code: Term ' || ROW_NUMBER() OVER(ORDER BY start_date ASC)) as cycle_code,
          TO_CHAR(start_date, 'DD Mon YYYY') || ' - ' || TO_CHAR(end_date, 'DD Mon YYYY') as date_range,
          COALESCE(date_note, 'Term Opening to Vacation') as date_note,
          COALESCE(status, 'in-progress') as status,
          COALESCE(is_current_session, false) as is_current_session,
          ROW_NUMBER() OVER(ORDER BY start_date ASC) as term_number
        FROM academic_terms
        WHERE academic_year_id = $1 AND academic_group_id IS NULL
        ORDER BY start_date ASC`,
        [yearId]
      ),
      query(
        `SELECT 
          sga.academic_group_id, u.id, u.first_name, u.last_name, u.email,
          COALESCE(m.rfid_card_uid, '') as rfid_uid,
          CASE WHEN sga.is_active THEN 'enrolled' ELSE 'inactive' END as status
        FROM student_group_assignments sga
        JOIN users u ON u.id = sga.student_id AND u.is_active = true
        LEFT JOIN attendance_student_mappings m ON m.student_id = u.id AND m.is_active = true
        WHERE sga.academic_group_id = ANY($1)
          AND sga.academic_year_id = $2
          AND sga.is_active = true
          AND sga.status = 'ACTIVE'
        ORDER BY sga.created_at DESC`,
        [groupIds, yearId]
      ),
      query(
        `SELECT 
          ta.academic_group_id, s.id, s.name, s.code, s.key_stage, s.exam_board, s.pathway,
          ta.id as assignment_id, ta.teacher_id,
          CONCAT(u.first_name, ' ', u.last_name) as teacher_name,
          u.email as teacher_email
        FROM teacher_assignments ta
        JOIN subjects s ON s.id = ta.subject_id
        LEFT JOIN users u ON u.id = ta.teacher_id
        WHERE ta.academic_group_id = ANY($1)
          AND ta.academic_year_id = $2
        ORDER BY s.name ASC`,
        [groupIds, yearId]
      ),
      query(
        `SELECT DISTINCT sga.academic_group_id, se.student_id, se.subject_id
         FROM subject_enrollments se
         JOIN student_group_assignments sga
           ON sga.student_id = se.student_id
          AND sga.academic_year_id = $2
          AND sga.is_active = true
          AND sga.status = 'ACTIVE'
         JOIN teacher_assignments ta
           ON ta.academic_group_id = sga.academic_group_id
          AND ta.subject_id = se.subject_id
          AND ta.academic_year_id = se.academic_year_id
         WHERE sga.academic_group_id = ANY($1)
           AND se.academic_year_id = $2
           AND se.status = 'ACTIVE'`,
        [groupIds, yearId]
      ),
    ]);

    const expandedTerms = groupIds.flatMap((groupId) =>
      termsRes.rows.map((t) => ({
        ...t,
        academic_group_id: groupId,
      }))
    );

    return {
      groups,
      terms: expandedTerms,
      students: studentsRes.rows,
      subjects: subjectsRes.rows,
      studentSubjects: studentSubjectsRes.rows,
    };
  }

  async createClassTransaction(params: {
    groupId: string;
    name: string;
    classCode: string;
    stream: string;
    levelName: string;
    cambridgeStage: string;
    yearGroup: string;
    selectedSubjectIds?: string[];
  }) {
    const badgeColors = ['purple', 'amber', 'indigo', 'green', 'blue'];
    const initialSubjects: any[] = [];
    let nextIdx = 1;
    let badgeColor = 'purple';

    return withTransaction(async (client) => {
      let levelId = 'lvl_cam_advanced';
      let defaultCategoryId: string | null = null;
      const lvlCheck = await client.query(
        `SELECT id, category_id FROM academic_levels WHERE LOWER(TRIM(custom_name)) = LOWER(TRIM($1)) LIMIT 1`,
        [params.levelName]
      );
      if (lvlCheck.rows.length > 0) {
        levelId = lvlCheck.rows[0].id;
        defaultCategoryId = lvlCheck.rows[0].category_id || null;
      } else {
        const catRes = await client.query(
          `SELECT id FROM academic_categories WHERE cambridge_stage = $1 ORDER BY sort_order ASC LIMIT 1`,
          [params.cambridgeStage]
        );
        defaultCategoryId = catRes.rows[0]?.id || null;
        levelId = `lvl_${crypto.randomUUID().replace(/-/g, '').slice(0, 16)}`;
        await client.query(
          `INSERT INTO academic_levels (id, custom_name, category_id, display_name) VALUES ($1, $2, $3, $4)`,
          [levelId, params.levelName, defaultCategoryId, params.levelName]
        );
      }

      const countRes = await client.query(`SELECT COUNT(*)::int as count FROM academic_groups`);
      nextIdx = (countRes.rows[0]?.count || 0) + 1;
      badgeColor = badgeColors[(nextIdx - 1) % badgeColors.length] || 'purple';

      const yrResForGroup = await client.query(
        `SELECT id FROM academic_years WHERE is_active = true ORDER BY created_at DESC LIMIT 1`
      );
      const yearId = yrResForGroup.rows[0]?.id || 'ay_2026';

      await client.query(
        `INSERT INTO academic_groups (id, academic_year_id, academic_level_id, default_category_id, custom_name, class_code, stream, badge_color, cambridge_stage, year_group)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10)`,
        [
          params.groupId,
          yearId,
          levelId,
          defaultCategoryId,
          params.name,
          params.classCode,
          params.stream,
          badgeColor,
          params.cambridgeStage,
          params.yearGroup,
        ]
      );

      if (Array.isArray(params.selectedSubjectIds) && params.selectedSubjectIds.length > 0) {
        const sInfo = await client.query(
          `SELECT id, name, code, key_stage, exam_board, pathway FROM subjects WHERE id = ANY($1)`,
          [params.selectedSubjectIds]
        );

        for (const s of sInfo.rows) {
          const csRes = await client.query(
            `INSERT INTO class_subjects (id, academic_group_id, subject_id, is_elective, is_active)
             VALUES ($1, $2, $3, FALSE, TRUE)
             ON CONFLICT (academic_group_id, subject_id) DO UPDATE SET is_active = TRUE
             RETURNING id`,
            [`cs_${crypto.randomUUID().replace(/-/g, '').slice(0, 16)}`, params.groupId, s.id]
          );
          const classSubjectId = csRes.rows[0]?.id || null;
          const assignId = `ta_${crypto.randomUUID().replace(/-/g, '').slice(0, 16)}`;

          await client.query(
            `INSERT INTO teacher_assignments (id, subject_id, academic_group_id, academic_year_id, class_subject_id)
             VALUES ($1, $2, $3, $4, $5)
             ON CONFLICT DO NOTHING`,
            [assignId, s.id, params.groupId, yearId, classSubjectId]
          );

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
        }
      }

      return { nextIdx, badgeColor, initialSubjects };
    });
  }

  async updateClass(
    id: string,
    params: {
      name: string | null;
      classCode: string | null;
      stream: string | null;
      cambridgeStage: string | null;
      yearGroup: string | null;
    }
  ): Promise<boolean> {
    const upd = await query(
      `
        UPDATE academic_groups 
        SET custom_name = COALESCE($1, custom_name),
            class_code = COALESCE($2, class_code),
            stream = COALESCE($3, stream),
            cambridge_stage = COALESCE($4, cambridge_stage),
            year_group = COALESCE($5, year_group)
        WHERE id = $6
      `,
      [params.name, params.classCode, params.stream, params.cambridgeStage, params.yearGroup, id]
    );
    return (upd.rowCount ?? 0) > 0;
  }

  async deleteClass(id: string): Promise<boolean> {
    return withTransaction(async (client) => {
      const depRes = await client.query(
        `SELECT
           EXISTS(SELECT 1 FROM assignments WHERE academic_group_id = $1) AS has_assignments,
           EXISTS(SELECT 1 FROM physical_exam_marks WHERE academic_group_id = $1) AS has_marks,
           EXISTS(SELECT 1 FROM term_reports WHERE academic_group_id = $1) AS has_reports`,
        [id]
      );
      const deps = depRes.rows[0];
      if (deps?.has_assignments || deps?.has_marks || deps?.has_reports) {
        throw new ConflictError(
          'Cannot delete a class cohort with existing assignments, examination marks, or term reports.',
          'CLASS_HAS_ACADEMIC_RECORDS'
        );
      }

      await client.query(
        `
          UPDATE subject_enrollments se
          SET status = 'WITHDRAWN', withdrawn_at = CURRENT_TIMESTAMP
          WHERE se.academic_group_id = $1 AND se.status = 'ACTIVE';
        `,
        [id]
      );
      const del = await client.query(`DELETE FROM academic_groups WHERE id = $1`, [id]);
      return (del.rowCount ?? 0) > 0;
    });
  }

  async getActiveAcademicYearId(): Promise<string | null> {
    const yrRes = await query(
      `SELECT id FROM academic_years WHERE is_active = true ORDER BY created_at DESC LIMIT 1`
    );
    return yrRes.rows[0]?.id || null;
  }

  async createClassTerm(params: {
    termId: string;
    yearId: string;
    classId: string;
    termName: string;
    startDate: string;
    endDate: string;
    cycleCode: string;
    dateNote: string;
    termStatus: string;
    isCurrent: boolean;
  }) {
    await withTransaction(async (client) => {
      // Phase 1: Terms are institutional (academic_group_id IS NULL) within the academic year.
      const existingByName = await client.query(
        `SELECT id FROM academic_terms
         WHERE academic_year_id = $1 AND academic_group_id IS NULL AND LOWER(TRIM(name)) = LOWER(TRIM($2))
         LIMIT 1`,
        [params.yearId, params.termName]
      );

      if (existingByName.rows.length > 0) {
        const existingId = existingByName.rows[0].id;
        if (params.isCurrent) {
          await client.query(
            `UPDATE academic_terms SET is_current_session = FALSE WHERE academic_year_id = $1`,
            [params.yearId]
          );
        }
        await client.query(
          `UPDATE academic_terms
           SET start_date = $1, end_date = $2, cycle_code = COALESCE($3, cycle_code),
               date_note = COALESCE($4, date_note), status = $5,
               is_current_session = CASE WHEN $6 THEN TRUE ELSE is_current_session END
           WHERE id = $7`,
          [
            params.startDate,
            params.endDate,
            params.cycleCode,
            params.dateNote,
            params.termStatus,
            params.isCurrent,
            existingId,
          ]
        );
        return;
      }

      const overlap = await client.query(
        `SELECT name FROM academic_terms
         WHERE academic_year_id = $1 AND academic_group_id IS NULL
           AND (
             (start_date <= $2 AND end_date >= $2)
             OR (start_date <= $3 AND end_date >= $3)
             OR (start_date >= $2 AND end_date <= $3)
           )
         LIMIT 1`,
        [params.yearId, params.startDate, params.endDate]
      );
      if (overlap.rows.length > 0) {
        throw new ConflictError(
          `Term dates overlap with existing institutional term: '${overlap.rows[0].name}'.`,
          'TERM_DATE_OVERLAP'
        );
      }

      const hasExistingCurrent = await client.query(
        `SELECT id FROM academic_terms WHERE academic_year_id = $1 AND is_current_session = TRUE LIMIT 1`,
        [params.yearId]
      );
      const shouldBeCurrent =
        params.isCurrent ||
        (hasExistingCurrent.rows.length === 0 && params.termStatus === 'in-progress');

      if (shouldBeCurrent) {
        await client.query(
          `UPDATE academic_terms SET is_current_session = FALSE WHERE academic_year_id = $1`,
          [params.yearId]
        );
      }

      await client.query(
        `INSERT INTO academic_terms (id, academic_year_id, academic_group_id, name, start_date, end_date, cycle_code, date_note, status, is_current_session)
         VALUES ($1, $2, NULL, $3, $4, $5, $6, $7, $8, $9)`,
        [
          params.termId,
          params.yearId,
          params.termName,
          params.startDate,
          params.endDate,
          params.cycleCode,
          params.dateNote,
          params.termStatus,
          shouldBeCurrent,
        ]
      );
    });
  }

  async updateClassTerm(params: {
    classId: string;
    termId: string;
    termName: string | null;
    cycleCode: string | null;
    dateNote: string | null;
    termStatus: string;
    isCurrent: boolean;
  }): Promise<boolean> {
    return withTransaction(async (client) => {
      const existingTerm = await client.query(
        `SELECT id, academic_year_id FROM academic_terms
         WHERE id = $1 AND (academic_group_id IS NULL OR academic_group_id = $2)
         FOR UPDATE`,
        [params.termId, params.classId]
      );
      if (existingTerm.rowCount === 0) {
        return false;
      }

      const yearId = existingTerm.rows[0].academic_year_id;
      if (params.isCurrent) {
        await client.query(
          `UPDATE academic_terms SET is_current_session = FALSE WHERE academic_year_id = $1 AND id <> $2`,
          [yearId, params.termId]
        );
      }

      await client.query(
        `UPDATE academic_terms
         SET name = COALESCE($1, name),
             cycle_code = COALESCE($2, cycle_code),
             date_note = COALESCE($3, date_note),
             status = $4,
             is_current_session = $5
         WHERE id = $6`,
        [
          params.termName,
          params.cycleCode,
          params.dateNote,
          params.termStatus,
          params.isCurrent,
          params.termId,
        ]
      );
      return true;
    });
  }

  async enrolStudentInClassTransaction(params: {
    classId: string;
    cleanEmail: string;
    firstName?: string;
    lastName?: string;
    rfidUid?: string;
    subjectIds?: string[];
  }): Promise<{
    status: 'NOT_FOUND_GROUP' | 'MISSING_NAME' | 'OK';
    studentId?: string;
    enrolledSubjectIds?: string[];
  }> {
    return withTransaction(async (client) => {
      const grpExists = await client.query(`SELECT id FROM academic_groups WHERE id = $1`, [
        params.classId,
      ]);
      if (grpExists.rows.length === 0) {
        return { status: 'NOT_FOUND_GROUP' };
      }

      let studentId = '';
      const userCheck = await client.query(`SELECT id FROM users WHERE LOWER(email) = $1`, [
        params.cleanEmail,
      ]);
      if (userCheck.rows.length > 0) {
        studentId = userCheck.rows[0].id;
      } else {
        if (!params.firstName || !params.lastName) {
          return { status: 'MISSING_NAME' };
        }
        studentId = `usr_stu_${crypto.randomUUID().replace(/-/g, '').slice(0, 14)}`;
        const tempPassword = `LPF#${crypto.randomBytes(4).toString('hex')}!2026`;
        const passwordHash = await hashPassword(tempPassword);
        await client.query(
          `INSERT INTO users (id, first_name, last_name, email, password_hash, role, is_active)
           VALUES ($1, $2, $3, $4, $5, 'STUDENT', true)`,
          [
            studentId,
            String(params.firstName).trim(),
            String(params.lastName).trim(),
            params.cleanEmail,
            passwordHash,
          ]
        );
      }

      let finalQr = params.rfidUid && String(params.rfidUid).trim() ? String(params.rfidUid).trim() : '';
      if (!finalQr) {
        const existingMap = await client.query(
          `SELECT rfid_card_uid FROM attendance_student_mappings WHERE student_id = $1`,
          [studentId]
        );
        if (existingMap.rows.length > 0) {
          finalQr = existingMap.rows[0].rfid_card_uid;
        } else {
          const randNum = Math.floor(1000 + Math.random() * 9000);
          const randSuffix = crypto.randomBytes(2).toString('hex').toUpperCase();
          finalQr = `QR-2026-ST-${randNum}-${randSuffix}`;
        }
      }

      await client.query(
        `INSERT INTO attendance_student_mappings (id, student_id, provider, rfid_card_uid, is_active)
         VALUES ($1, $2, 'DIGITAL_QR', $3, true)
         ON CONFLICT (rfid_card_uid) DO UPDATE SET student_id = EXCLUDED.student_id`,
        [`rfid_${crypto.randomUUID().replace(/-/g, '').slice(0, 16)}`, studentId, finalQr]
      );

      const yrRes = await client.query(`SELECT id FROM academic_years WHERE is_active = true LIMIT 1`);
      const yearId = yrRes.rows[0]?.id || 'ay_2026';

      // Preserve enrollment history: mark any prior active enrollment in a different class as TRANSFERRED
      const activeEnrRes = await client.query(
        `SELECT id, academic_group_id FROM student_group_assignments
         WHERE student_id = $1 AND academic_year_id = $2 AND is_active = true AND status = 'ACTIVE'
         LIMIT 1`,
        [studentId, yearId]
      );

      let sgaId = '';
      if (activeEnrRes.rows.length > 0 && activeEnrRes.rows[0].academic_group_id === params.classId) {
        sgaId = activeEnrRes.rows[0].id;
      } else {
        if (activeEnrRes.rows.length > 0) {
          const oldGroupId = activeEnrRes.rows[0].academic_group_id;
          const oldEnrId = activeEnrRes.rows[0].id;
          await client.query(
            `UPDATE student_group_assignments
             SET is_active = false, status = 'TRANSFERRED', left_at = CURRENT_TIMESTAMP
             WHERE id = $1`,
            [oldEnrId]
          );
          // Withdraw old class-only subject enrollments that are not offered in the new class
          await client.query(
            `UPDATE subject_enrollments se
             SET status = 'WITHDRAWN', withdrawn_at = CURRENT_TIMESTAMP
             WHERE se.student_id = $1
               AND se.academic_year_id = $2
               AND se.status = 'ACTIVE'
               AND (se.class_enrollment_id = $3 OR se.academic_group_id = $4)
               AND NOT EXISTS (
                 SELECT 1 FROM teacher_assignments ta_new
                 WHERE ta_new.academic_group_id = $5
                   AND ta_new.academic_year_id = $2
                   AND ta_new.subject_id = se.subject_id
               )`,
            [studentId, yearId, oldEnrId, oldGroupId, params.classId]
          );
        }

        sgaId = `sga_${crypto.randomUUID().replace(/-/g, '').slice(0, 16)}`;
        await client.query(
          `INSERT INTO student_group_assignments (id, student_id, academic_group_id, academic_year_id, is_active, status, enrolled_at)
           VALUES ($1, $2, $3, $4, true, 'ACTIVE', CURRENT_TIMESTAMP)`,
          [sgaId, studentId, params.classId, yearId]
        );
      }

      if (Array.isArray(params.subjectIds)) {
        if (params.subjectIds.length > 0) {
          await client.query(
            `INSERT INTO subject_enrollments (id, student_id, subject_id, academic_year_id, class_enrollment_id, academic_group_id, status, withdrawn_at)
             SELECT 'se_' || SUBSTRING(MD5(RANDOM()::text || s.subject_id), 1, 16), $1, s.subject_id, $2, $5, $3, 'ACTIVE', NULL
             FROM (
               SELECT DISTINCT subject_id
               FROM teacher_assignments
               WHERE academic_group_id = $3 AND academic_year_id = $2 AND subject_id = ANY($4::text[])
             ) s
             ON CONFLICT (student_id, subject_id, academic_year_id)
             DO UPDATE SET status = 'ACTIVE', withdrawn_at = NULL, class_enrollment_id = EXCLUDED.class_enrollment_id, academic_group_id = EXCLUDED.academic_group_id`,
            [studentId, yearId, params.classId, params.subjectIds, sgaId]
          );
        }
      } else {
        await client.query(
          `INSERT INTO subject_enrollments (id, student_id, subject_id, academic_year_id, class_enrollment_id, academic_group_id, status, withdrawn_at)
           SELECT 'se_' || SUBSTRING(MD5(RANDOM()::text || s.subject_id), 1, 16), $1, s.subject_id, $2, $4, $3, 'ACTIVE', NULL
           FROM (SELECT DISTINCT subject_id FROM teacher_assignments WHERE academic_group_id = $3 AND academic_year_id = $2) s
           ON CONFLICT (student_id, subject_id, academic_year_id)
           DO UPDATE SET status = 'ACTIVE', withdrawn_at = NULL, class_enrollment_id = EXCLUDED.class_enrollment_id, academic_group_id = EXCLUDED.academic_group_id`,
          [studentId, yearId, params.classId, sgaId]
        );
      }

      const activeSubjectsRes = await client.query(
        `SELECT DISTINCT se.subject_id
         FROM subject_enrollments se
         JOIN teacher_assignments ta
           ON ta.academic_group_id = $3
          AND ta.subject_id = se.subject_id
          AND ta.academic_year_id = se.academic_year_id
         WHERE se.student_id = $1 AND se.academic_year_id = $2 AND se.status = 'ACTIVE'`,
        [studentId, yearId, params.classId]
      );

      return {
        status: 'OK',
        studentId,
        enrolledSubjectIds: activeSubjectsRes.rows.map((r) => String(r.subject_id)),
      };
    });
  }

  async unmapStudentFromClass(classId: string, studentId: string) {
    await withTransaction(async (client) => {
      await client.query(
        `
          UPDATE subject_enrollments se
          SET status = 'WITHDRAWN', withdrawn_at = CURRENT_TIMESTAMP
          WHERE se.student_id = $2
            AND se.status = 'ACTIVE'
            AND (
              se.academic_group_id = $1
              OR EXISTS (
                SELECT 1
                FROM teacher_assignments ta
                WHERE ta.academic_group_id = $1
                  AND ta.subject_id = se.subject_id
              )
            )
            AND NOT EXISTS (
              SELECT 1
              FROM student_group_assignments sga_other
              JOIN teacher_assignments ta_other
                ON ta_other.academic_group_id = sga_other.academic_group_id
               AND ta_other.subject_id = se.subject_id
              WHERE sga_other.student_id = $2
                AND sga_other.is_active = true
                AND sga_other.status = 'ACTIVE'
                AND sga_other.academic_group_id <> $1
            );
        `,
        [classId, studentId]
      );
      await client.query(
        `UPDATE student_group_assignments
         SET is_active = false, status = 'TRANSFERRED', left_at = CURRENT_TIMESTAMP
         WHERE academic_group_id = $1 AND student_id = $2 AND is_active = true`,
        [classId, studentId]
      );
    });
  }

  async listSubjects(keyStage?: string) {
    let sql = `
      SELECT 
        s.id, s.name, s.code, s.description, s.exam_board, s.key_stage,
        s.key_stage as "keyStage", s.exam_board as "examBoard",
        s.pathway, s.assessment_model, s.grading_scale, s.credit_hours,
        s.cover_image_url, s.created_at,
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
    const res = await query(sql, params);
    return res.rows;
  }

  async findSubjectByCode(cleanCode: string) {
    const res = await query(`SELECT id FROM subjects WHERE UPPER(code) = $1`, [cleanCode]);
    return res.rows[0] || null;
  }

  async createSubject(params: {
    id: string;
    name: string;
    cleanCode: string;
    description: string | null;
    keyStage: string;
    examBoard: string;
    coverImageUrl: string | null;
  }) {
    const res = await query(
      `
        INSERT INTO subjects (id, name, code, description, key_stage, exam_board, cover_image_url)
        VALUES ($1, $2, $3, $4, $5, $6, $7)
        RETURNING *;
      `,
      [
        params.id,
        params.name,
        params.cleanCode,
        params.description,
        params.keyStage,
        params.examBoard,
        params.coverImageUrl,
      ]
    );
    return res.rows[0];
  }

  async updateSubjectFields(
    id: string,
    updates: {
      name?: string;
      description?: string | null;
      coverImageUrl?: string | null;
      keyStage?: string;
      examBoard?: string;
    }
  ) {
    const fields: string[] = [];
    const values: unknown[] = [];

    if (updates.name) {
      values.push(updates.name);
      fields.push(`name = $${values.length}`);
    }
    if (updates.description !== undefined) {
      values.push(updates.description);
      fields.push(`description = $${values.length}`);
    }
    if (updates.coverImageUrl !== undefined) {
      values.push(updates.coverImageUrl);
      fields.push(`cover_image_url = $${values.length}`);
    }
    if (updates.keyStage) {
      values.push(updates.keyStage);
      fields.push(`key_stage = $${values.length}`);
    }
    if (updates.examBoard) {
      values.push(updates.examBoard);
      fields.push(`exam_board = $${values.length}`);
    }

    if (fields.length === 0) return null;
    values.push(id);
    const res = await query(
      `UPDATE subjects SET ${fields.join(', ')} WHERE id = $${values.length} RETURNING *;`,
      values
    );
    return res.rows[0] || null;
  }

  async assignTeacherToSubject(subjectId: string, teacherId: string, classId?: string) {
    const yearId = (await this.getActiveAcademicYearId()) || 'ay_2026';

    await withTransaction(async (client) => {
      await client.query(
        `UPDATE users SET specialization_subject_id = COALESCE(specialization_subject_id, $1) WHERE id = $2 AND role = 'TEACHER'`,
        [subjectId, teacherId]
      );

      let targetClassId = classId;
      if (!targetClassId) {
        const firstClass = await client.query(
          `SELECT id FROM academic_groups ORDER BY created_at ASC LIMIT 1`
        );
        targetClassId = firstClass.rows[0]?.id;
      }

      if (!targetClassId) {
        return;
      }

      const existingRows = await client.query(
        `SELECT id, teacher_id
         FROM teacher_assignments
         WHERE academic_group_id = $1 AND subject_id = $2 AND academic_year_id = $3
         ORDER BY created_at ASC`,
        [targetClassId, subjectId, yearId]
      );

      const alreadyAssigned = existingRows.rows.some((r) => r.teacher_id === teacherId);
      if (!alreadyAssigned) {
        const unassignedSlot = existingRows.rows.find((r) => r.teacher_id === null);
        if (unassignedSlot) {
          await client.query(
            `UPDATE teacher_assignments SET teacher_id = $1 WHERE id = $2`,
            [teacherId, unassignedSlot.id]
          );
        } else {
          const assignId = `ta_${crypto.randomUUID().replace(/-/g, '').slice(0, 16)}`;
          await client.query(
            `INSERT INTO teacher_assignments (id, teacher_id, subject_id, academic_group_id, academic_year_id)
             VALUES ($1, $2, $3, $4, $5)
             ON CONFLICT (academic_group_id, subject_id, academic_year_id, teacher_id) DO NOTHING`,
            [assignId, teacherId, subjectId, targetClassId, yearId]
          );
        }
      }

      if (classId) {
        await client.query(
          `INSERT INTO subject_enrollments (id, student_id, subject_id, academic_year_id)
           SELECT 'se_' || SUBSTRING(MD5(RANDOM()::text || sga.student_id), 1, 16), sga.student_id, $2, $3
           FROM student_group_assignments sga
           WHERE sga.academic_group_id = $1 AND sga.is_active = true
           ON CONFLICT (student_id, subject_id, academic_year_id) DO NOTHING`,
          [classId, subjectId, yearId]
        );
      }
    });
  }

  async findGroupBasic(groupId: string) {
    const res = await query(
      `SELECT id, custom_name, cambridge_stage FROM academic_groups WHERE id = $1`,
      [groupId]
    );
    return res.rows[0] || null;
  }

  async findSubjectBasic(subjectId: string) {
    const res = await query(
      `SELECT id, name, code, key_stage, exam_board, pathway FROM subjects WHERE id = $1`,
      [subjectId]
    );
    return res.rows[0] || null;
  }

  async findTeacherForSuitability(teacherId: string) {
    const res = await query(
      `
        SELECT u.id, CONCAT(u.first_name, ' ', u.last_name) as name, u.email,
               u.specialization_subject_id, s.name as spec_name, s.code as spec_code, s.pathway as spec_pathway
        FROM users u
        LEFT JOIN subjects s ON s.id = u.specialization_subject_id
        WHERE u.id = $1 AND u.role = 'TEACHER'
      `,
      [teacherId]
    );
    return res.rows[0] || null;
  }

  async addSubjectToClassTransaction(
    classId: string,
    subjectId: string,
    teacherId?: string,
    studentIds?: string[]
  ) {
    const yearId = (await this.getActiveAcademicYearId()) || 'ay_2026';
    await withTransaction(async (client) => {
      // Sync class_subjects master row before teacher_assignments
      const csRes = await client.query(
        `INSERT INTO class_subjects (id, academic_group_id, subject_id, is_elective, is_active)
         VALUES ($1, $2, $3, FALSE, TRUE)
         ON CONFLICT (academic_group_id, subject_id) DO UPDATE SET is_active = TRUE
         RETURNING id`,
        [`cs_${crypto.randomUUID().replace(/-/g, '').slice(0, 16)}`, classId, subjectId]
      );
      const classSubjectId = csRes.rows[0]?.id || null;

      const existingAssign = await client.query(
        `SELECT id, teacher_id FROM teacher_assignments
         WHERE academic_group_id = $1 AND subject_id = $2 AND academic_year_id = $3
         ORDER BY created_at ASC LIMIT 1`,
        [classId, subjectId, yearId]
      );

      if (existingAssign.rows.length > 0) {
        if (teacherId) {
          await client.query(
            `UPDATE teacher_assignments SET teacher_id = $1, class_subject_id = COALESCE(class_subject_id, $3) WHERE id = $2`,
            [teacherId, existingAssign.rows[0].id, classSubjectId]
          );
        }
      } else {
        const assignId = `ta_${crypto.randomUUID().replace(/-/g, '').slice(0, 16)}`;
        await client.query(
          `INSERT INTO teacher_assignments (id, teacher_id, subject_id, academic_group_id, academic_year_id, class_subject_id)
           VALUES ($1, $2, $3, $4, $5, $6)`,
          [assignId, teacherId || null, subjectId, classId, yearId, classSubjectId]
        );
      }

      if (Array.isArray(studentIds)) {
        if (studentIds.length > 0) {
          await client.query(
            `INSERT INTO subject_enrollments (id, student_id, subject_id, academic_year_id, status, withdrawn_at)
             SELECT 'se_' || SUBSTRING(MD5(RANDOM()::text || sga.student_id), 1, 16), sga.student_id, $2, $3, 'ACTIVE', NULL
             FROM student_group_assignments sga
             WHERE sga.academic_group_id = $1
               AND sga.is_active = true
               AND sga.student_id = ANY($4::text[])
             ON CONFLICT (student_id, subject_id, academic_year_id)
             DO UPDATE SET status = 'ACTIVE', withdrawn_at = NULL`,
            [classId, subjectId, yearId, studentIds]
          );
        }
      } else {
        await client.query(
          `INSERT INTO subject_enrollments (id, student_id, subject_id, academic_year_id)
           SELECT 'se_' || SUBSTRING(MD5(RANDOM()::text || sga.student_id), 1, 16), sga.student_id, $2, $3
           FROM student_group_assignments sga
           WHERE sga.academic_group_id = $1 AND sga.is_active = true
           ON CONFLICT (student_id, subject_id, academic_year_id) DO NOTHING`,
          [classId, subjectId, yearId]
        );
      }
    });

    const sInfo = await query(
      `
        SELECT 
          s.id, s.name, s.code, s.key_stage, s.exam_board, s.pathway,
          ta.id as assignment_id, ta.teacher_id,
          CONCAT(u.first_name, ' ', u.last_name) as teacher_name,
          u.email as teacher_email,
          (
            SELECT COUNT(DISTINCT se.student_id)::int
            FROM subject_enrollments se
            JOIN student_group_assignments sga
              ON sga.student_id = se.student_id AND sga.is_active = true
            WHERE sga.academic_group_id = $1
              AND se.subject_id = $2
              AND se.academic_year_id = $3
              AND se.status = 'ACTIVE'
          ) as enrolled_count
        FROM teacher_assignments ta
        JOIN subjects s ON s.id = ta.subject_id
        LEFT JOIN users u ON u.id = ta.teacher_id
        WHERE ta.academic_group_id = $1 AND ta.subject_id = $2 AND ta.academic_year_id = $3 LIMIT 1
      `,
      [classId, subjectId, yearId]
    );

    return sInfo.rows[0];
  }

  async updateClassSubjectStudentsTransaction(
    classId: string,
    subjectId: string,
    studentIds: string[]
  ): Promise<{ found: boolean; enrolledStudentIds: string[] }> {
    const yearId = (await this.getActiveAcademicYearId()) || 'ay_2026';

    return withTransaction(async (client) => {
      const assignedCheck = await client.query(
        `SELECT 1 FROM teacher_assignments
         WHERE academic_group_id = $1 AND subject_id = $2 AND academic_year_id = $3
         LIMIT 1`,
        [classId, subjectId, yearId]
      );
      if (assignedCheck.rows.length === 0) {
        return { found: false, enrolledStudentIds: [] };
      }

      const rosterRes = await client.query(
        `SELECT student_id FROM student_group_assignments
         WHERE academic_group_id = $1 AND is_active = true`,
        [classId]
      );
      const classStudentIds = rosterRes.rows.map((r) => String(r.student_id));
      const selectedSet = new Set(studentIds);
      const toEnroll = classStudentIds.filter((id) => selectedSet.has(id));
      const toWithdraw = classStudentIds.filter((id) => !selectedSet.has(id));

      if (toEnroll.length > 0) {
        await client.query(
          `INSERT INTO subject_enrollments (id, student_id, subject_id, academic_year_id, status, withdrawn_at)
           SELECT 'se_' || SUBSTRING(MD5(RANDOM()::text || sid), 1, 16), sid, $2, $3, 'ACTIVE', NULL
           FROM UNNEST($1::text[]) AS sid
           ON CONFLICT (student_id, subject_id, academic_year_id)
           DO UPDATE SET status = 'ACTIVE', withdrawn_at = NULL`,
          [toEnroll, subjectId, yearId]
        );
      }

      if (toWithdraw.length > 0) {
        await client.query(
          `UPDATE subject_enrollments
           SET status = 'WITHDRAWN', withdrawn_at = CURRENT_TIMESTAMP
           WHERE academic_year_id = $1
             AND subject_id = $2
             AND student_id = ANY($3::text[])
             AND status = 'ACTIVE'`,
          [yearId, subjectId, toWithdraw]
        );
      }

      return { found: true, enrolledStudentIds: toEnroll };
    });
  }

  async updateClassStudentsSubjectsTransaction(params: {
    classId: string;
    studentIds: string[];
    exactSubjectIds?: string[];
    addSubjectIds?: string[];
    removeSubjectIds?: string[];
  }): Promise<{ status: 'NOT_FOUND_GROUP' | 'NO_VALID_STUDENTS' | 'OK'; updatedStudentIds: string[] }> {
    const yearId = (await this.getActiveAcademicYearId()) || 'ay_2026';

    return withTransaction(async (client) => {
      const grpCheck = await client.query(`SELECT id FROM academic_groups WHERE id = $1`, [
        params.classId,
      ]);
      if (grpCheck.rows.length === 0) {
        return { status: 'NOT_FOUND_GROUP', updatedStudentIds: [] };
      }

      const [rosterRes, classSubjRes] = await Promise.all([
        client.query(
          `SELECT student_id FROM student_group_assignments
           WHERE academic_group_id = $1 AND is_active = true AND student_id = ANY($2::text[])`,
          [params.classId, params.studentIds]
        ),
        client.query(
          `SELECT DISTINCT subject_id FROM teacher_assignments
           WHERE academic_group_id = $1 AND academic_year_id = $2`,
          [params.classId, yearId]
        ),
      ]);

      const validStudentIds = rosterRes.rows.map((r) => String(r.student_id));
      if (validStudentIds.length === 0) {
        return { status: 'NO_VALID_STUDENTS', updatedStudentIds: [] };
      }

      const classSubjectIds = classSubjRes.rows.map((r) => String(r.subject_id));
      let toActivate: string[] = [];
      let toWithdraw: string[] = [];

      if (params.exactSubjectIds !== undefined) {
        const exactSet = new Set(params.exactSubjectIds);
        toActivate = classSubjectIds.filter((id) => exactSet.has(id));
        toWithdraw = classSubjectIds.filter((id) => !exactSet.has(id));
      } else {
        const addSet = new Set(params.addSubjectIds || []);
        const removeSet = new Set(params.removeSubjectIds || []);
        toActivate = classSubjectIds.filter((id) => addSet.has(id));
        toWithdraw = classSubjectIds.filter((id) => removeSet.has(id) && !addSet.has(id));
      }

      if (toActivate.length > 0) {
        await client.query(
          `INSERT INTO subject_enrollments (id, student_id, subject_id, academic_year_id, status, withdrawn_at)
           SELECT 'se_' || SUBSTRING(MD5(RANDOM()::text || st.sid || sb.subid), 1, 16), st.sid, sb.subid, $3, 'ACTIVE', NULL
           FROM UNNEST($1::text[]) AS st(sid)
           CROSS JOIN UNNEST($2::text[]) AS sb(subid)
           ON CONFLICT (student_id, subject_id, academic_year_id)
           DO UPDATE SET status = 'ACTIVE', withdrawn_at = NULL`,
          [validStudentIds, toActivate, yearId]
        );
      }

      if (toWithdraw.length > 0) {
        await client.query(
          `UPDATE subject_enrollments
           SET status = 'WITHDRAWN', withdrawn_at = CURRENT_TIMESTAMP
           WHERE academic_year_id = $1
             AND student_id = ANY($2::text[])
             AND subject_id = ANY($3::text[])
             AND status = 'ACTIVE'`,
          [yearId, validStudentIds, toWithdraw]
        );
      }

      return { status: 'OK', updatedStudentIds: validStudentIds };
    });
  }

  async upsertClassSubjectTeacher(classId: string, subjectId: string, teacherId?: string) {
    const yearId = (await this.getActiveAcademicYearId()) || 'ay_2026';
    await withTransaction(async (client) => {
      const check = await client.query(
        `SELECT id, teacher_id FROM teacher_assignments
         WHERE academic_group_id = $1 AND subject_id = $2 AND academic_year_id = $3
         ORDER BY created_at ASC`,
        [classId, subjectId, yearId]
      );

      if (!teacherId) {
        if (check.rows.some((r) => r.teacher_id === null)) {
          return;
        }
        if (check.rows.length > 0) {
          await client.query(`UPDATE teacher_assignments SET teacher_id = NULL WHERE id = $1`, [
            check.rows[0].id,
          ]);
        }
        return;
      }

      if (check.rows.some((r) => r.teacher_id === teacherId)) {
        return;
      }

      const unassigned = check.rows.find((r) => r.teacher_id === null);
      if (unassigned) {
        await client.query(`UPDATE teacher_assignments SET teacher_id = $1 WHERE id = $2`, [
          teacherId,
          unassigned.id,
        ]);
        return;
      }

      if (check.rows.length > 0) {
        await client.query(`UPDATE teacher_assignments SET teacher_id = $1 WHERE id = $2`, [
          teacherId,
          check.rows[0].id,
        ]);
        return;
      }

      const assignId = `ta_${crypto.randomUUID().replace(/-/g, '').slice(0, 16)}`;
      await client.query(
        `INSERT INTO teacher_assignments (id, teacher_id, subject_id, academic_group_id, academic_year_id)
         VALUES ($1, $2, $3, $4, $5)
         ON CONFLICT (academic_group_id, subject_id, academic_year_id, teacher_id) DO NOTHING`,
        [assignId, teacherId, subjectId, classId, yearId]
      );
    });
  }

  async updateClassSubjectWeights(
    classId: string,
    subjectId: string,
    courseworkWeight: number,
    examWeight: number
  ) {
    const res = await query(
      `INSERT INTO class_subjects (id, academic_group_id, subject_id, is_elective, is_active, coursework_weight, exam_weight)
       VALUES ($1, $2, $3, FALSE, TRUE, $4, $5)
       ON CONFLICT (academic_group_id, subject_id)
       DO UPDATE SET coursework_weight = EXCLUDED.coursework_weight, exam_weight = EXCLUDED.exam_weight, is_active = TRUE
       RETURNING id, academic_group_id, subject_id, coursework_weight, exam_weight`,
      [`cs_${crypto.randomUUID().replace(/-/g, '').slice(0, 16)}`, classId, subjectId, courseworkWeight, examWeight]
    );
    return res.rows[0];
  }

  async removeSubjectFromClass(classId: string, subjectId: string) {
    await withTransaction(async (client) => {
      await client.query(
        `
          UPDATE subject_enrollments se
          SET status = 'WITHDRAWN', withdrawn_at = CURRENT_TIMESTAMP
          WHERE se.subject_id = $2
            AND se.status = 'ACTIVE'
            AND EXISTS (
              SELECT 1
              FROM student_group_assignments sga
              WHERE sga.student_id = se.student_id
                AND sga.academic_group_id = $1
                AND sga.is_active = true
            )
            AND NOT EXISTS (
              SELECT 1
              FROM student_group_assignments sga_other
              JOIN teacher_assignments ta_other
                ON ta_other.academic_group_id = sga_other.academic_group_id
               AND ta_other.subject_id = $2
              WHERE sga_other.student_id = se.student_id
                AND sga_other.is_active = true
                AND sga_other.status = 'ACTIVE'
                AND sga_other.academic_group_id <> $1
            );
        `,
        [classId, subjectId]
      );
      await client.query(
        `UPDATE class_subjects SET is_active = FALSE WHERE academic_group_id = $1 AND subject_id = $2;`,
        [classId, subjectId]
      );
      await client.query(
        `DELETE FROM teacher_assignments WHERE academic_group_id = $1 AND subject_id = $2;`,
        [classId, subjectId]
      );
    });
  }
}

export const academicsClassesRepository = new AcademicsClassesRepository();
