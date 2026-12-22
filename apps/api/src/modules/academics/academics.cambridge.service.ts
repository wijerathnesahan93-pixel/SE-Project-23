import {
  evaluateCambridgeQualificationResult,
  isCarryForwardWithinWindow,
  type CambridgeScaleCode,
  type QualificationType,
} from '@lpf/shared';
import { BadRequestError, ConflictError, NotFoundError } from '../../core/AppError';
import {
  AcademicsCambridgeRepository,
  academicsCambridgeRepository,
} from './academics.cambridge.repository';

function extractPgErrorCode(err: unknown): string | undefined {
  if (typeof err === 'object' && err !== null && 'code' in err) {
    return typeof (err as { code?: unknown }).code === 'string'
      ? (err as { code: string }).code
      : undefined;
  }
  return undefined;
}

interface SeriesEntryCandidateRow {
  id: string;
  student_id: string;
  first_name: string;
  last_name: string;
  entry_status?: string;
  result_status?: string | null;
  carry_forward_series_date?: string | Date | null;
}

interface SyllabusComponentMetaRow {
  id: string;
  component_code: string;
  max_raw_mark: number | string;
  weight_factor: number | string;
  is_optional?: boolean;
}

/**
 * Business Logic Layer for Cambridge Syllabus Options, Components,
 * Examination Series, Versioned Grade Thresholds, and Immutable Results Release.
 */
export class AcademicsCambridgeService {
  constructor(private readonly repository: AcademicsCambridgeRepository) {}

  async listGradingSchemes() {
    const schemes = await this.repository.listGradingSchemes();
    return { schemes };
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
    const existing = await this.repository.findGradingSchemeById(schemeId);
    if (!existing) {
      throw new NotFoundError('Grading scheme not found.');
    }
    if (existing.scope !== 'INTERNAL') {
      throw new BadRequestError(
        'Official Cambridge series cutoffs must be configured per examination series in Grade Thresholds, not globally.',
        'CAMBRIDGE_THRESHOLD_SCOPE_REQUIRED'
      );
    }

    const updated = await this.repository.updateGradingSchemeBoundaries(schemeId, boundaries);
    return {
      message: `Internal grading scheme bumped to v${updated?.version || existing.version + 1}; historical released snapshots remain preserved.`,
      data: updated,
    };
  }

  async listSyllabusOptions(subjectId?: string) {
    const options = await this.repository.listSyllabusOptions(subjectId);
    return { options };
  }

  async createSyllabusOption(body: Record<string, unknown>) {
    const scheme = await this.repository.findGradingSchemeById(String(body.gradingSchemeId || ''));
    if (!scheme) {
      throw new NotFoundError('Selected grading scheme not found.');
    }

    try {
      const created = await this.repository.createSyllabusOptionWithComponents({
        subjectId: String(body.subjectId),
        qualificationType: String(body.qualificationType),
        optionCode: String(body.optionCode),
        title: String(body.title),
        assessmentRoute: String(body.assessmentRoute),
        gradingSchemeId: scheme.id,
        maxGradeCap: body.maxGradeCap ? String(body.maxGradeCap) : null,
        pumEligible: body.pumEligible !== undefined ? Boolean(body.pumEligible) : true,
        components: Array.isArray(body.components)
          ? (body.components as Array<Record<string, unknown>>).map((c) => ({
              componentCode: String(c.componentCode || ''),
              title: String(c.title || ''),
              maxRawMark: Number(c.maxRawMark ?? 100),
              weightFactor: Number(c.weightFactor ?? 1),
              componentType: String(c.componentType || 'WRITTEN'),
              isOptional: Boolean(c.isOptional),
              isStagedAsComponent: Boolean(c.isStagedAsComponent),
              sortOrder: c.sortOrder !== undefined ? Number(c.sortOrder) : undefined,
            }))
          : [],
      });
      return { message: 'Syllabus option registered successfully.', data: created };
    } catch (err: unknown) {
      if (extractPgErrorCode(err) === '23505') {
        throw new ConflictError('A syllabus option with this subject, code, and qualification already exists.');
      }
      throw err;
    }
  }

  async addComponent(optionId: string, body: Record<string, unknown>) {
    const row = await this.repository.addComponentToOption(optionId, {
      componentCode: String(body.componentCode),
      title: String(body.title),
      maxRawMark: Number(body.maxRawMark),
      weightFactor: Number(body.weightFactor ?? 1),
      componentType: String(body.componentType || 'WRITTEN'),
      isOptional: Boolean(body.isOptional),
      isStagedAsComponent: Boolean(body.isStagedAsComponent),
      sortOrder: body.sortOrder !== undefined ? Number(body.sortOrder) : undefined,
    });
    return { message: 'Assessment component saved successfully.', data: row };
  }

  async listSeries() {
    const series = await this.repository.listExaminationSeries();
    return { series };
  }

