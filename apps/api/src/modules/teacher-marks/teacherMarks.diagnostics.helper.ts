import { formatStudentCode, getDiagnosticTier, PERFORMANCE_THRESHOLDS } from '@lpf/shared';

export interface DiagnosticTopicDbRow {
  topic_id: string;
  topic_name: string;
  graded_submissions_count?: number | string | null;
  avg_mastery?: number | string | null;
  weak_students_count?: number | string | null;
  total_students?: number | string | null;
  assessments_count?: number | string | null;
}

export interface DiagnosticStudentDbRow {
  id: string;
  name: string;
  email: string;
  score?: number | string | null;
  last_assessment?: string | null;
  completed_tasks?: number | string | null;
}

export interface DiagnosticStudentPerformance {
  id: string;
  name: string;
  studentId: string;
  email: string;
  score: number;
  status: string;
  lastAssessment: string;
  completedTasks: number;
}

export interface DiagnosticTopicCard {
  id: string;
  name: string;
  masteryPercentage: number;
  diagnosticTier: string;
  tierColor: 'red' | 'amber' | 'green';
  studentsBelow50Count: number;
  supportNote: string;
  totalStudentsAssessed: number;
  assessmentsCount: number;
  hasSubmissions: boolean;
  strugglingStudents: DiagnosticStudentPerformance[];
  studentPerformances: DiagnosticStudentPerformance[];
}

function mapDiagnosticStudents(
  rows: DiagnosticStudentDbRow[],
  topicName: string,
  fixedStatus?: string
): DiagnosticStudentPerformance[] {
  return rows.map((s) => {
    const score = Number(s.score) || 0;
    return {
      id: s.id,
      name: s.name,
      studentId: formatStudentCode(s.id),
      email: s.email,
      score,
      status: fixedStatus || getDiagnosticTier(score).label,
      lastAssessment: s.last_assessment || `${topicName} Assessment`,
      completedTasks: Number(s.completed_tasks) || 1,
    };
  });
}

export function buildDiagnosticTopicCards(params: {
  topics: DiagnosticTopicDbRow[];
  strugglingByTopic: Map<string, unknown[]>;
  studentsByTopic: Map<string, unknown[]>;
}): DiagnosticTopicCard[] {
  return params.topics.map((row) => {
    const hasSubmissions = Number(row.graded_submissions_count) > 0;
    const mastery = hasSubmissions ? Number(row.avg_mastery) : 0;
    let tier = 'Pending Submissions';
    let tierColor: 'red' | 'amber' | 'green' = 'amber';
    let supportNote = 'No graded submissions yet';

    if (hasSubmissions) {
      const tierInfo = getDiagnosticTier(mastery);
      tier = tierInfo.label;
      if (tierInfo.color === 'red') {
        tierColor = 'red';
        supportNote = 'Needs revision';
      } else if (tierInfo.color === 'green') {
        tierColor = 'green';
        supportNote = 'Mastery demonstrated';
      } else {
        tierColor = 'amber';
        supportNote = mastery >= 65 ? 'Stable level' : 'Borderline pass';
      }
    }

    const rawStruggling = (params.strugglingByTopic.get(row.topic_id) || []) as DiagnosticStudentDbRow[];
    const rawAllStudents = (params.studentsByTopic.get(row.topic_id) || []) as DiagnosticStudentDbRow[];

    return {
      id: row.topic_id,
      name: row.topic_name,
      masteryPercentage: mastery,
      diagnosticTier: tier,
      tierColor,
      studentsBelow50Count: Number(row.weak_students_count) || 0,
      supportNote,
      totalStudentsAssessed: Number(row.total_students) || 0,
      assessmentsCount: Number(row.assessments_count) || 0,
      hasSubmissions,
      strugglingStudents: mapDiagnosticStudents(rawStruggling, row.topic_name, 'Weak (< 50%)'),
      studentPerformances: mapDiagnosticStudents(rawAllStudents, row.topic_name),
    };
  });
}

