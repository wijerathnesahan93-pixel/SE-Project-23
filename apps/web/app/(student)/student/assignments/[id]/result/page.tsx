'use client';

import React, { useState, useEffect, Suspense } from 'react';
import Link from 'next/link';
import { useParams } from 'next/navigation';
import {
  ChevronLeft,
  CheckCircle2,
  XCircle,
  Award,
  Sparkles,
  Clock,
  Download,
  Pencil,
} from 'lucide-react';
import { StudentHeader, StudentProfile } from '@/components/student';
import { fetchAPI } from '@/lib/api';
import { getStoredUser } from '@/lib/auth';

interface ResultData {
  assignment: {
    id: string;
    title: string;
    instructions: string;
    assignmentType: 'MCQ' | 'ESSAY';
    maxMark: number;
    subject: { name: string; code: string };
    topic: { name: string };
    teacher: { name: string };
  };
  submission: {
    id: string;
    status: string;
    score: number | null;
    percentage: number;
    diagnosticTier: string;
    tierColor: 'green' | 'amber' | 'red';
    feedback: string | null;
    submittedAt: string;
    submittedFileName: string | null;
    submissionNote: string | null;
  };
  mcqBreakdown: Array<{
    id: string;
    sortOrder: number;
    title: string;
    questionText: string;
    allocatedMarks: number;
    options: { A: string; B: string; C: string; D: string };
    selectedOption: string;
    correctOption: string;
    isCorrect: boolean;
    solutionRationale: string;
  }>;
}

