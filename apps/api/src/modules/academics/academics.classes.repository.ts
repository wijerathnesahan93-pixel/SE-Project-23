import crypto from 'node:crypto';
import { ConflictError } from '../../core/AppError';
import { query, withTransaction } from '../../db/index';
import {
  enrolStudentInClassTransactionQuery,
  unmapStudentFromClassQuery,
  updateClassStudentsSubjectsTransactionQuery,
  updateClassSubjectStudentsTransactionQuery,
} from './academics.classes.enrollment.repo';
import {
  addSubjectToClassTransactionQuery,
  assignTeacherToSubjectQuery,
  createSubjectQuery,
  findGroupBasicQuery,
  findSubjectBasicQuery,
  findSubjectByCodeQuery,
  findTeacherForSuitabilityQuery,
  listSubjectsQuery,
  removeSubjectFromClassQuery,
  updateClassSubjectWeightsQuery,
  updateSubjectFieldsQuery,
  upsertClassSubjectTeacherQuery,
} from './academics.classes.subjects.repo';
import {
  createClassTermQuery,
  getActiveAcademicYearIdQuery,
  updateClassTermQuery,
} from './academics.classes.terms.repo';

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
    return getActiveAcademicYearIdQuery();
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
    return createClassTermQuery(params);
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
    return updateClassTermQuery(params);
  }

  async enrolStudentInClassTransaction(params: {
    classId: string;
    cleanEmail: string;
    firstName?: string;
    lastName?: string;
    rfidUid?: string;
    subjectIds?: string[];
  }) {
    return enrolStudentInClassTransactionQuery(params);
  }

  async unmapStudentFromClass(classId: string, studentId: string) {
    return unmapStudentFromClassQuery(classId, studentId);
  }

  async listSubjects(keyStage?: string) {
    return listSubjectsQuery(keyStage);
  }

  async findSubjectByCode(cleanCode: string) {
    return findSubjectByCodeQuery(cleanCode);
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
    return createSubjectQuery(params);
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
    return updateSubjectFieldsQuery(id, updates);
  }

  async assignTeacherToSubject(subjectId: string, teacherId: string, classId?: string) {
    return assignTeacherToSubjectQuery(subjectId, teacherId, classId);
  }

  async findGroupBasic(groupId: string) {
    return findGroupBasicQuery(groupId);
  }

  async findSubjectBasic(subjectId: string) {
    return findSubjectBasicQuery(subjectId);
  }

  async findTeacherForSuitability(teacherId: string) {
    return findTeacherForSuitabilityQuery(teacherId);
  }

  async addSubjectToClassTransaction(
    classId: string,
    subjectId: string,
    teacherId?: string,
    studentIds?: string[]
  ) {
    return addSubjectToClassTransactionQuery(classId, subjectId, teacherId, studentIds);
  }

  async updateClassSubjectStudentsTransaction(
    classId: string,
    subjectId: string,
    studentIds: string[]
  ) {
    return updateClassSubjectStudentsTransactionQuery(classId, subjectId, studentIds);
  }

  async updateClassStudentsSubjectsTransaction(params: {
    classId: string;
    studentIds: string[];
    exactSubjectIds?: string[];
    addSubjectIds?: string[];
    removeSubjectIds?: string[];
  }) {
    return updateClassStudentsSubjectsTransactionQuery(params);
  }

  async upsertClassSubjectTeacher(classId: string, subjectId: string, teacherId?: string) {
    return upsertClassSubjectTeacherQuery(classId, subjectId, teacherId);
  }

  async updateClassSubjectWeights(
    classId: string,
    subjectId: string,
    courseworkWeight: number,
    examWeight: number
  ) {
    return updateClassSubjectWeightsQuery(classId, subjectId, courseworkWeight, examWeight);
  }

  async removeSubjectFromClass(classId: string, subjectId: string) {
    return removeSubjectFromClassQuery(classId, subjectId);
  }
}

export const academicsClassesRepository = new AcademicsClassesRepository();
