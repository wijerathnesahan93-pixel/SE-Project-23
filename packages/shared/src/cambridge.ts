export const CANONICAL_CAMBRIDGE_STAGES = [
  'EARLY_YEARS',
  'PRIMARY',
  'LOWER_SECONDARY',
  'UPPER_SECONDARY',
  'ADVANCED',
] as const;

export type CanonicalCambridgeStage = (typeof CANONICAL_CAMBRIDGE_STAGES)[number];
export type AcceptedStageInput =
  | CanonicalCambridgeStage
  | 'IGCSE'
  | 'O_LEVEL'
  | 'AS_LEVEL'
  | 'A_LEVEL'
  | 'KS1_KS2'
  | 'KS3'
  | 'KS4'
  | 'KS5';

export type QualificationType =
  | 'PRIMARY'
  | 'LOWER_SECONDARY'
  | 'IGCSE'
  | 'O_LEVEL'
  | 'AS_LEVEL'
  | 'A_LEVEL';

export type CambridgeScaleCode =
  | 'CAIE_CHECKPOINT_50'
  | 'CAIE_IGCSE_AG'
  | 'CAIE_IGCSE_9_1'
  | 'CAIE_O_LEVEL_AE'
  | 'CAIE_AS_AE'
  | 'CAIE_A_LEVEL_AE';

export const ACCEPTED_CAMBRIDGE_STAGE_INPUTS = [
  'EARLY_YEARS',
  'PRIMARY',
  'LOWER_SECONDARY',
  'UPPER_SECONDARY',
  'IGCSE',
  'O_LEVEL',
  'ADVANCED',
  'AS_LEVEL',
  'A_LEVEL',
] as const;

export const STAGE_TO_KEY_STAGE: Record<string, string> = {
  EARLY_YEARS: 'EY',
  PRIMARY: 'KS1_KS2',
  KS1_KS2: 'KS1_KS2',
  LOWER_SECONDARY: 'KS3',
  KS3: 'KS3',
  UPPER_SECONDARY: 'KS4',
  IGCSE: 'KS4',
  O_LEVEL: 'KS4',
  KS4: 'KS4',
  ADVANCED: 'KS5',
  AS_LEVEL: 'KS5',
  A_LEVEL: 'KS5',
  KS5: 'KS5',
};

export function normalizeCambridgeStage(input?: string | null): CanonicalCambridgeStage {
  const norm = String(input || '').trim().toUpperCase();
  if (norm === 'EARLY_YEARS' || norm === 'EY') return 'EARLY_YEARS';
  if (norm === 'PRIMARY' || norm === 'KS1_KS2' || norm === 'KS1' || norm === 'KS2') {
    return 'PRIMARY';
  }
  if (norm === 'LOWER_SECONDARY' || norm === 'KS3') return 'LOWER_SECONDARY';
  if (
    norm === 'UPPER_SECONDARY' ||
    norm === 'IGCSE' ||
    norm === 'O_LEVEL' ||
    norm === 'O LEVEL' ||
    norm === 'KS4'
  ) {
    return 'UPPER_SECONDARY';
  }
  return 'ADVANCED';
}

export function resolveKeyStageFromStage(stage?: string | null): string | undefined {
  const norm = String(stage || '').trim().toUpperCase();
  return STAGE_TO_KEY_STAGE[norm];
}

// --- Shared Teacher Discipline Suitability Engine ---

export interface SubjectDisciplineInfo {
  id: string;
  name: string;
  code?: string | null;
  key_stage?: string | null;
  keyStage?: string | null;
  pathway?: string | null;
}

export interface TeacherSpecializationInfo {
  id: string;
  name: string;
  email: string;
  specialization_subject_id?: string | null;
  spec_name?: string | null;
  spec_code?: string | null;
  spec_pathway?: string | null;
}

export interface SuitabilityResult {
  isSuitable: boolean;
  isExactMatch: boolean;
  discipline: string;
  reason?: string;
}

