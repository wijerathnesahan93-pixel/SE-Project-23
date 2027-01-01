'use client';

import React, { useState, useEffect, Suspense, useMemo, useRef } from 'react';
import Link from 'next/link';
import {
  Download,
  Pencil,
  UploadCloud,
  FileText,
  CheckCircle2,
  AlertCircle,
  X,
} from 'lucide-react';
import { StudentHeader, StudentProfile } from '@/components/student';
import { fetchAPI } from '@/lib/api';
import { getStoredUser } from '@/lib/auth';
import { useStudentAcademicYear } from '@/context/StudentAcademicYearContext';

interface AssignmentItem {
  id: string;
  title: string;
  instructions: string;
  assignmentType: 'MCQ' | 'ESSAY';
  deadline: string;
  maxMark: number;
  status: 'Pending' | 'In Progress' | 'Submitted' | 'Evaluated' | 'Overdue';
  subject: { id: string; name: string; code: string };
  topic: { id: string; name: string };
  academicGroup: { id: string; name: string };
  teacher: { name: string };
  questionCount: number;
  submission: {
    id: string;
    status: string;
    score: number | null;
    percentage: number | null;
    maxMark: number;
    diagnosticTier: string | null;
    tierColor: 'green' | 'amber' | 'red';
    feedback: string | null;
    submittedAt: string;
    correctAnswersCount: number;
    submittedFileName: string | null;
    submissionNote: string | null;
  } | null;
}

