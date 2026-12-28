import { getDiagnosticTier } from '@lpf/shared';
import type {
  GradedSubmissionRow,
  PhysicalExamScoreRow,
  SubjectProgressionSummary,
  TermMetaRow,
  TermProgressionScore,
  TopicPerformanceRow,
} from './studentAnalytics.types';

export function computeBlendedTermScore(
  subs: GradedSubmissionRow[],
  exams: PhysicalExamScoreRow[]
) {
  const asgCount = subs.length;
  const asg =
    asgCount > 0
      ? Math.round(
          subs.reduce((sum: number, r) => sum + Number(r.final_percentage || 0), 0) / asgCount
        )
      : 0;

  const examCount = exams.length;
  const exam =
    examCount > 0
      ? Math.round(
          exams.reduce(
            (sum: number, r) =>
              sum + (Number(r.awarded_mark || 0) / (Number(r.max_mark) || 100)) * 100,
            0
          ) / examCount
        )
      : 0;

  let blendedScore = 0;
  if (examCount > 0 && asgCount > 0) {
    blendedScore = Math.round(exam * 0.6 + asg * 0.4);
  } else if (asgCount > 0) {
    blendedScore = asg;
  } else if (examCount > 0) {
    blendedScore = exam;
  }

  return { asg, exam, blendedScore };
}

export function mapTopicEvidence(rows: TopicPerformanceRow[]) {
  return rows.map((p) => {
    const pct = Number(p.percentage) || 0;
    const tierInfo = getDiagnosticTier(pct);
    return {
      topicId: p.topic_id,
      topicName: p.topic_name,
      subjectName: p.subject_name,
      percentage: pct,
      diagnosticTier: tierInfo.tier,
      tierColor: tierInfo.color,
      assessmentsCount: p.assessments_count || 0,
    };
  });
}

export function buildSubjectProgressions(params: {
  subjects: Array<{ id: string; name: string }>;
  terms: TermMetaRow[];
  activeTerm?: TermMetaRow;
  gradedSubmissions: GradedSubmissionRow[];
  physicalMarks: PhysicalExamScoreRow[];
}): SubjectProgressionSummary[] {
  const { subjects, terms, activeTerm, gradedSubmissions, physicalMarks } = params;
  const progressions: SubjectProgressionSummary[] = [];

  const subsBySubject = new Map<string, GradedSubmissionRow[]>();
  for (const row of gradedSubmissions) {
    const list = subsBySubject.get(row.subject_id) || [];
    list.push(row);
    subsBySubject.set(row.subject_id, list);
  }

  const examsBySubject = new Map<string, PhysicalExamScoreRow[]>();
  for (const row of physicalMarks) {
    const list = examsBySubject.get(row.subject_id) || [];
    list.push(row);
    examsBySubject.set(row.subject_id, list);
  }

  if (terms.length > 0) {
    for (const s of subjects) {
      const subjSubs = subsBySubject.get(s.id) || [];
      const subjExams = examsBySubject.get(s.id) || [];
      const termScores: TermProgressionScore[] = [];
      let currentExamMark = 0;
      let currentAsgMark = 0;

      for (const t of terms) {
        const tStart = new Date(t.start_date).getTime();
        const tEnd = new Date(t.end_date).getTime();

        const matchingSubs = subjSubs.filter((sub) => {
          if (sub.academic_term_id === t.id) return true;
          if (!sub.academic_term_id && sub.created_at) {
            const cTime = new Date(sub.created_at).getTime();
            return cTime >= tStart && cTime <= tEnd;
          }
          return false;
        });

        const matchingExams = subjExams.filter((ex) => ex.academic_term_id === t.id);
        const { asg, exam, blendedScore } = computeBlendedTermScore(matchingSubs, matchingExams);

        termScores.push({
          termId: t.id,
          termName: t.name,
          score: blendedScore,
          asgMark: asg,
          examMark: exam,
        });

        if (t.id === activeTerm?.id) {
          currentAsgMark = asg;
          currentExamMark = exam;
        }
      }

      const t1Score = termScores[0]?.score || 0;
      const t2Score = termScores[1]?.score || 0;
      const growth = t1Score > 0 && t2Score > 0 ? Number((t2Score - t1Score).toFixed(1)) : 0;

      progressions.push({
        id: s.id,
        name: s.name,
        shortName: s.name
          .replace('Cambridge IGCSE ', '')
          .replace('Cambridge International AS & A Level ', ''),
        term1Score: t1Score,
        term2Score: t2Score,
        growth,
        examMark: currentExamMark,
        assignmentMark: currentAsgMark,
        activeTermScore:
          currentExamMark > 0 && currentAsgMark > 0
            ? Math.round(currentExamMark * 0.6 + currentAsgMark * 0.4)
            : currentAsgMark || currentExamMark || 0,
        termScores,
      });
    }
  } else {
    for (const s of subjects) {
      const subjSubs = subsBySubject.get(s.id) || [];
      const subjExams = examsBySubject.get(s.id) || [];
      const { asg, exam, blendedScore } = computeBlendedTermScore(subjSubs, subjExams);

      progressions.push({
        id: s.id,
        name: s.name,
        shortName: s.name
          .replace('Cambridge IGCSE ', '')
          .replace('Cambridge International AS & A Level ', ''),
        term1Score: blendedScore,
        term2Score: blendedScore,
        growth: 0,
        examMark: exam,
        assignmentMark: asg,
        activeTermScore: blendedScore,
        termScores: [],
      });
    }
  }

  return progressions;
}
