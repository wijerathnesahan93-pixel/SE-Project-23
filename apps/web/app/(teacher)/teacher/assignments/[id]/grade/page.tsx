'use client';

import React, { useState, useEffect, Suspense, useMemo } from 'react';
import Link from 'next/link';
import { useParams, useRouter } from 'next/navigation';
import {
  ArrowLeft,
  Search,
  Download,
  FileText,
  CheckCircle2,
  AlertCircle,
  Clock,
  User,
  Save,
  ChevronRight,
  MessageSquare,
  Sparkles,
  ExternalLink,
} from 'lucide-react';
import { TeacherHeader, TeacherProfile } from '@/components/teacher';
import { fetchAPI } from '@/lib/api';
import { getStoredUser } from '@/lib/auth';

interface SubmissionItem {
  id: string;
  student: {
    id: string;
    fullName: string;
    initials: string;
    studentCode: string;
    email: string;
  };
  status: 'SUBMITTED' | 'GRADED';
  submittedAt: string;
  awardedMark: number | null;
  percentage: number | null;
  feedback: string;
  submittedFile: {
    id: string;
    fileName: string;
    fileUrl: string;
    fileSizeFormatted: string;
  };
  studentNote?: string;
}

interface AssignmentDetail {
  id: string;
  title: string;
  instructions: string;
  assignmentType: string;
  maxMark: number;
  deadline: string;
  academicGroup: { id: string; name: string };
  subject: { id: string; name: string; code: string };
}