function StudentAssignmentsContent() {
  const [student, setStudent] = useState<StudentProfile>({
    id: 'usr_student',
    firstName: 'Student',
    lastName: '',
    fullName: 'Student Account',
    email: 'student@lpf.lk',
    initials: 'ST',
    studentCode: 'LPF-ST',
  });

  const [assignments, setAssignments] = useState<AssignmentItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [counts, setCounts] = useState({ all: 0, pending: 0, submitted: 0, evaluated: 0 });

  // Filters
  const [searchQuery, setSearchQuery] = useState('');
  const [activeTab, setActiveTab] = useState<'ALL' | 'PENDING' | 'SUBMITTED' | 'EVALUATED'>('ALL');
  const [subjectFilter, setSubjectFilter] = useState('ALL');
  const [typeFilter, setTypeFilter] = useState('ALL');

  // Coursework Upload Modal State
  const [uploadModalAsg, setUploadModalAsg] = useState<AssignmentItem | null>(null);
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [submissionNote, setSubmissionNote] = useState('');
  const [uploading, setUploading] = useState(false);
  const [isDragging, setIsDragging] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  // Load student user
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

  const { yearQueryParam, selectedYearId } = useStudentAcademicYear();

  // Fetch student assignments
  const loadAssignments = async () => {
    try {
      setLoading(true);
      const user = getStoredUser();
      const params = new URLSearchParams();
      if (user?.id) params.set('studentId', user.id);
      if (yearQueryParam) {
        const yId = new URLSearchParams(yearQueryParam).get('academicYearId');
        if (yId) params.set('academicYearId', yId);
      }
      const qs = params.toString() ? `?${params.toString()}` : '';
      const res = await fetchAPI<{
        counts: { all: number; pending: number; submitted: number; evaluated: number };
        assignments: AssignmentItem[];
      }>(`/student/assignments${qs}`);

      if (res.success && res.data) {
        setAssignments(res.data.assignments || []);
        if (res.data.counts) {
          setCounts(res.data.counts);
        }
      }
    } catch (err) {
      console.error('Failed to load student assignments:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadAssignments();
  }, [yearQueryParam, selectedYearId]);

  // Unique subjects for filter dropdown
  const uniqueSubjects = useMemo(() => {
    const set = new Map<string, string>();
    assignments.forEach((a) => {
      if (a.subject?.id && a.subject?.name) {
        set.set(a.subject.id, a.subject.name);
      }
    });
    return Array.from(set.entries());
  }, [assignments]);

  // Filtered assignments
  const filteredAssignments = useMemo(() => {
    return assignments.filter((item) => {
      // Search
      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase().trim();
        const matchTitle = item.title.toLowerCase().includes(q);
        const matchTopic = item.topic?.name.toLowerCase().includes(q);
        const matchSubject = item.subject?.name.toLowerCase().includes(q);
        if (!matchTitle && !matchTopic && !matchSubject) return false;
      }

      // Tab filter
      if (activeTab === 'PENDING' && item.status !== 'Pending' && item.status !== 'In Progress' && item.status !== 'Overdue') {
        return false;
      }
      if (activeTab === 'SUBMITTED' && item.status !== 'Submitted') {
        return false;
      }
      if (activeTab === 'EVALUATED' && item.status !== 'Evaluated') {
        return false;
      }

      // Subject dropdown
      if (subjectFilter !== 'ALL' && item.subject?.id !== subjectFilter) {
        return false;
      }

      // Type dropdown
      if (typeFilter !== 'ALL' && item.assignmentType !== typeFilter) {
        return false;
      }

      return true;
    });
  }, [assignments, searchQuery, activeTab, subjectFilter, typeFilter]);

  // Handle Essay submission
  const handleUploadSubmit = async () => {
    if (!uploadModalAsg || !selectedFile) return;

    try {
      setUploading(true);
      const user = getStoredUser();

      let base64Data = '';
      if (selectedFile) {
        base64Data = await new Promise<string>((resolve) => {
          const reader = new FileReader();
          reader.onloadend = () => resolve(reader.result as string);
          reader.onerror = () => resolve('');
          reader.readAsDataURL(selectedFile);
        });
      }

      const res = await fetchAPI<Record<string, unknown>>(`/student/assignments/${uploadModalAsg.id}/essay-submit`, {
        method: 'POST',
        body: JSON.stringify({
          studentId: user?.id || student.id,
          fileName: selectedFile.name,
          fileSize: selectedFile.size,
          noteText: submissionNote,
          base64Data,
        }),
      });

      if (res && res.success) {
        setUploadModalAsg(null);
        setSelectedFile(null);
        setSubmissionNote('');
        setToastMessage(uploadModalAsg?.status === 'Submitted' || uploadModalAsg?.submission ? 'Coursework updated and replaced successfully!' : 'Coursework submitted successfully! Marked for teacher evaluation.');
        setTimeout(() => setToastMessage(null), 4000);
        await loadAssignments();
      } else {
        alert(res?.error?.message || 'Error submitting coursework. Please try again.');
      }
    } catch (err: unknown) {
      console.error('Failed to submit essay:', err);
      alert(err instanceof Error ? err.message : 'Error submitting coursework. Please try again.');
    } finally {
      setUploading(false);
    }
  };

  return (
    <>
      <StudentHeader
        student={student}
        breadcrumbCurrent="Assignments"
        searchPlaceholder="Search assignments by title, topic..."
        searchValue={searchQuery}
        onSearchChange={setSearchQuery}
      />

      <main className="p-6 sm:p-8 max-w-[1400px] w-full mx-auto space-y-6 select-none">
        {/* Toast Alert */}
        {toastMessage && (
          <div className="fixed bottom-6 right-6 z-50 flex items-center gap-2 px-4 py-3 bg-[#1F2937] text-white text-xs font-semibold rounded-xl shadow-xl">
            <CheckCircle2 size={16} className="text-emerald-400" />
            <span>{toastMessage}</span>
          </div>
        )}

        {/* Filter Toolbar matching media_1793205266995_223d18d8.png */}
        <div className="flex flex-col lg:flex-row items-stretch lg:items-center justify-between gap-4">
          {/* Status Tabs */}
          <div className="flex items-center gap-2 overflow-x-auto pb-1">
            <button
              type="button"
              onClick={() => setActiveTab('ALL')}
              className={`px-4 py-2 rounded-xl text-xs font-bold transition-all shrink-0 ${
                activeTab === 'ALL'
                  ? 'bg-[#7655C9] text-white shadow-xs'
                  : 'bg-white border border-gray-200 text-[#4B5563] hover:bg-gray-50'
              }`}
            >
              All ({counts.all})
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('PENDING')}
              className={`px-4 py-2 rounded-xl text-xs font-bold transition-all shrink-0 ${
                activeTab === 'PENDING'
                  ? 'bg-[#7655C9] text-white shadow-xs'
                  : 'bg-white border border-gray-200 text-[#4B5563] hover:bg-gray-50'
              }`}
            >
              Pending ({counts.pending})
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('SUBMITTED')}
              className={`px-4 py-2 rounded-xl text-xs font-bold transition-all shrink-0 ${
                activeTab === 'SUBMITTED'
                  ? 'bg-[#7655C9] text-white shadow-xs'
                  : 'bg-white border border-gray-200 text-[#4B5563] hover:bg-gray-50'
              }`}
            >
              Submitted ({counts.submitted})
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('EVALUATED')}
              className={`px-4 py-2 rounded-xl text-xs font-bold transition-all shrink-0 ${
                activeTab === 'EVALUATED'
                  ? 'bg-[#7655C9] text-white shadow-xs'
                  : 'bg-white border border-gray-200 text-[#4B5563] hover:bg-gray-50'
              }`}
            >
              Evaluated ({counts.evaluated})
            </button>
          </div>

          {/* Right Filters Dropdowns */}
          <div className="flex items-center gap-3 shrink-0">
            {/* Subject Filter */}
            <div className="bg-white border border-gray-200 rounded-xl px-3 py-1.5 text-xs font-medium shadow-2xs">
              <span className="text-gray-400 mr-1.5 font-normal">Subject:</span>
              <select
                value={subjectFilter}
                onChange={(e) => setSubjectFilter(e.target.value)}
                className="bg-transparent text-gray-700 font-semibold focus:outline-none cursor-pointer"
              >
                <option value="ALL">All Enrolled</option>
                {uniqueSubjects.map(([id, name]) => (
                  <option key={id} value={id}>
                    {name}
                  </option>
                ))}
              </select>
            </div>

            {/* Type Filter */}
            <div className="bg-white border border-gray-200 rounded-xl px-3 py-1.5 text-xs font-medium shadow-2xs">
              <span className="text-gray-400 mr-1.5 font-normal">Type:</span>
              <select
                value={typeFilter}
                onChange={(e) => setTypeFilter(e.target.value)}
                className="bg-transparent text-gray-700 font-semibold focus:outline-none cursor-pointer"
              >
                <option value="ALL">MCQ and Essay</option>
                <option value="MCQ">MCQ Only</option>
                <option value="ESSAY">Essay Only</option>
              </select>
            </div>
          </div>
        </div>

        {/* Assignments Cards List matching media_1793205266995_223d18d8.png */}
        <div className="space-y-4">
          {loading ? (
            <div className="bg-white rounded-2xl border border-gray-200 p-16 text-center space-y-3">
              <div className="w-8 h-8 border-2 border-[#7655C9] border-t-transparent rounded-full animate-spin mx-auto" />
              <p className="text-xs font-semibold text-gray-500">Loading your coursework and assessments...</p>
            </div>
          ) : filteredAssignments.length === 0 ? (
            <div className="bg-white rounded-2xl border border-dashed border-gray-300 p-16 text-center space-y-3">
              <div className="w-14 h-14 mx-auto rounded-full bg-[#F4F0FF] flex items-center justify-center text-[#7655C9]">
                <FileText size={26} />
              </div>
              <h3 className="text-sm font-bold text-gray-800">No Assignments Found</h3>
              <p className="text-xs text-gray-500 max-w-sm mx-auto">
                {searchQuery || activeTab !== 'ALL' || subjectFilter !== 'ALL'
                  ? 'No assignments match your selected search or filter criteria.'
                  : 'You are all caught up! Your teachers have not published any assignments for your class yet.'}
              </p>
            </div>
          ) : (
            filteredAssignments.map((asg) => {
              const isMCQ = asg.assignmentType === 'MCQ';
              const sub = asg.submission;
              const isEvaluated = asg.status === 'Evaluated' && !!sub;
              const isSubmitted = asg.status === 'Submitted' && !!sub;
              const isOverdue = asg.status === 'Overdue';

              const deadlineDate = new Date(asg.deadline);
              const formattedDeadline = deadlineDate.toLocaleDateString('en-GB', {
                day: 'numeric',
                month: 'short',
                year: 'numeric',
                hour: '2-digit',
                minute: '2-digit',
              });

              return (
                <div
                  key={asg.id}
                  className="bg-white rounded-2xl border border-gray-200 p-5 shadow-2xs hover:shadow-xs transition-all flex flex-col md:flex-row md:items-center justify-between gap-5 border-l-[4px] border-l-[#7655C9]"
                >
                  {/* Left Column: Metadata & Badges */}
                  <div className="space-y-2 flex-1 min-w-0">
                    {/* Header Row: Title + Status Pills */}
                    <div className="flex flex-wrap items-center gap-2">
                      <h3 className="text-sm font-bold text-[#1F2937] truncate">
                        {asg.title}
                      </h3>

                      {/* Type Badge */}
                      {isMCQ ? (
                        <span className="px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-[#F4F0FF] text-[#7655C9]">
                          MCQ Assignment
                        </span>
                      ) : (
                        <span className="px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-[#EDE9FE] text-[#5B21B6]">
                          Essay / File Submission
                        </span>
                      )}

                      {/* Status Badges */}
                      {isEvaluated && sub ? (
                        <>
                          <span className="px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-[#ECFDF5] text-emerald-700">
                            Evaluated
                          </span>
                          {isMCQ && sub.percentage !== null && (
                            <span
                              className={`px-2.5 py-0.5 rounded-full text-[11px] font-bold ${
                                sub.tierColor === 'green'
                                  ? 'bg-emerald-50 text-emerald-700'
                                  : sub.tierColor === 'amber'
                                  ? 'bg-amber-50 text-amber-700'
                                  : 'bg-rose-50 text-rose-700'
                              }`}
                            >
                              Score: {sub.percentage}% ({sub.diagnosticTier?.split(' ')[0]})
                            </span>
                          )}
                          {!isMCQ && sub.score !== null && (
                            <span className="text-[11px] font-bold text-emerald-700">
                              Awarded: {sub.score} / {sub.maxMark} ({sub.percentage}% {sub.diagnosticTier?.split(' ')[0]})
                            </span>
                          )}
                        </>
                      ) : isSubmitted ? (
                        <>
                          <span className="px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-[#ECFDF5] text-emerald-700">
                            Submitted
                          </span>
                          <span className="px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-[#FEF3C7] text-[#D97706]">
                            Awaiting Grade
                          </span>
                        </>
                      ) : isOverdue ? (
                        <span className="px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-rose-50 text-rose-700">
                          Overdue
                        </span>
                      ) : (
                        <>
                          <span className="px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-gray-100 text-gray-700">
                            Pending
                          </span>
                          <span className="px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-[#FEF3C7] text-[#D97706]">
                            Due Soon
                          </span>
                        </>
                      )}
                    </div>

                    {/* Metadata line */}
                    <p className="text-xs text-[#6B7280]">
                      Subject: <strong className="text-gray-700">{asg.subject?.name}</strong> • Topic Tag:{' '}
                      <span className="text-[#7655C9] font-semibold">{asg.topic?.name}</span>
                      {isMCQ && ` (${asg.questionCount} Four-Option Questions) • Auto-marked on submission`}
                      {!isMCQ && ` • Maximum Mark: ${asg.maxMark} • Teacher manual marking`}
                    </p>

                    {/* Deadline / Submission Timestamp Row */}
                    {isEvaluated && sub ? (
                      isMCQ ? (
                        <p className="text-xs text-[#6B7280]">
                          Result:{' '}
                          <strong className="text-gray-800">
                            {sub.correctAnswersCount} / {asg.questionCount} Correct Answers
                          </strong>
                          {' • '}
                          <span
                            className={
                              sub.tierColor === 'green'
                                ? 'text-emerald-600 font-semibold'
                                : sub.tierColor === 'amber'
                                ? 'text-amber-600 font-semibold'
                                : 'text-rose-600 font-semibold'
                            }
                          >
                            Topic evidence: {asg.topic?.name} is classified as {sub.diagnosticTier}
                          </span>
                        </p>
                      ) : (
                        /* Essay Teacher Feedback Quote Card matching media_1793205266995_223d18d8.png */
                        <div className="mt-2 p-3 rounded-xl bg-gray-50 border border-emerald-200 text-xs text-gray-700 space-y-1">
                          <p>
                            <strong>Teacher Feedback ({asg.teacher.name}):</strong> &quot;
                            {sub.feedback || 'Coursework evaluated and approved.'}&quot;
                          </p>
                          <p className="text-[11px] text-emerald-700 font-semibold">
                            Evidence recorded: Topic {asg.topic?.name} is classified as {sub.diagnosticTier}.
                          </p>
                        </div>
                      )
                    ) : isSubmitted && sub ? (
                      <p className="text-xs text-emerald-700 font-medium">
                        Submitted on{' '}
                        {new Date(sub.submittedAt || '').toLocaleDateString('en-GB', {
                          day: 'numeric',
                          month: 'short',
                          hour: '2-digit',
                          minute: '2-digit',
                        })}{' '}
                        • Uploaded: {sub.submittedFileName || 'Coursework_File.pdf'} • Teacher feedback and score will appear once evaluated
                      </p>
                    ) : (
                      <p className="text-xs font-semibold text-[#D97706]">
                        Deadline: {formattedDeadline}
                      </p>
                    )}
                  </div>

                  {/* Right Column: Context Action Button */}
                  <div className="shrink-0 flex items-center md:justify-end">
                    {isMCQ ? (
                      isEvaluated ? (
                        <Link
                          href={`/student/assignments/${asg.id}/result`}
                          className="px-5 py-2.5 rounded-xl border border-gray-300 hover:bg-gray-50 text-xs font-bold text-gray-800 transition-colors"
                        >
                          Review Answers
                        </Link>
                      ) : (
                        <Link
                          href={`/student/assignments/${asg.id}/mcq`}
                          className="px-6 py-2.5 rounded-xl bg-[#7655C9] hover:bg-[#6442B5] text-white text-xs font-bold shadow-xs transition-colors"
                        >
                          Attempt MCQ
                        </Link>
                      )
                    ) : isEvaluated ? (
                      <div className="flex items-center gap-2">
                        <a
                          href={`/api/v1/student/assignments/${asg.id}/download`}
                          download={asg.submission?.submittedFileName || 'Coursework.pdf'}
                          className="px-3 py-2 rounded-xl border border-gray-200 hover:border-gray-300 text-xs font-semibold text-gray-700 hover:bg-gray-50 flex items-center gap-1.5 transition-colors cursor-pointer"
                          title="Download your submitted file"
                        >
                          <Download size={13} />
                          <span>Download</span>
                        </a>
                        <Link
                          href={`/student/assignments/${asg.id}/result`}
                          className="px-3.5 py-2 rounded-xl bg-[#F4F0FF] hover:bg-[#E5DCF8] text-xs font-bold text-[#7655C9] transition-colors"
                        >
                          View Feedback
                        </Link>
                        <button
                          type="button"
                          onClick={() => setUploadModalAsg(asg)}
                          className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-purple-200 hover:border-[#7655C9] text-xs font-bold text-[#7655C9] hover:bg-[#FAF9FD] transition-colors"
                          title="Resubmit a revised coursework file"
                        >
                          <Pencil size={12} />
                          <span>Resubmit Revision</span>
                        </button>
                      </div>
                    ) : isSubmitted ? (
                      <div className="flex items-center gap-2">
                        <a
                          href={`/api/v1/student/assignments/${asg.id}/download`}
                          download={asg.submission?.submittedFileName || 'Coursework.pdf'}
                          className="px-3 py-2 rounded-xl border border-gray-200 hover:border-gray-300 text-xs font-semibold text-gray-700 hover:bg-gray-50 flex items-center gap-1.5 transition-colors cursor-pointer"
                          title="Download your submitted file"
                        >
                          <Download size={13} />
                          <span>Download</span>
                        </a>
                        <Link
                          href={`/student/assignments/${asg.id}/result`}
                          className="px-3.5 py-2 rounded-xl bg-[#F4F0FF] hover:bg-[#E5DCF8] text-xs font-bold text-[#7655C9] transition-colors"
                        >
                          View Status
                        </Link>
                        <button
                          type="button"
                          onClick={() => setUploadModalAsg(asg)}
                          className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-purple-200 hover:border-[#7655C9] text-xs font-bold text-[#7655C9] hover:bg-[#FAF9FD] transition-colors"
                          title="Replace or edit your uploaded coursework file"
                        >
                          <Pencil size={12} />
                          <span>Replace</span>
                        </button>
                      </div>
                    ) : (
                      <button
                        type="button"
                        onClick={() => setUploadModalAsg(asg)}
                        className="px-6 py-2.5 rounded-xl border-2 border-[#7655C9] text-[#7655C9] hover:bg-[#F4F0FF] text-xs font-bold transition-colors"
                      >
                        Upload Work
                      </button>
                    )}
                  </div>
                </div>
              );
            })
          )}
        </div>
      </main>

      {/* Coursework Upload Modal - Exactly matching media_1793205266995_cbab1f40.png */}
      {uploadModalAsg && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/40 backdrop-blur-xs">
          <div className="bg-white rounded-2xl max-w-xl w-full p-6 shadow-2xl border border-gray-200 space-y-5">
            {/* Modal Header */}
            <div className="flex items-start justify-between border-b border-gray-100 pb-3">
              <div>
                <h3 className="text-base font-bold text-[#1F2937]">
                  {uploadModalAsg.status === 'Submitted' || uploadModalAsg.submission ? 'Edit / Replace Coursework Submission' : 'Upload Coursework Submission'}
                </h3>
                {(uploadModalAsg.status === 'Submitted' || uploadModalAsg.submission) && (
                  <p className="text-[11px] text-amber-700 font-medium mt-1">
                    Notice: Replacing coursework will overwrite your previous file submission before teacher marking.
                  </p>
                )}
                <p className="text-xs text-[#6B7280]">
                  {uploadModalAsg.title} | Topic: {uploadModalAsg.topic?.name} (Max: {uploadModalAsg.maxMark} Marks)
                </p>
              </div>
              <button
                type="button"
                onClick={() => {
                  setUploadModalAsg(null);
                  setSelectedFile(null);
                }}
                className="text-gray-400 hover:text-gray-700 p-1"
              >
                <X size={18} />
              </button>
            </div>

            {/* Drag & Drop Dropzone */}
            <div
              onDragOver={(e) => {
                e.preventDefault();
                e.stopPropagation();
                setIsDragging(true);
              }}
              onDragLeave={(e) => {
                e.preventDefault();
                e.stopPropagation();
                setIsDragging(false);
              }}
              onDrop={(e) => {
                e.preventDefault();
                e.stopPropagation();
                setIsDragging(false);
                if (e.dataTransfer.files && e.dataTransfer.files[0]) {
                  setSelectedFile(e.dataTransfer.files[0]);
                }
              }}
              onClick={() => fileInputRef.current?.click()}
              className={`p-6 rounded-2xl border-2 border-dashed transition-all cursor-pointer text-center space-y-3 ${
                isDragging
                  ? 'border-[#7655C9] bg-[#F4F0FF]'
                  : 'border-[#7655C9]/40 bg-[#FAF9FD] hover:bg-[#F4F0FF]/50 hover:border-[#7655C9]'
              }`}
            >
              <div className="w-12 h-12 mx-auto rounded-full bg-[#F4F0FF] flex items-center justify-center text-[#7655C9]">
                <UploadCloud size={24} />
              </div>
              <div>
                <p className="text-xs font-bold text-gray-800">
                  Drag and drop your completed file here, or <span className="text-[#7655C9] underline">browse files</span>
                </p>
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    fileInputRef.current?.click();
                  }}
                  className="mt-2 inline-block px-4 py-1.5 rounded-xl bg-[#7655C9] hover:bg-[#6442B5] text-white text-xs font-bold cursor-pointer transition-colors shadow-2xs"
                >
                  Browse File
                </button>
                <input
                  ref={fileInputRef}
                  type="file"
                  accept=".pdf,.doc,.docx"
                  className="hidden"
                  onChange={(e) => {
                    if (e.target.files && e.target.files[0]) {
                      setSelectedFile(e.target.files[0]);
                    }
                  }}
                />
              </div>
              <p className="text-[11px] text-[#6B7280]">
                Supported Formats: PDF, DOC, DOCX | Maximum File Size: 50 MB per submission
              </p>
            </div>

            {/* Selected Document Preview (Ready State) */}
            {selectedFile && (
              <div className="space-y-1.5">
                <p className="text-[11px] font-bold text-gray-700">Selected Document (Ready to submit):</p>
                <div className="p-3 rounded-xl border border-gray-200 bg-white flex items-center justify-between gap-3 shadow-2xs">
                  <div className="flex items-center gap-2.5 min-w-0">
                    <span className="px-2 py-1 bg-rose-100 text-rose-700 rounded-lg text-[10px] font-bold shrink-0">
                      PDF
                    </span>
                    <div className="min-w-0">
                      <p className="text-xs font-bold text-gray-800 truncate">
                        {selectedFile.name}
                      </p>
                      <p className="text-[10px] text-gray-500">
                        {(selectedFile.size / (1024 * 1024)).toFixed(1)} MB • Verified format
                      </p>
                    </div>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <span className="px-2.5 py-0.5 rounded-full text-xs font-bold bg-[#ECFDF5] text-emerald-700">
                      Ready ✓
                    </span>
                    <button
                      type="button"
                      onClick={() => setSelectedFile(null)}
                      className="text-gray-400 hover:text-rose-600 p-1"
                    >
                      <X size={15} />
                    </button>
                  </div>
                </div>
              </div>
            )}

            {/* Optional Student Submission Note */}
            <div className="space-y-1.5">
              <label className="text-xs font-bold text-gray-700">
                Student Submission Note (Optional):
              </label>
              <textarea
                rows={2}
                value={submissionNote}
                onChange={(e) => setSubmissionNote(e.target.value)}
                placeholder="Add any specific context, proof explanations, or comments for the teacher..."
                className="w-full text-xs p-3 rounded-xl border border-gray-200 focus:outline-none focus:ring-1 focus:ring-[#7655C9] text-gray-800 placeholder-gray-400"
              />
            </div>

            {/* Pedagogical Impact Notice */}
            <div className="p-3.5 rounded-xl bg-[#F4F0FF]/60 border border-purple-100 flex items-start gap-3 text-xs text-[#6442B5]">
              <AlertCircle size={16} className="shrink-0 mt-0.5 text-[#7655C9]" />
              <div className="space-y-0.5 text-[11px] leading-relaxed">
                <p className="font-bold text-gray-800">Manual Evaluation and Topic Impact Notice</p>
                <p className="text-gray-600">
                  Submitted work is manually marked by {uploadModalAsg.teacher.name}. Awarded score and written feedback will be normalized (Awarded / {uploadModalAsg.maxMark} * 100) to update your {uploadModalAsg.topic?.name} topic evidence.
                </p>
              </div>
            </div>

            {/* Actions */}
            <div className="flex items-center justify-end gap-3 pt-2">
              <button
                type="button"
                onClick={() => {
                  setUploadModalAsg(null);
                  setSelectedFile(null);
                }}
                className="px-4 py-2 text-xs font-semibold text-gray-600 hover:bg-gray-100 rounded-xl transition-colors"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={!selectedFile || uploading}
                onClick={handleUploadSubmit}
                className="px-6 py-2 rounded-xl bg-[#7655C9] hover:bg-[#6442B5] disabled:opacity-50 text-white text-xs font-bold shadow-xs transition-colors"
              >
                {uploading ? 'Saving...' : (uploadModalAsg.status === 'Submitted' || uploadModalAsg.submission ? 'Replace & Submit Coursework' : 'Submit Coursework')}
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}

export default function StudentAssignmentsPage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen bg-[#F8F9FC] flex items-center justify-center">
          <div className="w-8 h-8 border-2 border-[#7655C9] border-t-transparent rounded-full animate-spin" />
        </div>
      }
    >
      <StudentAssignmentsContent />
    </Suspense>
  );
}
