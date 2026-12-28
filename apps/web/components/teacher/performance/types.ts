export interface StrugglingStudent {
  id: string;
  name: string;
  studentId: string;
  email: string;
  score: number;
  status: string;
  lastAssessment: string;
  completedTasks: number;
}

export interface TopicPerformance {
  id: string;
  name: string;
  masteryPercentage: number;
  diagnosticTier: string;
  tierColor: 'red' | 'amber' | 'green';
  studentsBelow50Count: number;
  supportNote: string;
  totalStudentsAssessed: number;
  assessmentsCount: number;
  hasSubmissions?: boolean;
  strugglingStudents?: StrugglingStudent[];
}

export interface PerformanceKPIs {
  topicsAnalysed: number;
  averageMastery: number;
  weakTopicsCount: number;
  studentsNeedingSupportCount: number;
}

export interface FilterOption {
  id: string;
  name?: string;
  label?: string;
  code?: string;
}

export interface TeacherPerformanceResponse {
  kpis?: PerformanceKPIs;
  topics?: TopicPerformance[];
  filterOptions?: {
    academicGroups?: FilterOption[];
    subjects?: FilterOption[];
  };
  selectedFilters?: {
    subjectId?: string;
    academicGroupId?: string;
  };
}

export function buildTopicsDiagnosticCsv(topics: TopicPerformance[]): string {
  const headers = [
    'Syllabus Topic',
    'Topic Mastery (%)',
    'Diagnostic Status',
    'Students Below 50%',
    'Diagnostic Note',
    'Total Assessed Students',
    'Assessments Count',
  ];

  const rows = topics.map((t) => [
    `"${t.name.replace(/"/g, '""')}"`,
    t.masteryPercentage,
    `"${t.diagnosticTier}"`,
    t.studentsBelow50Count,
    `"${t.supportNote}"`,
    t.totalStudentsAssessed || 0,
    t.assessmentsCount || 0,
  ]);

  return '\uFEFF' + [headers.join(','), ...rows.map((r) => r.join(','))].join('\r\n');
}
