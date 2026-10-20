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
  customName: string; // e.g. "Grade 10", "A/L Section"
}

export interface AcademicGroup {
  id: string;
  academicLevelId: string;
  customName: string; // e.g. "10-A", "Bio-2026"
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
  status: 'PRESENT' | 'ABSENT' | 'LATE';
  source: 'RFID' | 'MANUAL';
  readerId?: string;
  tapTime?: string;
}

export interface AttendanceSummary {
  studentId: string;
  presentDays: number;
  absentDays: number;
  lateDays?: number;
  totalDays: number;
  percentage: number;
}

export interface TermAcademicReport {
  id: string;
  academicYearId: string;
  academicTermId: string;
  studentId: string;
  instituteSettings: InstituteSettings;
  student: User;
  academicGroup: AcademicGroup;
  subjects: {
    subjectName: string;
    physicalExamMark?: number;
    assignmentAverageMark?: number;
  }[];
  attendance: AttendanceSummary;
  generatedAt: string;
}

export interface NotificationItem {
  id: string;
  userId: string;
  title: string;
  message: string;
  type: 'ASSIGNMENT' | 'RESULT' | 'ATTENDANCE' | 'REPORT' | 'ANNOUNCEMENT';
  isRead: boolean;
  linkUrl?: string;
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

export interface RFIDTapPayload {
  cardUid: string;
  readerId?: string;
  timestamp?: string;
}

export interface RFIDTapResult {
  studentId: string;
  studentName: string;
  date: string;
  time: string;
  status: 'PRESENT' | 'ABSENT' | 'LATE';
  source: 'RFID';
  alreadyMarked: boolean;
}

export interface AIPracticeQuestion {
  id: string;
  question: string;
  options: string[];
  correctIndex: number;
  explanation: string;
}

export interface AIChatRequest {
  message: string;
  subjectId?: string;
  sessionId?: string;
  language?: 'en' | 'si' | 'singlish' | 'auto';
}

export interface AIChatResponse {
  reply: string;
  detectedLanguage: 'en' | 'si' | 'singlish';
  materialsReferenced?: string[];
  practiceQuestions?: AIPracticeQuestion[];
  isLockedOut?: boolean;
  lockoutReason?: string;
}

export interface ParentChildOverview {
  student: User;
  academicGroupName?: string;
  attendance: AttendanceSummary;
  recentAttendanceLogs: AttendanceRecord[];
  topicPerformance: TopicPerformanceResult[];
  physicalExamMarks: PhysicalExamMark[];
  termReports: TermAcademicReport[];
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
