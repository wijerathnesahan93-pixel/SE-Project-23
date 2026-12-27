'use client';

import React, { useState, useEffect, useMemo, Suspense } from 'react';
import Link from 'next/link';
import { useParams, useRouter } from 'next/navigation';
import { ChevronLeft, CheckCircle2, AlertCircle, Layers } from 'lucide-react';
import { TeacherHeader, TeacherProfile } from '@/components/teacher';
import { QuestionsSidebarList } from '@/components/teacher/assignments/builder/QuestionsSidebarList';
import { QuestionEditorCard } from '@/components/teacher/assignments/builder/QuestionEditorCard';
import {
  isQuestionReady,
  type AssignmentDetail,
  type QuestionItem,
  type TopicMeta,
} from '@/components/teacher/assignments/builder/types';
import { fetchAPI } from '@/lib/api';
import { getStoredUser } from '@/lib/auth';

function TeacherMCQBuilderContent() {
  const router = useRouter();
  const params = useParams();
  const assignmentId = params.id as string;

  const [teacher, setTeacher] = useState<TeacherProfile>({
    id: 'usr_teacher',
    firstName: 'Faculty',
    lastName: 'Member',
    fullName: 'Faculty Member',
    email: 'teacher@lpf.lk',
    initials: 'FM',
    roleTitle: 'Teacher Account',
  });

  const [assignment, setAssignment] = useState<AssignmentDetail | null>(null);
  const [availableTopics, setAvailableTopics] = useState<TopicMeta[]>([]);

  const [questions, setQuestions] = useState<QuestionItem[]>([
    {
      title: 'Question 01',
      titleSnippet: 'Question 01',
      questionText: '',
      optionA: '',
      optionB: '',
      optionC: '',
      optionD: '',
      correctOption: 'A',
      allocatedMarks: 1.0,
      sortOrder: 1,
      solutionRationale: '',
    },
  ]);

  const [activeIndex, setActiveIndex] = useState(0);
  const [, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [toastMessage, setToastMessage] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  useEffect(() => {
    const user = getStoredUser();
    if (user) {
      const firstName = user.firstName || 'Faculty';
      const lastName = user.lastName || 'Member';
      setTeacher({
        id: user.id || 'usr_teacher',
        firstName,
        lastName,
        fullName: `${firstName} ${lastName}`.trim(),
        email: user.email || 'teacher@lpf.lk',
        initials: `${firstName[0] || 'F'}${lastName[0] || 'M'}`.toUpperCase(),
        roleTitle: user.role === 'ADMIN' ? 'Administrator' : 'Teacher Account',
      });
    }
  }, []);

  useEffect(() => {
    if (!assignmentId) return;

    const loadData = async () => {
      try {
        setLoading(true);
        let defaultTopicId: string | undefined;

        const [asgRes, qRes] = await Promise.all([
          fetchAPI<AssignmentDetail>(`/teacher/assignments/${assignmentId}`),
          fetchAPI<QuestionItem[]>(`/teacher/assignments/${assignmentId}/questions`),
        ]);

        if (asgRes.success && asgRes.data) {
          setAssignment(asgRes.data);
          defaultTopicId = asgRes.data.topic?.id;
          if (Array.isArray(asgRes.data.availableTopics) && asgRes.data.availableTopics.length > 0) {
            setAvailableTopics(asgRes.data.availableTopics);
          } else if (asgRes.data.topic) {
            setAvailableTopics([
              { id: asgRes.data.topic.id, name: asgRes.data.topic.name, code: 'TOP-01' },
            ]);
          }
        }

        if (qRes.success && Array.isArray(qRes.data) && qRes.data.length > 0) {
          setQuestions(
            qRes.data.map((q, idx) => ({
              ...q,
              title: q.title || `Question ${String(idx + 1).padStart(2, '0')}`,
              titleSnippet:
                q.title ||
                q.questionText.slice(0, 32) ||
                `Question ${String(idx + 1).padStart(2, '0')}`,
              allocatedMarks: Number(q.allocatedMarks) || 1.0,
              sortOrder: idx + 1,
            }))
          );
          setActiveIndex(0);
        } else {
          setQuestions([
            {
              title: 'Question 01',
              titleSnippet: 'Question 01',
              questionText: '',
              optionA: '',
              optionB: '',
              optionC: '',
              optionD: '',
              correctOption: 'A',
              allocatedMarks: 1.0,
              sortOrder: 1,
              solutionRationale: '',
              topicId: defaultTopicId,
            },
          ]);
          setActiveIndex(0);
        }
      } catch (err) {
        console.error('Failed to load MCQ builder data:', err);
      } finally {
        setLoading(false);
      }
    };

    loadData();
  }, [assignmentId]);

  const activeQuestion = questions[activeIndex] || questions[0];

  const updateActiveQuestion = <K extends keyof QuestionItem>(field: K, val: QuestionItem[K]) => {
    setQuestions((prev) => {
      const copy = [...prev];
      const target = { ...copy[activeIndex], [field]: val };
      if (field === 'title') {
        target.titleSnippet = val ? String(val).slice(0, 32) : `Question ${activeIndex + 1}`;
      }
      copy[activeIndex] = target;
      return copy;
    });
  };

  const totalAllocatedMarks = useMemo(
    () => questions.reduce((acc, q) => acc + (Number(q.allocatedMarks) || 1.0), 0),
    [questions]
  );

  const readyQuestionsCount = useMemo(
    () => questions.filter(isQuestionReady).length,
    [questions]
  );

  const handleAddQuestion = () => {
    const defaultTopicId = assignment?.topic?.id || availableTopics[0]?.id;
    const newIdx = questions.length + 1;
    const newQ: QuestionItem = {
      title: `Question ${String(newIdx).padStart(2, '0')}`,
      titleSnippet: `Question ${String(newIdx).padStart(2, '0')}`,
      questionText: '',
      optionA: '',
      optionB: '',
      optionC: '',
      optionD: '',
      correctOption: 'A',
      allocatedMarks: 1.0,
      sortOrder: newIdx,
      solutionRationale: '',
      topicId: defaultTopicId,
    };
    setQuestions((prev) => [...prev, newQ]);
    setActiveIndex(questions.length);
  };

  const handleDuplicate = () => {
    if (!activeQuestion) return;
    const newIdx = questions.length + 1;
    const dup: QuestionItem = {
      ...activeQuestion,
      id: undefined,
      title: `${activeQuestion.title || 'Question'} (Copy)`,
      titleSnippet: `${activeQuestion.title || 'Question'} (Copy)`,
      sortOrder: newIdx,
    };
    setQuestions((prev) => [...prev, dup]);
    setActiveIndex(questions.length);
    setToastMessage(`Question ${activeIndex + 1} duplicated.`);
    setTimeout(() => setToastMessage(null), 3000);
  };

  const handleDelete = () => {
    if (questions.length <= 1) {
      setErrorMessage('Assessment must contain at least one question.');
      return;
    }
    const filtered = questions.filter((_, i) => i !== activeIndex);
    const reordered = filtered.map((q, idx) => ({ ...q, sortOrder: idx + 1 }));
    setQuestions(reordered);
    setActiveIndex(Math.max(0, activeIndex - 1));
  };

  const handleMoveUp = () => {
    if (activeIndex === 0) return;
    setQuestions((prev) => {
      const copy = [...prev];
      const temp = copy[activeIndex];
      copy[activeIndex] = copy[activeIndex - 1];
      copy[activeIndex - 1] = temp;
      return copy.map((q, idx) => ({ ...q, sortOrder: idx + 1 }));
    });
    setActiveIndex((prev) => prev - 1);
  };

  const handleMoveDown = () => {
    if (activeIndex === questions.length - 1) return;
    setQuestions((prev) => {
      const copy = [...prev];
      const temp = copy[activeIndex];
      copy[activeIndex] = copy[activeIndex + 1];
      copy[activeIndex + 1] = temp;
      return copy.map((q, idx) => ({ ...q, sortOrder: idx + 1 }));
    });
    setActiveIndex((prev) => prev + 1);
  };

  const handleImageUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      if (file.size > 5 * 1024 * 1024) {
        setErrorMessage('Diagram image must be under 5MB.');
        return;
      }
      const reader = new FileReader();
      reader.onload = () => {
        updateActiveQuestion('imageUrl', reader.result as string);
        setToastMessage('Diagram attached to question.');
        setTimeout(() => setToastMessage(null), 2500);
      };
      reader.readAsDataURL(file);
    }
  };

  const handleSave = async (publish: boolean) => {
    setErrorMessage(null);

    if (publish) {
      const incompleteIndices: number[] = [];
      questions.forEach((q, idx) => {
        if (!isQuestionReady(q)) {
          incompleteIndices.push(idx + 1);
        }
      });

      if (incompleteIndices.length > 0) {
        setErrorMessage(
          `Cannot publish assessment. Questions ${incompleteIndices.join(', ')} are incomplete. Ensure question statement, all 4 options, and correct key are provided.`
        );
        return;
      }
    }

    try {
      setSaving(true);
      const res = await fetchAPI<unknown>(`/teacher/assignments/${assignmentId}/questions`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          questions,
          isPublished: publish,
        }),
      });

      if (res.success) {
        setToastMessage(
          publish ? 'MCQ assessment published successfully!' : 'Draft questions saved successfully.'
        );
        if (publish) {
          setTimeout(() => router.push('/teacher/assignments'), 1200);
        } else {
          setTimeout(() => setToastMessage(null), 3000);
        }
      } else {
        setErrorMessage(res.error?.message || 'Failed to save questions.');
      }
    } catch (err: unknown) {
      setErrorMessage(err instanceof Error ? err.message : 'Error occurred while saving questions.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <>
      <TeacherHeader
        teacher={teacher}
        breadcrumbCurrent="MCQ Question Builder"
        searchPlaceholder="Search questions..."
      />

      <main className="p-6 sm:p-8 max-w-[1400px] w-full mx-auto space-y-5 select-none">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <Link
            href="/teacher/assignments"
            className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-white border border-gray-200 text-xs font-semibold text-[#374151] hover:bg-gray-50 shadow-2xs transition-colors w-fit"
          >
            <ChevronLeft size={14} />
            <span>Back to Assignment</span>
          </Link>

          <div className="flex items-center gap-3 flex-wrap text-xs">
            <div
              className={`flex items-center gap-2 px-3 py-1.5 rounded-xl border font-semibold ${
                assignment && Math.abs(totalAllocatedMarks - assignment.maxMark) < 0.01
                  ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
                  : 'bg-amber-50 border-amber-200 text-amber-800'
              }`}
            >
              <Layers size={14} />
              <span>
                Total Marks: <strong>{totalAllocatedMarks.toFixed(1)}</strong>
                {assignment?.maxMark ? ` / ${assignment.maxMark.toFixed(1)} Max` : ''}
              </span>
              {assignment && Math.abs(totalAllocatedMarks - assignment.maxMark) < 0.01 ? (
                <span className="text-[10px] bg-emerald-200/60 text-emerald-900 px-1.5 py-0.5 rounded-md">
                  Balanced
                </span>
              ) : (
                <span className="text-[10px] bg-amber-200/60 text-amber-900 px-1.5 py-0.5 rounded-md">
                  Adjustment Recommended
                </span>
              )}
            </div>

            <div className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-purple-50 border border-purple-200 text-[#6C5CE7] font-semibold">
              <CheckCircle2 size={14} />
              <span>
                Readiness: {readyQuestionsCount} of {questions.length} Ready
              </span>
            </div>

            {assignment?.isPublished && (
              <span className="px-2.5 py-1 rounded-lg bg-blue-50 border border-blue-200 text-blue-700 font-bold text-[11px]">
                Status: Published
              </span>
            )}
          </div>
        </div>

        {toastMessage && (
          <div className="fixed bottom-6 right-6 z-50 flex items-center gap-2 px-4 py-3 bg-[#1F2937] text-white text-xs font-semibold rounded-xl shadow-xl animate-fade-in">
            <CheckCircle2 size={16} className="text-emerald-400" />
            <span>{toastMessage}</span>
          </div>
        )}

        {errorMessage && (
          <div className="p-3.5 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs flex items-center justify-between">
            <div className="flex items-center gap-2">
              <AlertCircle size={15} />
              <span>{errorMessage}</span>
            </div>
            <button
              onClick={() => setErrorMessage(null)}
              className="font-bold uppercase text-[10px] ml-4 hover:underline"
            >
              Dismiss
            </button>
          </div>
        )}

        <div className="flex flex-col lg:flex-row gap-6 items-start">
          <QuestionsSidebarList
            questions={questions}
            activeIndex={activeIndex}
            totalAllocatedMarks={totalAllocatedMarks}
            onSelectQuestion={setActiveIndex}
            onAddQuestion={handleAddQuestion}
          />

          {activeQuestion && (
            <QuestionEditorCard
              activeQuestion={activeQuestion}
              activeIndex={activeIndex}
              totalQuestions={questions.length}
              assignment={assignment}
              availableTopics={availableTopics}
              saving={saving}
              onUpdateField={updateActiveQuestion}
              onMoveUp={handleMoveUp}
              onMoveDown={handleMoveDown}
              onDuplicate={handleDuplicate}
              onDelete={handleDelete}
              onImageUpload={handleImageUpload}
              onPrev={() => setActiveIndex((p) => Math.max(0, p - 1))}
              onNext={() => setActiveIndex((p) => Math.min(questions.length - 1, p + 1))}
              onSave={handleSave}
            />
          )}
        </div>
      </main>
    </>
  );
}

export default function TeacherMCQBuilderPage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen bg-[#F8F9FC] flex items-center justify-center">
          <div className="w-8 h-8 border-2 border-[#6C5CE7] border-t-transparent rounded-full animate-spin" />
        </div>
      }
    >
      <TeacherMCQBuilderContent />
    </Suspense>
  );
}
