'use client';

import React, { useState, useEffect, Suspense } from 'react';
import Link from 'next/link';
import { useParams, useRouter } from 'next/navigation';
import {
  ArrowLeft,
  Plus,
  Trash2,
  Copy,
  CheckCircle2,
  AlertCircle,
  HelpCircle,
  ChevronLeft,
  ChevronRight,
  Sparkles,
  Save,
  Send,
  Eye,
} from 'lucide-react';
import { TeacherHeader, TeacherProfile } from '@/components/teacher';
import { fetchAPI } from '@/lib/api';
import { getStoredUser } from '@/lib/auth';

interface QuestionItem {
  id?: string;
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
    firstName: 'Nuwan',
    lastName: 'Pradeep',
    fullName: 'Nuwan Pradeep',
    email: 'nuwan.pradeep@teacher.lpf.lk',
    initials: 'NP',
    roleTitle: 'Teacher Account',
  });

  const [assignment, setAssignment] = useState<AssignmentDetail | null>(null);
  const [questions, setQuestions] = useState<QuestionItem[]>([]);
  const [activeIndex, setActiveIndex] = useState(0);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [toastMessage, setToastMessage] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  // Load teacher
  useEffect(() => {
    const user = getStoredUser();
    if (user) {
      const firstName = user.firstName || 'Nuwan';
      const lastName = user.lastName || 'Pradeep';
      setTeacher({
        id: user.id || 'usr_teacher',
        firstName,
        lastName,
        fullName: `${firstName} ${lastName}`.trim(),
        email: user.email || 'nuwan.pradeep@teacher.lpf.lk',
        initials: `${firstName[0] || 'N'}${lastName[0] || 'P'}`.toUpperCase(),
        roleTitle: user.role === 'ADMIN' ? 'Administrator' : 'Teacher Account',
      });
    }
  }, []);

  // Fetch assignment & existing questions
  useEffect(() => {
    if (!assignmentId) return;

    const loadData = async () => {
      try {
        setLoading(true);
        // Load assignment details
        const asgRes = await fetchAPI<AssignmentDetail>(`/teacher/assignments/${assignmentId}`);
        if (asgRes.success && asgRes.data) {
          setAssignment(asgRes.data);
        }

        // Load questions
        const qRes = await fetchAPI<QuestionItem[]>(`/teacher/assignments/${assignmentId}/questions`);
        if (qRes.success && Array.isArray(qRes.data) && qRes.data.length > 0) {
          setQuestions(qRes.data);
        } else {
          // Initialize default first question
          setQuestions([
            {
              questionText: 'Which of the following describes the rate-determining step in a multi-step chemical reaction mechanism?',
              optionA: 'The first step in the reaction sequence',
              optionB: 'The elementary step with the highest activation energy (slowest step)',
              optionC: 'The step involving catalyst regeneration',
              optionD: 'The final step yielding the desired thermodynamic product',
              correctOption: 'B',
              sortOrder: 1,
              solutionRationale:
                'The rate-determining step is always the slowest elementary step in the reaction pathway, possessing the highest activation energy barrier and dictating overall reaction rate.',
            },
          ]);
        }
      } catch (err: any) {
        console.error('Failed to load MCQ builder data:', err);
        setErrorMessage('Failed to load questions. Please check your connection.');
      } finally {
        setLoading(false);
      }
    };

    loadData();
  }, [assignmentId]);

  const showToast = (msg: string) => {
    setToastMessage(msg);
    setTimeout(() => setToastMessage(null), 3500);
  };

  const activeQuestion = questions[activeIndex] || questions[0];

  // Update current question field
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

  // Add new question
  const handleAddQuestion = () => {
    const newQ: QuestionItem = {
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

  // Duplicate current question
  const handleDuplicateQuestion = () => {
    if (!activeQuestion) return;
    const duplicated: QuestionItem = {
      ...activeQuestion,
      id: undefined,
      sortOrder: questions.length + 1,
    };
    setQuestions((prev) => [...prev, duplicated]);
    setActiveIndex(questions.length);
    showToast(`Question ${activeIndex + 1} duplicated.`);
  };

  // Delete current question
  const handleDeleteQuestion = (idx: number) => {
    if (questions.length <= 1) {
      setErrorMessage('Assessment must contain at least one question.');
      return;
    }
    const filtered = questions.filter((_, i) => i !== idx);
    setQuestions(filtered);
    if (activeIndex >= filtered.length) {
      setActiveIndex(filtered.length - 1);
    }
    showToast(`Question ${idx + 1} deleted.`);
  };

  // Save questions (Draft or Publish)
  const handleSave = async (publish: boolean) => {
    setErrorMessage(null);

    // Validate that questions have statements
    for (let i = 0; i < questions.length; i++) {
      if (!questions[i].questionText.trim()) {
        setErrorMessage(`Question ${i + 1} statement cannot be empty.`);
        setActiveIndex(i);
        return;
      }
    }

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
        showToast(
          publish
            ? 'Assessment published to students successfully!'
            : 'MCQ questions draft saved.'
        );
        if (publish) {
          setTimeout(() => {
            router.push('/teacher/assignments');
          }, 1200);
        }
      } else {
        setErrorMessage(res.error?.message || 'Failed to save questions.');
      }
    } catch (err: any) {
      setErrorMessage(err.message || 'An error occurred while saving.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <>
      <TeacherHeader
        teacher={teacher}
        breadcrumbCurrent="MCQ Question Builder"
        searchPlaceholder="Search in questions..."
      />

      <main className="p-4 sm:p-6 lg:p-8 space-y-5 max-w-7xl w-full mx-auto">
        {/* Toast */}
        {toastMessage && (
          <div className="fixed bottom-6 right-6 z-50 flex items-center gap-3 px-5 py-3.5 bg-[#24212D] text-white rounded-xl shadow-2xl border border-white/10 animate-fade-in text-sm font-medium">
            <CheckCircle2 size={18} className="text-emerald-400 shrink-0" />
            <span>{toastMessage}</span>
          </div>
        )}

        {/* Back Link */}
        <div>
          <Link
            href="/teacher/assignments"
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#777386] hover:text-[#24212D] transition-colors"
          >
            <ArrowLeft size={14} />
            <span>Back to Assignments Hub</span>
          </Link>
        </div>

        {/* Top Header & Save Actions */}
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 pb-1">
          <div>
            <div className="flex items-center gap-2">
              <h1 className="text-2xl sm:text-3xl font-bold text-[#24212D] tracking-tight">
                MCQ Question Builder
              </h1>
              {assignment?.isPublished && (
                <span className="text-[11px] font-semibold px-2.5 py-0.5 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200">
                  Published
                </span>
              )}
            </div>
            <p className="text-sm text-[#777386] mt-1">
              {assignment
                ? `${assignment.title} • ${assignment.academicGroup?.name}`
                : 'Configure questions, set correct response keys, and add solution rationales.'}
            </p>
          </div>

          <div className="flex items-center gap-2.5 shrink-0">
            <button
              type="button"
              disabled={saving}
              onClick={() => handleSave(false)}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl border border-[#7655C9]/40 text-[#7655C9] bg-white text-xs font-semibold hover:bg-[#F0EBFA] transition-colors"
            >
              <Save size={14} />
              <span>Save Draft</span>
            </button>

            <button
              type="button"
              disabled={saving}
              onClick={() => handleSave(true)}
              className="inline-flex items-center gap-1.5 px-4.5 py-2 rounded-xl bg-[#7655C9] text-white text-xs font-semibold hover:bg-[#6042A8] transition-colors shadow-xs"
            >
              <Send size={14} />
              <span>{saving ? 'Publishing...' : 'Publish Assessment'}</span>
            </button>
          </div>
        </div>

        {/* Error Notification */}
        {errorMessage && (
          <div className="p-4 rounded-xl bg-rose-50 border border-rose-200 text-rose-800 text-sm flex items-center justify-between">
            <div className="flex items-center gap-2">
              <AlertCircle size={18} className="shrink-0 text-rose-600" />
              <span>{errorMessage}</span>
            </div>
            <button
              onClick={() => setErrorMessage(null)}
              className="text-xs font-semibold uppercase hover:underline ml-4"
            >
              Dismiss
            </button>
          </div>
        )}

        {/* Master-Detail Layout */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Left: Question Navigator (4 cols / 320px) */}
          <div className="lg:col-span-4 bg-white border border-[#EAE7F0] rounded-2xl overflow-hidden shadow-xs flex flex-col">
            <div className="p-4 border-b border-[#EAE7F0] flex items-center justify-between bg-[#FAF9FD]">
              <div className="flex items-center gap-2">
                <span className="text-xs font-bold text-[#24212D]">Questions</span>
                <span className="text-[11px] font-bold px-2 py-0.5 rounded-full bg-[#F0EBFA] text-[#7655C9]">
                  {questions.length}
                </span>
              </div>
              <button
                type="button"
                onClick={handleAddQuestion}
                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-[#7655C9] text-white text-xs font-semibold hover:bg-[#6042A8] transition-colors shadow-2xs"
              >
                <Plus size={13} />
                <span>Add Q</span>
              </button>
            </div>

            {/* Questions List */}
            <div className="divide-y divide-[#EAE7F0] max-h-[640px] overflow-y-auto">
              {questions.map((q, idx) => {
                const isActive = idx === activeIndex;
                const snippet = q.questionText
                  ? q.questionText.slice(0, 48) + (q.questionText.length > 48 ? '...' : '')
                  : 'Question text empty...';

                return (
                  <div
                    key={idx}
                    onClick={() => setActiveIndex(idx)}
                    className={`p-3.5 cursor-pointer transition-all flex items-start justify-between gap-3 group ${
                      isActive
                        ? 'bg-[#F0EBFA]/70 border-l-4 border-l-[#7655C9]'
                        : 'hover:bg-[#FAF9FC]'
                    }`}
                  >
                    <div className="min-w-0 space-y-1">
                      <div className="flex items-center gap-2">
                        <span
                          className={`text-xs font-bold ${
                            isActive ? 'text-[#7655C9]' : 'text-[#24212D]'
                          }`}
                        >
                          Question {String(idx + 1).padStart(2, '0')}
                        </span>
                        <span className="text-[10px] font-semibold px-2 py-0.2 rounded-md bg-white border border-[#EAE7F0] text-[#777386]">
                          1.0 Mark • Key {q.correctOption}
                        </span>
                      </div>
                      <p className="text-[11px] text-[#777386] truncate">{snippet}</p>
                    </div>

                    <div className="flex items-center gap-1 shrink-0 opacity-0 group-hover:opacity-100 transition-opacity">
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          handleDeleteQuestion(idx);
                        }}
                        className="p-1 rounded text-[#777386] hover:text-rose-600 hover:bg-rose-50"
                        title="Delete question"
                      >
                        <Trash2 size={13} />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Right: Focused Question Editor (8 cols) */}
          <div className="lg:col-span-8 bg-white border border-[#EAE7F0] rounded-2xl p-6 sm:p-7 shadow-xs space-y-6">
            {activeQuestion ? (
              <>
                {/* Editor Top Bar */}
                <div className="flex items-center justify-between border-b border-[#EAE7F0] pb-4">
                  <div className="flex items-center gap-2">
                    <span className="w-7 h-7 rounded-lg bg-[#7655C9] text-white flex items-center justify-center text-xs font-bold">
                      {activeIndex + 1}
                    </span>
                    <h2 className="text-base font-bold text-[#24212D]">
                      Question {activeIndex + 1} of {questions.length}
                    </h2>
                  </div>

                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={handleDuplicateQuestion}
                      className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-medium text-[#777386] hover:text-[#24212D] hover:bg-[#F7F6FA] rounded-lg border border-[#EAE7F0] transition-colors"
                    >
                      <Copy size={13} />
                      <span>Duplicate</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => handleDeleteQuestion(activeIndex)}
                      className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-medium text-rose-600 hover:bg-rose-50 rounded-lg border border-rose-200 transition-colors"
                    >
                      <Trash2 size={13} />
                      <span>Delete</span>
                    </button>
                  </div>
                </div>

                {/* Problem Statement */}
                <div className="space-y-1.5">
                  <label className="block text-xs font-semibold text-[#24212D]">
                    Problem Statement / Question Text <span className="text-rose-500">*</span>
                  </label>
                  <textarea
                    rows={4}
                    placeholder="Enter Cambridge-formatted multiple choice question problem statement..."
                    value={activeQuestion.questionText}
                    onChange={(e) => updateActiveQuestion('questionText', e.target.value)}
                    className="w-full p-3.5 rounded-xl border border-[#EAE7F0] text-sm text-[#24212D] placeholder-[#777386]/60 focus:outline-none focus:border-[#7655C9] focus:ring-1 focus:ring-[#7655C9] transition-all leading-relaxed"
                  />
                </div>

                {/* Answer Options */}
                <div className="space-y-3">
                  <div className="flex items-center justify-between">
                    <label className="block text-xs font-semibold text-[#24212D]">
                      Answer Options & Correct Response Key <span className="text-rose-500">*</span>
                    </label>
                    <span className="text-[11px] text-[#777386]">
                      Click radio button to mark as correct key
                    </span>
                  </div>

                  <div className="space-y-2.5">
                    {(['A', 'B', 'C', 'D'] as const).map((optKey) => {
                      const isCorrect = activeQuestion.correctOption === optKey;
                      const fieldName = `option${optKey}` as keyof QuestionItem;

                      return (
                        <div
                          key={optKey}
                          onClick={() => updateActiveQuestion('correctOption', optKey)}
                          className={`p-3 rounded-xl border transition-all flex items-center gap-3 cursor-pointer ${
                            isCorrect
                              ? 'bg-[#F0EBFA]/50 border-[#7655C9] shadow-xs'
                              : 'bg-white border-[#EAE7F0] hover:border-[#7655C9]/40'
                          }`}
                        >
                          {/* Radio Selector */}
                          <div className="shrink-0">
                            <div
                              className={`w-5 h-5 rounded-full border-2 flex items-center justify-center transition-all ${
                                isCorrect
                                  ? 'border-[#7655C9] bg-[#7655C9]'
                                  : 'border-[#CCC8D8] bg-white'
                              }`}
                            >
                              {isCorrect && (
                                <div className="w-2 h-2 rounded-full bg-white" />
                              )}
                            </div>
                          </div>

                          {/* Letter Badge */}
                          <span
                            className={`w-6 h-6 rounded-md flex items-center justify-center text-xs font-bold shrink-0 ${
                              isCorrect
                                ? 'bg-[#7655C9] text-white'
                                : 'bg-[#FAF9FC] text-[#777386] border border-[#EAE7F0]'
                            }`}
                          >
                            {optKey}
                          </span>

                          {/* Option Input */}
                          <input
                            type="text"
                            placeholder={`Enter Option ${optKey} description...`}
                            value={(activeQuestion[fieldName] as string) || ''}
                            onChange={(e) => updateActiveQuestion(fieldName, e.target.value)}
                            onClick={(e) => e.stopPropagation()}
                            className="flex-1 px-3 py-1.5 text-xs text-[#24212D] bg-transparent focus:outline-none focus:bg-white rounded-lg border border-transparent focus:border-[#7655C9]"
                          />

                          {/* Correct Key Badge */}
                          {isCorrect && (
                            <span className="shrink-0 text-[10px] font-bold px-2 py-0.5 rounded-full bg-[#7655C9] text-white flex items-center gap-1 shadow-2xs">
                              <CheckCircle2 size={11} />
                              Correct Key ✓
                            </span>
                          )}
                        </div>
                      );
                    })}
                  </div>
                </div>

                {/* Solution Rationale & Pedagogical Feedback */}
                <div className="space-y-1.5 pt-2">
                  <div className="flex items-center gap-1.5">
                    <label className="block text-xs font-semibold text-[#24212D]">
                      Solution Rationale & Pedagogical Feedback
                    </label>
                    <span className="text-[10px] text-[#777386]">
                      (Shown to students after submission)
                    </span>
                  </div>
                  <textarea
                    rows={3}
                    placeholder="Explain why the key is correct and clarify common conceptual errors or distractors..."
                    value={activeQuestion.solutionRationale}
                    onChange={(e) =>
                      updateActiveQuestion('solutionRationale', e.target.value)
                    }
                    className="w-full p-3.5 rounded-xl border border-[#EAE7F0] text-xs text-[#24212D] placeholder-[#777386]/60 focus:outline-none focus:border-[#7655C9] focus:ring-1 focus:ring-[#7655C9] transition-all leading-relaxed"
                  />
                </div>

                {/* Navigation Toolbar */}
                <div className="pt-4 border-t border-[#EAE7F0] flex items-center justify-between">
                  <button
                    type="button"
                    disabled={activeIndex === 0}
                    onClick={() => setActiveIndex((prev) => Math.max(0, prev - 1))}
                    className={`inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold rounded-xl border transition-colors ${
                      activeIndex === 0
                        ? 'opacity-40 cursor-not-allowed border-[#EAE7F0] text-[#777386]'
                        : 'border-[#EAE7F0] text-[#24212D] hover:bg-[#F7F6FA]'
                    }`}
                  >
                    <ChevronLeft size={14} />
                    <span>Previous Question</span>
                  </button>

                  <div className="text-xs font-semibold text-[#777386]">
                    Q{activeIndex + 1} of {questions.length}
                  </div>

                  {activeIndex < questions.length - 1 ? (
                    <button
                      type="button"
                      onClick={() =>
                        setActiveIndex((prev) => Math.min(questions.length - 1, prev + 1))
                      }
                      className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold rounded-xl bg-[#7655C9] text-white hover:bg-[#6042A8] transition-colors shadow-xs"
                    >
                      <span>Next Question</span>
                      <ChevronRight size={14} />
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={handleAddQuestion}
                      className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold rounded-xl bg-emerald-600 text-white hover:bg-emerald-700 transition-colors shadow-xs"
                    >
                      <Plus size={14} />
                      <span>Add Next Question</span>
                    </button>
                  )}
                </div>
              </>
            ) : (
              <div className="p-12 text-center text-[#777386] text-xs">
                No active question selected.
              </div>
            )}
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
          <div className="w-8 h-8 border-2 border-[#7655C9] border-t-transparent rounded-full animate-spin" />
        </div>
      }
    >
      <TeacherMCQBuilderContent />
    </Suspense>
  );
}
