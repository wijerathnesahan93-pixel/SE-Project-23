import bcrypt from 'bcryptjs';
import crypto from 'node:crypto';
import { pool, query } from '../../db/index';

export class AcademicsClassesRepository {
  async listClassesWithDetails() {
    const groupsRes = await query(`
      SELECT 
        g.id, g.custom_name as name,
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

    if (groupIds.length === 0) {
      return { groups, terms: [], students: [], subjects: [] };
    }

    const [termsRes, studentsRes, subjectsRes] = await Promise.all([
      query(
        `SELECT 
          id, academic_group_id, name as term_name,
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
          sga.academic_group_id, u.id, u.first_name, u.last_name, u.email,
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
          ta.academic_group_id, s.id, s.name, s.code, s.key_stage, s.exam_board, s.pathway,
          ta.id as assignment_id, ta.teacher_id,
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

    return {
      groups,
      terms: termsRes.rows,
      students: studentsRes.rows,
      subjects: subjectsRes.rows,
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

    const client = await pool.connect();
    try {
      await client.query('BEGIN');

      let levelId = 'lvl_cam_advanced';
      const lvlCheck = await client.query(
        `SELECT id FROM academic_levels WHERE custom_name = $1`,
        [params.levelName]
      );
      if (lvlCheck.rows.length > 0) {
        levelId = lvlCheck.rows[0].id;
      } else {
        levelId = `lvl_${crypto.randomUUID().replace(/-/g, '').slice(0, 16)}`;
        await client.query(`INSERT INTO academic_levels (id, custom_name) VALUES ($1, $2)`, [
          levelId,
          params.levelName,
        ]);
      }

      const countRes = await client.query(`SELECT COUNT(*)::int as count FROM academic_groups`);
      nextIdx = (countRes.rows[0]?.count || 0) + 1;
      badgeColor = badgeColors[(nextIdx - 1) % badgeColors.length] || 'purple';

      await client.query(
        `INSERT INTO academic_groups (id, academic_level_id, custom_name, class_code, stream, badge_color, cambridge_stage, year_group)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8)`,
        [
          params.groupId,
          levelId,
          params.name,
          params.classCode,
          params.stream,
          badgeColor,
          params.cambridgeStage,
          params.yearGroup,
        ]
      );

      if (Array.isArray(params.selectedSubjectIds) && params.selectedSubjectIds.length > 0) {
        const yrRes = await client.query(
          `SELECT id FROM academic_years WHERE is_active = true ORDER BY created_at DESC LIMIT 1`
        );
        const yearId = yrRes.rows[0]?.id || 'ay_2026';

        const sInfo = await client.query(
          `SELECT id, name, code, key_stage, exam_board, pathway FROM subjects WHERE id = ANY($1)`,
          [params.selectedSubjectIds]
        );

        const assignValues: any[] = [];
        const assignClauses = sInfo.rows.map((s, idx) => {
          const assignId = `ta_${crypto.randomUUID().replace(/-/g, '').slice(0, 16)}`;
          const offset = idx * 4;
          assignValues.push(assignId, s.id, params.groupId, yearId);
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
      return { nextIdx, badgeColor, initialSubjects };
    } catch (txErr) {
      await client.query('ROLLBACK');
      throw txErr;
    } finally {
      client.release();
    }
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
    const del = await query(`DELETE FROM academic_groups WHERE id = $1`, [id]);
    return (del.rowCount ?? 0) > 0;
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
    const client = await pool.connect();
    try {
      await client.query('BEGIN');
      const hasExistingCurrent = await client.query(
        'SELECT id FROM academic_terms WHERE academic_group_id = $1 AND is_current_session = true',
        [params.classId]
      );
      const shouldBeCurrent =
        params.isCurrent ||
        (hasExistingCurrent.rows.length === 0 && params.termStatus === 'in-progress');

      if (shouldBeCurrent) {
        await client.query(
          'UPDATE academic_terms SET is_current_session = false WHERE academic_group_id = $1',
          [params.classId]
        );
      }

      await client.query(
        `INSERT INTO academic_terms (id, academic_year_id, academic_group_id, name, start_date, end_date, cycle_code, date_note, status, is_current_session)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10)`,
        [
          params.termId,
          params.yearId,
          params.classId,
          params.termName,
          params.startDate,
          params.endDate,
          params.cycleCode,
          params.dateNote,
          params.termStatus,
          shouldBeCurrent,
        ]
      );
      await client.query('COMMIT');
    } catch (error) {
      await client.query('ROLLBACK');
      throw error;
    } finally {
      client.release();
    }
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
    const client = await pool.connect();
    try {
      await client.query('BEGIN');
      const existingTerm = await client.query(
        'SELECT id FROM academic_terms WHERE id = $1 AND academic_group_id = $2 FOR UPDATE',
        [params.termId, params.classId]
      );
      if (existingTerm.rowCount === 0) {
        await client.query('ROLLBACK');
        return false;
      }

      if (params.isCurrent) {
        await client.query(
          'UPDATE academic_terms SET is_current_session = false WHERE academic_group_id = $1 AND id <> $2',
          [params.classId, params.termId]
        );
      }

      await client.query(
        `UPDATE academic_terms
         SET name = COALESCE($1, name),
             cycle_code = COALESCE($2, cycle_code),
             date_note = COALESCE($3, date_note),
             status = $4,
             is_current_session = $5
         WHERE id = $6 AND academic_group_id = $7`,
        [
          params.termName,
          params.cycleCode,
          params.dateNote,
          params.termStatus,
          params.isCurrent,
          params.termId,
          params.classId,
        ]
      );
      await client.query('COMMIT');
      return true;
    } catch (err) {
      try {
        await client.query('ROLLBACK');
      } catch {}
      throw err;
    } finally {
      client.release();
    }
  }

  async enrolStudentInClassTransaction(params: {
    classId: string;
    cleanEmail: string;
    firstName?: string;
    lastName?: string;
    rfidUid?: string;
  }): Promise<'NOT_FOUND_GROUP' | 'MISSING_NAME' | 'OK'> {
    const client = await pool.connect();
    try {
      await client.query('BEGIN');

      const grpExists = await client.query(`SELECT id FROM academic_groups WHERE id = $1`, [
        params.classId,
      ]);
      if (grpExists.rows.length === 0) {
        await client.query('ROLLBACK');
        return 'NOT_FOUND_GROUP';
      }

      let studentId = '';
      const userCheck = await client.query(`SELECT id FROM users WHERE LOWER(email) = $1`, [
        params.cleanEmail,
      ]);
      if (userCheck.rows.length > 0) {
        studentId = userCheck.rows[0].id;
      } else {
        if (!params.firstName || !params.lastName) {
          await client.query('ROLLBACK');
          return 'MISSING_NAME';
        }
        studentId = `usr_stu_${crypto.randomUUID().replace(/-/g, '').slice(0, 14)}`;
        const tempPassword = `LPF#${crypto.randomBytes(4).toString('hex')}!2026`;
        const passwordHash = await bcrypt.hash(tempPassword, 10);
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
      const sgaId = `sga_${crypto.randomUUID().replace(/-/g, '').slice(0, 16)}`;

      await client.query(
        `INSERT INTO student_group_assignments (id, student_id, academic_group_id, academic_year_id, is_active)
         VALUES ($1, $2, $3, $4, true)
         ON CONFLICT (student_id, academic_year_id) DO UPDATE SET academic_group_id = EXCLUDED.academic_group_id, is_active = true`,
        [sgaId, studentId, params.classId, yearId]
      );

      await client.query(
        `INSERT INTO subject_enrollments (id, student_id, subject_id, academic_year_id)
         SELECT 'se_' || SUBSTRING(MD5(RANDOM()::text || s.subject_id), 1, 16), $1, s.subject_id, $2
         FROM (SELECT DISTINCT subject_id FROM teacher_assignments WHERE academic_group_id = $3) s
         ON CONFLICT (student_id, subject_id, academic_year_id) DO NOTHING`,
        [studentId, yearId, params.classId]
      );

      await client.query('COMMIT');
      return 'OK';
    } catch (txErr) {
      await client.query('ROLLBACK');
      throw txErr;
    } finally {
      client.release();
    }
  }

  async unmapStudentFromClass(classId: string, studentId: string) {
    await query(
      `DELETE FROM student_group_assignments WHERE academic_group_id = $1 AND student_id = $2`,
      [classId, studentId]
    );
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

  async updateSubjectFields(id: string, fields: string[], values: any[]) {
    const res = await query(
      `UPDATE subjects SET ${fields.join(', ')} WHERE id = $${values.length} RETURNING *;`,
      values
    );
    return res.rows[0] || null;
  }

  async assignTeacherToSubject(subjectId: string, teacherId: string, classId?: string) {
    await query(
      `UPDATE users SET specialization_subject_id = $1 WHERE id = $2 AND role = 'TEACHER'`,
      [subjectId, teacherId]
    );

    const yearId = (await this.getActiveAcademicYearId()) || 'ay_2026';

    if (classId) {
      const assignId = `ta_${crypto.randomUUID().replace(/-/g, '').slice(0, 16)}`;
      await query(
        `
          INSERT INTO teacher_assignments (id, teacher_id, subject_id, academic_group_id, academic_year_id)
          VALUES ($1, $2, $3, $4, $5)
          ON CONFLICT (academic_group_id, subject_id, academic_year_id)
          DO UPDATE SET teacher_id = EXCLUDED.teacher_id;
        `,
        [assignId, teacherId, subjectId, classId, yearId]
      );

      await query(
        `
          INSERT INTO subject_enrollments (id, student_id, subject_id, academic_year_id)
          SELECT 'se_' || SUBSTRING(MD5(RANDOM()::text || sga.student_id), 1, 16), sga.student_id, $2, $3
          FROM student_group_assignments sga
          WHERE sga.academic_group_id = $1 AND sga.is_active = true
          ON CONFLICT (student_id, subject_id, academic_year_id) DO NOTHING
        `,
        [classId, subjectId, yearId]
      );
    } else {
      const firstClass = await query(`SELECT id FROM academic_groups LIMIT 1`);
      if (firstClass.rows.length > 0) {
        const targetClassId = firstClass.rows[0].id;
        const assignId = `ta_${crypto.randomUUID().replace(/-/g, '').slice(0, 16)}`;
        await query(
          `
            INSERT INTO teacher_assignments (id, teacher_id, subject_id, academic_group_id, academic_year_id)
            VALUES ($1, $2, $3, $4, $5)
            ON CONFLICT (academic_group_id, subject_id, academic_year_id)
            DO UPDATE SET teacher_id = EXCLUDED.teacher_id;
          `,
          [assignId, teacherId, subjectId, targetClassId, yearId]
        );
      }
    }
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
    teacherId?: string
  ) {
    const yearId = (await this.getActiveAcademicYearId()) || 'ay_2026';
    const client = await pool.connect();
    try {
      await client.query('BEGIN');

      const existingAssign = await client.query(
        `SELECT id, teacher_id FROM teacher_assignments
         WHERE academic_group_id = $1 AND subject_id = $2 AND academic_year_id = $3
         ORDER BY created_at ASC LIMIT 1`,
        [classId, subjectId, yearId]
      );

      if (existingAssign.rows.length > 0) {
        if (teacherId) {
          await client.query(`UPDATE teacher_assignments SET teacher_id = $1 WHERE id = $2`, [
            teacherId,
            existingAssign.rows[0].id,
          ]);
        }
      } else {
        const assignId = `ta_${crypto.randomUUID().replace(/-/g, '').slice(0, 16)}`;
        await client.query(
          `INSERT INTO teacher_assignments (id, teacher_id, subject_id, academic_group_id, academic_year_id)
           VALUES ($1, $2, $3, $4, $5)`,
          [assignId, teacherId || null, subjectId, classId, yearId]
        );
      }

      await client.query(
        `INSERT INTO subject_enrollments (id, student_id, subject_id, academic_year_id)
         SELECT 'se_' || SUBSTRING(MD5(RANDOM()::text || sga.student_id), 1, 16), sga.student_id, $2, $3
         FROM student_group_assignments sga
         WHERE sga.academic_group_id = $1 AND sga.is_active = true
         ON CONFLICT (student_id, subject_id, academic_year_id) DO NOTHING`,
        [classId, subjectId, yearId]
      );

      await client.query('COMMIT');
    } catch (txErr) {
      await client.query('ROLLBACK');
      throw txErr;
    } finally {
      client.release();
    }

    const sInfo = await query(
      `
        SELECT 
          s.id, s.name, s.code, s.key_stage, s.exam_board, s.pathway,
          ta.id as assignment_id, ta.teacher_id,
          CONCAT(u.first_name, ' ', u.last_name) as teacher_name,
          u.email as teacher_email
        FROM teacher_assignments ta
        JOIN subjects s ON s.id = ta.subject_id
        LEFT JOIN users u ON u.id = ta.teacher_id
        WHERE ta.academic_group_id = $1 AND ta.subject_id = $2 AND ta.academic_year_id = $3 LIMIT 1
      `,
      [classId, subjectId, yearId]
    );

    return sInfo.rows[0];
  }

  async upsertClassSubjectTeacher(classId: string, subjectId: string, teacherId?: string) {
    const check = await query(
      `SELECT id FROM teacher_assignments WHERE academic_group_id = $1 AND subject_id = $2;`,
      [classId, subjectId]
    );

    if (check.rows.length > 0) {
      await query(
        `UPDATE teacher_assignments SET teacher_id = $1 WHERE academic_group_id = $2 AND subject_id = $3;`,
        [teacherId || null, classId, subjectId]
      );
    } else {
      const yearId = (await this.getActiveAcademicYearId()) || 'ay_2026';
      await query(
        `INSERT INTO teacher_assignments (id, teacher_id, subject_id, academic_group_id, academic_year_id)
         VALUES ($1, $2, $3, $4, $5);`,
        [`ta_${Date.now()}`, teacherId || null, subjectId, classId, yearId]
      );
    }
  }

  async removeSubjectFromClass(classId: string, subjectId: string) {
    await query(
      `DELETE FROM teacher_assignments WHERE academic_group_id = $1 AND subject_id = $2;`,
      [classId, subjectId]
    );
  }
}

export const academicsClassesRepository = new AcademicsClassesRepository();
