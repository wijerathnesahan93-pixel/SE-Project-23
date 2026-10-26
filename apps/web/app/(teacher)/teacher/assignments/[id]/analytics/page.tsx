'use client';

import React, { useState, useEffect, Suspense, useMemo } from 'react';
import Link from 'next/link';
import { useParams, useRouter } from 'next/navigation';
import {
  ChevronLeft,
  ChevronRight,
  Search,
  CheckCircle2,
  XCircle,
  X,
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
  topic: { id: string; name: string };
  academicGroup: { id: string; name: string };
}

function TeacherMCQAnalyticsContent() {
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

  // Exact dataset matching media_1793030333176_80b72149.png
  const [attempts, setAttempts] = useState<AttemptItem[]>([
    {
      id: 'att_01',
      student: {
        id: 'usr_tf',
        fullName: 'Tharushi Fernando',
        initials: 'TF',
        studentCode: 'LPF-ST-0290',
        avatarBg: 'bg-[#ECFDF5]',
        avatarColor: 'text-emerald-700',
      },
      submittedAt: '18 Oct, 10:14 AM',
      durationMinutes: 22,
      score: '13 / 15',
      percentage: 86.7,
      diagnosticTier: 'Very Good (75%+)',
      tierColor: 'green',
    },
    {
      id: 'att_02',
      student: {
        id: 'usr_kp',
        fullName: 'Kavindi Perera',
        initials: 'KP',
        studentCode: 'LPF-ST-0284',
        avatarBg: 'bg-[#F0EBFA]',
        avatarColor: 'text-[#6C5CE7]',
      },
      submittedAt: '18 Oct, 12:30 AM',
      durationMinutes: 28,
      score: '12 / 15',
      percentage: 80.0,
      diagnosticTier: 'Very Good (75%+)',
      tierColor: 'green',
    },
    {
      id: 'att_03',
      student: {
        id: 'usr_dj',
        fullName: 'Dinithi Jayasuriya',
        initials: 'DJ',
        studentCode: 'LPF-ST-0325',
        avatarBg: 'bg-[#FEF3C7]',
        avatarColor: 'text-[#D97706]',
      },
      submittedAt: '17 Oct, 08:45 PM',
      durationMinutes: 30,
      score: '11 / 15',
      percentage: 73.3,
      diagnosticTier: 'Good (50% - 74%)',
      tierColor: 'amber',
    },
    {
      id: 'att_04',
      student: {
        id: 'usr_nb',
        fullName: 'Nuwan Bandara',
        initials: 'NB',
        studentCode: 'LPF-ST-0318',
        avatarBg: 'bg-[#FEF3C7]',
        avatarColor: 'text-[#D97706]',
      },
      submittedAt: '17 Oct, 06:12 PM',
      durationMinutes: 25,
      score: '10 / 15',
      percentage: 66.7,
      diagnosticTier: 'Good (50% - 74%)',
      tierColor: 'amber',
    },
    {
      id: 'att_05',
      student: {
        id: 'usr_ks',
        fullName: 'Kaveen Senanayake',
        initials: 'KS',
        studentCode: 'LPF-ST-0331',
        avatarBg: 'bg-rose-100',
        avatarColor: 'text-rose-600',
      },
      submittedAt: '16 Oct, 11:20 PM',
      durationMinutes: 29,
      score: '07 / 15',
      percentage: 46.7,
      diagnosticTier: 'Weak (Below 50%)',
      tierColor: 'red',
    },
    {
      id: 'att_06',
      student: {
        id: 'usr_sw',
        fullName: 'S. Wickramasinghe',
        initials: 'SW',
        studentCode: 'LPF-ST-0312',
        avatarBg: 'bg-rose-100',
        avatarColor: 'text-rose-600',
      },
      submittedAt: '16 Oct, 09:15 PM',
      durationMinutes: 30,
      score: '06 / 15',
      percentage: 40.0,
      diagnosticTier: 'Weak (Below 50%)',
      tierColor: 'red',
    },
  ]);

  // Exact Question Success Analytics matching media_1793030333176_80b72149.png
  const questionAnalytics: QuestionAnalyticItem[] = [
    {
      questionId: 'q02',
      questionNumber: 'Q02',
      title: 'Rational inverse f^-1(2)',
      successRate: 48.7,
      barColor: 'red',
      note: 'Highest error rate • Most chose Option C',
    },
    {
      questionId: 'q07',
      questionNumber: 'Q07',
      title: 'Horizontal Asymptotes',
      successRate: 41.0,
      barColor: 'red',
      note: '19 incorrect answers logged',
    },
    {
      questionId: 'q04',
      questionNumber: 'Q04',
      title: 'Real domain bijection',
      successRate: 41.0,
      barColor: 'amber',
      note: '29 students answered Option B correctly',
    },
    {
      questionId: 'q01',
      questionNumber: 'Q01',
      title: 'Linear function inverse',
      successRate: 48.7,
      barColor: 'green',
      note: 'High mastery demonstrated',
    },
  ];

  const [searchQuery, setSearchQuery] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('ALL');
  const [sortOption, setSortOption] = useState('HIGH_TO_LOW');
  const [currentPage, setCurrentPage] = useState(1);
  const [reviewModalStudent, setReviewModalStudent] = useState<AttemptItem | null>(null);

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

  // Filter attempts
  const filteredAttempts = useMemo(() => {
    return attempts.filter((a) => {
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
  }, [attempts, categoryFilter, searchQuery]);

  return (
    <>
      <TeacherHeader
        teacher={teacher}
        breadcrumbCurrent="MCQ Results & Analytics"
        searchPlaceholder="Search assessment attempts..."
      />

      <main className="p-6 sm:p-8 max-w-[1400px] w-full mx-auto space-y-5 select-none">
        {/* Back Link Button - Exactly matching media_1793030333176_80b72149.png */}
        <div>
          <Link
            href="/teacher/assignments"
            className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-white border border-gray-200 text-xs font-semibold text-[#374151] hover:bg-gray-50 shadow-2xs transition-colors"
          >
            <ChevronLeft size={14} />
            <span>Back to Assignments</span>
          </Link>
        </div>

        {/* Filter Toolbar - Exactly matching media_1793030333176_80b72149.png */}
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

          {/* Filter Button */}
          <button
            type="button"
            className="px-6 py-2 rounded-lg bg-[#F0EBFA] hover:bg-[#E5DCF8] text-[#6C5CE7] text-xs font-semibold transition-colors shrink-0"
          >
            Filter
          </button>
        </div>

        {/* Dual-Column Layout - Exactly matching media_1793030333176_80b72149.png */}
        <div className="flex flex-col lg:flex-row gap-6 items-start">
          {/* Left Column: Student Attempts Table List */}
          <div className="flex-1 w-full space-y-3">
            {/* Header Row */}
            <div className="bg-[#F8F9FA] rounded-xl px-6 py-3 text-[11px] font-bold text-[#6B7280] uppercase tracking-wider hidden md:grid grid-cols-12 gap-3">
              <div className="col-span-3">STUDENT</div>
              <div className="col-span-3">SUBMITTED AT</div>
              <div className="col-span-2">SCORE</div>
              <div className="col-span-3">DIAGNOSTIC</div>
              <div className="col-span-1 text-right">ACTION</div>
            </div>

            {/* Attempts Cards */}
            {filteredAttempts.map((att) => {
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

            {/* Pagination - Exactly matching media_1793030333176_80b72149.png */}
            <div className="pt-2 flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-[#6B7280]">
              <p>Showing 1 to 6 of 39 student attempts</p>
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

          {/* Right Column: Question Success Analytics Card (380px) - Exactly matching media_1793030333176_80b72149.png */}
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
            <div className="space-y-4">
              {questionAnalytics.map((q) => {
                const isRed = q.barColor === 'red';
                const isAmber = q.barColor === 'amber';
                const isGreen = q.barColor === 'green';

                return (
                  <div key={q.questionId} className="space-y-1.5">
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-bold text-[#1F2937]">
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
                        className={`h-full rounded-full ${
                          isRed
                            ? 'bg-rose-500'
                            : isAmber
                            ? 'bg-[#D97706]'
                            : 'bg-emerald-500'
                        }`}
                        style={{ width: `${q.successRate}%` }}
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

            {/* Bottom Link */}
            <div className="pt-2 border-t border-gray-100">
              <button
                type="button"
                onClick={() => alert('Full 15-question response matrix export initiated.')}
                className="text-xs font-bold text-[#6C5CE7] hover:underline"
              >
                Review full 15-question response matrix →
              </button>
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
              <div className="p-3 rounded-xl border border-emerald-200 bg-emerald-50/60 space-y-1">
                <div className="flex items-center justify-between text-xs font-bold text-emerald-800">
                  <span>Q01: Linear function inverse</span>
                  <span className="flex items-center gap-1 text-emerald-700">
                    <CheckCircle2 size={13} /> Correct (+1.0)
                  </span>
                </div>
                <p className="text-[11px] text-[#1F2937]">Student: Option B • Correct: Option B</p>
              </div>

              <div className="p-3 rounded-xl border border-rose-200 bg-rose-50/60 space-y-1">
                <div className="flex items-center justify-between text-xs font-bold text-rose-800">
                  <span>Q02: Rational inverse f^-1(2)</span>
                  <span className="flex items-center gap-1 text-rose-600">
                    <XCircle size={13} /> Incorrect (0.0)
                  </span>
                </div>
                <p className="text-[11px] text-[#1F2937]">Student: Option C • Correct: Option B</p>
                <p className="text-[10px] text-[#6B7280] italic">
                  Rationale: Setting equation equal to 2 yields x = -5. Option C confused denominator roots.
                </p>
              </div>

              <div className="p-3 rounded-xl border border-emerald-200 bg-emerald-50/60 space-y-1">
                <div className="flex items-center justify-between text-xs font-bold text-emerald-800">
                  <span>Q04: Real domain bijection</span>
                  <span className="flex items-center gap-1 text-emerald-700">
                    <CheckCircle2 size={13} /> Correct (+1.0)
                  </span>
                </div>
                <p className="text-[11px] text-[#1F2937]">Student: Option B • Correct: Option B</p>
              </div>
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
