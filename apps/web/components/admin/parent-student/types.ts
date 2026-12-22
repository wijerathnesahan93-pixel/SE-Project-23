export interface LinkedStudentInfo {
  linkId: string;
  studentId: string;
  studentCode?: string;
  studentName: string;
  studentEmail?: string;
  studentInitials: string;
  academicGroup?: string;
}

export interface ParentStudentRelationship {
  id: string; // Unique relationship grouping id (typically parentId or primary linkId)
  parentId: string;
  parentName: string;
  parentInitials: string;
  parentEmail: string;
  parentPhone?: string;
  avatarBgColor?: string;
  linkedStudents: LinkedStudentInfo[];
  academicGroupDisplay?: string;
  linkStatus: string; // e.g. "Verified Link", "2 Children OK", "Multiple Children OK", "Pending Verification"
  verified: boolean;
  createdAt?: string;
}

export interface CandidateUser {
  id: string;
  userCode?: string;
  firstName: string;
  lastName: string;
  email: string;
  role: 'PARENT' | 'STUDENT';
  phone?: string;
  academicGroup?: string;
}

export interface ParentStudentFilterState {
  searchQuery: string;
  academicGroup: string;
}
