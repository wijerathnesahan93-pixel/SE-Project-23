import crypto from 'node:crypto';
import { ConflictError } from '../../core/AppError';
import { hashPassword } from '../../lib/passwordHash';
import { withTransaction } from '../../db/index';
import { getActiveAcademicYearIdQuery } from './academics.classes.terms.repo';

export async function enrolStudentInClassTransactionQuery(params: {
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
    const userCheck = await client.query(`SELECT id, role FROM users WHERE LOWER(email) = $1`, [
      params.cleanEmail,
    ]);
    if (userCheck.rows.length > 0) {
      if (userCheck.rows[0].role !== 'STUDENT') {
        throw new ConflictError(
          'Only STUDENT accounts can be enrolled into a class cohort.',
          'ROLE_CONFLICT'
        );
      }
      studentId = userCheck.rows[0].id;
    } else {
      if (!params.firstName || !params.lastName) {
        return { status: 'MISSING_NAME' };
      }
      studentId = `usr_stu_${crypto.randomUUID().replace(/-/g, '').slice(0, 14)}`;
      const tempPassword = `LPF#${crypto.randomBytes(8).toString('hex')}!2026`;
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
        const randNum = crypto.randomInt(1000, 10000);
        const randSuffix = crypto.randomBytes(2).toString('hex').toUpperCase();
        finalQr = `QR-2026-ST-${randNum}-${randSuffix}`;
      }
    }

    const rfidOwner = await client.query(
      `SELECT student_id FROM attendance_student_mappings WHERE rfid_card_uid = $1 LIMIT 1`,
      [finalQr]
    );
    if (rfidOwner.rows.length > 0 && rfidOwner.rows[0].student_id !== studentId) {
      throw new ConflictError(
        'This Digital QR ID is already assigned to another student.',
        'QR_CONFLICT'
      );
    }

    await client.query(
      `INSERT INTO attendance_student_mappings (id, student_id, provider, rfid_card_uid, is_active)
       VALUES ($1, $2, 'DIGITAL_QR', $3, true)
       ON CONFLICT (rfid_card_uid) DO NOTHING`,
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

export async function unmapStudentFromClassQuery(classId: string, studentId: string) {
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

export async function updateClassSubjectStudentsTransactionQuery(
  classId: string,
  subjectId: string,
  studentIds: string[]
): Promise<{ found: boolean; enrolledStudentIds: string[] }> {
  const yearId = (await getActiveAcademicYearIdQuery()) || 'ay_2026';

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

export async function updateClassStudentsSubjectsTransactionQuery(params: {
  classId: string;
  studentIds: string[];
  exactSubjectIds?: string[];
  addSubjectIds?: string[];
  removeSubjectIds?: string[];
}): Promise<{ status: 'NOT_FOUND_GROUP' | 'NO_VALID_STUDENTS' | 'OK'; updatedStudentIds: string[] }> {
  const yearId = (await getActiveAcademicYearIdQuery()) || 'ay_2026';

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
