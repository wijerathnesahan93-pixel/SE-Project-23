import { query, withTransaction } from '../../db/index';
import { generateId } from '../../lib/id';

export class AcademicsCambridgeRepository {
  async listGradingSchemes() {
    const [schemesRes, boundariesRes] = await Promise.all([
      query(
        `SELECT id, code, name, scope, scale_type, version, description, is_active, updated_at
         FROM grading_schemes
         ORDER BY scope ASC, name ASC`
      ),
      query(
        `SELECT id, scheme_id, grade_label, min_percentage, max_percentage, pum_min, pum_max,
                grade_points, is_passing, descriptor, sort_order
         FROM grading_scheme_boundaries
         ORDER BY sort_order ASC, min_percentage DESC NULLS LAST`
      ),
    ]);

    const byScheme = new Map<string, any[]>();
    for (const b of boundariesRes.rows) {
      const arr = byScheme.get(b.scheme_id) || [];
      arr.push({
        id: b.id,
        gradeLabel: b.grade_label,
        minPercentage: b.min_percentage !== null ? Number(b.min_percentage) : null,
        maxPercentage: b.max_percentage !== null ? Number(b.max_percentage) : null,
        pumMin: b.pum_min !== null ? Number(b.pum_min) : null,
        pumMax: b.pum_max !== null ? Number(b.pum_max) : null,
        gradePoints: Number(b.grade_points) || 0,
        isPassing: Boolean(b.is_passing),
        descriptor: b.descriptor || '',
        sortOrder: Number(b.sort_order) || 1,
      });
      byScheme.set(b.scheme_id, arr);
    }

    return schemesRes.rows.map((s: any) => ({
      id: s.id,
      code: s.code,
      name: s.name,
      scope: s.scope,
      scaleType: s.scale_type,
      version: Number(s.version) || 1,
      description: s.description || '',
      isActive: Boolean(s.is_active),
      updatedAt: s.updated_at,
      boundaries: byScheme.get(s.id) || [],
    }));
  }

  async findGradingSchemeById(schemeId: string) {
    const res = await query(
      `SELECT id, code, name, scope, scale_type, version FROM grading_schemes WHERE id = $1 LIMIT 1`,
      [schemeId]
    );
    return res.rows[0] || null;
  }

  async updateGradingSchemeBoundaries(
    schemeId: string,
    boundaries: Array<{
      gradeLabel: string;
      minPercentage: number;
      maxPercentage?: number | null;
      pumMin?: number | null;
      pumMax?: number | null;
      gradePoints?: number;
      isPassing: boolean;
      descriptor?: string | null;
      sortOrder?: number;
    }>
  ) {
    return withTransaction(async (client) => {
      const upd = await client.query(
        `UPDATE grading_schemes
         SET version = version + 1, updated_at = CURRENT_TIMESTAMP
         WHERE id = $1
         RETURNING id, code, name, scope, scale_type, version`,
        [schemeId]
      );
      if (upd.rows.length === 0) return null;

      await client.query(`DELETE FROM grading_scheme_boundaries WHERE scheme_id = $1`, [schemeId]);

      const sorted = [...boundaries].sort((a, b) => b.minPercentage - a.minPercentage);
      for (let i = 0; i < sorted.length; i++) {
        const b = sorted[i];
        await client.query(
          `INSERT INTO grading_scheme_boundaries (
             id, scheme_id, grade_label, min_percentage, max_percentage,
             pum_min, pum_max, grade_points, is_passing, descriptor, sort_order
           ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11)`,
          [
            generateId('gsb'),
            schemeId,
            b.gradeLabel,
            b.minPercentage,
            b.maxPercentage ?? null,
            b.pumMin ?? null,
            b.pumMax ?? null,
            b.gradePoints ?? 0,
            b.isPassing,
            b.descriptor || b.gradeLabel,
            b.sortOrder ?? i + 1,
          ]
        );
      }

      return upd.rows[0];
    });
  }