  async createSeries(body: Record<string, unknown>) {
    try {
      const row = await this.repository.createExaminationSeries({
        academicYearId: String(body.academicYearId),
        name: String(body.name),
        seriesCode: String(body.seriesCode),
        seriesDate: String(body.seriesDate),
        status: String(body.status || 'OPEN'),
      });
      return { message: 'Examination series created successfully.', data: row };
    } catch (err: unknown) {
      if (extractPgErrorCode(err) === '23505') {
        throw new ConflictError('Examination series code already exists.');
      }
      throw err;
    }
  }

  async getThresholds(seriesId: string, optionId: string) {
    if (!seriesId || !optionId) {
      throw new BadRequestError('seriesId and optionId are required.');
    }
    const thresholds = await this.repository.listThresholds(seriesId, optionId);
    return { thresholds };
  }

  async saveThresholds(body: Record<string, unknown>) {
    const meta = await this.repository.findSeriesAndOptionMeta(
      String(body.examinationSeriesId),
      String(body.syllabusOptionId)
    );
    if (!meta.series || !meta.option) {
      throw new NotFoundError('Examination series or syllabus option not found.');
    }

    const result = await this.repository.upsertVersionedThresholds({
      examinationSeriesId: meta.series.id,
      syllabusOptionId: meta.option.id,
      componentId: body.componentId ? String(body.componentId) : null,
      scopeKey: String(body.scopeKey || 'OVERALL'),
      isOfficial: body.isOfficial !== undefined ? Boolean(body.isOfficial) : true,
      notes: body.notes ? String(body.notes) : null,
      thresholds: Array.isArray(body.thresholds)
        ? (body.thresholds as Array<{
            gradeLabel: string;
            minMark: number;
            pumMin?: number | null;
            pumMax?: number | null;
            sortOrder?: number;
          }>)
        : [],
    });

    return {
      message: `Saved ${result.count} grade threshold(s) at version v${result.thresholdVersion}. Previously released results remain snapshot-locked.`,
      data: result,
    };
  }

  async listEntries(seriesId: string, optionId: string) {
    if (!seriesId || !optionId) {
      throw new BadRequestError('seriesId and optionId are required.');
    }
    const entries = await this.repository.listEntriesForSeriesOption(seriesId, optionId);
    return { entries };
  }

  async createOrUpdateEntry(body: Record<string, unknown>) {
    const meta = await this.repository.findSeriesAndOptionMeta(
      String(body.examinationSeriesId),
      String(body.syllabusOptionId)
    );
    if (!meta.series || !meta.option) {
      throw new NotFoundError('Examination series or syllabus option not found.');
    }

    if (body.carriedForwardEntryId) {
      const cf = await this.repository.findCarryForwardSeriesDate(String(body.carriedForwardEntryId));
      if (!cf) {
        throw new NotFoundError('Carried-forward AS Level exam entry not found.');
      }
      if (cf.student_id !== String(body.studentId)) {
        throw new BadRequestError('Carried-forward entry belongs to a different student.');
      }
      const cfCheck = isCarryForwardWithinWindow(cf.series_date, meta.series.series_date);
      if (!cfCheck.valid) {
        throw new BadRequestError(
          cfCheck.warning || 'AS carry-forward exceeds Cambridge 13-month window.',
          'CARRY_FORWARD_EXPIRED'
        );
      }
    }

    const entry = await this.repository.createOrUpdateExamEntry({
      studentId: String(body.studentId),
      academicGroupId: body.academicGroupId ? String(body.academicGroupId) : null,
      examinationSeriesId: meta.series.id,
      syllabusOptionId: meta.option.id,
      carriedForwardEntryId: body.carriedForwardEntryId
        ? String(body.carriedForwardEntryId)
        : null,
      entryStatus: String(body.entryStatus || 'REGISTERED'),
    });

    return { message: 'Examination candidate entry saved.', data: entry };
  }