function StudentAssessmentResultContent() {
  const params = useParams();
  const assignmentId = params.id as string;

  const [student, setStudent] = useState<StudentProfile>({
    id: 'usr_student',
    firstName: 'Student',
    lastName: '',
    fullName: 'Student Account',
    email: 'student@lpf.lk',
    initials: 'ST',
    studentCode: 'LPF-ST',
  });

  const [data, setData] = useState<ResultData | null>(null);
  const [loading, setLoading] = useState(true);

  // Load user
  useEffect(() => {
    const user = getStoredUser();
    if (user) {
      const firstName = user.firstName || 'Student';
      const lastName = user.lastName || '';
      setStudent({
        id: user.id || 'usr_student',
        firstName,
        lastName,
        fullName: `${firstName} ${lastName}`.trim(),
        email: user.email || 'student@lpf.lk',
        initials: `${firstName[0] || 'S'}${lastName[0] || 'T'}`.toUpperCase(),
        studentCode: `LPF-ST-${(user.id || '0284').slice(-4).toUpperCase()}`,
      });
    }
  }, []);

  // Fetch results
  useEffect(() => {
    if (!assignmentId) return;

    const loadResult = async () => {
      try {
        setLoading(true);
        const user = getStoredUser();
        const studentIdParam = user?.id ? `?studentId=${user.id}` : '';
        const res = await fetchAPI<ResultData>(`/student/assignments/${assignmentId}/result${studentIdParam}`);

        if (res.success && res.data) {
          setData(res.data);
        }
      } catch (err) {
        console.error('Failed to load assessment result:', err);
      } finally {
        setLoading(false);
      }
    };

    loadResult();
  }, [assignmentId]);

  if (loading) {
    return (
      <div className="min-h-screen bg-[#F8F9FC] flex flex-col items-center justify-center space-y-3">
        <div className="w-8 h-8 border-2 border-[#7655C9] border-t-transparent rounded-full animate-spin" />
        <p className="text-xs font-semibold text-gray-500">Retrieving assessment evaluation...</p>
      </div>
    );
  }

  if (!data) {
    return (
      <div className="min-h-screen bg-[#F8F9FC] p-8 flex flex-col items-center justify-center space-y-4">
        <p className="text-sm font-bold text-gray-800">Result Not Available</p>
        <Link
          href="/student/assignments"
          className="px-4 py-2 bg-[#7655C9] text-white text-xs font-bold rounded-xl"
        >
          Back to Assignments
        </Link>
      </div>
    );
  }

  const { assignment, submission, mcqBreakdown } = data;
  const isMCQ = assignment.assignmentType === 'MCQ';
  const isGraded = submission.status === 'GRADED';

  return (
    <>
      <StudentHeader
        student={student}
        breadcrumbCurrent="Assessment Evaluation"
        breadcrumbParent={{ label: 'Assignments', href: '/student/assignments' }}
      />

      <main className="p-6 sm:p-8 max-w-[1200px] w-full mx-auto space-y-6 select-none">
        {/* Back Link */}
        <div>
          <Link
            href="/student/assignments"
            className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-white border border-gray-200 text-xs font-semibold text-gray-700 hover:bg-gray-50 shadow-2xs transition-colors"
          >
            <ChevronLeft size={14} />
            <span>Back to Assignments</span>
          </Link>
        </div>

        {/* Score Banner Card */}
        <div className="bg-white rounded-2xl border border-gray-200 p-6 sm:p-8 shadow-2xs flex flex-col sm:flex-row sm:items-center justify-between gap-6 border-l-[6px] border-l-[#7655C9]">
          <div className="space-y-1.5">
            <div className="flex items-center gap-2">
              <span className="px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-[#F4F0FF] text-[#7655C9]">
                {isMCQ ? 'MCQ Assessment' : 'Coursework Submission'}
              </span>
              <span className="text-xs text-gray-400">•</span>
              <span className="text-xs font-semibold text-gray-600">
                {assignment.subject.name}
              </span>
            </div>
            <h1 className="text-lg sm:text-xl font-bold text-[#1F2937]">
              {assignment.title}
            </h1>
            <p className="text-xs text-gray-500">
              Evaluated Topic Tag: <strong className="text-[#7655C9]">{assignment.topic.name}</strong> • Instructor: {assignment.teacher.name}
            </p>
          </div>

          {/* Right Highlight Box */}
          <div className="p-4 rounded-2xl bg-[#FAF9FD] border border-purple-100 flex items-center gap-4 shrink-0">
            <div className="w-12 h-12 rounded-xl bg-[#7655C9] text-white flex items-center justify-center shrink-0">
              <Award size={24} />
            </div>
            <div>
              {isGraded ? (
                <>
                  <p className="text-xs text-gray-500 font-medium">Final Score Achieved</p>
                  <p className="text-lg sm:text-xl font-black text-gray-900">
                    {submission.score} / {assignment.maxMark}{' '}
                    <span className="text-sm font-bold text-[#7655C9]">
                      ({submission.percentage.toFixed(1)}%)
                    </span>
                  </p>
                  <span
                    className={`inline-block mt-1 px-2.5 py-0.5 rounded-full text-[10px] font-bold ${
                      submission.tierColor === 'green'
                        ? 'bg-[#ECFDF5] text-emerald-700'
                        : submission.tierColor === 'amber'
                        ? 'bg-[#FEF3C7] text-[#D97706]'
                        : 'bg-rose-50 text-rose-700'
                    }`}
                  >
                    {submission.diagnosticTier}
                  </span>
                </>
              ) : (
                <>
                  <p className="text-xs text-gray-500 font-medium">Submission Status</p>
                  <p className="text-base font-bold text-emerald-700">Submitted & Awaiting Grade</p>
                  <p className="text-[11px] text-gray-400">Teacher manual evaluation in progress</p>
                </>
              )}
            </div>
          </div>
        </div>

        {/* Content Breakdown Section */}
        {isMCQ ? (
          /* MCQ Question Breakdown */
          <div className="space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-bold text-[#1F2937]">
                Question-by-Question Solution Breakdown ({mcqBreakdown.length} Questions)
              </h2>
              <span className="text-xs text-gray-500">
                Correct: {mcqBreakdown.filter(q => q.isCorrect).length} / {mcqBreakdown.length}
              </span>
            </div>

            <div className="space-y-4">
              {mcqBreakdown.map((q) => (
                <div
                  key={q.id}
                  className={`bg-white rounded-2xl border p-5 sm:p-6 shadow-2xs space-y-4 transition-all ${
                    q.isCorrect ? 'border-gray-200' : 'border-rose-200 bg-rose-50/20'
                  }`}
                >
                  {/* Question Header */}
                  <div className="flex items-center justify-between gap-3">
                    <span className="text-xs font-bold text-gray-700">
                      Q{String(q.sortOrder).padStart(2, '0')}: {q.title}
                    </span>

                    {q.isCorrect ? (
                      <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-bold bg-[#ECFDF5] text-emerald-700">
                        <CheckCircle2 size={13} />
                        <span>Correct (+{q.allocatedMarks})</span>
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-bold bg-rose-100 text-rose-700">
                        <XCircle size={13} />
                        <span>Incorrect (0.0)</span>
                      </span>
                    )}
                  </div>

                  {/* Question Text */}
                  <p className="text-xs sm:text-sm font-bold text-gray-800">
                    {q.questionText}
                  </p>

                  {/* Options Comparison */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs">
                    {(['A', 'B', 'C', 'D'] as const).map((optKey) => {
                      const isStudentPick = q.selectedOption === optKey;
                      const isCorrectKey = q.correctOption === optKey;

                      return (
                        <div
                          key={optKey}
                          className={`p-2.5 rounded-xl border flex items-center justify-between gap-2 ${
                            isCorrectKey
                              ? 'border-emerald-300 bg-emerald-50/70 font-bold text-emerald-900'
                              : isStudentPick && !q.isCorrect
                              ? 'border-rose-300 bg-rose-50 text-rose-800 font-semibold'
                              : 'border-gray-200 bg-gray-50/50 text-gray-600'
                          }`}
                        >
                          <div className="flex items-center gap-2 min-w-0">
                            <span className="w-5 h-5 rounded-full bg-white border flex items-center justify-center text-[10px] font-bold shrink-0">
                              {optKey}
                            </span>
                            <span className="truncate">{q.options[optKey]}</span>
                          </div>

                          <div className="shrink-0 flex items-center gap-1">
                            {isStudentPick && (
                              <span className="px-1.5 py-0.5 rounded-md text-[10px] font-bold bg-gray-200 text-gray-700">
                                Your Pick
                              </span>
                            )}
                            {isCorrectKey && (
                              <span className="px-1.5 py-0.5 rounded-md text-[10px] font-bold bg-emerald-600 text-white">
                                Correct Key ✓
                              </span>
                            )}
                          </div>
                        </div>
                      );
                    })}
                  </div>

                  {/* Solution Rationale Explanation */}
                  {q.solutionRationale && (
                    <div className="p-3 rounded-xl bg-purple-50/70 border border-purple-100 text-xs text-gray-700 space-y-1">
                      <p className="font-bold text-[#7655C9] flex items-center gap-1.5">
                        <Sparkles size={13} />
                        <span>Teacher Solution Rationale:</span>
                      </p>
                      <p className="text-[11px] text-gray-600 leading-relaxed italic">
                        {q.solutionRationale}
                      </p>
                    </div>
                  )}
                </div>
              ))}
            </div>
          </div>
        ) : (
          /* Essay Submission Feedback & Details */
          <div className="space-y-6">
            {/* Coursework File Upload Info */}
            <div className="bg-white rounded-2xl border border-gray-200 p-6 shadow-2xs space-y-4">
              <h2 className="text-sm font-bold text-[#1F2937]">Your Submitted Coursework</h2>

              <div className="p-4 rounded-xl border border-gray-200 bg-gray-50 flex items-center justify-between gap-4">
                <div className="flex items-center gap-3 min-w-0">
                  <div className="w-10 h-10 rounded-xl bg-rose-100 text-rose-600 flex items-center justify-center font-bold text-xs shrink-0">
                    PDF
                  </div>
                  <div className="min-w-0">
                    <p className="text-xs font-bold text-gray-800 truncate">
                      {submission.submittedFileName || 'Coursework_Submission.pdf'}
                    </p>
                    <p className="text-[11px] text-gray-500">
                      Uploaded on{' '}
                      {new Date(submission.submittedAt).toLocaleDateString('en-GB', {
                        day: 'numeric',
                        month: 'short',
                        year: 'numeric',
                        hour: '2-digit',
                        minute: '2-digit',
                      })}
                    </p>
                  </div>
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={async () => {
                      try {
                        const res = await fetch(
                          `/api/v1/student/assignments/${assignmentId}/download`,
                          { credentials: 'include' }
                        );
                        if (!res.ok) return;
                        const blob = await res.blob();
                        const url = URL.createObjectURL(blob);
                        const a = document.createElement('a');
                        a.href = url;
                        a.download = submission.submittedFileName || 'Coursework.pdf';
                        document.body.appendChild(a);
                        a.click();
                        a.remove();
                        URL.revokeObjectURL(url);
                      } catch (err) {
                        console.error('Download failed:', err);
                      }
                    }}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-gray-200 text-xs font-semibold text-gray-700 hover:bg-[#F4F0FF] hover:text-[#7655C9] hover:border-[#7655C9] transition-all cursor-pointer"
                  >
                    <Download size={13} />
                    <span>Download</span>
                  </button>
                  {!isGraded && (
                    <Link
                      href="/student/assignments"
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#F4F0FF] hover:bg-[#E5DCF8] text-[#7655C9] text-xs font-bold transition-all"
                      title="Return to assignments to upload a replacement file"
                    >
                      <Pencil size={12} />
                      <span>Edit / Replace</span>
                    </Link>
                  )}
                  <span className="px-3 py-1 rounded-full text-xs font-bold bg-emerald-100 text-emerald-800">
                    Receipt Verified ✓
                  </span>
                </div>
              </div>

              {submission.submissionNote && (
                <div className="p-3.5 rounded-xl bg-gray-50 border border-gray-200 text-xs text-gray-700 space-y-1">
                  <span className="font-bold text-gray-800">Your Submission Note:</span>
                  <p className="text-gray-600 italic leading-relaxed">
                    &quot;{submission.submissionNote}&quot;
                  </p>
                </div>
              )}
            </div>

            {/* Teacher Qualitative Feedback */}
            {isGraded ? (
              <div className="bg-white rounded-2xl border border-gray-200 p-6 shadow-2xs space-y-3">
                <h2 className="text-sm font-bold text-[#1F2937]">Teacher Evaluation & Feedback</h2>
                <div className="p-4 rounded-xl bg-emerald-50/60 border border-emerald-200 text-xs text-gray-800 space-y-2">
                  <div className="flex items-center justify-between text-xs font-bold text-emerald-900">
                    <span>Teacher Qualitative Feedback ({assignment.teacher.name})</span>
                    <span>
                      Awarded: {submission.score} / {assignment.maxMark} ({submission.percentage.toFixed(1)}%)
                    </span>
                  </div>
                  <p className="text-gray-700 leading-relaxed italic text-xs">
                    &quot;{submission.feedback || 'Well researched and structured coursework assignment.'}&quot;
                  </p>
                </div>

                <div className="p-3 rounded-xl bg-[#F4F0FF] border border-purple-100 text-xs text-[#7655C9] font-semibold">
                  Evidence Recorded: Student topic performance in &quot;{assignment.topic.name}&quot; has been recorded as{' '}
                  <strong>{submission.diagnosticTier}</strong>.
                </div>
              </div>
            ) : (
              <div className="bg-white rounded-2xl border border-dashed border-gray-200 p-8 text-center space-y-2">
                <Clock size={28} className="mx-auto text-amber-500" />
                <h3 className="text-sm font-bold text-gray-800">Awaiting Teacher Grading</h3>
                <p className="text-xs text-gray-500 max-w-md mx-auto">
                  Your instructor ({assignment.teacher.name}) has received your file. You will receive teacher qualitative comments and your normalized topic marks here as soon as evaluation is completed.
                </p>
              </div>
            )}
          </div>
        )}
      </main>
    </>
  );
}

export default function StudentAssessmentResultPage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen bg-[#F8F9FC] flex items-center justify-center">
          <div className="w-8 h-8 border-2 border-[#7655C9] border-t-transparent rounded-full animate-spin" />
        </div>
      }
    >
      <StudentAssessmentResultContent />
    </Suspense>
  );
}