  async listSyllabusOptions(subjectId?: string) {
    const [optsRes, compsRes] = await Promise.all([
      query(
        `SELECT so.id, so.subject_id, so.qualification_type, so.option_code, so.title,
                so.assessment_route, so.grading_scheme_id, so.max_grade_cap, so.pum_eligible,
                so.is_active, s.name AS subject_name, s.code AS subject_code,
                gs.code AS scheme_code, gs.name AS scheme_name, gs.version AS scheme_version
         FROM syllabus_options so
         JOIN subjects s ON s.id = so.subject_id
         JOIN grading_schemes gs ON gs.id = so.grading_scheme_id
         WHERE ($1::varchar IS NULL OR so.subject_id = $1)
         ORDER BY s.name ASC, so.qualification_type ASC, so.option_code ASC`,
        [subjectId || null]
      ),
      query(
        `SELECT id, syllabus_option_id, component_code, title, max_raw_mark,
                weight_factor, weighted_max_mark, component_type, is_optional,
                is_staged_as_component, sort_order
         FROM assessment_components
         ORDER BY sort_order ASC, component_code ASC`
      ),
    ]);

    const compsByOption = new Map<string, any[]>();
    for (const c of compsRes.rows) {
      const list = compsByOption.get(c.syllabus_option_id) || [];
      list.push({
        id: c.id,
        componentCode: c.component_code,
        title: c.title,
        maxRawMark: Number(c.max_raw_mark),
        weightFactor: Number(c.weight_factor),
        weightedMaxMark: Number(c.weighted_max_mark),
        componentType: c.component_type,
        isOptional: Boolean(c.is_optional),
        isStagedAsComponent: Boolean(c.is_staged_as_component),
        sortOrder: Number(c.sort_order) || 1,
      });
      compsByOption.set(c.syllabus_option_id, list);
    }

    return optsRes.rows.map((o: any) => ({
      id: o.id,
      subjectId: o.subject_id,
      subjectName: o.subject_name,
      subjectCode: o.subject_code,
      qualificationType: o.qualification_type,
      optionCode: o.option_code,
      title: o.title,
      assessmentRoute: o.assessment_route,
      gradingSchemeId: o.grading_scheme_id,
      schemeCode: o.scheme_code,
      schemeName: o.scheme_name,
      schemeVersion: Number(o.scheme_version) || 1,
      maxGradeCap: o.max_grade_cap || null,
      pumEligible: Boolean(o.pum_eligible),
      isActive: Boolean(o.is_active),
      components: compsByOption.get(o.id) || [],
    }));
  }

  async createSyllabusOptionWithComponents(params: {
    subjectId: string;
    qualificationType: string;
    optionCode: string;
    title: string;
    assessmentRoute: string;
    gradingSchemeId: string;
    maxGradeCap: string | null;
    pumEligible: boolean;
    components: Array<{
      componentCode: string;
      title: string;
      maxRawMark: number;
      weightFactor: number;
      componentType: string;
      isOptional: boolean;
      isStagedAsComponent: boolean;
      sortOrder?: number;
    }>;
  }) {
    return withTransaction(async (client) => {
      const optionId = generateId('opt');
      const optRes = await client.query(
        `INSERT INTO syllabus_options (
           id, subject_id, qualification_type, option_code, title,
           assessment_route, grading_scheme_id, max_grade_cap, pum_eligible, is_active
         ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, TRUE)
         RETURNING *`,
        [
          optionId,
          params.subjectId,
          params.qualificationType,
          params.optionCode.toUpperCase(),
          params.title,
          params.assessmentRoute,
          params.gradingSchemeId,
          params.maxGradeCap || null,
          params.pumEligible,
        ]
      );

      const insertedComponents: any[] = [];
      for (let i = 0; i < params.components.length; i++) {
        const c = params.components[i];
        const compId = generateId('cmp');
        const weightedMax = Math.round(c.maxRawMark * c.weightFactor * 100) / 100;
        const cRes = await client.query(
          `INSERT INTO assessment_components (
             id, syllabus_option_id, component_code, title, max_raw_mark,
             weight_factor, weighted_max_mark, component_type, is_optional,
             is_staged_as_component, sort_order
           ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11)
           RETURNING *`,
          [
            compId,
            optionId,
            c.componentCode.toUpperCase(),
            c.title,
            c.maxRawMark,
            c.weightFactor,
            weightedMax,
            c.componentType,
            c.isOptional,
            c.isStagedAsComponent,
            c.sortOrder ?? i + 1,
          ]
        );
        insertedComponents.push(cRes.rows[0]);
      }

      return { option: optRes.rows[0], components: insertedComponents };
    });
  }

