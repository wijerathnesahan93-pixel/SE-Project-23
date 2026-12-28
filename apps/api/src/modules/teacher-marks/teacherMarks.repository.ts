import { query, withTransaction } from '../../db/index';
import { generateId } from '../../lib/id';
import {
  fetchCambridgeRosterAndThresholdsQuery,
  findCambridgeOptionAndSeriesQuery,
  findCarryForwardDateQuery,
  getCambridgeMetaQuery,
  saveCambridgeComponentMarksTransactionQuery,
  upsertDraftQualificationResultQuery,
} from './teacherMarks.cambridge.repo';
import {
  createRemedialAssignmentTransactionQuery,
  getDiagnosticPdfContextQuery,
  getTopicPerformanceQuery,
} from './teacherMarks.diagnostics.repo';

export class TeacherMarksRepository {
  async getAssignedSubjectsAndGroups(teacherId: string) {
    const [assignedSubjectsRes, assignedGroupsRes] = await Promise.all([
      query(
        `
          SELECT DISTINCT s.id, s.name, s.code, s.pathway
          FROM subjects s
          JOIN teacher_assignments ta ON ta.subject_id = s.id
          WHERE ta.teacher_id = $1
          ORDER BY s.name ASC
        `,
        [teacherId]
      ),
      query(
        `
          SELECT DISTINCT g.id, g.custom_name as name
          FROM academic_groups g
          JOIN teacher_assignments ta ON ta.academic_group_id = g.id
          WHERE ta.teacher_id = $1
          ORDER BY g.custom_name ASC
        `,
        [teacherId]
      ),
    ]);

    return {
      subjectList: assignedSubjectsRes.rows,
      groupList: assignedGroupsRes.rows,
    };
  }

  async isTeacherAssignedTo(
    teacherId: string,
    subjectId: string,
    academicGroupId: string,
    academicYearId?: string
  ): Promise<boolean> {
    if (academicYearId) {
      const res = await query(
        `SELECT id FROM teacher_assignments
         WHERE teacher_id = $1 AND subject_id = $2 AND academic_group_id = $3 AND academic_year_id = $4
         LIMIT 1`,
        [teacherId, subjectId, academicGroupId, academicYearId]
      );
      return res.rows.length > 0;
    }

    const res = await query(
      `SELECT ta.id
       FROM teacher_assignments ta
       JOIN academic_years ay ON ay.id = ta.academic_year_id
       WHERE ta.teacher_id = $1
         AND ta.subject_id = $2
         AND ta.academic_group_id = $3
         AND ay.is_active = TRUE
       LIMIT 1`,
      [teacherId, subjectId, academicGroupId]
    );
    return res.rows.length > 0;
  }

  async findActiveEnrolledStudentIdsForClassSubject(
    academicYearId: string,
    academicGroupId: string,
    subjectId: string
  ): Promise<string[]> {
    const res = await query(
      `
        SELECT DISTINCT u.id
        FROM users u
        JOIN student_group_assignments sga
          ON sga.student_id = u.id
         AND sga.academic_group_id = $2
         AND sga.academic_year_id = $1
         AND sga.is_active = TRUE
         AND sga.status = 'ACTIVE'
        WHERE u.role = 'STUDENT'
          AND (
            NOT EXISTS (
              SELECT 1 FROM subject_enrollments se_excl
              WHERE se_excl.student_id = u.id
                AND se_excl.subject_id = $3
                AND se_excl.academic_year_id = $1
            )
            OR EXISTS (
              SELECT 1 FROM subject_enrollments se_act
              WHERE se_act.student_id = u.id
                AND se_act.subject_id = $3
                AND se_act.academic_year_id = $1
                AND se_act.status = 'ACTIVE'
            )
          )
      `,
      [academicYearId, academicGroupId, subjectId]
    );
    return res.rows.map((r: any) => String(r.id));
  }

  async getTopicPerformance(subjectId: string, targetGroupId: string | null) {
    return getTopicPerformanceQuery(subjectId, targetGroupId);
  }

