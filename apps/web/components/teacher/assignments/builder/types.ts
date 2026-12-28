export interface QuestionItem {
  id?: string;
  titleSnippet?: string;
  title?: string;
  questionText: string;
  optionA: string;
  optionB: string;
  optionC: string;
  optionD: string;
  correctOption: 'A' | 'B' | 'C' | 'D';
  allocatedMarks: number;
  imageUrl?: string | null;
  sortOrder: number;
  solutionRationale: string;
  topicId?: string;
  topicName?: string;
}

export interface TopicMeta {
  id: string;
  name: string;
  code?: string;
}

export interface AssignmentDetail {
  id: string;
  title: string;
  instructions: string;
  assignmentType: string;
  maxMark: number;
  isPublished: boolean;
  subject: { id: string; name: string; code: string };
  academicGroup: { id: string; name: string };
  topic: { id: string; name: string };
  availableTopics?: TopicMeta[];
}

export function isQuestionReady(q: QuestionItem): boolean {
  return (
    Boolean(q.questionText?.trim()) &&
    Boolean(q.optionA?.trim()) &&
    Boolean(q.optionB?.trim()) &&
    Boolean(q.optionC?.trim()) &&
    Boolean(q.optionD?.trim()) &&
    ['A', 'B', 'C', 'D'].includes(q.correctOption)
  );
}