  async addComponentToOption(
    optionId: string,
    component: {
      componentCode: string;
      title: string;
      maxRawMark: number;
      weightFactor: number;
      componentType: string;
      isOptional: boolean;
      isStagedAsComponent: boolean;
      sortOrder?: number;
    }
  ) {
    const weightedMax = Math.round(component.maxRawMark * component.weightFactor * 100) / 100;
    const res = await query(
      `INSERT INTO assessment_components (
         id, syllabus_option_id, component_code, title, max_raw_mark,
         weight_factor, weighted_max_mark, component_type, is_optional,
         is_staged_as_component, sort_order
       ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, COALESCE($11, (
         SELECT COALESCE(MAX(sort_order), 0) + 1 FROM assessment_components WHERE syllabus_option_id = $2
       )))
       ON CONFLICT (syllabus_option_id, component_code) DO UPDATE SET
         title = EXCLUDED.title,
         max_raw_mark = EXCLUDED.max_raw_mark,
         weight_factor = EXCLUDED.weight_factor,
         weighted_max_mark = EXCLUDED.weighted_max_mark,
         component_type = EXCLUDED.component_type,
         is_optional = EXCLUDED.is_optional,
         is_staged_as_component = EXCLUDED.is_staged_as_component
       RETURNING *`,
      [
        generateId('cmp'),
        optionId,
        component.componentCode.toUpperCase(),
        component.title,
        component.maxRawMark,
        component.weightFactor,
        weightedMax,
        component.componentType,
        component.isOptional,
        component.isStagedAsComponent,
        component.sortOrder ?? null,
      ]
    );
    return res.rows[0];
  }

  async listExaminationSeries() {
    const res = await query(
      `SELECT es.id, es.academic_year_id, es.name, es.series_code, es.exam_board,
              es.series_date, es.status, ay.year_name,
              COUNT(DISTINCT see.id)::int AS entries_count
       FROM examination_series es
       LEFT JOIN academic_years ay ON ay.id = es.academic_year_id
       LEFT JOIN student_exam_entries see ON see.examination_series_id = es.id
       GROUP BY es.id, ay.year_name
       ORDER BY es.series_date DESC, es.created_at DESC`
    );
    return res.rows.map((r: any) => ({
      id: r.id,
      academicYearId: r.academic_year_id,
      academicYearName: r.year_name || null,
      name: r.name,
      seriesCode: r.series_code,
      examBoard: r.exam_board,
      seriesDate: r.series_date,
      status: r.status,
      entriesCount: Number(r.entries_count) || 0,
    }));
  }

  async createExaminationSeries(params: {
    academicYearId: string;
    name: string;
    seriesCode: string;
    seriesDate: string;
    status: string;
  }) {
    const res = await query(
      `INSERT INTO examination_series (id, academic_year_id, name, series_code, exam_board, series_date, status)
       VALUES ($1, $2, $3, $4, 'CAIE', $5::date, $6)
       RETURNING *`,
      [
        generateId('ser'),
        params.academicYearId,
        params.name,
        params.seriesCode.toUpperCase(),
        params.seriesDate,
        params.status,
      ]
    );
    return res.rows[0];
  }

  async listThresholds(seriesId: string, optionId: string) {
    const res = await query(
      `WITH latest_ver AS (
         SELECT scope_key, MAX(threshold_version) AS max_ver
         FROM grade_thresholds
         WHERE examination_series_id = $1 AND syllabus_option_id = $2
         GROUP BY scope_key
       )
       SELECT gt.id, gt.scope_key, gt.component_id, gt.grade_label, gt.min_mark,
              gt.pum_min, gt.pum_max, gt.threshold_version, gt.is_official, gt.notes
       FROM grade_thresholds gt
       JOIN latest_ver lv
         ON lv.scope_key = gt.scope_key AND lv.max_ver = gt.threshold_version
       WHERE gt.examination_series_id = $1 AND gt.syllabus_option_id = $2
       ORDER BY gt.scope_key ASC, gt.min_mark DESC`,
      [seriesId, optionId]
    );
    return res.rows.map((r: any) => ({
      id: r.id,
      scopeKey: r.scope_key,
      componentId: r.component_id,
      gradeLabel: r.grade_label,
      minMark: Number(r.min_mark),
      pumMin: r.pum_min !== null ? Number(r.pum_min) : null,
      pumMax: r.pum_max !== null ? Number(r.pum_max) : null,
      thresholdVersion: Number(r.threshold_version) || 1,
      isOfficial: Boolean(r.is_official),
      notes: r.notes || null,
    }));
  }