  async getMarksMeta(teacherId: string, isAdmin = false) {
    const [yearsRes, termsRes, groupsRes, subjectsRes] = await Promise.all([
      query(`SELECT id, year_name as name, is_active FROM academic_years ORDER BY year_name DESC`),
      query(`SELECT id, academic_year_id, name FROM academic_terms ORDER BY start_date ASC`),
      isAdmin
        ? query(`SELECT id, custom_name as name FROM academic_groups ORDER BY custom_name ASC`)
        : query(
            `
              SELECT DISTINCT g.id, g.custom_name as name
              FROM academic_groups g
              JOIN teacher_assignments ta ON ta.academic_group_id = g.id AND ta.teacher_id = $1
              ORDER BY g.custom_name ASC
            `,
            [teacherId]
          ),
      isAdmin
        ? query(`SELECT id, name, code FROM subjects ORDER BY name ASC`)
        : query(
            `
              SELECT DISTINCT s.id, s.name, s.code
              FROM subjects s
              JOIN teacher_assignments ta ON ta.subject_id = s.id AND ta.teacher_id = $1
              ORDER BY s.name ASC
            `,
            [teacherId]
          ),
    ]);

    return {
      years: yearsRes.rows,
      terms: termsRes.rows,
      groups: groupsRes.rows,
      subjects: subjectsRes.rows,
    };
  }

  async resolveDefaultFilters(
    teacherId: string,
    filters: { yearId?: string; termId?: string; groupId?: string; subjectId?: string },
    isAdmin = false
  ) {
    const [yRes, gRes, sRes] = await Promise.all([
      !filters.yearId
        ? query('SELECT id FROM academic_years ORDER BY is_active DESC, year_name DESC LIMIT 1')
        : Promise.resolve(null),
      !filters.groupId
        ? query(
            isAdmin
              ? `
              SELECT g.id FROM academic_groups g
              LEFT JOIN teacher_assignments ta ON ta.academic_group_id = g.id AND ta.teacher_id = $1
              ORDER BY (ta.id IS NOT NULL) DESC, g.custom_name ASC LIMIT 1
            `
              : `
              SELECT g.id FROM academic_groups g
              JOIN teacher_assignments ta ON ta.academic_group_id = g.id AND ta.teacher_id = $1
              JOIN subjects s ON s.id = ta.subject_id AND COALESCE(s.is_active, TRUE) = TRUE
              WHERE ($2::text IS NULL OR ta.subject_id = $2)
              GROUP BY g.id, g.custom_name
              ORDER BY g.custom_name ASC LIMIT 1
            `,
            isAdmin ? [teacherId] : [teacherId, filters.subjectId || null]
          )
        : Promise.resolve(null),
      !filters.subjectId
        ? query(
            isAdmin
              ? `
              SELECT s.id FROM subjects s
              LEFT JOIN teacher_assignments ta ON ta.subject_id = s.id AND ta.teacher_id = $1
              WHERE COALESCE(s.is_active, TRUE) = TRUE
              ORDER BY (ta.id IS NOT NULL) DESC, s.name ASC LIMIT 1
            `
              : `
              SELECT s.id FROM subjects s
              JOIN teacher_assignments ta ON ta.subject_id = s.id AND ta.teacher_id = $1
              WHERE COALESCE(s.is_active, TRUE) = TRUE
                AND ta.academic_group_id = COALESCE(
                  $2::text,
                  (
                    SELECT g2.id FROM academic_groups g2
                    JOIN teacher_assignments ta2 ON ta2.academic_group_id = g2.id AND ta2.teacher_id = $1
                    JOIN subjects s2 ON s2.id = ta2.subject_id AND COALESCE(s2.is_active, TRUE) = TRUE
                    ORDER BY g2.custom_name ASC LIMIT 1
                  )
                )
              GROUP BY s.id, s.name
              ORDER BY s.name ASC LIMIT 1
            `,
            isAdmin ? [teacherId] : [teacherId, filters.groupId || null]
          )
        : Promise.resolve(null),
    ]);

    const targetYearId = filters.yearId || yRes?.rows[0]?.id;
    let targetTermId = filters.termId;
    if (!targetTermId && targetYearId) {
      const tRes = await query(
        `SELECT id FROM academic_terms
         WHERE academic_year_id = $1
         ORDER BY is_current_session DESC NULLS LAST, start_date ASC
         LIMIT 1`,
        [targetYearId]
      );
      targetTermId = tRes.rows[0]?.id;
    }

    return {
      targetYearId,
      targetTermId,
      targetGroupId: filters.groupId || gRes?.rows[0]?.id,
      targetSubjectId: filters.subjectId || sRes?.rows[0]?.id,
    };
  }

