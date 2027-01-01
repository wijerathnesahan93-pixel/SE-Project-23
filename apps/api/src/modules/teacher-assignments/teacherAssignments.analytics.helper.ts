import { getDiagnosticTier, PERFORMANCE_THRESHOLDS } from '@lpf/shared';

export interface McqSubmissionSummaryInput {
  submission_id: string;
  student_id: string;
  first_name: string;
  last_name: string;
  final_score?: number | string | null;
  final_percentage?: number | string | null;
  created_at?: string | null;
  updated_at?: string | null;
}

export interface AnalyticsMcqQuestionInput {
  id: string;
  title?: string | null;
  question_text?: string | null;
  sort_order: number | string;
}

export interface AnalyticsMcqAnswerInput {
  mcq_question_id: string;
  is_correct?: boolean;
  selected_option?: string | null;
}

/**
 * Formats student MCQ attempt summaries for assignment analytics.
 */
export function buildMcqAttemptSummaries(
  submissions: McqSubmissionSummaryInput[],
  totalQuestions: number
) {
  const safeTotalQ = totalQuestions || 1;
  return submissions.map((sub) => {
    const score = parseFloat(String(sub.final_score ?? 0)) || 0;
    const percentage =
      sub.final_percentage !== null && sub.final_percentage !== undefined
        ? parseFloat(String(sub.final_percentage))
        : (score / safeTotalQ) * 100;
    const tierInfo = getDiagnosticTier(percentage);
    const startMs = sub.created_at ? new Date(sub.created_at).getTime() : 0;
    const endMs = sub.updated_at ? new Date(sub.updated_at).getTime() : startMs;
    const durationMinutes =
      startMs && endMs >= startMs ? Math.max(1, Math.round((endMs - startMs) / 60000)) : 1;

    return {
      id: sub.submission_id,
      student: {
        id: sub.student_id,
        fullName: `${sub.first_name} ${sub.last_name}`.trim(),
        initials: `${sub.first_name[0] || 'S'}${sub.last_name[0] || 'T'}`.toUpperCase(),
        studentCode: `[LPF-ST-${sub.student_id.slice(-4).toUpperCase()}]`,
      },
      submittedAt: sub.updated_at || sub.created_at,
      durationMinutes,
      score: `${score} / ${totalQuestions || 0}`,
      percentage: parseFloat(percentage.toFixed(1)),
      diagnosticTier: tierInfo.label,
      tierColor: tierInfo.color,
    };
  });
}

/**
 * Computes per-question mastery rates and top wrong distractors for MCQ analytics.
 */
export function buildQuestionAnalytics(
  questions: AnalyticsMcqQuestionInput[],
  answers: AnalyticsMcqAnswerInput[]
) {
  const answersByQuestion = new Map<string, AnalyticsMcqAnswerInput[]>();
  for (const ans of answers || []) {
    const list = answersByQuestion.get(ans.mcq_question_id) || [];
    list.push(ans);
    answersByQuestion.set(ans.mcq_question_id, list);
  }

  return questions.map((q) => {
    const qTitle =
      q.title ||
      (q.question_text
        ? q.question_text.length > 35
          ? `${q.question_text.slice(0, 35)}...`
          : q.question_text
        : `Question ${q.sort_order}`);

    const qAnswers = answersByQuestion.get(q.id) || [];
    if (qAnswers.length === 0) {
      return {
        questionId: q.id,
        questionNumber: `Q${String(q.sort_order).padStart(2, '0')}`,
        title: qTitle,
        questionSnippet: q.question_text ? `${q.question_text.slice(0, 40)}...` : '',
        successRatePercentage: 0,
        barColor: 'green',
        statusComment: 'No attempts recorded yet',
      };
    }

    const correctCount = qAnswers.filter((a) => a.is_correct).length;
    const successRate = (correctCount / qAnswers.length) * 100;

    const wrongCounts: Record<string, number> = {};
    for (const a of qAnswers) {
      if (!a.is_correct && a.selected_option) {
        wrongCounts[a.selected_option] = (wrongCounts[a.selected_option] || 0) + 1;
      }
    }
    const topWrong = Object.entries(wrongCounts).sort((a, b) => b[1] - a[1])[0]?.[0];

    let statusComment = `High mastery (${correctCount}/${qAnswers.length} correct)`;
    let barColor = 'green';

    if (successRate < PERFORMANCE_THRESHOLDS.GOOD_MIN) {
      statusComment = topWrong
        ? `Highest error rate • Most chose Option ${topWrong}`
        : `Low mastery (${correctCount}/${qAnswers.length} correct)`;
      barColor = 'red';
    } else if (successRate < PERFORMANCE_THRESHOLDS.VERY_GOOD_MIN) {
      statusComment = topWrong
        ? `Moderate error rate • Common distractor: Option ${topWrong}`
        : `Moderate mastery (${correctCount}/${qAnswers.length} correct)`;
      barColor = 'amber';
    }

    return {
      questionId: q.id,
      questionNumber: `Q${String(q.sort_order).padStart(2, '0')}`,
      title: qTitle,
      questionSnippet: q.question_text ? `${q.question_text.slice(0, 40)}...` : '',
      successRatePercentage: parseFloat(successRate.toFixed(1)),
      barColor,
      statusComment,
    };
  });
}
