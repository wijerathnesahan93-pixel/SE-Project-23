'use client';

import React, { useState, useEffect, Suspense, useMemo } from 'react';
import Link from 'next/link';
import { useParams, useRouter } from 'next/navigation';
import {
  ChevronLeft,
  ChevronRight,
  Clock,
  AlertTriangle,
  X,
} from 'lucide-react';
import { fetchAPI } from '@/lib/api';
import { getStoredUser } from '@/lib/auth';
import { useUnsavedChangesGuard } from '@/hooks/useUnsavedChangesGuard';

interface QuestionItem {
  id: string;
  sort_order: number;
  title?: string;
  question_text: string;
  allocated_marks: number | string;
  image_url?: string;
  option_a: string;
  option_b: string;
  option_c: string;
  option_d: string;
}

interface AssignmentData {
  id: string;
  title: string;
  instructions: string;
  deadline: string;
  subject: { id: string; name: string; code: string };
  topic: { id: string; name: string };
  academicGroup: { id: string; name: string };
}

const DEFAULT_MCQ_DURATION_SECONDS = 1800; // 30 mins

function ActiveMCQAttemptContent() {
  const router = useRouter();
  const params = useParams();
  const assignmentId = params.id as string;

  const [assignment, setAssignment] = useState<AssignmentData | null>(null);
  const [questions, setQuestions] = useState<QuestionItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [currentQuestionIndex, setCurrentQuestionIndex] = useState(0);

  // Store selected answers: { [questionId]: 'A' | 'B' | 'C' | 'D' }
  const [answers, setAnswers] = useState<Record<string, 'A' | 'B' | 'C' | 'D'>>({});
  const [draftStorageKey, setDraftStorageKey] = useState<string | null>(null);
  const [confirmSubmitModal, setConfirmSubmitModal] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  // Timer countdown derived from server-side attemptStartedAt (survives F5 reload)
  const [secondsRemaining, setSecondsRemaining] = useState(DEFAULT_MCQ_DURATION_SECONDS);

  // Load questions and assignment from live API
  useEffect(() => {
    if (!assignmentId) return;

    const loadAssessment = async () => {
      try {
        setLoading(true);
        const user = getStoredUser();
        const studentKey = user?.id || 'anon';
        const storageKey = `lpf_mcq_draft_${studentKey}_${assignmentId}`;
        setDraftStorageKey(storageKey);

        const studentIdParam = user?.id ? `?studentId=${user.id}` : '';
        const res = await fetchAPI<{
          assignment: AssignmentData;
          questions: QuestionItem[];
          isAlreadySubmitted: boolean;
          attemptStartedAt?: string;
        }>(`/student/assignments/${assignmentId}/mcq${studentIdParam}`);

        if (res.success && res.data) {
          if (res.data.isAlreadySubmitted) {
            try {
              window.sessionStorage.removeItem(storageKey);
            } catch {}
            router.push(`/student/assignments/${assignmentId}/result`);
            return;
          }
          const loadedQuestions = res.data.questions || [];
          setAssignment(res.data.assignment);
          setQuestions(loadedQuestions);

          // Restore auto-saved answers from sessionStorage (valid question IDs only)
          try {
            const rawDraft = window.sessionStorage.getItem(storageKey);
            if (rawDraft) {
              const parsed = JSON.parse(rawDraft) as Record<string, 'A' | 'B' | 'C' | 'D'>;
              const validQIds = new Set(loadedQuestions.map((q) => q.id));
              const restored: Record<string, 'A' | 'B' | 'C' | 'D'> = {};
              for (const [qId, opt] of Object.entries(parsed)) {
                if (validQIds.has(qId) && ['A', 'B', 'C', 'D'].includes(opt)) {
                  restored[qId] = opt;
                }
              }
              setAnswers(restored);
            }
          } catch {}

          // Compute remaining seconds from server-side attemptStartedAt so F5 cannot reset timer
          const startedMs = res.data.attemptStartedAt
            ? Date.parse(res.data.attemptStartedAt)
            : NaN;
          let computedRemaining = DEFAULT_MCQ_DURATION_SECONDS;
          if (!Number.isNaN(startedMs)) {
            const elapsedSec = Math.max(0, Math.floor((Date.now() - startedMs) / 1000));
            computedRemaining = Math.max(0, DEFAULT_MCQ_DURATION_SECONDS - elapsedSec);
          }
          if (res.data.assignment?.deadline) {
            const deadlineMs = Date.parse(res.data.assignment.deadline);
            if (!Number.isNaN(deadlineMs)) {
              const untilDeadlineSec = Math.max(0, Math.floor((deadlineMs - Date.now()) / 1000));
              computedRemaining = Math.min(computedRemaining, untilDeadlineSec);
            }
          }
          setSecondsRemaining(computedRemaining);
        }
      } catch (err) {
        console.error('Failed to load MCQ assessment:', err);
      } finally {
        setLoading(false);
      }
    };

    loadAssessment();
  }, [assignmentId, router]);

  // Persist selected answers to sessionStorage whenever they change
  useEffect(() => {
    if (!draftStorageKey || loading) return;
    try {
      window.sessionStorage.setItem(draftStorageKey, JSON.stringify(answers));
    } catch {}
  }, [answers, draftStorageKey, loading]);

  // Timer countdown
  useEffect(() => {
    const timer = setInterval(() => {
      setSecondsRemaining((prev) => (prev > 0 ? prev - 1 : 0));
    }, 1000);
    return () => clearInterval(timer);
  }, []);

  const formatTimer = (totalSeconds: number) => {
    const mins = Math.floor(totalSeconds / 60);
    const secs = totalSeconds % 60;
    return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
  };

  // Current active question
  const currentQ = questions[currentQuestionIndex];
  const totalQuestions = questions.length;

  // Answered count & percentage
  const answeredCount = useMemo(() => {
    return Object.keys(answers).filter((k) => !!answers[k]).length;
  }, [answers]);

  // Warn before accidental refresh or closing tab while MCQ attempt has unsubmitted answers
  useUnsavedChangesGuard(!submitting && !loading && answeredCount > 0, {
    message: 'Your MCQ attempt is still in progress. Are you sure you want to leave before submitting?',
    interceptLinks: true,
  });

  const progressPercentage = totalQuestions > 0 ? Math.round((answeredCount / totalQuestions) * 100) : 0;
  const pendingCount = Math.max(0, totalQuestions - answeredCount);

  // Option selection
  const handleSelectOption = (opt: 'A' | 'B' | 'C' | 'D') => {
    if (!currentQ) return;
    setAnswers((prev) => ({
      ...prev,
      [currentQ.id]: opt,
    }));
  };

  const handleClearChoice = () => {
    if (!currentQ) return;
    setAnswers((prev) => {
      const copy = { ...prev };
      delete copy[currentQ.id];
      return copy;
    });
  };

  // Submit test
  const handleFinalSubmit = async () => {
    try {
      setSubmitting(true);
      const user = getStoredUser();
      const res = await fetchAPI<Record<string, unknown>>(`/student/assignments/${assignmentId}/mcq-submit`, {
        method: 'POST',
        body: JSON.stringify({
          studentId: user?.id || 'usr_student',
          answers,
        }),
      });

      if (res.success) {
        if (draftStorageKey) {
          try {
            window.sessionStorage.removeItem(draftStorageKey);
          } catch {}
        }
        router.push(`/student/assignments/${assignmentId}/result`);
      } else {
        alert(res.error?.message || 'Failed to submit your assessment. Please try again.');
      }
    } catch (err) {
      console.error('Failed to submit MCQ assessment:', err);
      alert('Error submitting your assessment. Please try again.');
    } finally {
      setSubmitting(false);
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-[#F8F9FC] flex flex-col items-center justify-center space-y-3">
        <div className="w-8 h-8 border-2 border-[#7655C9] border-t-transparent rounded-full animate-spin" />
        <p className="text-xs font-semibold text-gray-500">Preparing assessment session...</p>
      </div>
    );
  }

  if (!currentQ || questions.length === 0) {
    return (
      <div className="min-h-screen bg-[#F8F9FC] p-8 flex flex-col items-center justify-center space-y-4">
        <p className="text-sm font-bold text-gray-800">No Questions Found for this Assessment</p>
        <Link
          href="/student/assignments"
          className="px-4 py-2 bg-[#7655C9] text-white text-xs font-bold rounded-xl"
        >
          Return to Assignments
        </Link>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#F8F9FC] flex flex-col select-none">
      {/* Top Navigation Bar matching media_1793205266995_06944e59.png */}
      <header className="h-[72px] bg-white border-b border-[#EAE7F0] px-6 sm:px-8 flex items-center justify-between gap-4 sticky top-0 z-30">
        {/* Left: Back Link + Breadcrumb */}
        <div className="flex items-center gap-3">
          <Link
            href="/student/assignments"
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-gray-50 hover:bg-gray-100 border border-gray-200 text-xs font-semibold text-gray-700 transition-colors"
          >
            <ChevronLeft size={14} />
            <span>Back to List</span>
          </Link>
          <div className="hidden sm:flex items-center gap-2 text-xs font-semibold text-gray-400">
            <span>Assignments</span>
            <span>/</span>
            <span className="text-gray-900 font-bold">Active MCQ Attempt</span>
          </div>
        </div>

        {/* Center: US-065 Anti-Cheat AI Lock Banner */}
        <div className="hidden md:flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-rose-50 border border-rose-200 text-rose-700 text-xs font-bold shadow-2xs">
          <span className="w-2 h-2 rounded-full bg-rose-500 animate-pulse" />
          <span>AI Assistant Locked During Active MCQ</span>
        </div>

        {/* Right: Live Timer + Due Date */}
        <div className="flex items-center gap-3">
          <div className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-[#F4F0FF] border border-purple-100 text-[#7655C9] text-xs font-bold">
            <Clock size={14} />
            <span>{formatTimer(secondsRemaining)} Remaining</span>
          </div>
          <span className="hidden lg:inline text-xs font-semibold text-gray-500">
            Due: Today, 11:59 PM
          </span>
        </div>
      </header>

      {/* Main Container */}
      <main className="p-6 sm:p-8 max-w-[1400px] w-full mx-auto space-y-6 flex-1 flex flex-col">
        {/* Assessment Header Title Row matching media_1793205266995_06944e59.png */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h1 className="text-lg font-bold text-[#1F2937]">
              {assignment?.title || 'MCQ Assessment'}
            </h1>
            <p className="text-xs text-[#6B7280] mt-0.5">
              {assignment?.subject?.name} • {totalQuestions} Questions • Auto-evaluated by backend upon submission
            </p>
          </div>

          <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full bg-[#F4F0FF] text-[#7655C9] text-xs font-bold w-fit">
            <span className="w-2 h-2 rounded-full bg-[#7655C9]" />
            <span>Academic Level/Group: {assignment?.academicGroup?.name || 'Class'}</span>
          </div>
        </div>

        {/* Dual-Column Workspace Layout */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start flex-1">
          {/* Left Column: Active Question Workspace (8 Columns) */}
          <div className="lg:col-span-8 bg-white rounded-2xl border border-gray-200 p-6 sm:p-8 shadow-2xs space-y-6">
            {/* Question Badge */}
            <div className="flex items-center justify-between">
              <span className="px-3 py-1 rounded-full text-xs font-bold bg-[#7655C9] text-white">
                Question {String(currentQuestionIndex + 1).padStart(2, '0')} of {String(totalQuestions).padStart(2, '0')}
              </span>
              <span className="text-xs font-semibold text-gray-500">
                Mark Allocation: {currentQ.allocated_marks ?? '1.0'}
              </span>
            </div>

            {/* Question Text */}
            <div className="space-y-1.5">
              <h2 className="text-base sm:text-lg font-bold text-[#1F2937] leading-relaxed">
                {currentQ.question_text}
              </h2>
              <p className="text-xs text-[#6B7280]">
                Choose the single correct option. Your selection is automatically saved as you navigate.
              </p>
            </div>

            {/* Question Diagram Image if uploaded */}
            {currentQ.image_url && (
              <div className="p-3 bg-gray-50 rounded-xl border border-gray-200 max-w-md">
                <img
                  src={currentQ.image_url}
                  alt="Question Diagram"
                  className="max-h-[200px] w-auto rounded-lg mx-auto object-contain"
                />
              </div>
            )}

            {/* 4 Options Cards matching media_1793205266995_06944e59.png */}
            <div className="space-y-3 pt-2">
              {[
                { key: 'A', text: currentQ.option_a },
                { key: 'B', text: currentQ.option_b },
                { key: 'C', text: currentQ.option_c },
                { key: 'D', text: currentQ.option_d },
              ].map(({ key, text }) => {
                const isSelected = answers[currentQ.id] === key;

                return (
                  <div
                    key={key}
                    onClick={() => handleSelectOption(key as 'A' | 'B' | 'C' | 'D')}
                    className={`p-4 rounded-xl border transition-all flex items-center justify-between gap-4 cursor-pointer ${
                      isSelected
                        ? 'border-2 border-[#7655C9] bg-[#FAF9FD] shadow-2xs'
                        : 'border-gray-200 hover:border-gray-300 bg-white'
                    }`}
                  >
                    <div className="flex items-center gap-3.5 min-w-0">
                      {/* Letter / Radio Circle */}
                      <div
                        className={`w-7 h-7 rounded-full flex items-center justify-center text-xs font-bold shrink-0 transition-colors ${
                          isSelected
                            ? 'bg-[#7655C9] text-white'
                            : 'bg-gray-100 text-gray-600'
                        }`}
                      >
                        {key}
                      </div>
                      <span className="text-xs sm:text-sm font-semibold text-[#1F2937] truncate">
                        {text}
                      </span>
                    </div>

                    {isSelected && (
                      <span className="px-2.5 py-0.5 rounded-full text-xs font-bold bg-[#7655C9] text-white shrink-0">
                        Selected
                      </span>
                    )}
                  </div>
                );
              })}
            </div>

            {/* Bottom Question Controls */}
            <div className="pt-4 border-t border-gray-100 flex items-center justify-between gap-3">
              <button
                type="button"
                disabled={currentQuestionIndex === 0}
                onClick={() => setCurrentQuestionIndex((prev) => Math.max(0, prev - 1))}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-gray-100 hover:bg-gray-200 disabled:opacity-40 text-xs font-bold text-gray-700 transition-colors"
              >
                <ChevronLeft size={14} />
                <span>Previous</span>
              </button>

              <button
                type="button"
                onClick={handleClearChoice}
                className="px-4 py-2 rounded-xl border border-gray-200 hover:bg-gray-50 text-xs font-semibold text-gray-600 transition-colors"
              >
                Clear Choice
              </button>

              <button
                type="button"
                onClick={() => {
                  if (currentQuestionIndex < totalQuestions - 1) {
                    setCurrentQuestionIndex((prev) => prev + 1);
                  } else {
                    setConfirmSubmitModal(true);
                  }
                }}
                className="inline-flex items-center gap-1.5 px-5 py-2 rounded-xl bg-[#7655C9] hover:bg-[#6442B5] text-white text-xs font-bold shadow-xs transition-colors"
              >
                <span>{currentQuestionIndex < totalQuestions - 1 ? 'Next Question' : 'Finish & Submit'}</span>
                <ChevronRight size={14} />
              </button>
            </div>
          </div>

          {/* Right Column: Question Navigator & Submit Panel (4 Columns) matching media_1793205266995_06944e59.png */}
          <div className="lg:col-span-4 bg-white rounded-2xl border border-gray-200 p-6 shadow-2xs space-y-6">
            <div>
              <h3 className="text-sm font-bold text-[#1F2937]">Question Navigator</h3>
              <p className="text-xs text-[#6B7280] mt-0.5">
                Jump to any question in this assessment
              </p>
            </div>

            {/* Progress Bar */}
            <div className="space-y-1.5">
              <div className="flex items-center justify-between text-xs font-bold">
                <span className="text-gray-700">
                  Progress: {answeredCount} of {totalQuestions} Answered
                </span>
                <span className="text-[#7655C9]">{progressPercentage}%</span>
              </div>
              <div className="w-full h-2 rounded-full bg-gray-100 overflow-hidden">
                <div
                  className="h-full rounded-full bg-[#7655C9] transition-all duration-300"
                  style={{ width: `${progressPercentage}%` }}
                />
              </div>
            </div>

            {/* 15-Grid Palette Buttons (5 Columns) */}
            <div className="grid grid-cols-5 gap-2.5">
              {questions.map((q, idx) => {
                const isAnswered = !!answers[q.id];
                const isCurrent = idx === currentQuestionIndex;

                return (
                  <button
                    key={q.id}
                    type="button"
                    onClick={() => setCurrentQuestionIndex(idx)}
                    className={`h-10 rounded-xl text-xs font-bold transition-all flex items-center justify-center ${
                      isCurrent
                        ? 'border-2 border-[#7655C9] text-[#7655C9] bg-[#F4F0FF] shadow-xs'
                        : isAnswered
                        ? 'bg-[#7655C9] text-white shadow-2xs hover:bg-[#6442B5]'
                        : 'bg-gray-50 border border-gray-200 text-gray-700 hover:bg-gray-100'
                    }`}
                  >
                    {idx + 1}
                  </button>
                );
              })}
            </div>

            {/* Palette Legend matching media_1793205266995_06944e59.png */}
            <div className="flex items-center justify-between text-[11px] text-[#6B7280] pt-2 border-t border-gray-100">
              <div className="flex items-center gap-1.5">
                <span className="w-3 h-3 rounded-xs bg-[#7655C9]" />
                <span>Answered ({answeredCount})</span>
              </div>
              <div className="flex items-center gap-1.5">
                <span className="w-3 h-3 rounded-xs border-2 border-[#7655C9] bg-[#F4F0FF]" />
                <span>Current (1)</span>
              </div>
              <div className="flex items-center gap-1.5">
                <span className="w-3 h-3 rounded-xs bg-gray-100 border border-gray-200" />
                <span>Pending ({pendingCount})</span>
              </div>
            </div>

            {/* Primary Submit Button */}
            <div className="pt-2 space-y-2">
              <button
                type="button"
                onClick={() => setConfirmSubmitModal(true)}
                className="w-full py-3 rounded-xl bg-[#7655C9] hover:bg-[#6442B5] text-white text-xs font-bold shadow-xs transition-colors"
              >
                Submit MCQ Assignment
              </button>
              <p className="text-[11px] text-[#6B7280] text-center leading-relaxed">
                Once submitted, you cannot re-attempt. Score and correct keys will be displayed immediately.
              </p>
            </div>
          </div>
        </div>
      </main>

      {/* Confirmation Submit Modal */}
      {confirmSubmitModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/40 backdrop-blur-xs">
          <div className="bg-white rounded-2xl max-w-md w-full p-6 shadow-2xl border border-gray-200 space-y-4">
            <div className="flex items-center justify-between border-b border-gray-100 pb-3">
              <h3 className="text-sm font-bold text-[#1F2937]">Confirm Submission</h3>
              <button
                type="button"
                onClick={() => setConfirmSubmitModal(false)}
                className="text-gray-400 hover:text-gray-700"
              >
                <X size={18} />
              </button>
            </div>

            <div className="space-y-2 text-xs text-gray-600 leading-relaxed">
              <p>
                You have answered <strong className="text-gray-900">{answeredCount}</strong> of{' '}
                <strong className="text-gray-900">{totalQuestions}</strong> questions.
              </p>
              {pendingCount > 0 && (
                <div className="p-3 rounded-xl bg-amber-50 border border-amber-200 text-amber-800 flex items-center gap-2">
                  <AlertTriangle size={16} className="shrink-0" />
                  <span>You still have {pendingCount} unanswered question(s).</span>
                </div>
              )}
              <p>
                Are you ready to submit your assessment? Once submitted, your score will be auto-evaluated and recorded.
              </p>
            </div>

            <div className="flex items-center justify-end gap-3 pt-2">
              <button
                type="button"
                onClick={() => setConfirmSubmitModal(false)}
                className="px-4 py-2 text-xs font-semibold text-gray-600 hover:bg-gray-100 rounded-xl"
              >
                Return to Quiz
              </button>
              <button
                type="button"
                disabled={submitting}
                onClick={handleFinalSubmit}
                className="px-5 py-2 bg-[#7655C9] hover:bg-[#6442B5] text-white text-xs font-bold rounded-xl shadow-xs"
              >
                {submitting ? 'Submitting...' : 'Yes, Submit Now'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

export default function ActiveMCQAttemptPage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen bg-[#F8F9FC] flex items-center justify-center">
          <div className="w-8 h-8 border-2 border-[#7655C9] border-t-transparent rounded-full animate-spin" />
        </div>
      }
    >
      <ActiveMCQAttemptContent />
    </Suspense>
  );
}