export function getSubjectDiscipline(subjectName: string, pathway?: string | null): string {
  const s = `${subjectName} ${pathway || ''}`.toLowerCase();

  if (
    s.includes('comput') ||
    s.includes('robot') ||
    s.includes('technology') ||
    s.includes('ai') ||
    s.includes('software')
  ) {
    return 'Computing & Technology';
  }
  if (
    s.includes('math') ||
    s.includes('algebra') ||
    s.includes('calculus') ||
    s.includes('mechanics') ||
    s.includes('statistic')
  ) {
    return 'Mathematics';
  }
  if (s.includes('physic') || s.includes('chemist')) {
    return 'Physical Sciences';
  }
  if (s.includes('biolog') || s.includes('medical') || s.includes('life science')) {
    return 'Biological & Medical Sciences';
  }
  if (s.includes('science')) {
    return 'General Science';
  }
  if (
    s.includes('english') ||
    s.includes('language') ||
    s.includes('literature') ||
    s.includes('french') ||
    s.includes('spanish') ||
    s.includes('sinhala') ||
    s.includes('tamil')
  ) {
    return 'Languages & Literature';
  }
  if (
    s.includes('business') ||
    s.includes('econom') ||
    s.includes('account') ||
    s.includes('commerce')
  ) {
    return 'Business & Commerce';
  }
  if (
    s.includes('global') ||
    s.includes('history') ||
    s.includes('geography') ||
    s.includes('sociology') ||
    s.includes('humanities')
  ) {
    return 'Humanities & Social Sciences';
  }

  return 'General Academic';
}

export function areDisciplinesCompatible(discA: string, discB: string): boolean {
  if (discA === discB) return true;
  if (
    (discA === 'General Science' &&
      (discB === 'Physical Sciences' || discB === 'Biological & Medical Sciences')) ||
    (discB === 'General Science' &&
      (discA === 'Physical Sciences' || discA === 'Biological & Medical Sciences'))
  ) {
    return true;
  }
  if (
    (discA === 'Computing & Technology' && discB === 'Mathematics') ||
    (discB === 'Computing & Technology' && discA === 'Mathematics')
  ) {
    return true;
  }
  return false;
}

export function checkTeacherSuitability(
  teacher: TeacherSpecializationInfo,
  targetSubject: SubjectDisciplineInfo
): SuitabilityResult {
  if (!teacher.specialization_subject_id || !teacher.spec_name) {
    return {
      isSuitable: true,
      isExactMatch: false,
      discipline: 'General Faculty',
    };
  }

  if (teacher.specialization_subject_id === targetSubject.id) {
    return {
      isSuitable: true,
      isExactMatch: true,
      discipline: getSubjectDiscipline(targetSubject.name, targetSubject.pathway),
    };
  }

  const specDiscipline = getSubjectDiscipline(teacher.spec_name, teacher.spec_pathway);
  const targetDiscipline = getSubjectDiscipline(targetSubject.name, targetSubject.pathway);

  if (areDisciplinesCompatible(specDiscipline, targetDiscipline)) {
    return {
      isSuitable: true,
      isExactMatch: false,
      discipline: targetDiscipline,
    };
  }

  return {
    isSuitable: false,
    isExactMatch: false,
    discipline: targetDiscipline,
    reason: `Teacher ${teacher.name} specializes in "${teacher.spec_name}" (${specDiscipline}) and cannot be assigned to "${targetSubject.name}" (${targetDiscipline}).`,
  };
}

// --- Canonical Attendance Summary Engine (SD-02) ---

export const ATTENDANCE_STATUSES = ['PRESENT', 'ABSENT', 'EXCUSED', 'LATE'] as const;
export type AttendanceStatusValue = (typeof ATTENDANCE_STATUSES)[number];

export interface AttendanceSummaryInput {
  presentDays: number;
  absentDays: number;
  excusedDays: number;
  lateDays?: number;
}

export interface AttendanceSummaryOutput {
  presentDays: number;
  absentDays: number;
  excusedDays: number;
  lateDays: number;
  effectivePresentDays: number;
  eligibleDays: number;
  totalRecordedDays: number;
  percentage: number | null;
  displayRate: string;
  eligibilityStatus: 'ELIGIBLE' | 'AT_RISK' | 'NO_DATA';
  isEligible: boolean;
  cutoffRequired: number;
  daysAboveOrBelowCutoff: number;
}