  async fetchPhysicalMarksStudents(
    groupId: string,
    termId: string | null,
    subjectId: string | null
  ) {
    const [studentsRes, schemeRes] = await Promise.all([
      query(
        `
          SELECT 
            u.id as student_id, u.first_name, u.last_name, u.email,
            pem.awarded_mark, pem.max_mark, pem.awarded_grade_snapshot,
            COALESCE(pem.is_locked, FALSE) as is_locked,
            pem.updated_at as mark_updated_at
          FROM users u
          JOIN student_group_assignments sga ON sga.student_id = u.id AND sga.is_active = true
          LEFT JOIN physical_exam_marks pem ON pem.student_id = u.id 
            AND pem.academic_group_id = $1 
            AND ($2::text IS NULL OR pem.academic_term_id = $2)
            AND ($3::text IS NULL OR pem.subject_id = $3)
          WHERE sga.academic_group_id = $1 AND u.role = 'STUDENT'
            AND (
              $3::text IS NULL
              OR NOT EXISTS (
                SELECT 1 FROM subject_enrollments se_excl
                WHERE se_excl.student_id = u.id AND se_excl.subject_id = $3
              )
              OR EXISTS (
                SELECT 1 FROM subject_enrollments se_act
                WHERE se_act.student_id = u.id AND se_act.subject_id = $3 AND se_act.status = 'ACTIVE'
              )
            )
          ORDER BY u.first_name ASC, u.last_name ASC
        `,
        [groupId, termId, subjectId]
      ),
      this.getActiveInternalExamScheme(),
    ]);

    const students = studentsRes.rows;
    const studentIds = students.map((st: any) => st.student_id);

    if (studentIds.length === 0) {
      return { students, courseworkRows: [], attendanceRows: [], gradingScheme: schemeRes };
    }

    const [cwRes, attBulkRes] = await Promise.all([
      query(
        `
          SELECT
            sub.student_id,
            ROUND(AVG(sub.final_percentage) FILTER (WHERE a.assignment_type = 'MCQ'))::int as avg_mcq,
            ROUND(AVG(sub.final_percentage) FILTER (WHERE a.assignment_type = 'ESSAY'))::int as avg_essay
          FROM submissions sub
          JOIN assignments a ON a.id = sub.assignment_id
          WHERE sub.student_id = ANY($1)
            AND sub.status = 'GRADED'
            AND ($2::text IS NULL OR a.subject_id = $2)
            AND ($3::text IS NULL OR a.academic_term_id = $3)
          GROUP BY sub.student_id
        `,
        [studentIds, subjectId, termId]
      ),
      query(
        `
          SELECT
            ar.student_id,
            COUNT(*) FILTER (WHERE ar.status = 'PRESENT')::int as present_days,
            COUNT(*) FILTER (WHERE ar.status = 'LATE')::int as late_days,
            COUNT(*) FILTER (WHERE ar.status = 'ABSENT')::int as absent_days,
            COUNT(*) FILTER (WHERE ar.status = 'EXCUSED')::int as excused_days,
            COUNT(ar.id)::int as total_records
          FROM attendance_records ar
          LEFT JOIN academic_terms at_sel ON at_sel.id = $2
          WHERE ar.student_id = ANY($1)
            AND ($2::text IS NULL OR (at_sel.id IS NOT NULL AND ar.date BETWEEN at_sel.start_date AND at_sel.end_date))
          GROUP BY ar.student_id
        `,
        [studentIds, termId]
      ),
    ]);

    return {
      students,
      courseworkRows: cwRes.rows,
      attendanceRows: attBulkRes.rows,
      gradingScheme: schemeRes,
    };
  }