  async upsertVersionedThresholds(params: {
    examinationSeriesId: string;
    syllabusOptionId: string;
    componentId?: string | null;
    scopeKey: string;
    isOfficial: boolean;
    notes?: string | null;
    thresholds: Array<{
      gradeLabel: string;
      minMark: number;
      pumMin?: number | null;
      pumMax?: number | null;
    }>;
  }) {
    return withTransaction(async (client) => {
      const verRes = await client.query(
        `SELECT COALESCE(MAX(threshold_version), 0)::int AS current_ver
         FROM grade_thresholds
         WHERE examination_series_id = $1 AND syllabus_option_id = $2 AND scope_key = $3`,
        [params.examinationSeriesId, params.syllabusOptionId, params.scopeKey]
      );
      const nextVersion = (verRes.rows[0]?.current_ver || 0) + 1;

      const sorted = [...params.thresholds].sort((a, b) => b.minMark - a.minMark);
      for (const t of sorted) {
        await client.query(
          `INSERT INTO grade_thresholds (
             id, examination_series_id, syllabus_option_id, component_id,
             scope_key, grade_label, min_mark, pum_min, pum_max,
             threshold_version, is_official, notes
           ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12)`,
          [
            generateId('gt'),
            params.examinationSeriesId,
            params.syllabusOptionId,
            params.componentId || null,
            params.scopeKey,
            t.gradeLabel,
            t.minMark,
            t.pumMin ?? null,
            t.pumMax ?? null,
            nextVersion,
            params.isOfficial,
            params.notes || null,
          ]
        );
      }
      return { thresholdVersion: nextVersion, count: sorted.length };
    });
  }