function TeacherGradingHubContent() {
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
  const [submissions, setSubmissions] = useState<SubmissionItem[]>([]);
  const [selectedSubId, setSelectedSubId] = useState<string | null>(null);
  const [tabFilter, setTabFilter] = useState<'AWAITING' | 'GRADED' | 'ALL'>('AWAITING');
  const [searchQuery, setSearchQuery] = useState('');
  const [loading, setLoading] = useState(true);
  const [savingGrade, setSavingGrade] = useState(false);

  // Inspector form states
  const [inputMark, setInputMark] = useState<string>('');
  const [feedbackText, setFeedbackText] = useState<string>('');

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

  // Fetch assignment & submissions
  const loadData = async () => {
    try {
      setLoading(true);
      const asgRes = await fetchAPI<AssignmentDetail>(`/teacher/assignments/${assignmentId}`);
      if (asgRes.success && asgRes.data) {
        setAssignment(asgRes.data);
      }

      const subsRes = await fetchAPI<SubmissionItem[]>(`/teacher/assignments/${assignmentId}/submissions`);
      if (subsRes.success && Array.isArray(subsRes.data)) {
        setSubmissions(subsRes.data);
        if (subsRes.data.length > 0) {
          // Select first pending student if available, else first student
          const firstPending = subsRes.data.find((s) => s.status !== 'GRADED');
          setSelectedSubId(firstPending ? firstPending.id : subsRes.data[0].id);
        }
      }
    } catch (err: any) {
      console.error('Failed to load grading hub:', err);
      setErrorMessage('Failed to load submissions. Please check connection.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (assignmentId) {
      loadData();
    }
  }, [assignmentId]);

  // Find currently active submission
  const currentSubmission = useMemo(() => {
    return submissions.find((s) => s.id === selectedSubId) || null;
  }, [submissions, selectedSubId]);

  // Sync form inputs when active submission changes
  useEffect(() => {
    if (currentSubmission) {
      setInputMark(currentSubmission.awardedMark !== null ? String(currentSubmission.awardedMark) : '');
      setFeedbackText(currentSubmission.feedback || '');
    }
  }, [currentSubmission]);

  // Filtered submissions queue
  const filteredSubmissions = useMemo(() => {
    return submissions.filter((s) => {
      if (tabFilter === 'AWAITING' && s.status === 'GRADED') return false;
      if (tabFilter === 'GRADED' && s.status !== 'GRADED') return false;
      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase().trim();
        const matchName = s.student.fullName.toLowerCase().includes(q);
        const matchCode = s.student.studentCode.toLowerCase().includes(q);
        if (!matchName && !matchCode) return false;
      }
      return true;
    });
  }, [submissions, tabFilter, searchQuery]);

  // Metric counts
  const awaitingCount = submissions.filter((s) => s.status !== 'GRADED').length;
  const gradedCount = submissions.filter((s) => s.status === 'GRADED').length;

  const showToast = (msg: string) => {
    setToastMessage(msg);
    setTimeout(() => setToastMessage(null), 3500);
  };

  // Live percentage calculation
  const maxMark = assignment?.maxMark || 100;
  const parsedMark = parseFloat(inputMark);
  const livePercentage = !isNaN(parsedMark) && maxMark > 0 ? (parsedMark / maxMark) * 100 : null;

  let tierLabel = '';
  let tierColorClass = 'bg-slate-100 text-slate-700 border-slate-200';
  if (livePercentage !== null) {
    if (livePercentage >= 75) {
      tierLabel = 'Very Good';
      tierColorClass = 'bg-emerald-50 text-emerald-700 border-emerald-200';
    } else if (livePercentage >= 50) {
      tierLabel = 'Good';
      tierColorClass = 'bg-amber-50 text-amber-700 border-amber-200';
    } else {
      tierLabel = 'Weak / Needs Attention';
      tierColorClass = 'bg-rose-50 text-rose-700 border-rose-200';
    }
  }

  // Save mark & feedback
  const handleSaveMark = async (advanceNext: boolean) => {
    if (!currentSubmission) return;

    if (inputMark === '' || isNaN(parsedMark) || parsedMark < 0) {
      setErrorMessage('Please enter a valid positive score.');
      return;
    }

    try {
      setSavingGrade(true);
      const res = await fetchAPI<any>(`/teacher/assignments/${assignmentId}/grade`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          submissionId: currentSubmission.id,
          awardedMark: parsedMark,
          feedback: feedbackText.trim(),
        }),
      });

      if (res.success) {
        showToast(`Mark recorded for ${currentSubmission.student.fullName}.`);

        // Update local state
        setSubmissions((prev) =>
          prev.map((s) => {
            if (s.id === currentSubmission.id) {
              return {
                ...s,
                status: 'GRADED',
                awardedMark: parsedMark,
                percentage: parseFloat((livePercentage || 0).toFixed(1)),
                feedback: feedbackText.trim(),
              };
            }
            return s;
          })
        );

        // If Advance Next requested, find the next awaiting student
        if (advanceNext) {
          const nextPending = submissions.find(
            (s) => s.id !== currentSubmission.id && s.status !== 'GRADED'
          );
          if (nextPending) {
            setSelectedSubId(nextPending.id);
          } else {
            showToast('All pending submissions for this assignment have been graded!');
          }
        }
      } else {
        setErrorMessage(res.error?.message || 'Failed to record mark.');
      }
    } catch (err: any) {
      setErrorMessage(err.message || 'Error occurred while saving grade.');
    } finally {
      setSavingGrade(false);
    }
  };

  return (
    <>
      <TeacherHeader
        teacher={teacher}
        breadcrumbCurrent="Grading Hub"
        searchPlaceholder="Search in grading queue..."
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

        {/* Page Title & Context Header */}
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 pb-1">
          <div>
            <h1 className="text-2xl sm:text-3xl font-bold text-[#24212D] tracking-tight">
              {assignment?.title || 'Essay Marking & Grading Hub'}
            </h1>
            <p className="text-sm text-[#777386] mt-1">
              {assignment?.academicGroup?.name} •{' '}
              <strong className="text-[#24212D]">{submissions.length} Submitted</strong> (
              <span className="text-amber-600 font-semibold">
                {awaitingCount} Pending Marking
              </span>
              )
            </p>
          </div>

          <div className="flex items-center gap-2">
            <span className="text-xs font-semibold px-3 py-1.5 rounded-xl bg-white border border-[#EAE7F0] text-[#777386]">
              Maximum: {maxMark} Marks
            </span>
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

        {/* Dual-Pane Layout */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Left Pane: Submissions Queue (5 cols / 420px) */}
          <div className="lg:col-span-5 bg-white border border-[#EAE7F0] rounded-2xl overflow-hidden shadow-xs flex flex-col">
            {/* Queue Filter Tabs */}
            <div className="p-3 border-b border-[#EAE7F0] bg-[#FAF9FD] flex items-center justify-between gap-1">
              <button
                type="button"
                onClick={() => setTabFilter('AWAITING')}
                className={`flex-1 py-1.5 px-2 rounded-lg text-xs font-semibold transition-all text-center ${
                  tabFilter === 'AWAITING'
                    ? 'bg-amber-500 text-white shadow-2xs'
                    : 'text-[#777386] hover:text-[#24212D]'
                }`}
              >
                Awaiting Mark ({awaitingCount})
              </button>

              <button
                type="button"
                onClick={() => setTabFilter('GRADED')}
                className={`flex-1 py-1.5 px-2 rounded-lg text-xs font-semibold transition-all text-center ${
                  tabFilter === 'GRADED'
                    ? 'bg-[#7655C9] text-white shadow-2xs'
                    : 'text-[#777386] hover:text-[#24212D]'
                }`}
              >
                Graded ({gradedCount})
              </button>

              <button
                type="button"
                onClick={() => setTabFilter('ALL')}
                className={`flex-1 py-1.5 px-2 rounded-lg text-xs font-semibold transition-all text-center ${
                  tabFilter === 'ALL'
                    ? 'bg-[#24212D] text-white shadow-2xs'
                    : 'text-[#777386] hover:text-[#24212D]'
                }`}
              >
                All ({submissions.length})
              </button>
            </div>

            {/* Search Input */}
            <div className="p-3 border-b border-[#EAE7F0]">
              <div className="relative">
                <Search
                  size={14}
                  className="absolute left-3 top-1/2 -translate-y-1/2 text-[#777386]"
                />
                <input
                  type="text"
                  placeholder="Search student name or ID..."
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  className="w-full pl-8 pr-3 py-1.5 rounded-lg border border-[#EAE7F0] text-xs text-[#24212D] placeholder-[#777386]/60 focus:outline-none focus:border-[#7655C9]"
                />
              </div>
            </div>

            {/* Submissions List */}
            <div className="divide-y divide-[#EAE7F0] max-h-[620px] overflow-y-auto">
              {loading ? (
                <div className="p-8 text-center text-xs text-[#777386]">
                  Loading submissions...
                </div>
              ) : filteredSubmissions.length === 0 ? (
                <div className="p-8 text-center text-xs text-[#777386]">
                  No submissions found for this filter.
                </div>
              ) : (
                filteredSubmissions.map((sub) => {
                  const isSelected = sub.id === selectedSubId;
                  const isGraded = sub.status === 'GRADED';

                  return (
                    <div
                      key={sub.id}
                      onClick={() => setSelectedSubId(sub.id)}
                      className={`p-3.5 cursor-pointer transition-all flex items-start gap-3 ${
                        isSelected
                          ? 'bg-[#F0EBFA]/70 border-l-4 border-l-[#7655C9]'
                          : 'hover:bg-[#FAF9FC]'
                      }`}
                    >
                      {/* Avatar initials */}
                      <div className="w-9 h-9 rounded-full bg-[#EAE7F0] text-[#24212D] font-bold text-xs flex items-center justify-center shrink-0">
                        {sub.student.initials}
                      </div>

                      {/* Content */}
                      <div className="flex-1 min-w-0 space-y-1">
                        <div className="flex items-center justify-between gap-2">
                          <p className="text-xs font-bold text-[#24212D] truncate">
                            {sub.student.fullName}
                          </p>
                          <span className="text-[10px] text-[#777386] shrink-0 font-mono">
                            {sub.student.studentCode}
                          </span>
                        </div>

                        {/* File preview pill */}
                        <div className="flex items-center gap-1.5 text-[11px] text-[#777386] truncate">
                          <FileText size={12} className="text-[#7655C9] shrink-0" />
                          <span className="truncate">
                            {sub.submittedFile.fileName}
                          </span>
                        </div>

                        {/* Status row */}
                        <div className="flex items-center justify-between pt-1">
                          <span className="text-[10px] text-[#777386] flex items-center gap-1">
                            <Clock size={10} />
                            {new Date(sub.submittedAt).toLocaleDateString('en-US', {
                              month: 'short',
                              day: 'numeric',
                              hour: '2-digit',
                              minute: '2-digit',
                            })}
                          </span>

                          {isGraded ? (
                            <span className="text-[10px] font-bold px-2 py-0.5 rounded-md bg-emerald-50 text-emerald-700 border border-emerald-200">
                              {sub.awardedMark} / {maxMark} ({sub.percentage}%)
                            </span>
                          ) : (
                            <span className="text-[10px] font-semibold px-2 py-0.5 rounded-md bg-amber-50 text-amber-700 border border-amber-200">
                              Awaiting Mark
                            </span>
                          )}
                        </div>
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          </div>

          {/* Right Pane: Active Grading Inspector (7 cols) */}
          <div className="lg:col-span-7 bg-white border border-[#EAE7F0] rounded-2xl p-6 sm:p-7 shadow-xs space-y-6">
            {currentSubmission ? (
              <>
                {/* Header: Student Info & Document Download */}
                <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 border-b border-[#EAE7F0] pb-5">
                  <div className="flex items-center gap-3">
                    <div className="w-12 h-12 rounded-2xl bg-[#F0EBFA] text-[#7655C9] font-bold text-base flex items-center justify-center shrink-0">
                      {currentSubmission.student.initials}
                    </div>
                    <div>
                      <div className="flex items-center gap-2">
                        <h2 className="text-base font-bold text-[#24212D]">
                          {currentSubmission.student.fullName}
                        </h2>
                        <span className="text-xs font-mono font-semibold px-2 py-0.5 rounded bg-slate-100 text-slate-700">
                          {currentSubmission.student.studentCode}
                        </span>
                      </div>
                      <p className="text-xs text-[#777386]">
                        {currentSubmission.student.email}
                      </p>
                    </div>
                  </div>

                  <a
                    href={currentSubmission.submittedFile.fileUrl}
                    download={currentSubmission.submittedFile.fileName}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#FAF9FD] border border-[#EAE7F0] hover:border-[#7655C9] text-xs font-semibold text-[#24212D] hover:text-[#7655C9] transition-colors shrink-0"
                  >
                    <Download size={14} />
                    <span>Download Paper ({currentSubmission.submittedFile.fileSizeFormatted})</span>
                  </a>
                </div>

                {/* Student Note Box */}
                {currentSubmission.studentNote && (
                  <div className="p-3.5 rounded-xl bg-[#FAF9FD] border border-[#EAE7F0] space-y-1">
                    <div className="flex items-center gap-1 text-[11px] font-semibold text-[#777386]">
                      <MessageSquare size={12} className="text-[#7655C9]" />
                      <span>Student Submission Note</span>
                    </div>
                    <p className="text-xs text-[#24212D] italic leading-relaxed">
                      "{currentSubmission.studentNote}"
                    </p>
                  </div>
                )}

                {/* Score Input & Live Percentage */}
                <div className="space-y-4 pt-1">
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 items-end">
                    {/* Mark Input */}
                    <div className="space-y-1.5">
                      <label className="block text-xs font-semibold text-[#24212D]">
                        Awarded Mark <span className="text-rose-500">*</span>
                      </label>
                      <div className="relative">
                        <input
                          type="number"
                          step="0.5"
                          min="0"
                          max={maxMark}
                          placeholder={`0 - ${maxMark}`}
                          value={inputMark}
                          onChange={(e) => setInputMark(e.target.value)}
                          className="w-full pl-4 pr-16 py-2.5 rounded-xl border border-[#EAE7F0] text-sm font-bold text-[#24212D] focus:outline-none focus:border-[#7655C9] transition-all"
                        />
                        <span className="absolute right-3.5 top-1/2 -translate-y-1/2 text-xs font-semibold text-[#777386]">
                          / {maxMark}
                        </span>
                      </div>
                    </div>

                    {/* Calculated Percentage & Diagnostic Tier */}
                    <div className="space-y-1.5">
                      <label className="block text-xs font-semibold text-[#777386]">
                        Calculated Performance Tier
                      </label>
                      <div
                        className={`h-[42px] px-3.5 rounded-xl border flex items-center justify-between text-xs font-bold transition-all ${tierColorClass}`}
                      >
                        <span>
                          {livePercentage !== null
                            ? `${livePercentage.toFixed(1)}%`
                            : '--%'}
                        </span>
                        <span>{tierLabel || 'Pending Mark'}</span>
                      </div>
                    </div>
                  </div>

                  {/* Qualitative Feedback */}
                  <div className="space-y-1.5">
                    <label className="block text-xs font-semibold text-[#24212D]">
                      Qualitative Feedback & Teacher Comments
                    </label>
                    <textarea
                      rows={5}
                      placeholder="Write constructive Cambridge-aligned feedback on methodology, clarity of steps, or areas of improvement..."
                      value={feedbackText}
                      onChange={(e) => setFeedbackText(e.target.value)}
                      className="w-full p-3.5 rounded-xl border border-[#EAE7F0] text-xs text-[#24212D] placeholder-[#777386]/60 focus:outline-none focus:border-[#7655C9] focus:ring-1 focus:ring-[#7655C9] transition-all leading-relaxed"
                    />
                  </div>
                </div>

                {/* Action Buttons */}
                <div className="pt-4 border-t border-[#EAE7F0] flex flex-col sm:flex-row items-center justify-between gap-3">
                  <button
                    type="button"
                    onClick={() => {
                      setInputMark(currentSubmission.awardedMark !== null ? String(currentSubmission.awardedMark) : '');
                      setFeedbackText(currentSubmission.feedback || '');
                    }}
                    className="w-full sm:w-auto px-4 py-2 text-xs font-semibold text-[#777386] hover:text-[#24212D] hover:bg-[#F7F6FA] rounded-xl transition-colors"
                  >
                    Reset Changes
                  </button>

                  <div className="flex items-center gap-2.5 w-full sm:w-auto justify-end">
                    <button
                      type="button"
                      disabled={savingGrade}
                      onClick={() => handleSaveMark(false)}
                      className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-[#7655C9] hover:bg-[#F0EBFA] border border-[#7655C9]/30 rounded-xl transition-colors"
                    >
                      <Save size={14} />
                      <span>Save Mark Only</span>
                    </button>

                    <button
                      type="button"
                      disabled={savingGrade}
                      onClick={() => handleSaveMark(true)}
                      className="inline-flex items-center gap-1.5 px-5 py-2 text-xs font-semibold rounded-xl bg-[#7655C9] text-white hover:bg-[#6042A8] transition-colors shadow-xs"
                    >
                      <span>
                        Save Mark & Next ({Math.max(0, awaitingCount - 1)})
                      </span>
                      <ChevronRight size={14} />
                    </button>
                  </div>
                </div>
              </>
            ) : (
              <div className="p-16 text-center text-[#777386] text-xs">
                Select a student from the queue on the left to review submission and record marks.
              </div>
            )}
          </div>
        </div>
      </main>
    </>
  );
}

export default function TeacherGradingHubPage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen bg-[#F8F9FC] flex items-center justify-center">
          <div className="w-8 h-8 border-2 border-[#7655C9] border-t-transparent rounded-full animate-spin" />
        </div>
      }
    >
      <TeacherGradingHubContent />
    </Suspense>
  );
}