export function computeAttendanceSummary(input: AttendanceSummaryInput): AttendanceSummaryOutput {
  const presentDays = Math.max(0, Number(input.presentDays) || 0);
  const absentDays = Math.max(0, Number(input.absentDays) || 0);
  const excusedDays = Math.max(0, Number(input.excusedDays) || 0);
  const lateDays = Math.max(0, Number(input.lateDays) || 0);

  // LATE counts as present while flagged separately; EXCUSED is excluded from eligible denominator.
  const effectivePresentDays = presentDays + lateDays;
  const eligibleDays = presentDays + absentDays + lateDays;
  const totalRecordedDays = eligibleDays + excusedDays;

  if (eligibleDays === 0) {
    return {
      presentDays,
      absentDays,
      excusedDays,
      lateDays,
      effectivePresentDays,
      eligibleDays,
      totalRecordedDays,
      percentage: null,
      displayRate: 'No Data',
      eligibilityStatus: 'NO_DATA',
      isEligible: true,
      cutoffRequired: 0,
      daysAboveOrBelowCutoff: 0,
    };
  }

  const percentage = Math.round((effectivePresentDays / eligibleDays) * 1000) / 10;
  const isEligible = percentage >= 80.0;
  const cutoffRequired = Math.ceil(eligibleDays * 0.8);

  return {
    presentDays,
    absentDays,
    excusedDays,
    lateDays,
    effectivePresentDays,
    eligibleDays,
    totalRecordedDays,
    percentage,
    displayRate: `${percentage}%`,
    eligibilityStatus: isEligible ? 'ELIGIBLE' : 'AT_RISK',
    isEligible,
    cutoffRequired,
    daysAboveOrBelowCutoff: effectivePresentDays - cutoffRequired,
  };
}

// --- Internal Academy Grading Engine (Separated from CAIE Series Thresholds & Topic Analytics) ---

export interface InternalGradeBoundary {
  gradeLabel: string;
  minPercentage: number;
  gradePoints: number;
  isPassing: boolean;
  descriptor?: string;
}

export const DEFAULT_INTERNAL_EXAM_BOUNDARIES: InternalGradeBoundary[] = [
  { gradeLabel: 'A', minPercentage: 75, gradePoints: 4.0, isPassing: true, descriptor: 'Distinction' },
  { gradeLabel: 'B', minPercentage: 65, gradePoints: 3.0, isPassing: true, descriptor: 'Merit' },
  { gradeLabel: 'C', minPercentage: 55, gradePoints: 2.0, isPassing: true, descriptor: 'Credit Pass' },
  { gradeLabel: 'S', minPercentage: 40, gradePoints: 1.0, isPassing: true, descriptor: 'Ordinary Pass' },
  { gradeLabel: 'F', minPercentage: 0, gradePoints: 0.0, isPassing: false, descriptor: 'Needs Improvement' },
];

export const DEFAULT_INTERNAL_REPORT_BOUNDARIES: InternalGradeBoundary[] = [
  { gradeLabel: 'A*', minPercentage: 90, gradePoints: 4.0, isPassing: true, descriptor: 'Outstanding Mastery' },
  { gradeLabel: 'A', minPercentage: 80, gradePoints: 4.0, isPassing: true, descriptor: 'Excellent Standing' },
  { gradeLabel: 'B', minPercentage: 70, gradePoints: 3.0, isPassing: true, descriptor: 'Very Good Competence' },
  { gradeLabel: 'C', minPercentage: 60, gradePoints: 2.0, isPassing: true, descriptor: 'Satisfactory Pass' },
  { gradeLabel: 'D', minPercentage: 50, gradePoints: 1.5, isPassing: true, descriptor: 'Standard Pass' },
  { gradeLabel: 'E', minPercentage: 40, gradePoints: 1.0, isPassing: true, descriptor: 'Minimum Pass' },
  { gradeLabel: 'F', minPercentage: 30, gradePoints: 0.5, isPassing: false, descriptor: 'Below Pass Standard' },
  { gradeLabel: 'G', minPercentage: 20, gradePoints: 0.2, isPassing: false, descriptor: 'Foundational Support Required' },
  { gradeLabel: 'U', minPercentage: 0, gradePoints: 0.0, isPassing: false, descriptor: 'Ungraded (< 20%)' },
];