  async getActiveInternalExamScheme() {
    const schemeRes = await query(
      `SELECT id, code, name, version FROM grading_schemes WHERE code = 'INTERNAL_STANDARD' AND is_active = TRUE LIMIT 1`
    );
    const scheme = schemeRes.rows[0];
    if (!scheme) return null;

    const boundsRes = await query(
      `SELECT grade_label, min_percentage, grade_points, is_passing, descriptor
       FROM grading_scheme_boundaries
       WHERE scheme_id = $1
       ORDER BY min_percentage DESC`,
      [scheme.id]
    );
    return {
      id: scheme.id,
      code: scheme.code,
      name: scheme.name,
      version: Number(scheme.version) || 1,
      boundaries: boundsRes.rows.map((b: any) => ({
        gradeLabel: String(b.grade_label),
        minPercentage: Number(b.min_percentage),
        gradePoints: Number(b.grade_points) || 0,
        isPassing: Boolean(b.is_passing),
        descriptor: b.descriptor || undefined,
      })),
    };
  }

  async findLockedPhysicalMarkStudents(
    academicTermId: string,
    subjectId: string,
    studentIds: string[]
  ): Promise<string[]> {
    if (studentIds.length === 0) return [];
    const res = await query(
      `SELECT student_id FROM physical_exam_marks
       WHERE academic_term_id = $1 AND subject_id = $2 AND student_id = ANY($3::varchar[]) AND is_locked = TRUE`,
      [academicTermId, subjectId, studentIds]
    );
    return res.rows.map((r: any) => r.student_id);
  }

  async listExaminations(
    filters: {
      academicYearId?: string;
      academicTermId?: string;
      academicGroupId?: string;
    },
    teacherId?: string
  ) {
    let sql = `
      SELECT
        e.id, e.academic_year_id, e.academic_term_id, e.academic_group_id,
        e.title, e.exam_type, e.max_mark, TO_CHAR(e.exam_date, 'YYYY-MM-DD') AS exam_date,
        e.is_locked, e.created_at,
        t.name AS term_name,
        g.custom_name AS group_name
      FROM examinations e
      JOIN academic_terms t ON t.id = e.academic_term_id
      JOIN academic_groups g ON g.id = e.academic_group_id
      WHERE 1=1
    `;
    const params: unknown[] = [];
    if (teacherId) {
      params.push(teacherId);
      sql += ` AND EXISTS (
        SELECT 1 FROM teacher_assignments ta
        WHERE ta.academic_group_id = e.academic_group_id
          AND ta.teacher_id = $${params.length}
      )`;
    }
    if (filters.academicYearId) {
      params.push(filters.academicYearId);
      sql += ` AND e.academic_year_id = $${params.length}`;
    }
    if (filters.academicTermId) {
      params.push(filters.academicTermId);
      sql += ` AND e.academic_term_id = $${params.length}`;
    }
    if (filters.academicGroupId) {
      params.push(filters.academicGroupId);
      sql += ` AND e.academic_group_id = $${params.length}`;
    }
    sql += ` ORDER BY e.created_at ASC;`;
    const res = await query(sql, params);
    return res.rows;
  }

  async createExamination(params: {
    id: string;
    academicYearId: string;
    academicTermId: string;
    academicGroupId: string;
    title: string;
    examType: string;
    maxMark: number;
    examDate: string | null;
    createdBy: string;
  }) {
    const res = await query(
      `INSERT INTO examinations (
         id, academic_year_id, academic_term_id, academic_group_id,
         title, exam_type, max_mark, exam_date, created_by
       ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)
       RETURNING id, academic_year_id, academic_term_id, academic_group_id,
                 title, exam_type, max_mark, TO_CHAR(exam_date, 'YYYY-MM-DD') AS exam_date,
                 is_locked, created_at`,
      [
        params.id,
        params.academicYearId,
        params.academicTermId,
        params.academicGroupId,
        params.title,
        params.examType,
        params.maxMark,
        params.examDate,
        params.createdBy,
      ]
    );
    return res.rows[0];
  }