  async findSeriesAndOptionMeta(seriesId: string, optionId: string) {
    const [serRes, optRes, compsRes] = await Promise.all([
      query(
        `SELECT id, name, series_code, series_date, status FROM examination_series WHERE id = $1 LIMIT 1`,
        [seriesId]
      ),
      query(
        `SELECT so.*, gs.code AS scheme_code, gs.version AS scheme_version, s.name AS subject_name, s.code AS subject_code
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

  async findCarryForwardSeriesDate(entryId: string) {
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

  async createOrUpdateExamEntry(params: {
    studentId: string;
    academicGroupId?: string | null;
    examinationSeriesId: string;
    syllabusOptionId: string;
    carriedForwardEntryId?: string | null;
    entryStatus: string;
  }) {
    const res = await query(
      `INSERT INTO student_exam_entries (
         id, student_id, academic_group_id, examination_series_id, syllabus_option_id,
         carried_forward_entry_id, entry_status
       ) VALUES ($1, $2, $3, $4, $5, $6, $7)
       ON CONFLICT (student_id, examination_series_id, syllabus_option_id) DO UPDATE SET
         academic_group_id = COALESCE(EXCLUDED.academic_group_id, student_exam_entries.academic_group_id),
         carried_forward_entry_id = COALESCE(EXCLUDED.carried_forward_entry_id, student_exam_entries.carried_forward_entry_id),
         entry_status = EXCLUDED.entry_status
       RETURNING *`,
      [
        generateId('see'),
        params.studentId,
        params.academicGroupId || null,
        params.examinationSeriesId,
        params.syllabusOptionId,
        params.carriedForwardEntryId || null,
        params.entryStatus,
      ]
    );
    return res.rows[0];
  }

  async listEntriesForSeriesOption(seriesId: string, optionId: string) {
    const res = await query(
      `SELECT see.id, see.student_id, see.academic_group_id, see.carried_forward_entry_id,
              see.entry_status, u.first_name, u.last_name, u.email,
              ag.custom_name AS group_name,
              sqr.id AS result_id, sqr.total_weighted_mark, sqr.awarded_grade, sqr.pum_score,
              sqr.is_ungraded, sqr.fallback_as_awarded, sqr.status AS result_status,
              sqr.released_at, sqr.threshold_version_used, sqr.grading_scheme_version_used,
              cf_es.series_date AS carry_forward_series_date
       FROM student_exam_entries see
       JOIN users u ON u.id = see.student_id
       LEFT JOIN academic_groups ag ON ag.id = see.academic_group_id
       LEFT JOIN student_qualification_results sqr ON sqr.student_exam_entry_id = see.id
       LEFT JOIN student_exam_entries cf_see ON cf_see.id = see.carried_forward_entry_id
       LEFT JOIN examination_series cf_es ON cf_es.id = cf_see.examination_series_id
       WHERE see.examination_series_id = $1 AND see.syllabus_option_id = $2
       ORDER BY u.first_name ASC, u.last_name ASC`,
      [seriesId, optionId]
    );
    return res.rows;
  }

  async fetchComponentMarksForEntries(entryIds: string[]) {
    if (entryIds.length === 0) return [];
    const res = await query(
      `SELECT scr.student_exam_entry_id, scr.component_id, scr.raw_mark, scr.weighted_mark, scr.is_absent, scr.is_locked
       FROM student_component_results scr
       WHERE scr.student_exam_entry_id = ANY($1::varchar[])`,
      [entryIds]
    );
    return res.rows;
  }

  async findAsFallbackThresholds(seriesId: string, subjectId: string) {
    const res = await query(
      `SELECT gt.grade_label, gt.min_mark, gt.pum_min, gt.pum_max, gt.threshold_version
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
    );
    return res.rows.map((r: any) => ({
      gradeLabel: r.grade_label,
      minMark: Number(r.min_mark),
      pumMin: r.pum_min !== null ? Number(r.pum_min) : null,
      pumMax: r.pum_max !== null ? Number(r.pum_max) : null,
    }));
  }

  async releaseQualificationResultsTransaction(params: {
    adminId: string;
    seriesId: string;
    optionId: string;
    records: Array<{
      entryId: string;
      totalWeightedMark: number | null;
      awardedGrade: string;
      pumScore: number | null;
      isUngraded: boolean;
      fallbackAsAwarded: boolean;
      thresholdVersionUsed: number | null;
      gradingSchemeVersionUsed: number;
      snapshotJson: Record<string, any>;
    }>;
  }) {
    return withTransaction(async (client) => {
      for (const rec of params.records) {
        await client.query(
          `INSERT INTO student_qualification_results (
             id, student_exam_entry_id, total_weighted_mark, awarded_grade, pum_score,
             is_ungraded, fallback_as_awarded, threshold_version_used,
             grading_scheme_version_used, result_snapshot_json, status,
             released_by, released_at, updated_at
           ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10::jsonb, 'RELEASED', $11, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP)
           ON CONFLICT (student_exam_entry_id) DO UPDATE SET
             total_weighted_mark = EXCLUDED.total_weighted_mark,
             awarded_grade = EXCLUDED.awarded_grade,
             pum_score = EXCLUDED.pum_score,
             is_ungraded = EXCLUDED.is_ungraded,
             fallback_as_awarded = EXCLUDED.fallback_as_awarded,
             threshold_version_used = EXCLUDED.threshold_version_used,
             grading_scheme_version_used = EXCLUDED.grading_scheme_version_used,
             result_snapshot_json = EXCLUDED.result_snapshot_json,
             status = 'RELEASED',
             released_by = EXCLUDED.released_by,
             released_at = COALESCE(student_qualification_results.released_at, CURRENT_TIMESTAMP),
             updated_at = CURRENT_TIMESTAMP`,
          [
            generateId('sqr'),
            rec.entryId,
            rec.totalWeightedMark,
            rec.awardedGrade,
            rec.pumScore,
            rec.isUngraded,
            rec.fallbackAsAwarded,
            rec.thresholdVersionUsed,
            rec.gradingSchemeVersionUsed,
            JSON.stringify(rec.snapshotJson),
            params.adminId,
          ]
        );

        await client.query(
          `UPDATE student_component_results SET is_locked = TRUE, updated_at = CURRENT_TIMESTAMP
           WHERE student_exam_entry_id = $1`,
          [rec.entryId]
        );

        await client.query(
          `UPDATE student_exam_entries SET entry_status = 'COMPLETED'
           WHERE id = $1 AND entry_status = 'REGISTERED'`,
          [rec.entryId]
        );
      }

      await client.query(
        `INSERT INTO audit_logs (id, user_id, action, entity, entity_id, details)
         VALUES ($1, $2, 'CAMBRIDGE_RESULTS_RELEASED', 'examination_series', $3, $4::jsonb)`,
        [
          generateId('aud'),
          params.adminId,
          params.seriesId,
          JSON.stringify({
            syllabusOptionId: params.optionId,
            releasedCount: params.records.length,
          }),
        ]
      );
    });
  }
}

export const academicsCambridgeRepository = new AcademicsCambridgeRepository();