export function evaluateInternalGrade(
  percentage: number | null | undefined,
  boundaries: InternalGradeBoundary[] = DEFAULT_INTERNAL_EXAM_BOUNDARIES
): { grade: string; gradePoints: number; isPassing: boolean; descriptor: string } {
  if (percentage === null || percentage === undefined || Number.isNaN(Number(percentage))) {
    return { grade: 'PENDING', gradePoints: 0, isPassing: false, descriptor: 'Pending Assessment' };
  }

  const pct = Math.min(100, Math.max(0, Number(percentage)));
  const sorted = [...boundaries].sort((a, b) => b.minPercentage - a.minPercentage);
  for (const b of sorted) {
    if (pct >= b.minPercentage) {
      return {
        grade: b.gradeLabel,
        gradePoints: b.gradePoints,
        isPassing: b.isPassing,
        descriptor: b.descriptor || b.gradeLabel,
      };
    }
  }
  const fallback = sorted[sorted.length - 1];
  return {
    grade: fallback?.gradeLabel || 'U',
    gradePoints: fallback?.gradePoints ?? 0,
    isPassing: fallback?.isPassing ?? false,
    descriptor: fallback?.descriptor || 'Ungraded',
  };
}

export interface TermCompositeEvaluation {
  courseworkMark: number | null;
  examMark: number | null;
  compositeTotal: number | null;
  mode: 'COMBINED' | 'EXAM_ONLY' | 'PROVISIONAL_COURSEWORK' | 'PENDING';
  grade: string;
  gradePoints: number;
  isPassing: boolean;
  remarks: string;
}

export function evaluateTermSubjectComposite(params: {
  courseworkMark: number | null;
  examMark: number | null;
  examWeight?: number;
  courseworkWeight?: number;
  boundaries?: InternalGradeBoundary[];
}): TermCompositeEvaluation {
  const examW = params.examWeight ?? 0.6;
  const cwW = params.courseworkWeight ?? 0.4;
  const hasCw = params.courseworkMark !== null && params.courseworkMark !== undefined;
  const hasExam = params.examMark !== null && params.examMark !== undefined;

  const boundaries = params.boundaries?.length
    ? params.boundaries
    : DEFAULT_INTERNAL_REPORT_BOUNDARIES;

  if (!hasCw && !hasExam) {
    return {
      courseworkMark: null,
      examMark: null,
      compositeTotal: null,
      mode: 'PENDING',
      grade: 'PENDING',
      gradePoints: 0,
      isPassing: false,
      remarks: 'No graded coursework or term examination marks recorded yet.',
    };
  }

  let composite: number;
  let mode: TermCompositeEvaluation['mode'];
  if (hasExam && hasCw) {
    composite = Math.round(Number(params.examMark) * examW + Number(params.courseworkMark) * cwW);
    mode = 'COMBINED';
  } else if (hasExam) {
    composite = Math.round(Number(params.examMark));
    mode = 'EXAM_ONLY';
  } else {
    composite = Math.round(Number(params.courseworkMark));
    mode = 'PROVISIONAL_COURSEWORK';
  }

  const graded = evaluateInternalGrade(composite, boundaries);
  const remarks =
    mode === 'PROVISIONAL_COURSEWORK'
      ? `Provisional coursework standing (${graded.descriptor}); physical term exam mark pending.`
      : graded.descriptor;

  return {
    courseworkMark: hasCw ? Math.round(Number(params.courseworkMark)) : null,
    examMark: hasExam ? Math.round(Number(params.examMark)) : null,
    compositeTotal: composite,
    mode,
    grade: graded.grade,
    gradePoints: graded.gradePoints,
    isPassing: graded.isPassing,
    remarks,
  };
}

// --- Official Cambridge International Qualification Engine (3C) ---

export interface CheckpointBandResult {
  scaledScore: number;
  band: 'Outstanding' | 'High' | 'Good' | 'Aspiring' | 'Basic' | 'Unclassified';
}

export function evaluateCheckpoint50Score(scoreOutOf50: number): CheckpointBandResult {
  const score = Math.min(50, Math.max(0, Math.round(Number(scoreOutOf50) || 0)));
  if (score >= 41) return { scaledScore: score, band: 'Outstanding' };
  if (score >= 31) return { scaledScore: score, band: 'High' };
  if (score >= 21) return { scaledScore: score, band: 'Good' };
  if (score >= 11) return { scaledScore: score, band: 'Aspiring' };
  if (score >= 1) return { scaledScore: score, band: 'Basic' };
  return { scaledScore: 0, band: 'Unclassified' };
}

export interface CambridgeComponentInput {
  componentId: string;
  componentCode: string;
  maxRawMark: number;
  weightFactor: number;
  rawMark: number | null;
  isAbsent?: boolean;
  isOptional?: boolean;
}

