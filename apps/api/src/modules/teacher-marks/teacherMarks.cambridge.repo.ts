import { query, withTransaction } from '../../db/index';
import { generateId } from '../../lib/id';

export async function getCambridgeMetaQuery(teacherId: string, isAdmin: boolean) {
  const [groupsRes, subjectsRes, seriesRes, optionsRes, compsRes] = await Promise.all([
    isAdmin
      ? query(`SELECT id, custom_name AS name, cambridge_stage FROM academic_groups ORDER BY custom_name ASC`)
      : query(
          `SELECT DISTINCT g.id, g.custom_name AS name, g.cambridge_stage
           FROM academic_groups g
           JOIN teacher_assignments ta ON ta.academic_group_id = g.id
           WHERE ta.teacher_id = $1
           ORDER BY g.custom_name ASC`,
          [teacherId]
        ),
    isAdmin
      ? query(`SELECT id, name, code, key_stage FROM subjects WHERE is_active = TRUE ORDER BY name ASC`)
      : query(
          `SELECT DISTINCT s.id, s.name, s.code, s.key_stage
           FROM subjects s
           JOIN teacher_assignments ta ON ta.subject_id = s.id
           WHERE ta.teacher_id = $1
           ORDER BY s.name ASC`,
          [teacherId]
        ),
    query(
      `SELECT id, academic_year_id, name, series_code, series_date, status
       FROM examination_series
       ORDER BY series_date DESC`
    ),
    isAdmin
      ? query(
          `SELECT so.id, so.subject_id, so.qualification_type, so.option_code, so.title,
                  so.assessment_route, so.max_grade_cap, so.pum_eligible,
                  gs.code AS scheme_code, gs.version AS scheme_version,
                  s.name AS subject_name, s.code AS subject_code
           FROM syllabus_options so
           JOIN grading_schemes gs ON gs.id = so.grading_scheme_id
           JOIN subjects s ON s.id = so.subject_id
           WHERE so.is_active = TRUE
           ORDER BY s.name ASC, so.qualification_type ASC, so.option_code ASC`
        )
      : query(
          `SELECT DISTINCT so.id, so.subject_id, so.qualification_type, so.option_code, so.title,
                  so.assessment_route, so.max_grade_cap, so.pum_eligible,
                  gs.code AS scheme_code, gs.version AS scheme_version,
                  s.name AS subject_name, s.code AS subject_code
           FROM syllabus_options so
           JOIN grading_schemes gs ON gs.id = so.grading_scheme_id
           JOIN subjects s ON s.id = so.subject_id
           JOIN teacher_assignments ta ON ta.subject_id = so.subject_id
           WHERE ta.teacher_id = $1 AND so.is_active = TRUE
           ORDER BY s.name ASC, so.qualification_type ASC, so.option_code ASC`,
          [teacherId]
        ),
    query(
      `SELECT id, syllabus_option_id, component_code, title, max_raw_mark,
              weight_factor, weighted_max_mark, component_type, is_optional,
              is_staged_as_component, sort_order
       FROM assessment_components
       ORDER BY sort_order ASC, component_code ASC`
    ),
  ]);

  const compsByOption = new Map<string, Array<Record<string, unknown>>>();
  for (const c of compsRes.rows) {
    const arr = compsByOption.get(c.syllabus_option_id) || [];
    arr.push({
      id: c.id,
      componentCode: c.component_code,
      title: c.title,
      maxRawMark: Number(c.max_raw_mark),
      weightFactor: Number(c.weight_factor),
      weightedMaxMark: Number(c.weighted_max_mark),
      componentType: c.component_type,
      isOptional: Boolean(c.is_optional),
      isStagedAsComponent: Boolean(c.is_staged_as_component),
    });
    compsByOption.set(c.syllabus_option_id, arr);
  }

  return {
    groups: groupsRes.rows,
    subjects: subjectsRes.rows,
    series: seriesRes.rows,
    options: optionsRes.rows.map((o: Record<string, unknown>) => ({
      id: o.id,
      subjectId: o.subject_id,
      subjectName: o.subject_name,
      subjectCode: o.subject_code,
      qualificationType: o.qualification_type,
      optionCode: o.option_code,
      title: o.title,
      assessmentRoute: o.assessment_route,
      maxGradeCap: o.max_grade_cap || null,
      pumEligible: Boolean(o.pum_eligible),
      schemeCode: o.scheme_code,
      schemeVersion: Number(o.scheme_version) || 1,
      components: compsByOption.get(String(o.id)) || [],
    })),
  };
}

