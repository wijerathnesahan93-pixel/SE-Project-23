import {
  evaluateCambridgeQualificationResult,
  type CambridgeScaleCode,
  type QualificationType,
  type SeriesThresholdRow,
} from '@lpf/shared';
import { BadRequestError } from '../../core/AppError';

export interface CambridgeStudentRosterRow {
  student_id: string;
  first_name?: string | null;
  last_name?: string | null;
  email: string;
}

export interface CambridgeComponentRow {
  id: string;
  component_code: string;
  title: string;
  max_raw_mark: number | string;
  weight_factor: number | string;
  weighted_max_mark?: number | string | null;
  is_optional?: boolean;
}

export interface CambridgeMarkInputEntry {
  studentId: string;
  carriedForwardEntryId?: string | null;
  components: Array<{
    componentId: string;
    rawMark?: number | null;
    isAbsent?: boolean;
  }>;
}

export interface CambridgeEntryRow {
  student_id: string;
  entry_id: string;
  carried_forward_entry_id?: string | null;
  carry_forward_series_date?: string | null;
  result_status?: string | null;
  awarded_grade?: string | null;
  total_weighted_mark?: number | string | null;
  pum_score?: number | string | null;
  fallback_as_awarded?: boolean;
}

export interface CambridgeComponentMarkRow {
  student_exam_entry_id: string;
  component_id: string;
  raw_mark?: number | string | null;
  is_absent?: boolean;
}

export function formatCambridgeMarksRoster(params: {
  series: { id: string; series_date?: string | null; [key: string]: unknown };
  option: {
    id: string;
    subject_id: string;
    subject_name?: string;
    subject_code?: string;
    qualification_type: string;
    option_code?: string;
    title: string;
    scheme_code: string;
    max_grade_cap?: string | null;
    pum_eligible?: boolean;
    [key: string]: unknown;
  };
  components: CambridgeComponentRow[];
  raw: {
    students: CambridgeStudentRosterRow[];
    entries: CambridgeEntryRow[];
    componentMarks: CambridgeComponentMarkRow[];
    overallThresholds: SeriesThresholdRow[];
    asFallbackThresholds?: SeriesThresholdRow[];
  };
}) {
  const { series, option, components, raw } = params;
  const entryByStudent = new Map<string, CambridgeEntryRow>();
  for (const e of raw.entries) {
    entryByStudent.set(e.student_id, e);
  }

  const marksByEntry = new Map<string, Map<string, CambridgeComponentMarkRow>>();
  for (const cm of raw.componentMarks) {
    const m = marksByEntry.get(cm.student_exam_entry_id) || new Map<string, CambridgeComponentMarkRow>();
    m.set(cm.component_id, cm);
    marksByEntry.set(cm.student_exam_entry_id, m);
  }

  const students = raw.students.map((stu) => {
    const entry = entryByStudent.get(stu.student_id);
    const compMap = entry
      ? marksByEntry.get(entry.entry_id) || new Map<string, CambridgeComponentMarkRow>()
      : new Map<string, CambridgeComponentMarkRow>();

    const componentsInput = components.map((c) => {
      const cm = compMap.get(c.id);
      return {
        componentId: c.id,
        componentCode: c.component_code,
        maxRawMark: Number(c.max_raw_mark),
        weightFactor: Number(c.weight_factor),
        rawMark: cm && cm.raw_mark !== null && cm.raw_mark !== undefined ? Number(cm.raw_mark) : null,
        isAbsent: Boolean(cm?.is_absent),
        isOptional: Boolean(c.is_optional),
      };
    });

    const preview = evaluateCambridgeQualificationResult({
      qualificationType: option.qualification_type as QualificationType,
      scaleCode: option.scheme_code as CambridgeScaleCode,
      components: componentsInput,
      overallThresholds: raw.overallThresholds,
      asFallbackThresholds: raw.asFallbackThresholds,
      maxGradeCap: option.max_grade_cap || null,
      pumEligible: Boolean(option.pum_eligible),
      carryForwardSeriesDate: entry?.carry_forward_series_date || null,
      currentSeriesDate: series.series_date || null,
    });

    const isSeriesLocked =
      series.status === 'LOCKED' || series.status === 'PUBLISHED';
    const isLocked = entry?.result_status === 'RELEASED' || isSeriesLocked;
    return {
      studentId: stu.student_id,
      fullName: `${stu.first_name || ''} ${stu.last_name || ''}`.trim(),
      email: stu.email,
      entryId: entry?.entry_id || null,
      carriedForwardEntryId: entry?.carried_forward_entry_id || null,
      resultStatus: entry?.result_status || 'DRAFT',
      isLocked,
      awardedGrade: isLocked ? (entry?.awarded_grade ?? preview.awardedGrade) : preview.awardedGrade,
      totalWeightedMark: isLocked
        ? entry?.total_weighted_mark !== null && entry?.total_weighted_mark !== undefined
          ? Number(entry.total_weighted_mark)
          : null
        : preview.totalWeightedMark,
      pumScore: isLocked
        ? entry?.pum_score !== null && entry?.pum_score !== undefined
          ? Number(entry.pum_score)
          : null
        : preview.pumScore,
      fallbackAsAwarded: isLocked ? Boolean(entry?.fallback_as_awarded) : preview.fallbackAsAwarded,
      evaluationStatus: preview.status,
      carryForwardValid: preview.carryForwardValid,
      carryForwardWarning: preview.carryForwardWarning,
      components: componentsInput.map((ci) => {
        const computed = preview.componentBreakdown.find((b) => b.componentId === ci.componentId);
        return {
          componentId: ci.componentId,
          componentCode: ci.componentCode,
          maxRawMark: ci.maxRawMark,
          weightFactor: ci.weightFactor,
          rawMark: ci.rawMark,
          weightedMark: computed?.weightedMark ?? null,
          isAbsent: ci.isAbsent,
        };
      }),
    };
  });

  return {
    series,
    option: {
      id: option.id,
      subjectId: option.subject_id,
      subjectName: option.subject_name,
      subjectCode: option.subject_code,
      qualificationType: option.qualification_type,
      optionCode: option.option_code,
      title: option.title,
      schemeCode: option.scheme_code,
      maxGradeCap: option.max_grade_cap,
      pumEligible: Boolean(option.pum_eligible),
    },
    components: components.map((c) => ({
      id: c.id,
      componentCode: c.component_code,
      title: c.title,
      maxRawMark: Number(c.max_raw_mark),
      weightFactor: Number(c.weight_factor),
      weightedMaxMark: Number(c.weighted_max_mark),
      isOptional: Boolean(c.is_optional),
    })),
    thresholdsConfigured:
      raw.overallThresholds.length > 0 || option.scheme_code === 'CAIE_CHECKPOINT_50',
    thresholdsCount: raw.overallThresholds.length,
    students,
  };
}

