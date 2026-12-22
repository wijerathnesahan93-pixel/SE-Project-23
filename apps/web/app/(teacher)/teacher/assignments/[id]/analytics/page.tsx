'use client';

import React, { useState, useEffect, Suspense, useMemo } from 'react';
import Link from 'next/link';
import { useParams } from 'next/navigation';
import {
  ChevronLeft,
  ChevronRight,
  Search,
  X,
  BarChart3,
  ExternalLink,
  HelpCircle,
} from 'lucide-react';
import { TeacherHeader, TeacherProfile } from '@/components/teacher';
import { fetchAPI } from '@/lib/api';
import { getStoredUser } from '@/lib/auth';

interface AttemptItem {
  id: string;
  student: {
    id: string;
    fullName: string;
    initials: string;
    studentCode: string;
    avatarBg: string;
    avatarColor: string;
  };
  submittedAt: string;
  durationMinutes: number;
  score: string;
  percentage: number;
  diagnosticTier: 'Very Good (75%+)' | 'Good (50% - 74%)' | 'Weak (Below 50%)';
  tierColor: 'green' | 'amber' | 'red';
}

interface QuestionAnalyticItem {
  questionId: string;
  questionNumber: string;
  title: string;
  successRate: number;
  barColor: 'red' | 'amber' | 'green';
  note: string;
}

interface AssignmentDetail {
  id: string;
  title: string;
  instructions: string;
  assignmentType?: string;
  topic?: { id: string; name: string };
  academicGroup?: { id: string; name: string };
}

interface RawAnalyticsAttempt {
  id: string;
  submittedAt: string;
  durationMinutes?: number;
  score?: string;
  percentage?: number | string;
  diagnosticTier?: AttemptItem['diagnosticTier'];
  tierColor?: AttemptItem['tierColor'];
  student?: {
    id?: string;
    fullName?: string;
    initials?: string;
    studentCode?: string;
    avatarBg?: string;
    avatarColor?: string;
  };
}

interface RawQuestionAnalytic {
  questionId: string;
  questionNumber: string;
  title?: string;
  questionSnippet?: string;
  successRatePercentage?: number;
  barColor?: QuestionAnalyticItem['barColor'];
  statusComment?: string;
}

interface AnalyticsResponseData {
  totalAttempts: number;
  attempts: RawAnalyticsAttempt[];
  questionAnalytics: RawQuestionAnalytic[];
}