  async batchUpsertPhysicalMarks(params: {
    academicYearId: string;
    academicTermId: string;
    academicGroupId: string;
    examinationId?: string | null;
    subjectId: string;
    teacherId: string;
    maxMark: number;
    gradingSchemeId: string | null;
    entries: Array<{ id: string; studentId: string; rawMark: number; gradeSnapshot: string }>;
  }) {
    await withTransaction(async (client) => {
      let resolvedExamId = params.examinationId || null;
      if (!resolvedExamId) {
        const defaultExamRes = await client.query(
          `INSERT INTO examinations (
             id, academic_year_id, academic_term_id, academic_group_id,
             title, exam_type, max_mark, created_by
           ) VALUES ($1, $2, $3, $4, 'End-of-Term Examination', 'END_TERM', $5, $6)
           ON CONFLICT (academic_term_id, academic_group_id, title)
           DO UPDATE SET updated_at = examinations.updated_at
           RETURNING id`,
          [
            generateId('exm'),
            params.academicYearId,
            params.academicTermId,
            params.academicGroupId,
            params.maxMark,
            params.teacherId,
          ]
        );
        resolvedExamId = defaultExamRes.rows[0]?.id || null;
      }

      await client.query(
        `
          INSERT INTO physical_exam_marks (
            id, academic_year_id, academic_term_id, academic_group_id, examination_id, subject_id,
            student_id, awarded_mark, max_mark, grading_scheme_id, awarded_grade_snapshot,
            is_locked, recorded_by, created_at, updated_at
          )
          SELECT
            u.id, $1, $2, $3, $4, $5,
            u.student_id, u.raw_mark, $6, $7, u.grade_snapshot,
            FALSE, $8, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP
          FROM unnest($9::varchar[], $10::varchar[], $11::numeric[], $12::varchar[])
            AS u(id, student_id, raw_mark, grade_snapshot)
          ON CONFLICT (examination_id, subject_id, student_id) WHERE examination_id IS NOT NULL
          DO UPDATE SET
            awarded_mark = EXCLUDED.awarded_mark,
            max_mark = EXCLUDED.max_mark,
            grading_scheme_id = COALESCE(EXCLUDED.grading_scheme_id, physical_exam_marks.grading_scheme_id),
            awarded_grade_snapshot = EXCLUDED.awarded_grade_snapshot,
            academic_group_id = EXCLUDED.academic_group_id,
            academic_year_id = EXCLUDED.academic_year_id,
            recorded_by = EXCLUDED.recorded_by,
            updated_at = CURRENT_TIMESTAMP
          WHERE COALESCE(physical_exam_marks.is_locked, FALSE) = FALSE
        `,
        [
          params.academicYearId,
          params.academicTermId,
          params.academicGroupId,
          resolvedExamId,
          params.subjectId,
          params.maxMark,
          params.gradingSchemeId,
          params.teacherId,
          params.entries.map((e) => e.id),
          params.entries.map((e) => e.studentId),
          params.entries.map((e) => e.rawMark),
          params.entries.map((e) => e.gradeSnapshot),
        ]
      );

      await client.query(
        `INSERT INTO audit_logs (id, user_id, action, entity, entity_id, details)
         VALUES ($1, $2, 'PHYSICAL_MARKS_SAVED', 'physical_exam_marks', $3, $4::jsonb)`,
        [
          generateId('aud'),
          params.teacherId,
          `${params.academicTermId}:${params.subjectId}`,
          JSON.stringify({
            academicGroupId: params.academicGroupId,
            subjectId: params.subjectId,
            maxMark: params.maxMark,
            count: params.entries.length,
          }),
        ]
      );
    });
  }