  async releaseCambridgeResults(adminId: string, body: Record<string, unknown>) {
    const seriesId = String(body.examinationSeriesId || '');
    const optionId = String(body.syllabusOptionId || '');
    const targetStudentIds = Array.isArray(body.studentIds)
      ? new Set(body.studentIds.map(String))
      : null;

    const meta = await this.repository.findSeriesAndOptionMeta(seriesId, optionId);
    if (!meta.series || !meta.option) {
      throw new NotFoundError('Examination series or syllabus option not found.');
    }

    const scaleCode = meta.option.scheme_code as CambridgeScaleCode;
    const qualificationType = meta.option.qualification_type as QualificationType;

    const allThresholds = await this.repository.listThresholds(seriesId, optionId);
    const overallThresholds = allThresholds.filter((t) => t.scopeKey === 'OVERALL');
    const thresholdVersionUsed =
      overallThresholds.length > 0 ? overallThresholds[0].thresholdVersion : null;

    if (scaleCode !== 'CAIE_CHECKPOINT_50' && overallThresholds.length === 0) {
      throw new BadRequestError(
        `Official Cambridge grade thresholds for "${meta.series.name}" / ${meta.option.option_code} must be configured before releasing results.`,
        'THRESHOLDS_NOT_CONFIGURED'
      );
    }

    const asFallbackThresholds =
      qualificationType === 'A_LEVEL'
        ? await this.repository.findAsFallbackThresholds(seriesId, meta.option.subject_id)
        : [];

    const allEntries = (await this.repository.listEntriesForSeriesOption(
      seriesId,
      optionId
    )) as SeriesEntryCandidateRow[];
    const pendingEntries = allEntries.filter(
      (e) =>
        e.entry_status !== 'WITHDRAWN' &&
        e.result_status !== 'RELEASED' &&
        (!targetStudentIds || targetStudentIds.has(e.student_id))
    );

    if (pendingEntries.length === 0) {
      return {
        message: 'No unreleased candidate entries found to release.',
        releasedCount: 0,
      };
    }

    const compMarks = await this.repository.fetchComponentMarksForEntries(
      pendingEntries.map((e) => e.id)
    );
    const marksByEntry = new Map<string, Map<string, (typeof compMarks)[number]>>();
    for (const cm of compMarks) {
      const m = marksByEntry.get(cm.student_exam_entry_id) || new Map<string, (typeof compMarks)[number]>();
      m.set(cm.component_id, cm);
      marksByEntry.set(cm.student_exam_entry_id, m);
    }

    const releaseRecords: Array<{
      entryId: string;
      totalWeightedMark: number | null;
      awardedGrade: string;
      pumScore: number | null;
      isUngraded: boolean;
      fallbackAsAwarded: boolean;
      thresholdVersionUsed: number | null;
      gradingSchemeVersionUsed: number;
      snapshotJson: Record<string, unknown>;
    }> = [];

    for (const entry of pendingEntries) {
      const entryMarkMap = marksByEntry.get(entry.id) || new Map<string, (typeof compMarks)[number]>();
      const evaluated = evaluateCambridgeQualificationResult({
        qualificationType,
        scaleCode,
        components: (meta.components as SyllabusComponentMetaRow[]).map((c) => {
          const markRow = entryMarkMap.get(c.id);
          return {
            componentId: c.id,
            componentCode: c.component_code,
            maxRawMark: Number(c.max_raw_mark),
            weightFactor: Number(c.weight_factor),
            rawMark:
              markRow && markRow.raw_mark !== null && markRow.raw_mark !== undefined
                ? Number(markRow.raw_mark)
                : null,
            isAbsent: Boolean(markRow?.is_absent),
            isOptional: Boolean(c.is_optional),
          };
        }),
        overallThresholds,
        asFallbackThresholds,
        maxGradeCap: meta.option.max_grade_cap || null,
        pumEligible: Boolean(meta.option.pum_eligible),
        carryForwardSeriesDate: entry.carry_forward_series_date || null,
        currentSeriesDate: meta.series.series_date || null,
      });

      if (evaluated.status === 'PENDING_COMPONENTS' || evaluated.status === 'PENDING_THRESHOLDS') {
        throw new BadRequestError(
          `Cannot release results for ${entry.first_name} ${entry.last_name}: compulsory component marks or series thresholds are incomplete.`,
          'INCOMPLETE_ASSESSMENT_DATA'
        );
      }

      if (!evaluated.carryForwardValid) {
        throw new BadRequestError(
          evaluated.carryForwardWarning || 'Carry-forward validation failed.',
          'CARRY_FORWARD_EXPIRED'
        );
      }

      releaseRecords.push({
        entryId: entry.id,
        totalWeightedMark: evaluated.totalWeightedMark,
        awardedGrade: evaluated.awardedGrade,
        pumScore: evaluated.pumScore,
        isUngraded: evaluated.isUngraded,
        fallbackAsAwarded: evaluated.fallbackAsAwarded,
        thresholdVersionUsed,
        gradingSchemeVersionUsed: Number(meta.option.scheme_version) || 1,
        snapshotJson: {
          seriesId: meta.series.id,
          seriesName: meta.series.name,
          seriesCode: meta.series.series_code,
          subjectName: meta.option.subject_name,
          syllabusCode: meta.option.subject_code,
          optionCode: meta.option.option_code,
          qualificationType,
          maxGradeCap: meta.option.max_grade_cap || null,
          totalWeightedMark: evaluated.totalWeightedMark,
          awardedGrade: evaluated.awardedGrade,
          pumScore: evaluated.pumScore,
          fallbackAsAwarded: evaluated.fallbackAsAwarded,
          componentBreakdown: evaluated.componentBreakdown,
          thresholdsUsed: overallThresholds,
          releasedAt: new Date().toISOString(),
        },
      });
    }

    await this.repository.releaseQualificationResultsTransaction({
      adminId,
      seriesId,
      optionId,
      records: releaseRecords,
    });

    return {
      message: `Released and snapshot-locked ${releaseRecords.length} Cambridge qualification result(s).`,
      releasedCount: releaseRecords.length,
    };
  }
}

export const academicsCambridgeService = new AcademicsCambridgeService(
  academicsCambridgeRepository
);