export function buildCambridgeComponentMetaMap(components: Array<{ id: string; max_raw_mark: number | string; weight_factor: number | string }>) {
  const componentMetaMap = new Map<string, { maxRawMark: number; weightFactor: number }>();
  for (const c of components) {
    componentMetaMap.set(c.id, {
      maxRawMark: Number(c.max_raw_mark),
      weightFactor: Number(c.weight_factor),
    });
  }
  return componentMetaMap;
}

export function validateAndNormalizeCambridgeEntries(
  rawEntries: CambridgeMarkInputEntry[],
  componentMetaMap: Map<string, { maxRawMark: number; weightFactor: number }>
) {
  for (const entry of rawEntries) {
    for (const comp of entry.components || []) {
      const cMeta = componentMetaMap.get(comp.componentId);
      if (!cMeta) {
        throw new BadRequestError(`Unknown assessment component ${comp.componentId}.`);
      }
      if (!comp.isAbsent && comp.rawMark !== null && comp.rawMark !== undefined) {
        const val = Number(comp.rawMark);
        if (!Number.isFinite(val) || val < 0 || val > cMeta.maxRawMark) {
          throw new BadRequestError(
            `Raw mark ${val} exceeds valid component range (0 - ${cMeta.maxRawMark}).`,
            'VALIDATION_ERROR'
          );
        }
      }
    }
  }

  return rawEntries.map((e) => ({
    studentId: String(e.studentId),
    carriedForwardEntryId: e.carriedForwardEntryId ? String(e.carriedForwardEntryId) : null,
    components: e.components.map((c) => ({
      componentId: String(c.componentId),
      rawMark:
        c.isAbsent || c.rawMark === null || c.rawMark === undefined ? null : Number(c.rawMark),
      isAbsent: Boolean(c.isAbsent),
    })),
  }));
}
