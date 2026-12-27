import crypto from 'node:crypto';
import { query, withTransaction } from '../../db/index';
import { getActiveAcademicYearIdQuery } from './academics.classes.terms.repo';

export async function listSubjectsQuery(keyStage?: string) {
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
  const params: unknown[] = [];
  if (keyStage && keyStage !== 'ALL') {
    params.push(keyStage);
    sql += ` AND s.key_stage = $${params.length}`;
  }
  sql += ` GROUP BY s.id ORDER BY s.key_stage ASC, s.name ASC;`;
  const res = await query(sql, params);
  return res.rows;
}

export async function findSubjectByCodeQuery(cleanCode: string) {
  const res = await query(`SELECT id FROM subjects WHERE UPPER(code) = $1`, [cleanCode]);
  return res.rows[0] || null;
}

export async function createSubjectQuery(params: {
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

export async function updateSubjectFieldsQuery(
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

export async function assignTeacherToSubjectQuery(
  subjectId: string,
  teacherId: string,
  classId?: string
) {
  const yearId = (await getActiveAcademicYearIdQuery()) || 'ay_2026';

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
        await client.query(`UPDATE teacher_assignments SET teacher_id = $1 WHERE id = $2`, [
          teacherId,
          unassignedSlot.id,
        ]);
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

export async function findGroupBasicQuery(groupId: string) {
  const res = await query(
    `SELECT id, custom_name, cambridge_stage FROM academic_groups WHERE id = $1`,
    [groupId]
  );
  return res.rows[0] || null;
}

export async function findSubjectBasicQuery(subjectId: string) {
  const res = await query(
    `SELECT id, name, code, key_stage, exam_board, pathway FROM subjects WHERE id = $1`,
    [subjectId]
  );
  return res.rows[0] || null;
}

export async function findTeacherForSuitabilityQuery(teacherId: string) {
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

export async function addSubjectToClassTransactionQuery(
  classId: string,
  subjectId: string,
  teacherId?: string,
  studentIds?: string[]
) {
  const yearId = (await getActiveAcademicYearIdQuery()) || 'ay_2026';
  await withTransaction(async (client) => {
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

export async function upsertClassSubjectTeacherQuery(
  classId: string,
  subjectId: string,
  teacherId?: string
) {
  const yearId = (await getActiveAcademicYearIdQuery()) || 'ay_2026';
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

export async function updateClassSubjectWeightsQuery(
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

export async function removeSubjectFromClassQuery(classId: string, subjectId: string) {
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