  async fetchTeacherAttendanceData(params: {
    teacherId: string;
    isAdmin: boolean;
    groupId?: string;
    termId?: string;
  }) {
    const [groupsRes, termsRes] = await Promise.all([
      params.isAdmin
        ? query(`SELECT id, custom_name AS name FROM academic_groups ORDER BY custom_name ASC`)
        : query(
            `SELECT DISTINCT g.id, g.custom_name AS name
             FROM academic_groups g
             JOIN teacher_assignments ta ON ta.academic_group_id = g.id
             WHERE ta.teacher_id = $1
             ORDER BY g.custom_name ASC`,
            [params.teacherId]
          ),
      query(
        `SELECT id, name, start_date, end_date, is_current_session
         FROM academic_terms
         ORDER BY is_current_session DESC, start_date DESC`
      ),
    ]);

    const groups = groupsRes.rows;
    const terms = termsRes.rows;
    const selectedGroup =
      groups.find((g: any) => g.id === params.groupId) ||
      (params.groupId ? null : groups[0]) ||
      null;
    const selectedTerm =
      terms.find((t: any) => t.id === params.termId) ||
      terms.find((t: any) => t.is_current_session) ||
      terms[0] ||
      null;

    if (!selectedGroup) {
      return { groups, terms, selectedGroup: null, selectedTerm, roster: [] };
    }

    const rosterRes = await query(
      `
        SELECT
          u.id AS student_id,
          u.first_name,
          u.last_name,
          u.email,
          COUNT(ar.id) FILTER (WHERE ar.status = 'PRESENT')::int AS present_days,
          COUNT(ar.id) FILTER (WHERE ar.status = 'LATE')::int AS late_days,
          COUNT(ar.id) FILTER (WHERE ar.status = 'ABSENT')::int AS absent_days,
          COUNT(ar.id) FILTER (WHERE ar.status = 'EXCUSED')::int AS excused_days,
          COUNT(ar.id)::int AS total_days,
          MAX(ar.date) AS last_date
        FROM student_group_assignments sga
        JOIN users u ON u.id = sga.student_id AND u.is_active = TRUE
        LEFT JOIN attendance_records ar
          ON ar.student_id = u.id
         AND ($2::date IS NULL OR ar.date >= $2::date)
         AND ($3::date IS NULL OR ar.date <= $3::date)
        WHERE sga.academic_group_id = $1 AND sga.is_active = TRUE
        GROUP BY u.id, u.first_name, u.last_name, u.email
        ORDER BY u.first_name ASC, u.last_name ASC
      `,
      [
        selectedGroup.id,
        selectedTerm?.start_date || null,
        selectedTerm?.end_date || null,
      ]
    );

    return {
      groups,
      terms,
      selectedGroup,
      selectedTerm,
      roster: rosterRes.rows,
    };
  }

  async getDiagnosticPdfContext(teacherId: string) {
    return getDiagnosticPdfContextQuery(teacherId);
  }

  async createRemedialAssignmentTransaction(params: {
    teacherId: string;
    subjectId: string;
    academicGroupId: string;
    topicId?: string;
    topicName?: string;
    title: string;
    assignmentType: 'MCQ' | 'ESSAY';
    instructions: string;
    deadline: string | null;
    maxMark: number;
    studentIds?: string[];
  }) {
    return createRemedialAssignmentTransactionQuery(params);
  }

  async getCambridgeMeta(teacherId: string, isAdmin: boolean) {
    return getCambridgeMetaQuery(teacherId, isAdmin);
  }

  async findCambridgeOptionAndSeries(seriesId: string, optionId: string) {
    return findCambridgeOptionAndSeriesQuery(seriesId, optionId);
  }

  async fetchCambridgeRosterAndThresholds(
    seriesId: string,
    optionId: string,
    groupId: string,
    subjectId: string
  ) {
    return fetchCambridgeRosterAndThresholdsQuery(seriesId, optionId, groupId, subjectId);
  }

  async findCarryForwardDate(entryId: string) {
    return findCarryForwardDateQuery(entryId);
  }

  async saveCambridgeComponentMarksTransaction(params: {
    teacherId: string;
    seriesId: string;
    optionId: string;
    groupId: string;
    thresholdVersionUsed: number | null;
    schemeVersionUsed: number;
    componentMetaMap: Map<string, { maxRawMark: number; weightFactor: number }>;
    entries: Array<{
      studentId: string;
      carriedForwardEntryId?: string | null;
      components: Array<{ componentId: string; rawMark: number | null; isAbsent: boolean }>;
      evaluatedSummary?: {
        totalWeightedMark: number | null;
        awardedGrade: string;
        pumScore: number | null;
        isUngraded: boolean;
        fallbackAsAwarded: boolean;
      };
    }>;
  }) {
    return saveCambridgeComponentMarksTransactionQuery(params);
  }

  async upsertDraftQualificationResult(params: {
    entryId: string;
    totalWeightedMark: number | null;
    awardedGrade: string;
    pumScore: number | null;
    isUngraded: boolean;
    fallbackAsAwarded: boolean;
    thresholdVersionUsed: number | null;
    gradingSchemeVersionUsed: number;
  }) {
    return upsertDraftQualificationResultQuery(params);
  }
}

export const teacherMarksRepository = new TeacherMarksRepository();
