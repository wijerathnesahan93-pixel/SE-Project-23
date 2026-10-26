'use client';

import React, { useState, useEffect, Suspense, useMemo } from 'react';
import Link from 'next/link';
import { useParams, useRouter } from 'next/navigation';
import {
  ChevronLeft,
  ChevronRight,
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
  };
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
  academicGroup: { id: string; name: string };
  subject: { id: string; name: string; code: string };
}

function TeacherEssayMarkingContent() {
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

  // Exact dataset matching media_1793030333181_2368df21.png
  const [submissions, setSubmissions] = useState<SubmissionItem[]>([
    {
      id: 'sub_01',
      student: {
        id: 'usr_kp',
        fullName: 'Kavindi Perera',
        initials: 'KP',
        studentCode: 'LPF-ST-0284',
        avatarBg: 'bg-[#6C5CE7]',
        avatarColor: 'text-white',
      },
      status: 'AWAITING',
      submittedFile: {
        fileName: 'Calculus_HW3_KP.pdf',
        fileType: 'PDF',
        fileSizeFormatted: '12.4 MB • 4 Pages',
        fileUrl: '#',
      },
      submittedAt: '14 Oct, 09:24 PM',
      onTime: true,
      awardedMark: 85,
      maxMark: 100,
      percentage: 85.0,
      tierLabel: 'Very Good',
      tierColor: 'green',
      studentNote: 'Detailed normal line proofs on page 3.',
      feedback:
        'Excellent work on tangent equations in Q1 and Q2. Make sure to verify normal gradient signs when working with fractional exponents on Question 4.',
    },
    {
      id: 'sub_02',
      student: {
        id: 'usr_sw',
        fullName: 'S. Wickramasinghe',
        initials: 'SW',
        studentCode: 'LPF-ST-0312',
        avatarBg: 'bg-[#FEF3C7]',
        avatarColor: 'text-[#D97706]',
      },
      status: 'AWAITING',
      submittedFile: {
        fileName: 'Tangents_SW.docx',
        fileType: 'DOC',
        fileSizeFormatted: '4.2 MB • Word Doc',
        fileUrl: '#',
      },
      submittedAt: '15 Oct, 11:10 AM',
      onTime: true,
      awardedMark: null,
      maxMark: 100,
      percentage: null,
      tierLabel: 'Pending',
      tierColor: 'amber',
      studentNote: 'Included graphical sketches for normal intersections.',
      feedback: '',
    },
    {
      id: 'sub_03',
      student: {
        id: 'usr_tf',
        fullName: 'Tharushi Fernando',
        initials: 'TF',
        studentCode: 'LPF-ST-0290',
        avatarBg: 'bg-[#ECFDF5]',
        avatarColor: 'text-emerald-700',
      },
      status: 'AWAITING',
      submittedFile: {
        fileName: 'Tharushi_Calculus3.pdf',
        fileType: 'PDF',
        fileSizeFormatted: '8.1 MB • 6 Pages',
        fileUrl: '#',
      },
      submittedAt: '16 Oct, 04:30 PM',
      onTime: true,
      awardedMark: null,
      maxMark: 100,
      percentage: null,
      tierLabel: 'Pending',
      tierColor: 'amber',
      studentNote: 'Used chain rule breakdown for trigonometric parts.',
      feedback: '',
    },
    {
      id: 'sub_04',
      student: {
        id: 'usr_dj',
        fullName: 'Dinithi Jayasuriya',
        initials: 'DJ',
        studentCode: 'LPF-ST-0325',
        avatarBg: 'bg-[#ECFDF5]',
        avatarColor: 'text-emerald-700',
      },
      status: 'GRADED',
      submittedFile: {
        fileName: 'Dinithi_HW03_Final.pdf',
        fileType: 'PDF',
        fileSizeFormatted: '6.5 MB • 5 Pages',
        fileUrl: '#',
      },
      submittedAt: '14 Oct, 02:15 PM',
      onTime: true,
      awardedMark: 82,
      maxMark: 100,
      percentage: 82.0,
      tierLabel: 'Very Good',
      tierColor: 'green',
      studentNote: 'All working typed in LaTeX formatting.',
      feedback: 'Very thorough mathematical formulation and clean proofs.',
    },
    {
      id: 'sub_05',
      student: {
        id: 'usr_nb',
        fullName: 'Nuwan Bandara',
        initials: 'NB',
        studentCode: 'LPF-ST-0318',
        avatarBg: 'bg-[#FEF3C7]',
        avatarColor: 'text-[#D97706]',
      },
      status: 'GRADED',
      submittedFile: {
        fileName: 'Nuwan_HW3.pdf',
        fileType: 'PDF',
        fileSizeFormatted: '5.8 MB • 3 Pages',
        fileUrl: '#',
      },
      submittedAt: '13 Oct, 08:40 PM',
      onTime: true,
      awardedMark: 65,
      maxMark: 100,
      percentage: 65.0,
      tierLabel: 'Good',
      tierColor: 'amber',
      studentNote: 'Scanned handwritten pages.',
      feedback: 'Solid attempt. Pay closer attention to boundary values.',
    },
    {
      id: 'sub_06',
      student: {
        id: 'usr_ks',
        fullName: 'Kaveen Senanayake',
        initials: 'KS',
        studentCode: 'LPF-ST-0331',
        avatarBg: 'bg-rose-100',
        avatarColor: 'text-rose-600',
      },
      status: 'GRADED',
      submittedFile: {
        fileName: 'Calculus_Answers.docx',
        fileType: 'DOC',
        fileSizeFormatted: '3.1 MB • 2 Pages',
        fileUrl: '#',
      },
      submittedAt: '14 Oct, 10:05 AM',
      onTime: true,
      awardedMark: 44,
      maxMark: 100,
      percentage: 44.0,
      tierLabel: 'Weak',
      tierColor: 'red',
      studentNote: 'Could not finish Q4.',
      feedback: 'Missing critical intermediate steps for chain rule application.',
    },
  ]);

  const [selectedSubId, setSelectedSubId] = useState<string>('sub_01');
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [sortBy, setSortBy] = useState('NEWEST');
  const [currentPage, setCurrentPage] = useState(1);

  // Inspector inputs
  const [inputMark, setInputMark] = useState<string>('85');
  const [feedbackText, setFeedbackText] = useState<string>(
    'Excellent work on tangent equations in Q1 and Q2. Make sure to verify normal gradient signs when working with fractional exponents on Question 4.'
  );

  const [savingGrade, setSavingGrade] = useState(false);
  const [toastMessage, setToastMessage] = useState<string | null>(null);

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

  // Fetch live assignment detail if available
  useEffect(() => {
    if (!assignmentId) return;
    const loadAssignment = async () => {
      try {
        const res = await fetchAPI<AssignmentDetail>(`/teacher/assignments/${assignmentId}`);
        if (res.success && res.data) {
          setAssignment(res.data);
        }
      } catch (err) {
        console.error('Failed to load assignment detail:', err);
      }
    };
    loadAssignment();
  }, [assignmentId]);

  const activeSubmission = useMemo(() => {
    return submissions.find((s) => s.id === selectedSubId) || submissions[0];
  }, [submissions, selectedSubId]);

  useEffect(() => {
    if (activeSubmission) {
      setInputMark(activeSubmission.awardedMark !== null ? String(activeSubmission.awardedMark) : '');
      setFeedbackText(activeSubmission.feedback || '');
    }
  }, [activeSubmission]);

  // Live percentage calculation
  const parsedMark = parseFloat(inputMark);
  const livePercentage = !isNaN(parsedMark) ? parsedMark : null;
  let liveTier = 'Weak';
  let liveTierClass = 'text-rose-700 bg-rose-50 border-rose-200';
  if (livePercentage !== null) {
    if (livePercentage >= 75) {
      liveTier = 'Very Good';
      liveTierClass = 'text-[#047857] bg-[#ECFDF5] border-[#A7F3D0]';
    } else if (livePercentage >= 50) {
      liveTier = 'Good';
      liveTierClass = 'text-[#D97706] bg-[#FEF3C7] border-[#FDE68A]';
    }
  }

  // Count awaiting
  const awaitingCount = submissions.filter((s) => s.status === 'AWAITING').length;

  const handleSaveGrade = async (advanceNext: boolean) => {
    if (!activeSubmission) return;
    try {
      setSavingGrade(true);
      await fetchAPI(`/teacher/assignments/${assignmentId}/grade`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          submissionId: activeSubmission.id,
          awardedMark: parsedMark || 0,
          feedback: feedbackText,
        }),
      });

      setSubmissions((prev) =>
        prev.map((s) =>
          s.id === activeSubmission.id
            ? {
                ...s,
                status: 'GRADED',
                awardedMark: parsedMark,
                percentage: parsedMark,
                tierLabel: liveTier,
                feedback: feedbackText,
              }
            : s
        )
      );

      setToastMessage(`Grade recorded for ${activeSubmission.student.fullName}.`);
      setTimeout(() => setToastMessage(null), 3000);

      if (advanceNext) {
        const nextPending = submissions.find(
          (s) => s.id !== activeSubmission.id && s.status === 'AWAITING'
        );
        if (nextPending) {
          setSelectedSubId(nextPending.id);
        }
      }
    } catch {
      // Offline fallback state save
      setSubmissions((prev) =>
        prev.map((s) =>
          s.id === activeSubmission.id
            ? {
                ...s,
                status: 'GRADED',
                awardedMark: parsedMark,
                percentage: parsedMark,
                tierLabel: liveTier,
                feedback: feedbackText,
              }
            : s
        )
      );
      setToastMessage(`Grade recorded for ${activeSubmission.student.fullName}.`);
      setTimeout(() => setToastMessage(null), 3000);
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
        {/* Back Link Button - Exactly matching media_1793030333181_2368df21.png */}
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
          <div className="fixed bottom-6 right-6 z-50 flex items-center gap-2 px-4 py-3 bg-[#1F2937] text-white text-xs font-semibold rounded-xl shadow-xl">
            <CheckCircle2 size={16} className="text-emerald-400" />
            <span>{toastMessage}</span>
          </div>
        )}

        {/* Search & Filter Toolbar - Exactly matching media_1793030333181_2368df21.png */}
        <div className="bg-white rounded-xl border border-gray-200 p-2 shadow-2xs flex flex-col md:flex-row items-stretch md:items-center gap-2">
          {/* Search Input */}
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

          {/* Status Dropdown */}
          <div className="relative px-2">
            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              className="w-full md:w-auto text-xs text-[#4B5563] font-medium bg-transparent border-none focus:outline-none pr-6 cursor-pointer"
            >
              <option value="ALL">Status: All (34 Submissions)</option>
              <option value="AWAITING">Awaiting Mark</option>
              <option value="GRADED">Graded</option>
            </select>
          </div>

          <div className="hidden md:block h-6 w-[1px] bg-gray-200 shrink-0" />

          {/* Sort Dropdown */}
          <div className="relative px-2">
            <select
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value)}
              className="w-full md:w-auto text-xs text-[#4B5563] font-medium bg-transparent border-none focus:outline-none pr-6 cursor-pointer"
            >
              <option value="NEWEST">Sort by: Submission Date (Newest)</option>
              <option value="OLDEST">Sort by: Submission Date (Oldest)</option>
            </select>
          </div>

          {/* Filter Button */}
          <button
            type="button"
            className="px-6 py-2 rounded-lg bg-[#F0EBFA] hover:bg-[#E5DCF8] text-[#6C5CE7] text-xs font-semibold transition-colors shrink-0"
          >
            Filter
          </button>
        </div>

        {/* Dual Pane Layout - Exactly matching media_1793030333181_2368df21.png */}
        <div className="flex flex-col lg:flex-row gap-6 items-start">
          {/* Left Pane: Submissions Table List */}
          <div className="flex-1 w-full space-y-3">
            {/* Header Row */}
            <div className="bg-[#F8F9FA] rounded-xl px-6 py-3 text-[11px] font-bold text-[#6B7280] uppercase tracking-wider hidden md:grid grid-cols-12 gap-3">
              <div className="col-span-3">STUDENT</div>
              <div className="col-span-3">SUBMITTED FILE</div>
              <div className="col-span-3">SUBMITTED AT</div>
              <div className="col-span-2">STATUS / MARK</div>
              <div className="col-span-1 text-right">ACTION</div>
            </div>

            {/* Submissions Cards */}
            {submissions.map((sub) => {
              const isActive = sub.id === selectedSubId;
              const isGraded = sub.status === 'GRADED';
              const isRedBorder = sub.tierColor === 'red';

              return (
                <div
                  key={sub.id}
                  onClick={() => setSelectedSubId(sub.id)}
                  className={`rounded-xl p-4 transition-all grid grid-cols-1 md:grid-cols-12 gap-3 items-center cursor-pointer ${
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
                      <p className="text-xs font-bold text-[#1F2937] truncate">
                        {sub.submittedFile.fileName}
                      </p>
                      <p className="text-[11px] text-[#6B7280]">
                        {sub.submittedFile.fileSizeFormatted}
                      </p>
                    </div>
                  </div>

                  {/* Submitted At */}
                  <div className="md:col-span-3">
                    <p className="text-xs font-bold text-[#1F2937]">
                      {sub.submittedAt}
                    </p>
                    <p className="text-[11px] text-emerald-600 font-semibold">
                      On Time
                    </p>
                  </div>

                  {/* Status / Mark */}
                  <div className="md:col-span-2">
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
                      <span className="inline-block px-3 py-1 rounded-full text-xs font-semibold bg-[#FEF3C7] text-[#D97706]">
                        Awaiting Mark
                      </span>
                    )}
                  </div>

                  {/* Action */}
                  <div className="md:col-span-1 md:text-right">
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

            {/* Pagination - Exactly matching media_1793030333181_2368df21.png */}
            <div className="pt-2 flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-[#6B7280]">
              <p>Showing 1 to 6 of 34 student submissions</p>
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => setCurrentPage(1)}
                  className={`w-8 h-8 rounded-lg text-xs font-bold ${
                    currentPage === 1 ? 'bg-[#6C5CE7] text-white' : 'bg-white border text-gray-700'
                  }`}
                >
                  1
                </button>
                <button
                  type="button"
                  onClick={() => setCurrentPage(2)}
                  className={`w-8 h-8 rounded-lg text-xs font-bold ${
                    currentPage === 2 ? 'bg-[#6C5CE7] text-white' : 'bg-white border text-gray-700'
                  }`}
                >
                  2
                </button>
                <button
                  type="button"
                  className="w-8 h-8 rounded-lg bg-white border border-gray-200 text-gray-700 text-xs font-bold flex items-center justify-center"
                >
                  <ChevronRight size={14} />
                </button>
              </div>
            </div>
          </div>

          {/* Right Pane: Grading Inspector Card (420px) - Exactly matching media_1793030333181_2368df21.png */}
          <div className="w-full lg:w-[420px] bg-white rounded-2xl border border-gray-200 p-6 shadow-2xs shrink-0 space-y-5">
            {/* Header: Student Info */}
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
                  {activeSubmission.student.studentCode} • Submission 1 of {awaitingCount}
                </p>
              </div>
            </div>

            {/* Student Submitted Document */}
            <div className="space-y-1.5">
              <label className="block text-xs font-bold text-[#1F2937]">
                Student Submitted Document:
              </label>
              <div className="bg-[#FAF9FC] border border-gray-200 rounded-xl p-3 flex items-center justify-between gap-3">
                <div className="flex items-center gap-2.5 min-w-0">
                  <span className="w-7 h-7 rounded bg-rose-100 text-rose-600 font-bold text-[9px] flex items-center justify-center shrink-0">
                    PDF
                  </span>
                  <div className="min-w-0">
                    <p className="text-xs font-bold text-[#1F2937] truncate">
                      {activeSubmission.submittedFile.fileName}
                    </p>
                    <p className="text-[10px] text-[#6B7280]">
                      12.4 MB • Uploaded {activeSubmission.submittedAt}
                    </p>
                  </div>
                </div>
                <a
                  href={activeSubmission.submittedFile.fileUrl}
                  download
                  className="px-3 py-1.5 rounded-lg border border-gray-200 bg-white hover:bg-gray-50 text-[#6C5CE7] font-semibold text-xs shrink-0"
                >
                  Download
                </a>
              </div>
            </div>

            {/* Student Note */}
            {activeSubmission.studentNote && (
              <div className="p-3 rounded-xl bg-gray-50 border border-gray-100 text-xs text-gray-600 italic">
                Student Note: "{activeSubmission.studentNote}"
              </div>
            )}

            {/* Awarded Mark & Percentage */}
            <div className="space-y-1.5">
              <label className="block text-xs font-bold text-[#1F2937]">
                Awarded Mark * (out of 100)
              </label>
              <div className="grid grid-cols-2 gap-3 items-center">
                <input
                  type="number"
                  value={inputMark}
                  onChange={(e) => setInputMark(e.target.value)}
                  className="w-full px-4 py-2.5 rounded-xl border-2 border-[#6C5CE7] text-base font-bold text-[#1F2937] focus:outline-none"
                />

                <div
                  className={`p-2.5 rounded-xl border text-xs font-bold text-center ${liveTierClass}`}
                >
                  Calculated Percentage:
                  <div className="text-sm font-extrabold mt-0.5">
                    {livePercentage !== null ? `${livePercentage.toFixed(1)}%` : '--%'} ({liveTier})
                  </div>
                </div>
              </div>
            </div>

            {/* Teacher Qualitative Feedback */}
            <div className="space-y-1.5">
              <label className="block text-xs font-bold text-[#1F2937]">
                Teacher Qualitative Feedback *
              </label>
              <textarea
                rows={4}
                value={feedbackText}
                onChange={(e) => setFeedbackText(e.target.value)}
                placeholder="Write constructive evaluation notes..."
                className="w-full p-3 rounded-xl border border-gray-200 text-xs text-[#1F2937] leading-relaxed focus:outline-none focus:border-[#6C5CE7] resize-none"
              />
            </div>

            {/* Action Buttons */}
            <div className="space-y-2 pt-2">
              <button
                type="button"
                disabled={savingGrade}
                onClick={() => handleSaveGrade(true)}
                className="w-full py-3 rounded-xl bg-[#6C5CE7] hover:bg-[#5B4CD9] text-white text-xs font-bold shadow-xs transition-colors"
              >
                Save Mark & Next ({Math.max(0, awaitingCount - 1)})
              </button>

              <button
                type="button"
                disabled={savingGrade}
                onClick={() => handleSaveGrade(false)}
                className="w-full py-2.5 rounded-xl border border-gray-200 bg-white hover:bg-gray-50 text-gray-700 text-xs font-bold transition-colors"
              >
                Save Only
              </button>

              <p className="text-[11px] text-[#9CA3AF] text-center pt-1">
                Student will immediately see feedback and score in their portal.
              </p>
            </div>
          </div>
        </div>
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
