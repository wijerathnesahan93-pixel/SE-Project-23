export interface GradedSubmissionRow {
  subject_id: string;
  academic_term_id?: string | null;
  final_percentage?: number | string | null;
  created_at?: string | null;
}

export interface PhysicalExamScoreRow {
  subject_id: string;
  academic_term_id?: string | null;
  awarded_mark?: number | string | null;
  max_mark?: number | string | null;
  exam_percentage?: number | string | null;
}

export interface EnrolledSubjectSummaryRow {
  id: string;
  name: string;
  code: string;
  cover_image_url?: string | null;
  teacher_name?: string | null;
  topics_count: string;
  description?: string | null;
  teacher_email?: string | null;
}

export interface UpcomingAssignmentRow {
  id: string;
  title: string;
  assignment_type: string;
  subject_name: string;
  topic_name?: string | null;
  deadline: string;
  submission_id?: string | null;
  max_mark?: string | null;
}

export interface TopicPerformanceRow {
  topic_id: string;
  topic_name: string;
  subject_name: string;
  avg_percentage?: number;
  percentage?: number;
  assessments_count?: number;
}

export interface TermMetaRow {
  id: string;
  name: string;
  cycle_code?: string | null;
  start_date: string;
  end_date: string;
  is_current_session?: boolean;
  status?: string | null;
}

export interface ReleasedCambridgeResultRow {
  id: string;
  series_id: string;
  series_name: string;
  series_code: string;
  option_id: string;
  option_code: string;
  option_title: string;
  qualification_type: string;
  tier?: string | null;
  max_grade_cap?: string | null;
  subject_id: string;
  subject_name: string;
  syllabus_code: string;
  awarded_grade: string;
  total_weighted_mark: number | string | null;
  pum_score: number | string | null;
  is_ungraded?: boolean;
  fallback_as_awarded?: boolean;
  status?: string;
  released_at?: string | null;
  result_snapshot_json?: unknown;
}

export interface ReportSubjectBreakdownItem {
  id?: string;
  name?: string;
  code?: string;
  teacherName?: string;
  credits?: number;
  courseworkMark?: number | null;
  examMark?: number | null;
  examPending?: boolean;
  compositeTotal?: number | null;
  mark?: number | null;
  grade?: string;
  gradePoints?: number;
  remarks?: string;
}

export interface TermProgressionScore {
  termId: string;
  termName: string;
  score: number;
  asgMark: number;
  examMark: number;
}

export interface SubjectProgressionSummary {
  id: string;
  name: string;
  shortName: string;
  term1Score: number;
  term2Score: number;
  growth: number;
  examMark: number;
  assignmentMark: number;
  activeTermScore: number;
  termScores: TermProgressionScore[];
}

export const SUBJECT_COLORS = ['#7655C9', '#00B894', '#0984E3', '#E17055', '#7655C9', '#FD79A8'];

export function mapReleasedCambridgeResults(
  rows: ReleasedCambridgeResultRow[],
  options?: { includeSnapshot?: boolean }
) {
  const includeSnapshot = options?.includeSnapshot ?? false;
  return rows.map((r) => ({
    id: r.id,
    seriesId: r.series_id,
    seriesName: r.series_name,
    seriesCode: r.series_code,
    optionId: r.option_id,
    optionCode: r.option_code,
    optionTitle: r.option_title,
    qualificationType: r.qualification_type,
    tier: r.tier,
    maxGradeCap: r.max_grade_cap,
    subjectId: r.subject_id,
    subjectName: r.subject_name,
    syllabusCode: r.syllabus_code,
    awardedGrade: r.awarded_grade,
    totalWeightedMark: r.total_weighted_mark !== null ? Number(r.total_weighted_mark) : null,
    pumScore: r.pum_score !== null ? Number(r.pum_score) : null,
    isUngraded: Boolean(r.is_ungraded),
    fallbackAsAwarded: Boolean(r.fallback_as_awarded),
    ...(includeSnapshot
      ? {
          status: r.status,
          releasedAt: r.released_at,
          snapshot: r.result_snapshot_json || null,
        }
      : {
          releasedAt: r.released_at,
        }),
  }));
}

export function getAttendanceEligibilityLabel(
  eligibilityStatus: string,
  isEligible: boolean,
  spaced = false
): string {
  if (eligibilityStatus === 'NO_DATA') return 'No Attendance Data Yet';
  if (isEligible) return spaced ? 'CAIE Qualified (>= 80%)' : 'CAIE Qualified (>=80%)';
  return 'Attendance Advisory Required';
}
