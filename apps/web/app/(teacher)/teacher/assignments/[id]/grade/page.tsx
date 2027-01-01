'use client';

import React, { useState, useEffect, Suspense, useMemo } from 'react';
import Link from 'next/link';
import { useParams } from 'next/navigation';
import {
  ChevronLeft,
  Search,
  Download,
  CheckCircle2,
  AlertCircle,
  FileText,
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
    avatarBg: string;
    avatarColor: string;
  };
  status: 'AWAITING' | 'GRADED';
  submittedFile: {
    fileName: string;
    fileType: 'PDF' | 'DOC';
    fileSizeFormatted: string;
    fileUrl: string;
  } | null;
  submittedAt: string;
  onTime: boolean;
  awardedMark: number | null;
  maxMark: number;
  percentage: number | null;
  tierLabel: string;
  tierColor: 'green' | 'amber' | 'red';
  studentNote?: string;
  feedback?: string;
}

interface AssignmentDetail {
  id: string;
  title: string;
  instructions: string;
  maxMark: number;
  deadline?: string;
  academicGroup: { id: string; name: string };
  subject: { id: string; name: string; code: string };
}

interface RawSubmissionItem {
  id: string;
  submittedAt: string;
  awardedMark: number | string | null;
  status: string;
  studentNote?: string;
  feedback?: string;
  student: {
    id: string;
    fullName: string;
    initials: string;
    studentCode: string;
  };
  submittedFile?: {
    fileName: string;
    fileSizeFormatted: string;
    fileUrl: string;
  } | null;
}