export interface SeriesThresholdRow {
  gradeLabel: string;
  minMark: number;
  pumMin?: number | null;
  pumMax?: number | null;
  sortOrder?: number;
}

export interface CambridgeEvaluationInput {
  qualificationType: QualificationType;
  scaleCode: CambridgeScaleCode;
  components: CambridgeComponentInput[];
  overallThresholds: SeriesThresholdRow[];
  asFallbackThresholds?: SeriesThresholdRow[];
  maxGradeCap?: string | null;
  pumEligible?: boolean;
  carryForwardSeriesDate?: string | Date | null;
  currentSeriesDate?: string | Date | null;
}

export interface CambridgeComponentComputed {
  componentId: string;
  componentCode: string;
  rawMark: number | null;
  weightedMark: number | null;
  isAbsent: boolean;
}

export interface CambridgeEvaluationResult {
  status:
    | 'GRADED'
    | 'UNGRADED'
    | 'ABSENT_OR_INCOMPLETE'
    | 'PENDING_COMPONENTS'
    | 'PENDING_THRESHOLDS';
  awardedGrade: string;
  totalWeightedMark: number | null;
  pumScore: number | null;
  isUngraded: boolean;
  fallbackAsAwarded: boolean;
  carryForwardValid: boolean;
  carryForwardWarning?: string;
  componentBreakdown: CambridgeComponentComputed[];
}

export const CAMBRIDGE_PUM_RANGES: Record<
  CambridgeScaleCode,
  Record<string, { min: number; max: number }>
> = {
  CAIE_IGCSE_AG: {
    'A*': { min: 90, max: 100 },
    A: { min: 80, max: 89 },
    B: { min: 70, max: 79 },
    C: { min: 60, max: 69 },
    D: { min: 50, max: 59 },
    E: { min: 40, max: 49 },
    F: { min: 30, max: 39 },
    G: { min: 20, max: 29 },
  },
  CAIE_IGCSE_9_1: {},
  CAIE_O_LEVEL_AE: {
    'A*': { min: 90, max: 100 },
    A: { min: 80, max: 89 },
    B: { min: 70, max: 79 },
    C: { min: 60, max: 69 },
    D: { min: 50, max: 59 },
    E: { min: 40, max: 49 },
  },
  CAIE_AS_AE: {
    a: { min: 80, max: 100 },
    b: { min: 70, max: 79 },
    c: { min: 60, max: 69 },
    d: { min: 50, max: 59 },
    e: { min: 40, max: 49 },
  },
  CAIE_A_LEVEL_AE: {
    'A*': { min: 90, max: 100 },
    A: { min: 80, max: 89 },
    B: { min: 70, max: 79 },
    C: { min: 60, max: 69 },
    D: { min: 50, max: 59 },
    E: { min: 40, max: 49 },
  },
  CAIE_CHECKPOINT_50: {},
};

const GRADE_RANK_ORDER: Record<string, number> = {
  'A*': 90,
  A: 80,
  B: 70,
  C: 60,
  D: 50,
  E: 40,
  F: 30,
  G: 20,
  a: 80,
  b: 70,
  c: 60,
  d: 50,
  e: 40,
  '9': 90,
  '8': 80,
  '7': 70,
  '6': 60,
  '5': 50,
  '4': 40,
  '3': 30,
  '2': 20,
  '1': 10,
  U: 0,
};

function computePumWithinBand(params: {
  totalWeightedMark: number;
  awardedThreshold: SeriesThresholdRow;
  nextHigherThreshold: SeriesThresholdRow | null;
  weightedMaxTotal: number;
  scaleCode: CambridgeScaleCode;
}): number | null {
  if (params.scaleCode === 'CAIE_IGCSE_9_1' || params.scaleCode === 'CAIE_CHECKPOINT_50') {
    return null;
  }
  const pumMap = CAMBRIDGE_PUM_RANGES[params.scaleCode];
  const explicitMin = params.awardedThreshold.pumMin ?? pumMap?.[params.awardedThreshold.gradeLabel]?.min;
  const explicitMax = params.awardedThreshold.pumMax ?? pumMap?.[params.awardedThreshold.gradeLabel]?.max;
  if (explicitMin === undefined || explicitMin === null || explicitMax === undefined || explicitMax === null) {
    return null;
  }

  const lowerMark = params.awardedThreshold.minMark;
  const upperMark = params.nextHigherThreshold
    ? params.nextHigherThreshold.minMark - 0.01
    : Math.max(lowerMark + 1, params.weightedMaxTotal);
  const span = Math.max(1, upperMark - lowerMark);
  const ratio = Math.min(1, Math.max(0, (params.totalWeightedMark - lowerMark) / span));
  return Math.min(explicitMax, Math.max(explicitMin, Math.round(explicitMin + ratio * (explicitMax - explicitMin))));
}