function TeacherMCQAnalyticsContent() {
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
  const [attempts, setAttempts] = useState<AttemptItem[]>([]);
  const [questionAnalytics, setQuestionAnalytics] = useState<QuestionAnalyticItem[]>([]);
  const [loading, setLoading] = useState<boolean>(true);

  const [searchQuery, setSearchQuery] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('ALL');
  const [sortOption, setSortOption] = useState('HIGH_TO_LOW');
  const [currentPage, setCurrentPage] = useState(1);
  const [reviewModalStudent, setReviewModalStudent] = useState<AttemptItem | null>(null);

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

  // Fetch assignment detail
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

  // Fetch live analytics & student attempts
  useEffect(() => {
    if (!assignmentId) return;
    const loadAnalytics = async () => {
      try {
        setLoading(true);
        const res = await fetchAPI<AnalyticsResponseData>(
          `/teacher/assignments/${assignmentId}/analytics`
        );

        if (res.success && res.data) {
          const colorPalettes = [
            { bg: 'bg-[#ECFDF5]', text: 'text-emerald-700' },
            { bg: 'bg-[#F0EBFA]', text: 'text-[#6C5CE7]' },
            { bg: 'bg-[#FEF3C7]', text: 'text-[#D97706]' },
            { bg: 'bg-rose-100', text: 'text-rose-600' },
            { bg: 'bg-sky-100', text: 'text-sky-700' },
          ];

          const mappedAttempts: AttemptItem[] = (res.data.attempts || []).map((att, idx) => {
            const palette = colorPalettes[idx % colorPalettes.length];
            let formattedDate = att.submittedAt;
            try {
              const d = new Date(att.submittedAt);
              if (!isNaN(d.getTime())) {
                formattedDate = d.toLocaleDateString('en-GB', {
                  day: 'numeric',
                  month: 'short',
                  hour: '2-digit',
                  minute: '2-digit',
                });
              }
            } catch {
              // fallback to raw
            }

            return {
              id: att.id,
              student: {
                id: att.student?.id || `usr_${idx}`,
                fullName: att.student?.fullName || 'Student',
                initials: att.student?.initials || 'ST',
                studentCode: att.student?.studentCode || `LPF-ST-${String(idx).padStart(4, '0')}`,
                avatarBg: att.student?.avatarBg || palette.bg,
                avatarColor: att.student?.avatarColor || palette.text,
              },
              submittedAt: formattedDate,
              durationMinutes: att.durationMinutes || 25,
              score: att.score || '0 / 0',
              percentage:
                typeof att.percentage === 'number'
                  ? att.percentage
                  : att.percentage
                  ? parseFloat(att.percentage) || 0
                  : 0,
              diagnosticTier: att.diagnosticTier || 'Good (50% - 74%)',
              tierColor: att.tierColor || 'amber',
            };
          });

          setAttempts(mappedAttempts);

          const mappedQA: QuestionAnalyticItem[] = (res.data.questionAnalytics || []).map((q) => ({
            questionId: q.questionId,
            questionNumber: q.questionNumber,
            title: q.title || q.questionSnippet || 'Question',
            successRate: q.successRatePercentage ?? 0,
            barColor: q.barColor || 'green',
            note: q.statusComment || '',
          }));

          setQuestionAnalytics(mappedQA);
        }
      } catch (err) {
        console.error('Failed to load analytics:', err);
      } finally {
        setLoading(false);
      }
    };

    loadAnalytics();
  }, [assignmentId]);

  // Filter and Sort attempts
  const filteredAttempts = useMemo(() => {
    const list = attempts.filter((a) => {
      if (categoryFilter === 'VERY_GOOD' && a.tierColor !== 'green') return false;
      if (categoryFilter === 'GOOD' && a.tierColor !== 'amber') return false;
      if (categoryFilter === 'WEAK' && a.tierColor !== 'red') return false;
      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase().trim();
        const matchName = a.student.fullName.toLowerCase().includes(q);
        const matchCode = a.student.studentCode.toLowerCase().includes(q);
        if (!matchName && !matchCode) return false;
      }
      return true;
    });

    list.sort((a, b) => {
      if (sortOption === 'LOW_TO_HIGH') {
        return a.percentage - b.percentage;
      }
      return b.percentage - a.percentage;
    });

    return list;
  }, [attempts, categoryFilter, searchQuery, sortOption]);

  return (
    <>
      <TeacherHeader
        teacher={teacher}
        breadcrumbCurrent="MCQ Results & Analytics"
        searchPlaceholder="Search assessment attempts..."
      />

      <main className="p-6 sm:p-8 max-w-[1400px] w-full mx-auto space-y-5 select-none">
        {/* Back Link Button & Assignment Header */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <Link
            href="/teacher/assignments"
            className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-white border border-gray-200 text-xs font-semibold text-[#374151] hover:bg-gray-50 shadow-2xs transition-colors w-fit"
          >
            <ChevronLeft size={14} />
            <span>Back to Assignments</span>
          </Link>

          {assignment && (
            <div className="text-right">
              <h2 className="text-xs font-bold text-[#1F2937]">
                {assignment.title}
              </h2>
              <p className="text-[11px] text-[#6B7280]">
                {assignment.academicGroup?.name || 'Class'} • {assignment.topic?.name || 'Topic'}
              </p>
            </div>
          )}
        </div>

        {/* Filter Toolbar */}
        <div className="bg-white rounded-xl border border-gray-200 p-2 shadow-2xs flex flex-col md:flex-row items-stretch md:items-center gap-2">
          {/* Search Input */}
          <div className="flex items-center gap-2.5 flex-1 px-3 py-1.5">
            <Search size={16} className="text-[#9CA3AF] shrink-0" />
            <input
              type="text"
              placeholder="Search student name or ID (e.g., LPF-ST-0284)..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full text-xs text-[#1F2937] placeholder-[#9CA3AF] bg-transparent focus:outline-none"
            />
          </div>

          <div className="hidden md:block h-6 w-[1px] bg-gray-200 shrink-0" />

          {/* Diagnostic Category Dropdown */}
          <div className="relative px-2">
            <select
              value={categoryFilter}
              onChange={(e) => setCategoryFilter(e.target.value)}
              className="w-full md:w-auto text-xs text-[#4B5563] font-medium bg-transparent border-none focus:outline-none pr-6 cursor-pointer"
            >
              <option value="ALL">Diagnostic Category: All Results</option>
              <option value="VERY_GOOD">Very Good (75%+)</option>
              <option value="GOOD">Good (50% - 74%)</option>
              <option value="WEAK">Weak (Below 50%)</option>
            </select>
          </div>

          <div className="hidden md:block h-6 w-[1px] bg-gray-200 shrink-0" />

          {/* Sort Dropdown */}
          <div className="relative px-2">
            <select
              value={sortOption}
              onChange={(e) => setSortOption(e.target.value)}
              className="w-full md:w-auto text-xs text-[#4B5563] font-medium bg-transparent border-none focus:outline-none pr-6 cursor-pointer"
            >
              <option value="HIGH_TO_LOW">Sort by: Score (High to Low)</option>
              <option value="LOW_TO_HIGH">Sort by: Score (Low to High)</option>
            </select>
          </div>

          {/* Filter Action */}
          <button
            type="button"
            className="px-6 py-2 rounded-lg bg-[#F0EBFA] hover:bg-[#E5DCF8] text-[#6C5CE7] text-xs font-semibold transition-colors shrink-0"
          >
            Filter
          </button>
        </div>

        {/* Dual-Column Layout */}
        <div className="flex flex-col lg:flex-row gap-6 items-start">
          {/* Left Column: Student Attempts Table List */}
          <div className="flex-1 w-full space-y-3">
            {loading ? (
              <div className="bg-white rounded-2xl border border-gray-200 p-12 flex flex-col items-center justify-center space-y-3">
                <div className="w-8 h-8 border-2 border-[#6C5CE7] border-t-transparent rounded-full animate-spin" />
                <p className="text-xs font-semibold text-gray-500">Loading student attempts and analytics...</p>
              </div>
            ) : attempts.length === 0 ? (
              <div className="bg-white rounded-2xl border border-dashed border-gray-300 p-12 text-center shadow-2xs space-y-4">
                <div className="w-14 h-14 mx-auto rounded-full bg-[#F0EBFA] flex items-center justify-center text-[#6C5CE7]">
                  <BarChart3 size={28} />
                </div>
                <div className="max-w-md mx-auto space-y-1">
                  <h3 className="text-base font-bold text-[#1F2937]">No Student Attempts Recorded Yet</h3>
                  <p className="text-xs text-[#6B7280] leading-relaxed">
                    Students enrolled in this class have not yet completed this assessment. Once attempts are submitted, student scores and diagnostic tiers will appear here in real-time.
                  </p>
                </div>
                <div className="pt-2 flex items-center justify-center gap-3">
                  <Link
                    href={`/teacher/assignments/${assignmentId}/builder`}
                    className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#6C5CE7] text-white text-xs font-semibold hover:bg-[#5B4CD9] transition-colors shadow-2xs"
                  >
                    <span>View Questions in Builder</span>
                    <ExternalLink size={13} />
                  </Link>
                  <Link
                    href="/teacher/assignments"
                    className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-gray-100 text-gray-700 text-xs font-semibold hover:bg-gray-200 transition-colors"
                  >
                    <ChevronLeft size={13} />
                    <span>Back to Hub</span>
                  </Link>
                </div>
              </div>
            ) : filteredAttempts.length === 0 ? (
              <div className="bg-white rounded-2xl border border-gray-200 p-8 text-center text-xs text-[#6B7280]">
                No student attempts match the search and filter criteria.
              </div>
            ) : (
              <>
                {/* Header Row */}
                <div className="bg-[#F8F9FA] rounded-xl px-6 py-3 text-[11px] font-bold text-[#6B7280] uppercase tracking-wider hidden md:grid grid-cols-12 gap-3">
                  <div className="col-span-3">STUDENT</div>
                  <div className="col-span-3">SUBMITTED AT</div>
                  <div className="col-span-2">SCORE</div>
                  <div className="col-span-3">DIAGNOSTIC</div>
                  <div className="col-span-1 text-right">ACTION</div>
                </div>

                {/* Attempts Cards */}
                {filteredAttempts
                  .slice(
                    (Math.min(currentPage, Math.max(1, Math.ceil(filteredAttempts.length / 10))) - 1) * 10,
                    Math.min(currentPage, Math.max(1, Math.ceil(filteredAttempts.length / 10))) * 10
                  )
                  .map((att) => {
                  const isRed = att.tierColor === 'red';
                  const isAmber = att.tierColor === 'amber';
                  const isGreen = att.tierColor === 'green';

                  return (
                    <div
                      key={att.id}
                      className={`rounded-xl p-4 transition-all grid grid-cols-1 md:grid-cols-12 gap-3 items-center bg-white border border-gray-200 hover:border-gray-300 ${
                        isRed ? 'border-l-[4px] border-l-rose-500' : ''
                      }`}
                    >
                      {/* Student */}
                      <div className="md:col-span-3 flex items-center gap-3">
                        <div
                          className={`w-8 h-8 rounded-full flex items-center justify-center text-xs font-bold shrink-0 ${att.student.avatarBg} ${att.student.avatarColor}`}
                        >
                          {att.student.initials}
                        </div>
                        <div className="min-w-0">
                          <p className="text-xs font-bold text-[#1F2937] truncate">
                            {att.student.fullName}
                          </p>
                          <p className="text-[11px] text-[#6C5CE7] font-semibold">
                            ID: {att.student.studentCode}
                          </p>
                        </div>
                      </div>

                      {/* Submitted At */}
                      <div className="md:col-span-3">
                        <p className="text-xs font-bold text-[#1F2937]">
                          {att.submittedAt}
                        </p>
                        <p className="text-[11px] text-[#6B7280]">
                          Duration: {att.durationMinutes} mins
                        </p>
                      </div>

                      {/* Score */}
                      <div className="md:col-span-2">
                        <p
                          className={`text-xs font-bold ${
                            isGreen
                              ? 'text-emerald-600'
                              : isAmber
                              ? 'text-[#D97706]'
                              : 'text-rose-600'
                          }`}
                        >
                          {att.score}
                        </p>
                        <p
                          className={`text-[11px] font-semibold ${
                            isGreen
                              ? 'text-emerald-600'
                              : isAmber
                              ? 'text-[#D97706]'
                              : 'text-rose-600'
                          }`}
                        >
                          {att.percentage.toFixed(1)}%
                        </p>
                      </div>

                      {/* Diagnostic Pill */}
                      <div className="md:col-span-3">
                        <span
                          className={`inline-block px-3 py-1 rounded-full text-xs font-bold ${
                            isGreen
                              ? 'bg-[#ECFDF5] text-emerald-700'
                              : isAmber
                              ? 'bg-[#FEF3C7] text-[#D97706]'
                              : 'bg-rose-50 text-rose-600'
                          }`}
                        >
                          {att.diagnosticTier}
                        </span>
                      </div>

                      {/* Action */}
                      <div className="md:col-span-1 md:text-right">
                        <button
                          type="button"
                          onClick={() => setReviewModalStudent(att)}
                          className="px-3.5 py-1.5 rounded-lg bg-[#F0EBFA] hover:bg-[#E5DCF8] text-[#6C5CE7] text-xs font-semibold transition-colors"
                        >
                          Review
                        </button>
                      </div>
                    </div>
                  );
                })}

                {/* Pagination */}
                <div className="pt-2 flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-[#6B7280]">
                  <p>
                    Showing{' '}
                    {filteredAttempts.length > 0
                      ? (Math.min(currentPage, Math.max(1, Math.ceil(filteredAttempts.length / 10))) - 1) * 10 + 1
                      : 0}{' '}
                    to{' '}
                    {Math.min(
                      Math.min(currentPage, Math.max(1, Math.ceil(filteredAttempts.length / 10))) * 10,
                      filteredAttempts.length
                    )}{' '}
                    of {filteredAttempts.length} student attempts
                  </p>
                  <div className="flex items-center gap-1.5">
                    {Array.from(
                      { length: Math.max(1, Math.ceil(filteredAttempts.length / 10)) },
                      (_, idx) => idx + 1
                    ).map((pageNum) => {
                      const totalPages = Math.max(1, Math.ceil(filteredAttempts.length / 10));
                      const activePage = Math.min(currentPage, totalPages);
                      return (
                        <button
                          key={pageNum}
                          type="button"
                          onClick={() => setCurrentPage(pageNum)}
                          className={`w-8 h-8 rounded-lg text-xs font-bold ${
                            activePage === pageNum
                              ? 'bg-[#6C5CE7] text-white'
                              : 'bg-white border text-gray-700 hover:bg-gray-50'
                          }`}
                        >
                          {pageNum}
                        </button>
                      );
                    })}
                    <button
                      type="button"
                      onClick={() =>
                        setCurrentPage((prev) =>
                          Math.min(Math.max(1, Math.ceil(filteredAttempts.length / 10)), prev + 1)
                        )
                      }
                      disabled={currentPage >= Math.max(1, Math.ceil(filteredAttempts.length / 10))}
                      className="w-8 h-8 rounded-lg bg-white border border-gray-200 text-gray-700 text-xs font-bold flex items-center justify-center disabled:opacity-50 disabled:cursor-not-allowed hover:bg-gray-50"
                    >
                      <ChevronRight size={14} />
                    </button>
                  </div>
                </div>
              </>
            )}
          </div>

          {/* Right Column: Question Success Analytics Card (380px) */}
          <div className="w-full lg:w-[380px] bg-white rounded-2xl border border-gray-200 p-6 shadow-2xs shrink-0 space-y-5">
            <div>
              <h3 className="text-sm font-bold text-[#1F2937]">
                Question Success Analytics
              </h3>
              <p className="text-xs text-[#6B7280] mt-0.5">
                Identifies specific questions where students struggled
              </p>
            </div>

            {/* Questions Progress Bars */}
            {questionAnalytics.length === 0 ? (
              <div className="p-6 rounded-xl border border-dashed border-gray-200 text-center space-y-2">
                <HelpCircle size={24} className="mx-auto text-gray-400" />
                <p className="text-xs font-bold text-[#1F2937]">No Questions Defined</p>
                <p className="text-[11px] text-[#6B7280]">
                  Add questions in the MCQ Builder to compute performance analytics.
                </p>
              </div>
            ) : (
              <div className="space-y-4">
                {questionAnalytics.map((q) => {
                  const isRed = q.barColor === 'red';
                  const isAmber = q.barColor === 'amber';

                  return (
                    <div key={q.questionId} className="space-y-1.5">
                      <div className="flex items-center justify-between text-xs">
                        <span className="font-bold text-[#1F2937] truncate max-w-[200px]" title={q.title}>
                          {q.questionNumber}: {q.title}
                        </span>
                        <span
                          className={`font-bold ${
                            isRed
                              ? 'text-rose-600'
                              : isAmber
                              ? 'text-[#D97706]'
                              : 'text-emerald-600'
                          }`}
                        >
                          {q.successRate}%
                        </span>
                      </div>

                      {/* Progress Track */}
                      <div className="w-full h-1.5 rounded-full bg-gray-100 overflow-hidden">
                        <div
                          className={`h-full rounded-full transition-all duration-300 ${
                            isRed
                              ? 'bg-rose-500'
                              : isAmber
                              ? 'bg-[#D97706]'
                              : 'bg-emerald-500'
                          }`}
                          style={{ width: `${Math.max(q.successRate, 0)}%` }}
                        />
                      </div>

                      <p
                        className={`text-[11px] ${
                          isRed
                            ? 'text-rose-600'
                            : isAmber
                            ? 'text-[#6B7280]'
                            : 'text-emerald-600 font-semibold'
                        }`}
                      >
                        {q.note}
                      </p>
                    </div>
                  );
                })}
              </div>
            )}

            {/* Bottom Link */}
            <div className="pt-2 border-t border-gray-100">
              <Link
                href={`/teacher/assignments/${assignmentId}/builder`}
                className="text-xs font-bold text-[#6C5CE7] hover:underline inline-flex items-center gap-1.5"
              >
                <span>Review / Edit Questions in MCQ Builder</span>
                <ExternalLink size={12} />
              </Link>
            </div>
          </div>
        </div>
      </main>

      {/* Review Student Modal */}
      {reviewModalStudent && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/40 backdrop-blur-xs">
          <div className="bg-white rounded-2xl max-w-lg w-full p-6 shadow-2xl border border-gray-200 space-y-4">
            <div className="flex items-center justify-between border-b border-gray-100 pb-3">
              <div>
                <h3 className="text-sm font-bold text-[#1F2937]">
                  Student Attempt Review: {reviewModalStudent.student.fullName}
                </h3>
                <p className="text-xs text-[#6B7280]">
                  {reviewModalStudent.student.studentCode} • Score: {reviewModalStudent.score} ({reviewModalStudent.percentage}%)
                </p>
              </div>
              <button
                type="button"
                onClick={() => setReviewModalStudent(null)}
                className="text-gray-400 hover:text-gray-700"
              >
                <X size={18} />
              </button>
            </div>

            <div className="space-y-3 max-h-[380px] overflow-y-auto pr-1">
              <div className="p-3 rounded-xl border border-gray-200 bg-gray-50 space-y-1">
                <div className="flex items-center justify-between text-xs font-bold text-gray-800">
                  <span>Diagnostic Performance Tier</span>
                  <span
                    className={`inline-block px-2.5 py-0.5 rounded-full text-xs font-bold ${
                      reviewModalStudent.tierColor === 'green'
                        ? 'bg-[#ECFDF5] text-emerald-700'
                        : reviewModalStudent.tierColor === 'amber'
                        ? 'bg-[#FEF3C7] text-[#D97706]'
                        : 'bg-rose-50 text-rose-600'
                    }`}
                  >
                    {reviewModalStudent.diagnosticTier}
                  </span>
                </div>
                <p className="text-[11px] text-[#4B5563]">
                  Submitted on {reviewModalStudent.submittedAt} • Duration: {reviewModalStudent.durationMinutes} mins
                </p>
              </div>

              {questionAnalytics.length > 0 ? (
                <div className="space-y-2">
                  <p className="text-xs font-bold text-gray-700">Assessment Questions Breakdown</p>
                  {questionAnalytics.map((qa) => (
                    <div key={qa.questionId} className="p-3 rounded-xl border border-gray-200 bg-white space-y-1">
                      <div className="flex items-center justify-between text-xs font-bold text-gray-800">
                        <span>{qa.questionNumber}: {qa.title}</span>
                        <span className="text-[11px] text-[#6C5CE7] font-semibold">
                          Cohort Success: {qa.successRate}%
                        </span>
                      </div>
                      <p className="text-[11px] text-gray-500">{qa.note}</p>
                    </div>
                  ))}
                </div>
              ) : (
                <div className="p-4 text-center text-xs text-gray-500">
                  No individual question telemetry logged for this attempt.
                </div>
              )}
            </div>

            <div className="pt-2 flex justify-end">
              <button
                type="button"
                onClick={() => setReviewModalStudent(null)}
                className="px-4 py-2 text-xs font-bold text-gray-700 hover:bg-gray-100 rounded-xl"
              >
                Close Review
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}

export default function TeacherMCQAnalyticsPage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen bg-[#F8F9FC] flex items-center justify-center">
          <div className="w-8 h-8 border-2 border-[#6C5CE7] border-t-transparent rounded-full animate-spin" />
        </div>
      }
    >
      <TeacherMCQAnalyticsContent />
    </Suspense>
  );
}
