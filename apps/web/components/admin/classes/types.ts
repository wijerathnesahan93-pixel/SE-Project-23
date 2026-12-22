export type TermStatus = 'completed' | 'in-progress' | 'upcoming';
export type StudentEnrollmentStatus = 'enrolled' | 'inactive';

export type CambridgeStage =
  | 'EARLY_YEARS'
  | 'PRIMARY'
  | 'LOWER_SECONDARY'
  | 'UPPER_SECONDARY'
  | 'IGCSE'
  | 'O_LEVEL'
  | 'ADVANCED'
  | 'AS_LEVEL'
  | 'A_LEVEL';

export interface AcademicTermItem {
  id: string;
  termNumber?: number; // 1, 2, 3
  termName: string; // e.g. "Term 1 (First Term)"
  cycleCode: string; // e.g. "Cycle Code: 2026-T1" or "Currently in Session"
  dateRange: string; // e.g. "05 Jan 2026 - 10 Apr 2026"
  dateNote?: string; // e.g. "Term Opening to Vacation"
  status: TermStatus;
  isCurrentSession?: boolean;
}

export interface EnrolledStudent {
  id: string;
  userCode: string; // e.g. "LPF-ST-0284"
  firstName: string;
  lastName: string;
  email: string;
  rfidUid: string; // e.g. "8849-2041-A"
  status: StudentEnrollmentStatus;
  enrolledSubjectIds?: string[];
  initials?: string;
  avatarBg?: string; // e.g. 'purple', 'indigo', 'pink', 'blue'
}

export interface ClassSubjectItem {
  id: string;
  name: string;
  code: string;
  keyStage?: string;
  examBoard?: string;
  pathway?: string;
  assignmentId?: string;
  teacherId?: string | null;
  teacherName?: string | null;
  teacherEmail?: string | null;
  enrolledCount?: number;
}

export interface ClassCohort {
  id: string;
  classCode: string; // e.g. "LPF-CLS-01"
  name: string; // e.g. "Year 10-A (Cambridge IGCSE)"
  stream: string; // e.g. "STEM & Physical Sciences", "Cambridge ICE Curriculum", "General Foundation"
  levelName?: string; // e.g. "Cambridge Upper Secondary / IGCSE (Years 10–11)"
  cambridgeStage?: CambridgeStage;
  yearGroup?: string; // e.g. "Year 10", "Year 12"
  enrolledCount: number;
  termsSummary: string; // e.g. "Term 1, 2"
  badgeText: string; // e.g. "C1", "C2"
  badgeColor: 'purple' | 'amber' | 'blue' | 'indigo' | 'green';
  terms: AcademicTermItem[];
  students: EnrolledStudent[];
  subjects?: ClassSubjectItem[];
}

export interface CreateClassPayload {
  name: string;
  classCode: string;
  stream: string;
  levelName?: string;
  cambridgeStage?: CambridgeStage;
  yearGroup?: string;
  selectedSubjectIds?: string[];
}

export interface AddTermPayload {
  termName: string;
  cycleCode: string;
  startDate: string;
  endDate: string;
  dateNote?: string;
  status: TermStatus;
  isCurrentSession?: boolean;
}

export interface EnrolStudentPayload {
  firstName: string;
  lastName: string;
  email: string;
  userCode: string;
  rfidUid: string;
  subjectIds?: string[];
}