export function isCarryForwardWithinWindow(
  carryForwardDate?: string | Date | null,
  currentSeriesDate?: string | Date | null
): { valid: boolean; warning?: string } {
  if (!carryForwardDate || !currentSeriesDate) return { valid: true };
  const cf = new Date(carryForwardDate);
  const cur = new Date(currentSeriesDate);
  if (Number.isNaN(cf.getTime()) || Number.isNaN(cur.getTime())) return { valid: true };
  const monthsDiff =
    (cur.getUTCFullYear() - cf.getUTCFullYear()) * 12 + (cur.getUTCMonth() - cf.getUTCMonth());
  if (monthsDiff < 0) {
    return {
      valid: false,
      warning: 'Carry-forward series date cannot be later than current examination series.',
    };
  }
  if (monthsDiff > 13) {
    return {
      valid: false,
      warning: `Carried-forward AS result is ${monthsDiff} months old (Cambridge maximum window is 13 months).`,
    };
  }
  return { valid: true };
}

export function evaluateCambridgeQualificationResult(
  input: CambridgeEvaluationInput
): CambridgeEvaluationResult {
  const cfCheck = isCarryForwardWithinWindow(input.carryForwardSeriesDate, input.currentSeriesDate);

  const componentBreakdown: CambridgeComponentComputed[] = [];
  let missingCompulsory = false;
  let anyCompulsoryAbsent = false;
  let totalWeightedMark = 0;
  let weightedMaxTotal = 0;

  for (const comp of input.components) {
    weightedMaxTotal += Number(comp.maxRawMark || 0) * Number(comp.weightFactor || 1);
    if (comp.isAbsent) {
      if (!comp.isOptional) anyCompulsoryAbsent = true;
      componentBreakdown.push({
        componentId: comp.componentId,
        componentCode: comp.componentCode,
        rawMark: null,
        weightedMark: null,
        isAbsent: true,
      });
      continue;
    }

    if (comp.rawMark === null || comp.rawMark === undefined || Number.isNaN(Number(comp.rawMark))) {
      if (!comp.isOptional) missingCompulsory = true;
      componentBreakdown.push({
        componentId: comp.componentId,
        componentCode: comp.componentCode,
        rawMark: null,
        weightedMark: null,
        isAbsent: false,
      });
      continue;
    }

    const raw = Number(comp.rawMark);
    const weighted = Math.round(raw * Number(comp.weightFactor || 1) * 100) / 100;
    totalWeightedMark += weighted;
    componentBreakdown.push({
      componentId: comp.componentId,
      componentCode: comp.componentCode,
      rawMark: raw,
      weightedMark: weighted,
      isAbsent: false,
    });
  }

  totalWeightedMark = Math.round(totalWeightedMark * 100) / 100;

  if (anyCompulsoryAbsent) {
    return {
      status: 'ABSENT_OR_INCOMPLETE',
      awardedGrade: 'U',
      totalWeightedMark: null,
      pumScore: null,
      isUngraded: true,
      fallbackAsAwarded: false,
      carryForwardValid: cfCheck.valid,
      carryForwardWarning: cfCheck.warning,
      componentBreakdown,
    };
  }

  if (missingCompulsory || input.components.length === 0) {
    return {
      status: 'PENDING_COMPONENTS',
      awardedGrade: 'PENDING',
      totalWeightedMark: null,
      pumScore: null,
      isUngraded: false,
      fallbackAsAwarded: false,
      carryForwardValid: cfCheck.valid,
      carryForwardWarning: cfCheck.warning,
      componentBreakdown,
    };
  }

  if (input.scaleCode === 'CAIE_CHECKPOINT_50') {
    const checkpoint = evaluateCheckpoint50Score(totalWeightedMark);
    return {
      status: checkpoint.band === 'Unclassified' ? 'UNGRADED' : 'GRADED',
      awardedGrade: `${checkpoint.band} (${checkpoint.scaledScore}/50)`,
      totalWeightedMark: checkpoint.scaledScore,
      pumScore: null,
      isUngraded: checkpoint.band === 'Unclassified',
      fallbackAsAwarded: false,
      carryForwardValid: cfCheck.valid,
      carryForwardWarning: cfCheck.warning,
      componentBreakdown,
    };
  }

  const thresholds = [...(input.overallThresholds || [])]
    .filter((t) => t.gradeLabel !== 'U')
    .sort((a, b) => b.minMark - a.minMark);

  if (thresholds.length === 0) {
    return {
      status: 'PENDING_THRESHOLDS',
      awardedGrade: 'PENDING',
      totalWeightedMark,
      pumScore: null,
      isUngraded: false,
      fallbackAsAwarded: false,
      carryForwardValid: cfCheck.valid,
      carryForwardWarning: cfCheck.warning,
      componentBreakdown,
    };
  }

  let matchedIdx = thresholds.findIndex((t) => totalWeightedMark >= t.minMark);

  // Enforce optional Core Tier cap (e.g., IGCSE Core capped at Grade 'C' or Grade '5')
  if (matchedIdx >= 0 && input.maxGradeCap && GRADE_RANK_ORDER[input.maxGradeCap] !== undefined) {
    const capRank = GRADE_RANK_ORDER[input.maxGradeCap];
    while (
      matchedIdx >= 0 &&
      matchedIdx < thresholds.length &&
      (GRADE_RANK_ORDER[thresholds[matchedIdx].gradeLabel] ?? 0) > capRank
    ) {
      matchedIdx += 1;
    }
    if (matchedIdx >= thresholds.length) matchedIdx = -1;
  }

  if (matchedIdx < 0) {
    // Check A Level -> AS Level fallback (official CAIE rule for failing A Level Grade E)
    if (
      input.qualificationType === 'A_LEVEL' &&
      Array.isArray(input.asFallbackThresholds) &&
      input.asFallbackThresholds.length > 0
    ) {
      const asThresholds = [...input.asFallbackThresholds]
        .filter((t) => t.gradeLabel !== 'U')
        .sort((a, b) => b.minMark - a.minMark);
      const asIdx = asThresholds.findIndex((t) => totalWeightedMark >= t.minMark);
      if (asIdx >= 0) {
        const asThresh = asThresholds[asIdx];
        const nextAs = asIdx > 0 ? asThresholds[asIdx - 1] : null;
        return {
          status: 'GRADED',
          awardedGrade: asThresh.gradeLabel,
          totalWeightedMark,
          pumScore:
            input.pumEligible === false
              ? null
              : computePumWithinBand({
                  totalWeightedMark,
                  awardedThreshold: asThresh,
                  nextHigherThreshold: nextAs,
                  weightedMaxTotal,
                  scaleCode: 'CAIE_AS_AE',
                }),
          isUngraded: false,
          fallbackAsAwarded: true,
          carryForwardValid: cfCheck.valid,
          carryForwardWarning: cfCheck.warning,
          componentBreakdown,
        };
      }
    }

    return {
      status: 'UNGRADED',
      awardedGrade: 'U',
      totalWeightedMark,
      pumScore: null,
      isUngraded: true,
      fallbackAsAwarded: false,
      carryForwardValid: cfCheck.valid,
      carryForwardWarning: cfCheck.warning,
      componentBreakdown,
    };
  }

  const awardedThreshold = thresholds[matchedIdx];
  const nextHigherThreshold = matchedIdx > 0 ? thresholds[matchedIdx - 1] : null;
  const pumScore =
    input.pumEligible === false
      ? null
      : computePumWithinBand({
          totalWeightedMark,
          awardedThreshold,
          nextHigherThreshold,
          weightedMaxTotal,
          scaleCode: input.scaleCode,
        });

  return {
    status: 'GRADED',
    awardedGrade: awardedThreshold.gradeLabel,
    totalWeightedMark,
    pumScore,
    isUngraded: false,
    fallbackAsAwarded: false,
    carryForwardValid: cfCheck.valid,
    carryForwardWarning: cfCheck.warning,
    componentBreakdown,
  };
}
