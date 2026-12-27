export interface GradingBoundary {
  gradeLabel: string;
  minPercentage: number | null;
  maxPercentage?: number | null;
  pumMin?: number | null;
  pumMax?: number | null;
  gradePoints: number;
  isPassing: boolean;
  descriptor?: string;
}

export interface GradingSchemeItem {
  id: string;
  code: string;
  name: string;
  scope: 'INTERNAL' | 'CAMBRIDGE';
  scaleType: string;
  version: number;
  description?: string;
  boundaries: GradingBoundary[];
}

export interface SyllabusComponentItem {
  id: string;
  componentCode: string;
  title: string;
  maxRawMark: number;
  weightFactor: number;
  weightedMaxMark: number;
  componentType: string;
  isOptional: boolean;
  isStagedAsComponent: boolean;
}

export interface SyllabusOptionItem {
  id: string;
  subjectId: string;
  subjectName: string;
  subjectCode: string;
  qualificationType: string;
  optionCode: string;
  title: string;
  assessmentRoute: string;
  gradingSchemeId: string;
  schemeCode: string;
  maxGradeCap?: string | null;
  pumEligible: boolean;
  components: SyllabusComponentItem[];
}

export interface ExamSeriesItem {
  id: string;
  academicYearId: string;
  academicYearName?: string | null;
  name: string;
  seriesCode: string;
  seriesDate: string;
  status: string;
  entriesCount: number;
}

export interface ThresholdRow {
  gradeLabel: string;
  minMark: number;
  pumMin?: number | null;
  pumMax?: number | null;
  thresholdVersion?: number;
}

export interface CandidateEntryRow {
  id: string;
  student_id: string;
  first_name: string;
  last_name: string;
  email: string;
  group_name?: string | null;
  entry_status: string;
  awarded_grade?: string | null;
  total_weighted_mark?: number | null;
  pum_score?: number | null;
  result_status?: string | null;
}
