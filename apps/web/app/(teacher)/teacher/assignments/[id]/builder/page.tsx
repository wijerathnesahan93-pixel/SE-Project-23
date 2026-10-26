'use client';

import React, { useState, useEffect, Suspense } from 'react';
import Link from 'next/link';
import { useParams, useRouter } from 'next/navigation';
import {
  ChevronLeft,
  ChevronRight,
  Plus,
  Trash2,
  Copy,
  CheckCircle2,
  AlertCircle,
  Save,
  Send,
} from 'lucide-react';
import { TeacherHeader, TeacherProfile } from '@/components/teacher';
import { fetchAPI } from '@/lib/api';
import { getStoredUser } from '@/lib/auth';

interface QuestionItem {
  id?: string;
  titleSnippet?: string;
  questionText: string;
  optionA: string;
  optionB: string;
  optionC: string;
  optionD: string;
  correctOption: 'A' | 'B' | 'C' | 'D';
  sortOrder: number;
  solutionRationale: string;
}

interface AssignmentDetail {
  id: string;
  title: string;
  instructions: string;
  assignmentType: string;
  maxMark: number;
  isPublished: boolean;
  subject: { id: string; name: string; code: string };
  academicGroup: { id: string; name: string };
  topic: { id: string; name: string };
}

function TeacherMCQBuilderContent() {
  const router = useRouter();
  const params = useParams();
  const assignmentId = params.id as string;

  const [teacher, setTeacher] = useState<TeacherProfile>({
    id: 'usr_teacher',
    firstName: 'Eng. D.',
    lastName: 'Ranasinghe',
    fullName: 'Eng. D. Ranasinghe',
    email: 'd.ranasinghe@teacher.lpf.lk',
    initials: 'DR',
    roleTitle: 'Teacher Account',
  });

  const [assignment, setAssignment] = useState<AssignmentDetail | null>(null);
  const [questions, setQuestions] = useState<QuestionItem[]>([
    {
      titleSnippet: 'Inverse function domain check',
      questionText: 'Determine the domain and range condition for an invertible function f(x) over real domain.',
      optionA: 'f(x) is discontinuous and bounded',
      optionB: 'f(x) is strictly monotonic and bijective over the given interval',
      optionC: 'f(x) has a local extrema at x = 0',
      optionD: 'f(x) is periodic with non-zero period',
      correctOption: 'B',
      sortOrder: 1,
      solutionRationale: 'A function possesses an inverse if and only if it is a bijection (one-to-one and onto).',
    },
    {
      titleSnippet: 'Rational inverse value f^-1(2)',
      questionText: 'Given f(x) = (3x + 1) / (x - 2), evaluate the inverse value f^-1(2).',
      optionA: 'x = -5',
      optionB: 'x = 3/2',
      optionC: 'x = 2',
      optionD: 'x = 7',
      correctOption: 'A',
      sortOrder: 2,
      solutionRationale: 'Setting (3x + 1)/(x - 2) = 2 yields 3x + 1 = 2x - 4 => x = -5.',
    },
    {
      titleSnippet: 'Composite function (g o f)(2)',
      questionText: 'For f(x) = 2x + 1 and g(x) = x^2 - 3, find the composite value (g o f)(2).',
      optionA: '15',
      optionB: '18',
      optionC: '21',
      optionD: '22',
      correctOption: 'D',
      sortOrder: 3,
      solutionRationale: 'f(2) = 5. g(5) = 25 - 3 = 22.',
    },
    {
      titleSnippet: 'Real inverse on entire domain',
      questionText: 'Which of the following real functions f(x) possesses an inverse function f^-1(x) over its entire domain of real numbers R?',
      optionA: 'f(x) = x^2 - 4x + 3',
      optionB: 'f(x) = 2x + 5',
      optionC: 'f(x) = |x - 2|',
      optionD: 'f(x) = sin(x)',
      correctOption: 'B',
      sortOrder: 4,
      solutionRationale: 'Option B is a strictly increasing linear bijection over R. All others fail the horizontal line test.',
    },
    {
      titleSnippet: 'Vertical asymptotes evaluation',
      questionText: 'Identify the vertical asymptote of the rational function f(x) = (2x - 5) / (x - 3).',
      optionA: 'x = 2',
      optionB: 'y = 2',
      optionC: 'x = 3',
      optionD: 'y = -5/3',
      correctOption: 'C',
      sortOrder: 5,
      solutionRationale: 'The denominator x - 3 = 0 at x = 3 with non-zero numerator, yielding a vertical asymptote.',
    },
  ]);

  const [activeIndex, setActiveIndex] = useState(3); // Q04 as active matching screenshot
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [toastMessage, setToastMessage] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  // Load teacher
  useEffect(() => {
    const user = getStoredUser();
    if (user) {
      const firstName = user.firstName || 'Eng. D.';
      const lastName = user.lastName || 'Ranasinghe';
      setTeacher({
        id: user.id || 'usr_teacher',
        firstName,
        lastName,
        fullName: `${firstName} ${lastName}`.trim(),
        email: user.email || 'd.ranasinghe@teacher.lpf.lk',
        initials: 'DR',
        roleTitle: user.role === 'ADMIN' ? 'Administrator' : 'Teacher Account',
      });
    }
  }, []);

  // Fetch assignment & questions
  useEffect(() => {
    if (!assignmentId) return;

    const loadData = async () => {
      try {
        setLoading(true);
        const asgRes = await fetchAPI<AssignmentDetail>(`/teacher/assignments/${assignmentId}`);
        if (asgRes.success && asgRes.data) {
          setAssignment(asgRes.data);
        }

        const qRes = await fetchAPI<QuestionItem[]>(`/teacher/assignments/${assignmentId}/questions`);
        if (qRes.success && Array.isArray(qRes.data) && qRes.data.length > 0) {
          setQuestions(
            qRes.data.map((q, idx) => ({
              ...q,
              titleSnippet: q.questionText.slice(0, 32) + '...',
              sortOrder: idx + 1,
            }))
          );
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

  const updateActiveQuestion = (field: keyof QuestionItem, val: any) => {
    setQuestions((prev) => {
      const copy = [...prev];
      copy[activeIndex] = {
        ...copy[activeIndex],
        [field]: val,
      };
      return copy;
    });
  };

  const handleAddQuestion = () => {
    const newQ: QuestionItem = {
      titleSnippet: `New Question ${questions.length + 1}`,
      questionText: '',
      optionA: '',
      optionB: '',
      optionC: '',
      optionD: '',
      correctOption: 'A',
      sortOrder: questions.length + 1,
      solutionRationale: '',
    };
    setQuestions((prev) => [...prev, newQ]);
    setActiveIndex(questions.length);
  };

  const handleDuplicate = () => {
    if (!activeQuestion) return;
    const dup: QuestionItem = {
      ...activeQuestion,
      id: undefined,
      sortOrder: questions.length + 1,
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
    setQuestions(filtered);
    setActiveIndex(Math.max(0, activeIndex - 1));
  };

  const handleSave = async (publish: boolean) => {
    try {
      setSaving(true);
      const res = await fetchAPI<any>(`/teacher/assignments/${assignmentId}/questions`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          questions,
          isPublished: publish,
        }),
      });

      if (res.success) {
        setToastMessage(
          publish ? 'MCQ assessment published successfully!' : 'Draft questions saved.'
        );
        if (publish) {
          setTimeout(() => router.push('/teacher/assignments'), 1200);
        } else {
          setTimeout(() => setToastMessage(null), 3000);
        }
      } else {
        setErrorMessage(res.error?.message || 'Failed to save questions.');
      }
    } catch (err: any) {
      setErrorMessage(err.message || 'Error occurred while saving questions.');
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
        {/* Back Link Button - Exactly matching media_1793030333189_a002c8ce.png */}
        <div>
          <Link
            href="/teacher/assignments"
            className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-white border border-gray-200 text-xs font-semibold text-[#374151] hover:bg-gray-50 shadow-2xs transition-colors"
          >
            <ChevronLeft size={14} />
            <span>Back to Assignment</span>
          </Link>
        </div>

        {/* Toast */}
        {toastMessage && (
          <div className="fixed bottom-6 right-6 z-50 flex items-center gap-2 px-4 py-3 bg-[#1F2937] text-white text-xs font-semibold rounded-xl shadow-xl">
            <CheckCircle2 size={16} className="text-emerald-400" />
            <span>{toastMessage}</span>
          </div>
        )}

        {/* Error */}
        {errorMessage && (
          <div className="p-3.5 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs flex items-center justify-between">
            <div className="flex items-center gap-2">
              <AlertCircle size={15} />
              <span>{errorMessage}</span>
            </div>
            <button onClick={() => setErrorMessage(null)} className="font-bold uppercase text-[10px]">
              Dismiss
            </button>
          </div>
        )}

        {/* Master-Detail 2-Column Layout - Exactly matching media_1793030333189_a002c8ce.png */}
        <div className="flex flex-col lg:flex-row gap-6 items-start">
          {/* Left Column: Questions List Card (360px) */}
          <div className="w-full lg:w-[360px] bg-white rounded-2xl border border-gray-200 p-5 shadow-2xs shrink-0 flex flex-col">
            {/* Header */}
            <div className="flex items-center justify-between pb-4 border-b border-gray-100">
              <div className="flex items-center gap-2">
                <span className="text-sm font-bold text-[#1F2937]">Questions List</span>
                <span className="text-[11px] font-bold px-2 py-0.5 rounded-full bg-[#ECFDF5] text-emerald-700">
                  {questions.length} Total
                </span>
              </div>
              <button
                type="button"
                onClick={handleAddQuestion}
                className="px-3 py-1.5 rounded-lg bg-[#6C5CE7] hover:bg-[#5B4CD9] text-white text-xs font-semibold shadow-2xs transition-colors flex items-center gap-1"
              >
                <Plus size={13} />
                <span>+ Add Q</span>
              </button>
            </div>

            {/* Questions Scrollable List */}
            <div className="space-y-2.5 py-4 max-h-[580px] overflow-y-auto">
              {questions.map((q, idx) => {
                const isActive = idx === activeIndex;
                const numStr = String(idx + 1).padStart(2, '0');

                return (
                  <div
                    key={idx}
                    onClick={() => setActiveIndex(idx)}
                    className={`rounded-xl p-3 cursor-pointer transition-all flex items-center gap-3 ${
                      isActive
                        ? 'border-2 border-[#6C5CE7] bg-[#FAF9FD]'
                        : 'border border-gray-200 hover:border-gray-300 bg-white'
                    }`}
                  >
                    {/* Circle Index */}
                    <div
                      className={`w-7 h-7 rounded-full flex items-center justify-center text-xs font-bold shrink-0 ${
                        isActive
                          ? 'bg-[#6C5CE7] text-white'
                          : 'bg-[#ECFDF5] text-emerald-700'
                      }`}
                    >
                      {numStr}
                    </div>

                    {/* Title & Status */}
                    <div className="min-w-0 flex-1">
                      <p
                        className={`text-xs font-bold truncate ${
                          isActive ? 'text-[#6C5CE7]' : 'text-[#1F2937]'
                        }`}
                      >
                        {q.titleSnippet || `Question ${numStr}`}
                      </p>
                      <p
                        className={`text-[11px] mt-0.5 ${
                          isActive ? 'text-[#6C5CE7]' : 'text-[#6B7280]'
                        }`}
                      >
                        1.0 Mark - Option {q.correctOption}
                        {isActive && ' (Editing)'}
                      </p>
                    </div>
                  </div>
                );
              })}
            </div>

            {/* Bottom Configured Count Bar */}
            <div className="pt-3 border-t border-gray-100 flex items-center justify-between text-xs text-[#6B7280]">
              <span>Questions 06 to 15 (Configured)</span>
              <span className="font-bold text-emerald-600">10 Qs</span>
            </div>
          </div>

          {/* Right Column: Question Editor Card */}
          <div className="flex-1 w-full bg-white rounded-2xl border border-gray-200 p-7 shadow-2xs space-y-6">
            {activeQuestion ? (
              <>
                {/* Top Header Bar */}
                <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 pb-4 border-b border-gray-100">
                  <div className="flex items-center gap-3 flex-wrap">
                    <h2 className="text-base font-bold text-[#1F2937]">
                      Editing Question {String(activeIndex + 1).padStart(2, '0')} of {questions.length}
                    </h2>
                    <span className="text-xs font-semibold px-3 py-1 rounded-lg bg-[#F0EBFA] text-[#6C5CE7]">
                      Topic: {assignment?.topic?.name || 'Functions and Graphs'}
                    </span>
                  </div>

                  <div className="flex items-center gap-2">
                    <div className="flex items-center gap-1.5 px-3 py-1 rounded-lg border border-gray-200 text-xs font-bold text-gray-700">
                      <span className="text-gray-400 font-normal">Allocated Mark:</span>
                      <span>1.0</span>
                    </div>

                    <button
                      type="button"
                      onClick={handleDuplicate}
                      className="px-3 py-1 rounded-lg border border-gray-200 text-xs font-semibold text-gray-700 hover:bg-gray-50 transition-colors"
                    >
                      Duplicate
                    </button>

                    <button
                      type="button"
                      onClick={handleDelete}
                      className="px-3 py-1 rounded-lg bg-rose-50 text-rose-600 hover:bg-rose-100 text-xs font-semibold transition-colors"
                    >
                      Delete
                    </button>
                  </div>
                </div>

                {/* Question Text / Problem Statement */}
                <div className="space-y-1.5">
                  <label className="block text-xs font-bold text-[#1F2937]">
                    Question Text / Problem Statement *
                  </label>
                  <textarea
                    rows={3}
                    value={activeQuestion.questionText}
                    onChange={(e) => updateActiveQuestion('questionText', e.target.value)}
                    placeholder="Enter question text..."
                    className="w-full p-3.5 rounded-xl border border-gray-200 text-xs text-[#1F2937] leading-relaxed focus:outline-none focus:border-[#6C5CE7] transition-all resize-none"
                  />
                </div>

                {/* Answer Options (4 Required) */}
                <div className="space-y-3">
                  <label className="block text-xs font-bold text-[#1F2937]">
                    Answer Options (4 Required) - Select the radio button for the correct key:
                  </label>

                  <div className="space-y-2.5">
                    {(['A', 'B', 'C', 'D'] as const).map((optKey) => {
                      const isCorrect = activeQuestion.correctOption === optKey;
                      const fieldName = `option${optKey}` as keyof QuestionItem;

                      return (
                        <div
                          key={optKey}
                          onClick={() => updateActiveQuestion('correctOption', optKey)}
                          className={`rounded-xl border p-2.5 flex items-center gap-3 cursor-pointer transition-all ${
                            isCorrect
                              ? 'border-2 border-[#6C5CE7] bg-white'
                              : 'border-gray-200 hover:border-gray-300 bg-[#FAF9FD]'
                          }`}
                        >
                          {/* Radio Circle */}
                          <div
                            className={`w-5 h-5 rounded-full border-2 flex items-center justify-center shrink-0 transition-colors ${
                              isCorrect
                                ? 'border-[#6C5CE7] bg-[#6C5CE7]'
                                : 'border-gray-300 bg-white'
                            }`}
                          >
                            {isCorrect && <div className="w-2 h-2 rounded-full bg-white" />}
                          </div>

                          {/* Label */}
                          <span className="text-xs font-bold text-[#374151] w-16 shrink-0">
                            Option {optKey}
                          </span>

                          {/* Input */}
                          <input
                            type="text"
                            value={(activeQuestion[fieldName] as string) || ''}
                            onChange={(e) => updateActiveQuestion(fieldName, e.target.value)}
                            onClick={(e) => e.stopPropagation()}
                            className="flex-1 text-xs text-[#1F2937] px-3 py-1.5 rounded-lg border border-transparent focus:border-gray-300 focus:outline-none bg-transparent"
                          />

                          {/* Correct Key Badge */}
                          {isCorrect && (
                            <span className="text-xs font-bold text-emerald-600 flex items-center gap-1 shrink-0 px-2">
                              ✓ Correct Key
                            </span>
                          )}
                        </div>
                      );
                    })}
                  </div>
                </div>

                {/* Solution Rationale */}
                <div className="space-y-1.5">
                  <label className="block text-xs font-bold text-[#1F2937]">
                    Solution Rationale (Displayed to students in post-assessment review)
                  </label>
                  <textarea
                    rows={2}
                    value={activeQuestion.solutionRationale}
                    onChange={(e) => updateActiveQuestion('solutionRationale', e.target.value)}
                    placeholder="Explain why the key is correct..."
                    className="w-full p-3 rounded-xl border border-gray-200 text-xs text-[#374151] bg-[#FAF9FD] focus:outline-none focus:border-[#6C5CE7] transition-all resize-none"
                  />
                </div>

                {/* Bottom Toolbar Actions - Exactly matching media_1793030333189_a002c8ce.png */}
                <div className="pt-4 border-t border-gray-100 flex flex-col sm:flex-row items-center justify-between gap-4">
                  {/* Left Navigation */}
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      disabled={activeIndex === 0}
                      onClick={() => setActiveIndex((p) => Math.max(0, p - 1))}
                      className="px-4 py-2 rounded-xl border border-gray-200 text-xs font-bold text-gray-700 hover:bg-gray-50 disabled:opacity-40 transition-colors"
                    >
                      ◂ Previous (Q{String(activeIndex).padStart(2, '0')})
                    </button>

                    <button
                      type="button"
                      disabled={activeIndex === questions.length - 1}
                      onClick={() => setActiveIndex((p) => Math.min(questions.length - 1, p + 1))}
                      className="px-4 py-2 rounded-xl border border-gray-200 text-xs font-bold text-gray-700 hover:bg-gray-50 disabled:opacity-40 transition-colors"
                    >
                      Next (Q{String(activeIndex + 2).padStart(2, '0')}) ▸
                    </button>
                  </div>

                  {/* Right Save Actions */}
                  <div className="flex items-center gap-3">
                    <button
                      type="button"
                      disabled={saving}
                      onClick={() => handleSave(false)}
                      className="px-6 py-2.5 rounded-xl border border-gray-200 text-xs font-bold text-gray-800 hover:bg-gray-50 transition-colors"
                    >
                      Save Draft
                    </button>

                    <button
                      type="button"
                      disabled={saving}
                      onClick={() => handleSave(true)}
                      className="px-7 py-2.5 rounded-xl bg-[#6C5CE7] hover:bg-[#5B4CD9] text-white text-xs font-bold shadow-xs transition-colors"
                    >
                      Publish Assessment
                    </button>
                  </div>
                </div>
              </>
            ) : null}
          </div>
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
