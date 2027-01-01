import { UserRole, AssignmentType, MCQOptionKey, TopicPerformanceCategory } from './constants';

export interface User {
  id: string;
  email: string;
  firstName: string;
  lastName: string;
  role: UserRole;
  isActive: boolean;
  createdAt: string;
  updatedAt?: string;
}

export interface AuthSession {
  token: string;
  user: User;
}

export interface ParentStudentLink {
  id: string;
  parentId: string;
  studentId: string;
  student?: User;
}

export interface InstituteSettings {
  id: string;
  name: string;
  logoUrl?: string;
  address?: string;
  telephone?: string;
  email?: string;
  updatedAt?: string;
}

export interface AcademicYear {
  id: string;
  yearName: string;
  isActive: boolean;
}

export interface AcademicTerm {
  id: string;
  academicYearId: string;
  name: string;
  startDate: string;
  endDate: string;
}

export interface AcademicLevel {
  id: string;
  customName: string; // e.g. "IGCSE Foundation Cohort", "AS & A Level Cohort"
  categoryId?: string | null;
}

export interface AcademicGroup {
  id: string;
  academicYearId?: string;
  academicLevelId: string;
  customName: string; // e.g. "Cambridge IGCSE Alpha", "AL STEM 2026"
  level?: AcademicLevel;
}

export interface Subject {
  id: string;
  code: string;
  name: string;
  description?: string;
}

export interface SubjectEnrollment {
  id: string;
  studentId: string;
  subjectId: string;
  subject?: Subject;
}

export interface TeacherAssignment {
  id: string;
  teacherId: string;
  subjectId: string;
  academicGroupId: string;
  academicYearId?: string;
  academicTermId?: string | null;
  classSubjectId?: string | null;
  subject?: Subject;
  group?: AcademicGroup;
}

export interface Topic {
  id: string;
  subjectId: string;
  name: string;
}

export interface Subtopic {
  id: string;
  topicId: string;
  name: string;
}

export interface LearningMaterialFile {
  id: string;
  subtopicId: string;
  title: string;
  fileName: string;
  fileUrl: string;
  fileSizeBytes: number;
  mimeType: string;
  uploadedBy: string;
  createdAt: string;
}

export interface MCQQuestion {
  id: string;
  assignmentId: string;
  topicId: string;
  questionText: string;
  optionA: string;
  optionB: string;
  optionC: string;
  optionD: string;
  correctOption?: MCQOptionKey; // Hidden from students before submission
}

export interface Assignment {
  id: string;
  subjectId: string;
  academicGroupId: string;
  academicTermId?: string;
  topicId: string;
  title: string;
  instructions: string;
  type: AssignmentType;
  deadline: string;
  maxMarks: number;
  isPublished: boolean;
  createdBy: string;
  subjectName?: string;
  topicName?: string;
  questions?: MCQQuestion[];
}

export interface AssignmentSubmission {
  id: string;
  assignmentId: string;
  studentId: string;
  submittedAt: string;
  fileUrl?: string; // For Essay/File submissions
  score?: number;
  percentage?: number;
  feedback?: string;
  isGraded: boolean;
  gradedBy?: string;
  gradedAt?: string;
  studentName?: string;
}

export interface MCQStudentAnswer {
  questionId: string;
  selectedOption: MCQOptionKey;
  isCorrect?: boolean;
}

export interface TopicPerformanceResult {
  topicId: string;
  topicName: string;
  subjectId: string;
  subjectName: string;
  averagePercentage: number;
  category: TopicPerformanceCategory;
  totalAssessmentsEvaluated: number;
}

export interface PhysicalExamMark {
  id: string;
  academicYearId: string;
  academicTermId: string;
  academicGroupId: string;
  subjectId: string;
  studentId: string;
  marksObtained: number;
  maxMarks: number;
  studentName?: string;
  subjectName?: string;
}

export interface AttendanceRecord {
  id: string;
  studentId: string;
  date: string;
  status: 'PRESENT' | 'ABSENT' | 'EXCUSED' | 'LATE';
  /** Legacy values ('RFID', 'TAP_SIMULATOR') kept only for historical record compatibility (US-075). */
  source: 'QR_WEBCAM' | 'DIGITAL_QR' | 'MANUAL' | 'SYSTEM' | 'RFID' | 'TAP_SIMULATOR';
}

export interface AttendanceSummary {
  studentId: string;
  presentDays: number;
  lateDays?: number;
  absentDays: number;
  excusedDays?: number;
  totalDays: number;
  percentage: number | null;
}

export interface TermAcademicReport {
  id: string;
  academicYearId: string;
  academicTermId: string;
  studentId: string;
  status?: 'GENERATED' | 'RELEASED';
  instituteSettings: InstituteSettings;
  student: User;
  academicGroup: AcademicGroup;
  subjects: {
    subjectName: string;
    physicalExamMark?: number | null;
    assignmentAverageMark?: number | null;
    compositeTotal?: number | null;
    grade?: string;
  }[];
  overallAverage?: number | null;
  overallGrade?: string;
  standing?: string;
  attendance: AttendanceSummary;
  generatedAt: string;
  releasedAt?: string | null;
}

export interface NotificationItem {
  id: string;
  userId: string;
  title: string;
  message: string;
  type: 'ASSIGNMENT' | 'RESULT' | 'ATTENDANCE' | 'REPORT' | 'ANNOUNCEMENT';
  isRead: boolean;
  createdAt: string;
}

export interface AIAssistantMessage {
  id: string;
  studentId: string;
  sender: 'student' | 'assistant';
  content: string;
  subjectId?: string;
  createdAt: string;
}

export interface ApiSuccessResponse<T = unknown> {
  success: true;
  data: T;
}

export interface ApiErrorResponse {
  success: false;
  error: {
    code: string;
    message: string;
    details?: unknown;
  };
}

export interface APIResponse<T = unknown> {
  success: boolean;
  data?: T;
  error?: {
    code: string;
    message: string;
    details?: unknown;
  };
}
