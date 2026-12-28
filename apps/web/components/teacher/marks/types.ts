import type { InternalGradeBoundary } from '@lpf/shared';

export interface StudentMarkRow {
  studentId: string;
  studentDisplayId: string;
  studentName: string;
  email: string;
  physicalExamMark: number | null;
  maxMark?: number;
  mcqAssignmentScore: number | null;
  essayAssignmentScore: number | null;
  attendancePercentage: number | null;
  attendanceDisplayRate?: string;
  grade: string | null;
  isLocked?: boolean;
  isMarked: boolean;
}

export interface MetaOption {
  id: string;
  name: string;
  code?: string;
  academic_year_id?: string;
}

export interface MarksMetaResponse {
  years?: MetaOption[];
  terms?: MetaOption[];
  groups?: MetaOption[];
  subjects?: MetaOption[];
}

export interface PhysicalMarksResponse {
  students?: StudentMarkRow[];
  stats?: { total: number; marked: number; pending: number };
  gradingScheme?: {
    id: string | null;
    code: string;
    name: string;
    version: number;
    boundaries: InternalGradeBoundary[];
  };
}

export interface ExaminationOption {
  id: string;
  title: string;
  exam_type: string;
  max_mark: number | string;
}

export type ExamTypeValue =
  | 'MONTHLY_TEST'
  | 'MID_TERM'
  | 'END_TERM'
  | 'MOCK_EXAM'
  | 'PRACTICAL'
  | 'OTHER';

export function buildPhysicalMarksCsv(
  students: StudentMarkRow[],
  marksState: Record<string, string>,
  computeLiveGrade: (valStr: string) => string | null
): string {
  const headers = [
    'Student ID',
    'Student Name',
    'Email',
    'Physical Exam Mark (0-100)',
    'MCQ Assignment (%)',
    'Essay Assignment (%)',
    'Attendance (%)',
    'Grade',
  ];

  const rows = students.map((s) => [
    `"${s.studentDisplayId}"`,
    `"${s.studentName.replace(/"/g, '""')}"`,
    `"${s.email}"`,
    marksState[s.studentId] !== undefined && marksState[s.studentId] !== ''
      ? marksState[s.studentId]
      : s.physicalExamMark !== null
        ? s.physicalExamMark
        : '',
    s.mcqAssignmentScore !== null ? s.mcqAssignmentScore : '',
    s.essayAssignmentScore !== null ? s.essayAssignmentScore : '',
    s.attendancePercentage !== null ? s.attendancePercentage : '',
    `"${computeLiveGrade(marksState[s.studentId] || '') || s.grade || ''}"`,
  ]);

  return '\uFEFF' + [headers.join(','), ...rows.map((r) => r.join(','))].join('\r\n');
}