export async function findCambridgeOptionAndSeriesQuery(seriesId: string, optionId: string) {
  const [serRes, optRes, compsRes] = await Promise.all([
    query(
      `SELECT id, name, series_code, series_date, status FROM examination_series WHERE id = $1 LIMIT 1`,
      [seriesId]
    ),
    query(
      `SELECT so.*, gs.code AS scheme_code, gs.version AS scheme_version,
              s.name AS subject_name, s.code AS subject_code
       FROM syllabus_options so
       JOIN grading_schemes gs ON gs.id = so.grading_scheme_id
       JOIN subjects s ON s.id = so.subject_id
       WHERE so.id = $1 LIMIT 1`,
      [optionId]
    ),
    query(
      `SELECT id, component_code, title, max_raw_mark, weight_factor, weighted_max_mark, is_optional
       FROM assessment_components
       WHERE syllabus_option_id = $1
       ORDER BY sort_order ASC, component_code ASC`,
      [optionId]
    ),
  ]);
  return {
    series: serRes.rows[0] || null,
    option: optRes.rows[0] || null,
    components: compsRes.rows,
  };
}

export async function fetchCambridgeRosterAndThresholdsQuery(
  seriesId: string,
  optionId: string,
  groupId: string,
  subjectId: string
) {
  const [studentsRes, entriesRes, compMarksRes, threshRes, asFallbackRes] = await Promise.all([
    query(
      `SELECT u.id AS student_id, u.first_name, u.last_name, u.email
       FROM student_group_assignments sga
       JOIN users u ON u.id = sga.student_id AND u.is_active = TRUE
       WHERE sga.academic_group_id = $1 AND sga.is_active = TRUE
         AND (
           NOT EXISTS (
             SELECT 1 FROM subject_enrollments se_excl
             WHERE se_excl.student_id = u.id AND se_excl.subject_id = $2
           )
           OR EXISTS (
             SELECT 1 FROM subject_enrollments se_act
             WHERE se_act.student_id = u.id AND se_act.subject_id = $2 AND se_act.status = 'ACTIVE'
           )
         )
       ORDER BY u.first_name ASC, u.last_name ASC`,
      [groupId, subjectId]
    ),
    query(
      `SELECT see.id AS entry_id, see.student_id, see.entry_status, see.carried_forward_entry_id,
              cf_es.series_date AS carry_forward_series_date,
              sqr.id AS result_id, sqr.total_weighted_mark, sqr.awarded_grade, sqr.pum_score,
              sqr.is_ungraded, sqr.fallback_as_awarded, sqr.status AS result_status
       FROM student_exam_entries see
       LEFT JOIN student_qualification_results sqr ON sqr.student_exam_entry_id = see.id
       LEFT JOIN student_exam_entries cf_see ON cf_see.id = see.carried_forward_entry_id
       LEFT JOIN examination_series cf_es ON cf_es.id = cf_see.examination_series_id
       WHERE see.examination_series_id = $1 AND see.syllabus_option_id = $2`,
      [seriesId, optionId]
    ),
    query(
      `SELECT scr.student_exam_entry_id, scr.component_id, scr.raw_mark, scr.weighted_mark, scr.is_absent, scr.is_locked
       FROM student_component_results scr
       JOIN student_exam_entries see ON see.id = scr.student_exam_entry_id
       WHERE see.examination_series_id = $1 AND see.syllabus_option_id = $2`,
      [seriesId, optionId]
    ),
    query(
      `SELECT gt.grade_label, gt.min_mark, gt.pum_min, gt.pum_max, gt.threshold_version
       FROM grade_thresholds gt
       WHERE gt.examination_series_id = $1
         AND gt.syllabus_option_id = $2
         AND gt.scope_key = 'OVERALL'
         AND gt.threshold_version = (
           SELECT MAX(gt2.threshold_version)
           FROM grade_thresholds gt2
           WHERE gt2.examination_series_id = $1
             AND gt2.syllabus_option_id = $2
             AND gt2.scope_key = 'OVERALL'
         )
       ORDER BY gt.min_mark DESC`,
      [seriesId, optionId]
    ),
    query(
      `SELECT gt.grade_label, gt.min_mark, gt.pum_min, gt.pum_max
       FROM grade_thresholds gt
       JOIN syllabus_options so ON so.id = gt.syllabus_option_id
       WHERE gt.examination_series_id = $1
         AND so.subject_id = $2
         AND so.qualification_type = 'AS_LEVEL'
         AND gt.scope_key = 'OVERALL'
         AND gt.threshold_version = (
           SELECT MAX(gt2.threshold_version)
           FROM grade_thresholds gt2
           WHERE gt2.examination_series_id = gt.examination_series_id
             AND gt2.syllabus_option_id = gt.syllabus_option_id
             AND gt2.scope_key = 'OVERALL'
         )
       ORDER BY gt.min_mark DESC`,
      [seriesId, subjectId]
    ),
  ]);

  return {
    students: studentsRes.rows,
    entries: entriesRes.rows,
    componentMarks: compMarksRes.rows,
    overallThresholds: threshRes.rows.map((r: Record<string, unknown>) => ({
      gradeLabel: String(r.grade_label),
      minMark: Number(r.min_mark),
      pumMin: r.pum_min !== null ? Number(r.pum_min) : null,
      pumMax: r.pum_max !== null ? Number(r.pum_max) : null,
      thresholdVersion: Number(r.threshold_version) || 1,
    })),
    asFallbackThresholds: asFallbackRes.rows.map((r: Record<string, unknown>) => ({
      gradeLabel: String(r.grade_label),
      minMark: Number(r.min_mark),
      pumMin: r.pum_min !== null ? Number(r.pum_min) : null,
      pumMax: r.pum_max !== null ? Number(r.pum_max) : null,
    })),
  };
}

