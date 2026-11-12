export interface TeacherProfile {
  id: string;
  firstName: string;
  lastName: string;
  fullName: string;
  email: string;
  initials: string;
  roleTitle: string;
}

export interface TeacherAssignedGroup {
  id: string;
  name: string;
  studentCount: number;
}

export interface TeacherSubject {
  id: string;
  name: string;
  code: string;
  description: string;
  pathway: string;
  coverImageUrl?: string | null;
  assignedGroups: TeacherAssignedGroup[];
  totalStudents: number;
}

export interface LearningMaterialFile {
  id: string;
  fileName: string;
  fileUrl: string;
  fileSizeBytes: number;
  fileSizeFormatted: string;
  mimeType: string;
}

export interface LearningMaterial {
  id: string;
  title: string;
  description?: string;
  createdAt?: string;
  files: LearningMaterialFile[];
}

export interface Subtopic {
  id: string;
  name: string;
  materialsCount: number;
  materials: LearningMaterial[];
}

export interface TopicItem {
  id: string;
  name: string;
  subtopicsCount: number;
  filesCount: number;
  subtopics: Subtopic[];
}