function TeacherEssayMarkingContent() {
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
  const [submissions, setSubmissions] = useState<SubmissionItem[]>([]);
  const [loading, setLoading] = useState(true);

  const [selectedSubId, setSelectedSubId] = useState<string>('');
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [sortBy, setSortBy] = useState('NEWEST');

  // Inspector inputs
  const [inputMark, setInputMark] = useState<string>('');
  const [feedbackText, setFeedbackText] = useState<string>('');

  const [savingGrade, setSavingGrade] = useState(false);
  const [toastMessage, setToastMessage] = useState<{ text: string; type: 'success' | 'error' } | null>(null);

  const showToast = (text: string, type: 'success' | 'error' = 'success', durationMs = 3500) => {
    setToastMessage({ text, type });
    setTimeout(() => setToastMessage(null), durationMs);
  };

  // Load teacher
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

  // Fetch live assignment detail and real submissions
  useEffect(() => {
    if (!assignmentId) return;

    const loadData = async () => {
      try {
        setLoading(true);
        const [asgRes, subsRes] = await Promise.all([
          fetchAPI<AssignmentDetail>(`/teacher/assignments/${assignmentId}`),
          fetchAPI<RawSubmissionItem[]>(`/teacher/assignments/${assignmentId}/submissions`),
        ]);

        if (asgRes.success && asgRes.data) {
          setAssignment(asgRes.data);
        }

        if (subsRes.success && Array.isArray(subsRes.data)) {
          const maxVal = asgRes.data?.maxMark || 100;
          const mapped: SubmissionItem[] = subsRes.data.map((s) => {
            const dateObj = new Date(s.submittedAt);
            const dateStr = dateObj.toLocaleDateString('en-GB', { day: '2-digit', month: 'short' });
            const timeStr = dateObj.toLocaleTimeString('en-US', {
              hour: '2-digit',
              minute: '2-digit',
              hour12: true,
            });
            const markVal = s.awardedMark !== null ? Number(s.awardedMark) : null;
            const pct = markVal !== null ? (markVal / maxVal) * 100 : null;

            let tierLabel = 'Pending';
            let tierColor: 'green' | 'amber' | 'red' = 'amber';
            if (pct !== null) {
              if (pct >= 75) {
                tierLabel = 'Very Good';
                tierColor = 'green';
              } else if (pct >= 50) {
                tierLabel = 'Good';
                tierColor = 'amber';
              } else {
                tierLabel = 'Weak';
                tierColor = 'red';
              }
            }

            return {
              id: s.id,
              student: {
                id: s.student.id,
                fullName: s.student.fullName,
                initials: s.student.initials,
                studentCode: s.student.studentCode,
                avatarBg: 'bg-[#6C5CE7]',
                avatarColor: 'text-white',
              },
              status: s.status === 'GRADED' ? 'GRADED' : 'AWAITING',
              submittedFile: s.submittedFile
                ? {
                    fileName: s.submittedFile.fileName,
                    fileType:
                      s.submittedFile.fileName.endsWith('.docx') ||
                      s.submittedFile.fileName.endsWith('.doc')
                        ? 'DOC'
                        : 'PDF',
                    fileSizeFormatted: s.submittedFile.fileSizeFormatted,
                    fileUrl: s.submittedFile.fileUrl,
                  }
                : null,
              submittedAt: `${dateStr}, ${timeStr}`,
              onTime: asgRes.data?.deadline
                ? dateObj.getTime() <= new Date(asgRes.data.deadline).getTime()
                : true,
              awardedMark: markVal,
              maxMark: maxVal,
              percentage: pct !== null ? parseFloat(pct.toFixed(1)) : null,
              tierLabel,
              tierColor,
              studentNote: s.studentNote || 'Coursework submitted for marking.',
              feedback: s.feedback || '',
            };
          });

          setSubmissions(mapped);
          if (mapped.length > 0) {
            setSelectedSubId(mapped[0].id);
          }
        }
      } catch (err) {
        console.error('Failed to load assignment detail and submissions:', err);
      } finally {
        setLoading(false);
      }
    };

    loadData();
  }, [assignmentId]);

  const filteredSubmissions = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const list = submissions.filter((s) => {
      if (statusFilter === 'AWAITING' && s.status !== 'AWAITING') return false;
      if (statusFilter === 'GRADED' && s.status !== 'GRADED') return false;
      if (q) {
        return (
          s.student.fullName.toLowerCase().includes(q) ||
          s.student.studentCode.toLowerCase().includes(q)
        );
      }
      return true;
    });
    if (sortBy === 'NAME') {
      return [...list].sort((a, b) => a.student.fullName.localeCompare(b.student.fullName));
    }
    return list;
  }, [submissions, searchQuery, statusFilter, sortBy]);

  const activeSubmission = useMemo(() => {
    return (
      filteredSubmissions.find((s) => s.id === selectedSubId) ||
      filteredSubmissions[0] ||
      submissions.find((s) => s.id === selectedSubId) ||
      submissions[0]
    );
  }, [filteredSubmissions, submissions, selectedSubId]);

  const handleDownloadSubmission = async (subId: string, fileName: string) => {
    try {
      const res = await fetch(
        `/api/v1/teacher/assignments/${assignmentId}/submissions/${subId}/download`,
        { credentials: 'include' }
      );
      if (!res.ok) {
        showToast('Unable to download coursework submission.', 'error');
        return;
      }
      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = fileName || 'Coursework.pdf';
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
    } catch {
      showToast('Network error downloading coursework.', 'error');
    }
  };

  useEffect(() => {
    if (activeSubmission) {
      setInputMark(
        activeSubmission.awardedMark !== null ? String(activeSubmission.awardedMark) : ''
      );
      setFeedbackText(activeSubmission.feedback || '');
    }
  }, [activeSubmission]);

  // Live percentage calculation
  const parsedMark = parseFloat(inputMark);
  const livePercentage =
    !isNaN(parsedMark) && assignment?.maxMark
      ? (parsedMark / assignment.maxMark) * 100
      : !isNaN(parsedMark)
      ? parsedMark
      : null;

  let liveTier = 'Weak';
  let liveTierColor: 'green' | 'amber' | 'red' = 'red';
  let liveTierClass = 'text-rose-700 bg-rose-50 border-rose-200';
  if (livePercentage !== null) {
    if (livePercentage >= 75) {
      liveTier = 'Very Good';
      liveTierColor = 'green';
      liveTierClass = 'text-[#047857] bg-[#ECFDF5] border-[#A7F3D0]';
    } else if (livePercentage >= 50) {
      liveTier = 'Good';
      liveTierColor = 'amber';
      liveTierClass = 'text-[#D97706] bg-[#FEF3C7] border-[#FDE68A]';
    }
  }

  // Count awaiting
  const awaitingCount = submissions.filter((s) => s.status === 'AWAITING').length;

  const handleSaveGrade = async (advanceNext: boolean) => {
    if (!activeSubmission) return;
    const maxAllowed = assignment?.maxMark || activeSubmission.maxMark || 100;
    if (!Number.isFinite(parsedMark) || parsedMark < 0 || parsedMark > maxAllowed) {
      showToast(`Please enter a valid mark between 0 and ${maxAllowed}.`, 'error', 4000);
      return;
    }
    try {
      setSavingGrade(true);
      const res = await fetchAPI(`/teacher/assignments/${assignmentId}/grade`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          submissionId: activeSubmission.id,
          awardedMark: parsedMark,
          feedback: feedbackText,
        }),
      });
      if (!res.success) {
        showToast(res.error?.message || 'Failed to save grade to database.', 'error', 4000);
        return;
      }

      setSubmissions((prev) =>
        prev.map((s) =>
          s.id === activeSubmission.id
            ? {
                ...s,
                status: 'GRADED',
                awardedMark: parsedMark,
                percentage: livePercentage !== null ? parseFloat(livePercentage.toFixed(1)) : null,
                tierLabel: liveTier,
                tierColor: liveTierColor,
                feedback: feedbackText,
              }
            : s
        )
      );

      showToast(`Grade recorded for ${activeSubmission.student.fullName}.`, 'success', 3000);

      if (advanceNext) {
        const nextPending = submissions.find(
          (s) => s.id !== activeSubmission.id && s.status === 'AWAITING'
        );
        if (nextPending) {
          setSelectedSubId(nextPending.id);
        }
      }
    } catch (err: unknown) {
      showToast(err instanceof Error ? err.message : 'Error recording grade.', 'error', 3000);
    } finally {
      setSavingGrade(false);
    }
  };

  return (
    <>
      <TeacherHeader
        teacher={teacher}
        breadcrumbCurrent="Essay Marking"
        searchPlaceholder="Search submissions..."
      />

      <main className="p-6 sm:p-8 max-w-[1400px] w-full mx-auto space-y-5 select-none">
        {/* Back Link Button */}
        <div>
          <Link
            href="/teacher/assignments"
            className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-white border border-gray-200 text-xs font-semibold text-[#374151] hover:bg-gray-50 shadow-2xs transition-colors"
          >
            <ChevronLeft size={14} />
            <span>Back to Assignments</span>
          </Link>
        </div>

        {/* Toast */}
        {toastMessage && (
          <div
            className={`fixed bottom-6 right-6 z-50 flex items-center gap-2 px-4 py-3 text-white text-xs font-semibold rounded-xl shadow-xl ${
              toastMessage.type === 'error' ? 'bg-rose-900 border border-rose-500/40' : 'bg-[#1F2937]'
            }`}
          >
            {toastMessage.type === 'error' ? (
              <AlertCircle size={16} className="text-rose-300" />
            ) : (
              <CheckCircle2 size={16} className="text-emerald-400" />
            )}
            <span>{toastMessage.text}</span>
          </div>
        )}

        {/* Loading State */}
        {loading ? (
          <div className="bg-white rounded-2xl border border-gray-200 p-16 text-center text-xs text-gray-500">
            Loading coursework submissions...
          </div>
        ) : submissions.length === 0 ? (
          /* Clean Empty State when 0 students submitted yet */
          <div className="bg-white rounded-2xl border border-gray-200 p-12 text-center space-y-4 shadow-2xs">
            <div className="w-16 h-16 rounded-2xl bg-[#F0EBFA] text-[#6C5CE7] flex items-center justify-center mx-auto">
              <FileText size={32} />
            </div>
            <div className="space-y-1">
              <h3 className="text-base font-bold text-[#1F2937]">No Student Submissions Yet</h3>
              <p className="text-xs text-[#6B7280] max-w-md mx-auto">
                {assignment?.academicGroup?.name
                  ? `Students enrolled in ${assignment.academicGroup.name}`
                  : 'Enrolled students'}{' '}
                have not submitted coursework for &quot;{assignment?.title || 'this assignment'}&quot; yet.
                Once students upload their files, they will appear here in the grading queue.
              </p>
            </div>
            <div className="inline-flex items-center gap-3 px-4 py-2 bg-[#FAF9FD] rounded-xl border border-purple-100 text-xs text-[#6B7280]">
              <span>
                Deadline:{' '}
                <strong className="text-[#1F2937]">
                  {assignment?.deadline
                    ? new Date(assignment.deadline).toLocaleDateString('en-GB', {
                        day: '2-digit',
                        month: 'short',
                        year: 'numeric',
                      })
                    : 'Configured by Teacher'}
                </strong>
              </span>
              <span>•</span>
              <span>
                Maximum Score:{' '}
                <strong className="text-[#1F2937]">{assignment?.maxMark ?? 100} Marks</strong>
              </span>
            </div>
          </div>
        ) : (
          <>
            {/* Search & Filter Toolbar */}
            <div className="bg-white rounded-xl border border-gray-200 p-2 shadow-2xs flex flex-col md:flex-row items-stretch md:items-center gap-2">
              <div className="flex items-center gap-2.5 flex-1 px-3 py-1.5">
                <Search size={16} className="text-[#9CA3AF] shrink-0" />
                <input
                  type="text"
                  placeholder="Search student name or ID (e.g. LPF-ST-0284)..."
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  className="w-full text-xs text-[#1F2937] placeholder-[#9CA3AF] bg-transparent focus:outline-none"
                />
              </div>

              <div className="hidden md:block h-6 w-[1px] bg-gray-200 shrink-0" />

              <div className="relative px-2">
                <select
                  value={statusFilter}
                  onChange={(e) => setStatusFilter(e.target.value)}
                  className="w-full md:w-auto text-xs text-[#4B5563] font-medium bg-transparent border-none focus:outline-none pr-6 cursor-pointer"
                >
                  <option value="ALL">Status: All ({submissions.length} Submissions)</option>
                  <option value="AWAITING">Awaiting Mark ({awaitingCount})</option>
                  <option value="GRADED">
                    Graded ({submissions.length - awaitingCount})
                  </option>
                </select>
              </div>

              <div className="hidden md:block h-6 w-[1px] bg-gray-200 shrink-0" />

              <div className="relative px-2">
                <select
                  value={sortBy}
                  onChange={(e) => setSortBy(e.target.value)}
                  className="w-full md:w-auto text-xs text-[#4B5563] font-medium bg-transparent border-none focus:outline-none pr-6 cursor-pointer"
                >
                  <option value="NEWEST">Sort by: Submission Date (Newest)</option>
                  <option value="NAME">Sort by: Student Name</option>
                </select>
              </div>
            </div>

            {/* Dual Pane Layout */}
            <div className="flex flex-col lg:flex-row gap-6 items-start">
              {/* Left Pane: Submissions Table List */}
              <div className="flex-1 w-full space-y-3">
                <div className="bg-[#F8F9FA] rounded-xl px-4 py-3 text-[11px] font-bold text-[#6B7280] uppercase tracking-wider hidden md:grid grid-cols-12 gap-3 items-center">
                  <div className="col-span-3">STUDENT</div>
                  <div className="col-span-3">SUBMITTED FILE</div>
                  <div className="col-span-2">SUBMITTED AT</div>
                  <div className="col-span-2 text-center">STATUS / MARK</div>
                  <div className="col-span-2 text-right pr-2">ACTION</div>
                </div>

                {/* Submissions Cards */}
                {filteredSubmissions.map((sub) => {
                  const isActive = sub.id === selectedSubId;
                  const isGraded = sub.status === 'GRADED';
                  const isRedBorder = sub.tierColor === 'red';

                  return (
                    <div
                      key={sub.id}
                      onClick={() => setSelectedSubId(sub.id)}
                      className={`rounded-xl px-4 py-3.5 transition-all grid grid-cols-1 md:grid-cols-12 gap-3 items-center cursor-pointer ${
                        isActive
                          ? 'border-2 border-[#6C5CE7] bg-[#FAF9FD] shadow-xs'
                          : isRedBorder
                          ? 'border border-gray-200 bg-white border-l-[4px] border-l-rose-500'
                          : 'border border-gray-200 bg-white hover:border-gray-300'
                      }`}
                    >
                      {/* Student */}
                      <div className="md:col-span-3 flex items-center gap-3">
                        <div
                          className={`w-8 h-8 rounded-full flex items-center justify-center text-xs font-bold shrink-0 ${sub.student.avatarBg} ${sub.student.avatarColor}`}
                        >
                          {sub.student.initials}
                        </div>
                        <div className="min-w-0">
                          <p className="text-xs font-bold text-[#1F2937] truncate">
                            {sub.student.fullName}
                          </p>
                          <p className="text-[11px] text-[#6C5CE7] font-semibold">
                            ID: {sub.student.studentCode}
                          </p>
                        </div>
                      </div>

                      {/* Submitted File */}
                      <div className="md:col-span-3 flex items-center gap-2">
                        {sub.submittedFile ? (
                          <>
                            <span
                              className={`w-6 h-6 rounded flex items-center justify-center text-[9px] font-bold shrink-0 ${
                                sub.submittedFile.fileType === 'PDF'
                                  ? 'bg-rose-100 text-rose-600'
                                  : 'bg-purple-100 text-[#6C5CE7]'
                              }`}
                            >
                              {sub.submittedFile.fileType}
                            </span>
                            <div className="min-w-0">
                              <button
                                type="button"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  handleDownloadSubmission(sub.id, sub.submittedFile!.fileName);
                                }}
                                className="text-xs font-bold text-[#1F2937] hover:text-[#6C5CE7] hover:underline truncate block text-left"
                                title="Click to download file"
                              >
                                {sub.submittedFile.fileName}
                              </button>
                              <p className="text-[11px] text-[#6B7280]">
                                {sub.submittedFile.fileSizeFormatted}
                              </p>
                            </div>
                          </>
                        ) : (
                          <span className="text-xs text-gray-400 italic">No document attached</span>
                        )}
                      </div>

                      {/* Submitted At */}
                      <div className="md:col-span-2">
                        <p className="text-xs font-bold text-[#1F2937]">{sub.submittedAt}</p>
                        <p className="text-[11px] text-emerald-600 font-semibold">On Time</p>
                      </div>

                      {/* Status / Mark */}
                      <div className="md:col-span-2 flex items-center justify-center text-center">
                        {isGraded ? (
                          <div>
                            <p
                              className={`text-xs font-bold ${
                                sub.tierColor === 'green'
                                  ? 'text-emerald-600'
                                  : sub.tierColor === 'amber'
                                  ? 'text-[#D97706]'
                                  : 'text-rose-600'
                              }`}
                            >
                              {sub.awardedMark} / {sub.maxMark}
                            </p>
                            <p
                              className={`text-[11px] font-medium ${
                                sub.tierColor === 'green'
                                  ? 'text-emerald-600'
                                  : sub.tierColor === 'amber'
                                  ? 'text-[#D97706]'
                                  : 'text-rose-600'
                              }`}
                            >
                              {sub.percentage?.toFixed(1)}% ({sub.tierLabel})
                            </p>
                          </div>
                        ) : (
                          <span className="inline-block px-3 py-1 rounded-full text-xs font-semibold bg-[#FEF3C7] text-[#D97706] whitespace-nowrap">
                            Awaiting Mark
                          </span>
                        )}
                      </div>

                      {/* Action */}
                      <div className="md:col-span-2 flex items-center justify-end pr-2">
                        {isActive ? (
                          <button
                            type="button"
                            className="px-3.5 py-1.5 rounded-lg bg-[#6C5CE7] text-white text-xs font-bold shadow-2xs"
                          >
                            Grading
                          </button>
                        ) : isGraded ? (
                          <button
                            type="button"
                            className="px-3.5 py-1.5 rounded-lg bg-gray-50 border border-gray-200 text-gray-700 text-xs font-semibold hover:bg-gray-100"
                          >
                            Edit
                          </button>
                        ) : (
                          <button
                            type="button"
                            className="px-3.5 py-1.5 rounded-lg bg-white border border-[#6C5CE7] text-[#6C5CE7] text-xs font-bold hover:bg-[#F0EBFA]"
                          >
                            Grade
                          </button>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>

              {/* Right Pane: Grading Inspector Card */}
              {activeSubmission && (
                <div className="w-full lg:w-[420px] bg-white rounded-2xl border border-gray-200 p-6 shadow-2xs shrink-0 space-y-5">
                  <div className="flex items-center gap-3 pb-4 border-b border-gray-100">
                    <div
                      className={`w-10 h-10 rounded-full flex items-center justify-center text-xs font-bold ${activeSubmission.student.avatarBg} ${activeSubmission.student.avatarColor}`}
                    >
                      {activeSubmission.student.initials}
                    </div>
                    <div>
                      <h3 className="text-sm font-bold text-[#1F2937]">
                        Grading: {activeSubmission.student.fullName}
                      </h3>
                      <p className="text-xs text-[#6C5CE7] font-semibold mt-0.5">
                        {activeSubmission.student.studentCode} • Submission
                      </p>
                    </div>
                  </div>

                  {/* Document Card */}
                  <div className="space-y-1.5">
                    <label className="block text-xs font-bold text-[#1F2937]">
                      Student Submitted Document:
                    </label>
                    {activeSubmission.submittedFile ? (
                      <div className="bg-[#FAF9FC] border border-gray-200 rounded-xl p-3 flex items-center justify-between gap-3">
                        <div className="flex items-center gap-2.5 min-w-0">
                          <span className="w-8 h-8 rounded-lg bg-rose-100 text-rose-600 font-bold text-[10px] flex items-center justify-center shrink-0">
                            {activeSubmission.submittedFile.fileType}
                          </span>
                          <div className="min-w-0">
                            <p className="text-xs font-bold text-[#1F2937] truncate">
                              {activeSubmission.submittedFile.fileName}
                            </p>
                            <p className="text-[11px] text-[#6B7280]">
                              {activeSubmission.submittedFile.fileSizeFormatted}
                            </p>
                          </div>
                        </div>
                        <button
                          type="button"
                          onClick={() =>
                            handleDownloadSubmission(
                              activeSubmission.id,
                              activeSubmission.submittedFile!.fileName
                            )
                          }
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-gray-200 text-xs font-semibold text-gray-700 hover:bg-[#F0EBFA] hover:text-[#6C5CE7] hover:border-[#6C5CE7] transition-all shrink-0 cursor-pointer"
                        >
                          <Download size={13} />
                          <span>Download</span>
                        </button>
                      </div>
                    ) : (
                      <div className="p-3 bg-gray-50 rounded-xl text-xs text-gray-400">
                        No file uploaded
                      </div>
                    )}
                  </div>

                  {/* Student Note */}
                  {activeSubmission.studentNote && (
                    <div className="space-y-1.5">
                      <label className="block text-xs font-bold text-[#1F2937]">Student Note:</label>
                      <div className="bg-[#FAF9FC] border border-gray-200 rounded-xl p-3 text-xs text-[#4B5563] italic">
                        &quot;{activeSubmission.studentNote}&quot;
                      </div>
                    </div>
                  )}

                  {/* Mark Input & Live Calculated Percentage */}
                  <div className="space-y-2">
                    <label className="block text-xs font-bold text-[#1F2937]">
                      Awarded Mark * (out of {assignment?.maxMark ?? 100})
                    </label>
                    <div className="flex items-center gap-3">
                      <div className="relative flex-1">
                        <input
                          type="number"
                          step="0.5"
                          min="0"
                          max={assignment?.maxMark ?? 100}
                          value={inputMark}
                          onChange={(e) => setInputMark(e.target.value)}
                          placeholder="e.g. 85"
                          className="w-full px-4 py-2.5 rounded-xl border border-gray-200 text-sm font-bold text-[#1F2937] focus:outline-none focus:border-[#6C5CE7]"
                        />
                      </div>

                      <div
                        className={`px-4 py-2 rounded-xl border flex flex-col items-center justify-center min-w-[130px] ${liveTierClass}`}
                      >
                        <span className="text-[10px] uppercase font-bold opacity-80">
                          Calculated Percentage:
                        </span>
                        <span className="text-xs font-bold">
                          {livePercentage !== null ? `${livePercentage.toFixed(1)}% (${liveTier})` : '—'}
                        </span>
                      </div>
                    </div>
                  </div>

                  {/* Feedback Textarea */}
                  <div className="space-y-1.5">
                    <label className="block text-xs font-bold text-[#1F2937]">
                      Teacher Qualitative Feedback *
                    </label>
                    <textarea
                      rows={4}
                      value={feedbackText}
                      onChange={(e) => setFeedbackText(e.target.value)}
                      placeholder="Enter feedback for student..."
                      className="w-full p-3 rounded-xl border border-gray-200 text-xs text-[#374151] focus:outline-none focus:border-[#6C5CE7] transition-all resize-none"
                    />
                  </div>

                  {/* Save Actions */}
                  <div className="pt-2 space-y-2">
                    <button
                      type="button"
                      disabled={savingGrade || !inputMark}
                      onClick={() => handleSaveGrade(true)}
                      className="w-full py-2.5 rounded-xl bg-[#6C5CE7] hover:bg-[#5B4CD9] disabled:opacity-50 text-white text-xs font-bold shadow-xs transition-colors"
                    >
                      {savingGrade ? 'Saving...' : `Save Mark & Next (${awaitingCount})`}
                    </button>
                    <button
                      type="button"
                      disabled={savingGrade || !inputMark}
                      onClick={() => handleSaveGrade(false)}
                      className="w-full py-2.5 rounded-xl border border-gray-200 hover:bg-gray-50 disabled:opacity-50 text-gray-700 text-xs font-bold transition-colors"
                    >
                      Save Only
                    </button>
                  </div>
                </div>
              )}
            </div>
          </>
        )}
      </main>
    </>
  );
}

export default function TeacherEssayMarkingPage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen bg-[#F8F9FC] flex items-center justify-center">
          <div className="w-8 h-8 border-2 border-[#6C5CE7] border-t-transparent rounded-full animate-spin" />
        </div>
      }
    >
      <TeacherEssayMarkingContent />
    </Suspense>
  );
}