export function filterDiagnosticTopics(
  topics: DiagnosticTopicCard[],
  filters: { search?: string; diagnosticStatus?: string }
): DiagnosticTopicCard[] {
  let result = topics;
  if (filters.search && filters.search.trim()) {
    const q = filters.search.toLowerCase().trim();
    result = result.filter((t) => t.name.toLowerCase().includes(q));
  }

  if (filters.diagnosticStatus && filters.diagnosticStatus !== 'ALL') {
    if (filters.diagnosticStatus === 'WEAK') {
      result = result.filter(
        (t) => t.hasSubmissions && t.masteryPercentage < PERFORMANCE_THRESHOLDS.GOOD_MIN
      );
    } else if (filters.diagnosticStatus === 'GOOD') {
      result = result.filter(
        (t) =>
          t.hasSubmissions &&
          t.masteryPercentage >= PERFORMANCE_THRESHOLDS.GOOD_MIN &&
          t.masteryPercentage < PERFORMANCE_THRESHOLDS.VERY_GOOD_MIN
      );
    } else if (filters.diagnosticStatus === 'VERY_GOOD') {
      result = result.filter(
        (t) => t.hasSubmissions && t.masteryPercentage >= PERFORMANCE_THRESHOLDS.VERY_GOOD_MIN
      );
    }
  }
  return result;
}

export function summarizeDiagnosticInsights(allTopics: DiagnosticTopicCard[]) {
  const topicsAnalysed = allTopics.length;
  const evaluatedTopics = allTopics.filter((t) => t.hasSubmissions);
  const avgMastery =
    evaluatedTopics.length > 0
      ? parseFloat(
          (
            evaluatedTopics.reduce((acc, t) => acc + t.masteryPercentage, 0) /
            evaluatedTopics.length
          ).toFixed(1)
        )
      : 0;
  const weakTopics = allTopics.filter(
    (t) => t.hasSubmissions && t.masteryPercentage < PERFORMANCE_THRESHOLDS.GOOD_MIN
  );
  const weakTopicsCount = weakTopics.length;
  const weakTopic = weakTopics[0];
  const distinctWeakStudentIds = new Set<string>();
  for (const t of weakTopics) {
    for (const s of t.strugglingStudents || []) {
      distinctWeakStudentIds.add(String(s.id));
    }
  }
  const studentsNeedingSupportCount =
    distinctWeakStudentIds.size > 0
      ? distinctWeakStudentIds.size
      : weakTopic
        ? weakTopic.studentsBelow50Count
        : 0;

  const sortedByMastery = [...evaluatedTopics].sort(
    (a, b) => b.masteryPercentage - a.masteryPercentage
  );
  const strongestTopic = sortedByMastery[0] || null;
  const focusAreaTopic =
    weakTopic ||
    (evaluatedTopics.length > 0 ? sortedByMastery[sortedByMastery.length - 1] : null);

  return {
    kpis: {
      topicsAnalysed,
      averageMastery: avgMastery,
      weakTopicsCount,
      studentsNeedingSupportCount,
    },
    keyInsights: {
      focusArea: {
        title: 'Focus Area',
        description: focusAreaTopic
          ? `${focusAreaTopic.name} has the lowest mastery (${focusAreaTopic.masteryPercentage}%).`
          : topicsAnalysed > 0
            ? 'No weak topics identified across evaluated syllabus units.'
            : 'No syllabus topics recorded for this subject.',
        topicId: focusAreaTopic?.id || null,
      },
      strongestTopic: {
        title: 'Strongest Topic',
        description: strongestTopic
          ? `${strongestTopic.name} (${strongestTopic.masteryPercentage}%).`
          : topicsAnalysed > 0
            ? 'Pending graded assessments to determine cohort strengths.'
            : 'No topic performance evidence yet.',
        topicId: strongestTopic?.id || null,
      },
      studentsNeedingSupport: {
        title: 'Students Needing Support',
        description: weakTopic
          ? `${weakTopic.studentsBelow50Count} students are below 50% in ${weakTopic.name}.`
          : topicsAnalysed > 0
            ? 'All assessed students are currently performing at or above target threshold.'
            : 'No students flagged for remedial intervention.',
        count: weakTopic ? weakTopic.studentsBelow50Count : 0,
        topicId: weakTopic?.id || null,
      },
    },
    recommendedActions: weakTopic
      ? [
          `Review and reinforce ${weakTopic.name} topics.`,
          'Provide additional practice (MCQ and essay).',
          'Schedule a revision session for affected students.',
          'Monitor progress after the intervention.',
        ]
      : [
          'Create syllabus topics and learning materials for this subject.',
          'Publish MCQ or Essay coursework to collect diagnostic mastery evidence.',
          'Grade incoming student submissions to populate diagnostic tiers.',
          'Review cohort diagnostics regularly to identify learning gaps.',
        ],
  };
}