export async function findCarryForwardDateQuery(entryId: string) {
  const res = await query(
    `SELECT es.series_date, see.student_id, so.subject_id, so.qualification_type
     FROM student_exam_entries see
     JOIN examination_series es ON es.id = see.examination_series_id
     JOIN syllabus_options so ON so.id = see.syllabus_option_id
     WHERE see.id = $1 LIMIT 1`,
    [entryId]
  );
  return res.rows[0] || null;
}

export async function saveCambridgeComponentMarksTransactionQuery(params: {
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
  return withTransaction(async (client) => {
    for (const entryItem of params.entries) {
      const entryRes = await client.query(
        `INSERT INTO student_exam_entries (
           id, student_id, academic_group_id, examination_series_id, syllabus_option_id,
           carried_forward_entry_id, entry_status
         ) VALUES ($1, $2, $3, $4, $5, $6, 'REGISTERED')
         ON CONFLICT (student_id, examination_series_id, syllabus_option_id) DO UPDATE SET
           academic_group_id = COALESCE(EXCLUDED.academic_group_id, student_exam_entries.academic_group_id),
           carried_forward_entry_id = COALESCE(EXCLUDED.carried_forward_entry_id, student_exam_entries.carried_forward_entry_id)
         RETURNING id`,
        [
          generateId('see'),
          entryItem.studentId,
          params.groupId,
          params.seriesId,
          params.optionId,
          entryItem.carriedForwardEntryId || null,
        ]
      );
      const entryId = entryRes.rows[0].id;

      const qualLockRes = await client.query(
        `SELECT status FROM student_qualification_results WHERE student_exam_entry_id = $1 LIMIT 1`,
        [entryId]
      );
      if (qualLockRes.rows[0]?.status === 'RELEASED') {
        throw new Error(`LOCKED_RESULT:${entryItem.studentId}`);
      }

      const compIds: string[] = [];
      const rowIds: string[] = [];
      const rawMarks: Array<number | null> = [];
      const maxRawSnapshots: number[] = [];
      const weightedMarks: Array<number | null> = [];
      const weightFactorSnapshots: number[] = [];
      const absentFlags: boolean[] = [];

      for (const comp of entryItem.components) {
        const cMeta = params.componentMetaMap.get(comp.componentId);
        if (!cMeta) continue;
        const weightedMark =
          comp.isAbsent || comp.rawMark === null
            ? null
            : Math.round(comp.rawMark * cMeta.weightFactor * 100) / 100;

        rowIds.push(generateId('scr'));
        compIds.push(comp.componentId);
        rawMarks.push(comp.isAbsent ? null : comp.rawMark);
        maxRawSnapshots.push(cMeta.maxRawMark);
        weightedMarks.push(weightedMark);
        weightFactorSnapshots.push(cMeta.weightFactor);
        absentFlags.push(comp.isAbsent);
      }

      if (compIds.length > 0) {
        await client.query(
          `INSERT INTO student_component_results (
             id, student_exam_entry_id, component_id, raw_mark,
             max_raw_mark_snapshot, weighted_mark, weight_factor_snapshot,
             is_absent, recorded_by, is_locked, updated_at
           )
           SELECT
             u.id, $1, u.component_id, u.raw_mark,
             u.max_raw_mark_snapshot, u.weighted_mark, u.weight_factor_snapshot,
             u.is_absent, $2, FALSE, CURRENT_TIMESTAMP
           FROM UNNEST(
             $3::varchar[],
             $4::varchar[],
             $5::numeric[],
             $6::numeric[],
             $7::numeric[],
             $8::numeric[],
             $9::boolean[]
           ) AS u(
             id, component_id, raw_mark,
             max_raw_mark_snapshot, weighted_mark, weight_factor_snapshot,
             is_absent
           )
           ON CONFLICT (student_exam_entry_id, component_id) DO UPDATE SET
             raw_mark = EXCLUDED.raw_mark,
             max_raw_mark_snapshot = EXCLUDED.max_raw_mark_snapshot,
             weighted_mark = EXCLUDED.weighted_mark,
             weight_factor_snapshot = EXCLUDED.weight_factor_snapshot,
             is_absent = EXCLUDED.is_absent,
             recorded_by = EXCLUDED.recorded_by,
             updated_at = CURRENT_TIMESTAMP
           WHERE student_component_results.is_locked = FALSE`,
          [
            entryId,
            params.teacherId,
            rowIds,
            compIds,
            rawMarks,
            maxRawSnapshots,
            weightedMarks,
            weightFactorSnapshots,
            absentFlags,
          ]
        );
      }
    }

    await client.query(
      `INSERT INTO audit_logs (id, user_id, action, entity, entity_id, details)
       VALUES ($1, $2, 'CAMBRIDGE_COMPONENT_MARKS_SAVED', 'examination_series', $3, $4::jsonb)`,
      [
        generateId('aud'),
        params.teacherId,
        `${params.seriesId}:${params.optionId}`,
        JSON.stringify({
          academicGroupId: params.groupId,
          entriesCount: params.entries.length,
        }),
      ]
    );
  });
}

export async function upsertDraftQualificationResultQuery(params: {
  entryId: string;
  totalWeightedMark: number | null;
  awardedGrade: string;
  pumScore: number | null;
  isUngraded: boolean;
  fallbackAsAwarded: boolean;
  thresholdVersionUsed: number | null;
  gradingSchemeVersionUsed: number;
}) {
  await query(
    `INSERT INTO student_qualification_results (
       id, student_exam_entry_id, total_weighted_mark, awarded_grade, pum_score,
       is_ungraded, fallback_as_awarded, threshold_version_used, grading_scheme_version_used,
       status, updated_at
     ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, 'DRAFT', CURRENT_TIMESTAMP)
     ON CONFLICT (student_exam_entry_id) DO UPDATE SET
       total_weighted_mark = EXCLUDED.total_weighted_mark,
       awarded_grade = EXCLUDED.awarded_grade,
       pum_score = EXCLUDED.pum_score,
       is_ungraded = EXCLUDED.is_ungraded,
       fallback_as_awarded = EXCLUDED.fallback_as_awarded,
       threshold_version_used = EXCLUDED.threshold_version_used,
       grading_scheme_version_used = EXCLUDED.grading_scheme_version_used,
       updated_at = CURRENT_TIMESTAMP
     WHERE student_qualification_results.status <> 'RELEASED'`,
    [
      generateId('sqr'),
      params.entryId,
      params.totalWeightedMark,
      params.awardedGrade,
      params.pumScore,
      params.isUngraded,
      params.fallbackAsAwarded,
      params.thresholdVersionUsed,
      params.gradingSchemeVersionUsed,
    ]
  );
}
