'use client';

import React, { useState, useEffect, useMemo } from 'react';
import Link from 'next/link';
import {
  BarChart2,
  TrendingUp,
  TrendingDown,
  Sparkles,
  AlertTriangle,
  CheckCircle2,
  Award,
  BookOpen,
  Filter,
  ChevronRight,
  Info,
} from 'lucide-react';
import { StudentHeader, StudentProfile } from '@/components/student';
import { fetchAPI } from '@/lib/api';
import { getStoredUser } from '@/lib/auth';

// ─────────────────────────── types ───────────────────────────
interface TopicEvidence {
  topicId: string;
  topicName: string;
  subjectName: string;
  subjectCode: string;
  percentage: number;          // 0–100 (all-time average from MCQ + Essay)
  diagnosticTier: 'Weak' | 'Good' | 'Very Good';
  tierColor: 'red' | 'amber' | 'green';
  evidenceCount: number;       // number of completed assessments
}

interface SubjectTermMark {
  subjectId: string;
  subjectName: string;
  term1Exam: number;
  term1Assignment: number;
  term2Exam: number;
  term2Assignment: number;
  growthPct: number;           // term2 avg – term1 avg
}

interface PerformanceData {
  studentProfile?: { academicGroup: string };
  topicEvidence: TopicEvidence[];
  subjectTermMarks: SubjectTermMark[];
  overallGrowth: number;
}

// ─────────────────────── MOCK DATA ───────────────────────────
const MOCK_DATA: PerformanceData = {
  studentProfile: { academicGroup: 'Year 10-A (Cambridge IGCSE)' },
  topicEvidence: [
    { topicId: 't1', topicName: 'Algebra',                     subjectName: 'Combined Mathematics', subjectCode: '0606', percentage: 42, diagnosticTier: 'Weak',      tierColor: 'red',   evidenceCount: 2 },
    { topicId: 't2', topicName: 'Rotational Motion',           subjectName: 'Physics',              subjectCode: '0625', percentage: 42, diagnosticTier: 'Weak',      tierColor: 'red',   evidenceCount: 1 },
    { topicId: 't3', topicName: 'Differential Calculus',       subjectName: 'Combined Mathematics', subjectCode: '0606', percentage: 52, diagnosticTier: 'Good',      tierColor: 'amber', evidenceCount: 3 },
    { topicId: 't4', topicName: 'Functions and Graphs',        subjectName: 'Combined Mathematics', subjectCode: '0606', percentage: 68, diagnosticTier: 'Good',      tierColor: 'amber', evidenceCount: 2 },
    { topicId: 't5', topicName: 'Network Layer & IP',          subjectName: 'Information and Comm. Tech', subjectCode: '0417', percentage: 66, diagnosticTier: 'Good', tierColor: 'amber', evidenceCount: 1 },
    { topicId: 't6', topicName: 'Database Design & Normalization', subjectName: 'Information and Comm. Tech', subjectCode: '0417', percentage: 66, diagnosticTier: 'Good', tierColor: 'amber', evidenceCount: 2 },
    { topicId: 't7', topicName: 'Geometrical Optics',          subjectName: 'Physics',              subjectCode: '0625', percentage: 66, diagnosticTier: 'Good',      tierColor: 'amber', evidenceCount: 1 },
    { topicId: 't8', topicName: 'Data Communication Protocols',subjectName: 'Information and Comm. Tech', subjectCode: '0417', percentage: 77, diagnosticTier: 'Very Good', tierColor: 'green', evidenceCount: 2 },
  ],
  subjectTermMarks: [
    { subjectId: 's1', subjectName: 'Combined Maths',         term1Exam: 52, term1Assignment: 60, term2Exam: 65, term2Assignment: 71, growthPct: 12 },
    { subjectId: 's2', subjectName: 'Info & Comm. Tech',      term1Exam: 68, term1Assignment: 72, term2Exam: 80, term2Assignment: 84, growthPct: 8 },
    { subjectId: 's3', subjectName: 'Physics',                term1Exam: 44, term1Assignment: 50, term2Exam: 55, term2Assignment: 61, growthPct: 14 },
  ],
  overallGrowth: 12.7,
};

// ─────────────────────── TIER CONFIG ───────────────────────
function getTierConfig(tier: string) {
  switch (tier) {
    case 'Weak':      return { bg: 'bg-rose-50', border: 'border-rose-200', text: 'text-rose-700', bar: 'bg-rose-500', badge: 'bg-rose-100 text-rose-700', label: 'Weak (Below 50%)' };
    case 'Good':      return { bg: 'bg-amber-50', border: 'border-amber-200', text: 'text-amber-700', bar: 'bg-amber-500', badge: 'bg-amber-100 text-amber-700', label: 'Good (50%–74%)' };
    case 'Very Good': return { bg: 'bg-emerald-50', border: 'border-emerald-200', text: 'text-emerald-700', bar: 'bg-emerald-500', badge: 'bg-emerald-100 text-emerald-700', label: 'Very Good (75%+)' };
    default:          return { bg: 'bg-gray-50', border: 'border-gray-200', text: 'text-gray-600', bar: 'bg-gray-400', badge: 'bg-gray-100 text-gray-600', label: tier };
  }
}

// Bar chart bar component
function TermBar({ value, color, label }: { value: number; color: string; label: string }) {
  return (
    <div className="flex flex-col items-center gap-1 w-10">
      <span className="text-[10px] font-bold text-[#1F2937]">{value}%</span>
      <div className="w-full bg-gray-100 rounded-t-md relative overflow-hidden" style={{ height: 80 }}>
        <div
          className={`absolute bottom-0 left-0 right-0 rounded-t-md transition-all ${color}`}
          style={{ height: `${value}%` }}
        />
      </div>
    </div>
  );
}

// ─────────────────────── MAIN PAGE ───────────────────────────
export default function StudentPerformancePage() {
  const [data, setData] = useState<PerformanceData>(MOCK_DATA);
  const [loading, setLoading] = useState(false);
  const [filterTier, setFilterTier] = useState<'All' | 'Weak' | 'Good' | 'Very Good'>('All');
  const [filterSubject, setFilterSubject] = useState<string>('All');
  const [searchQuery, setSearchQuery] = useState('');
  const [student, setStudent] = useState<StudentProfile>({
    id: 'usr_student',
    firstName: 'Kavindi',
    lastName: 'Perera',
    fullName: 'Kavindi Perera',
    email: 'kavindi.perera@student.lpf.lk',
    initials: 'KP',
    studentCode: 'LPF-ST-0284',
  });

  useEffect(() => {
    const user = getStoredUser();
    if (user) {
      const firstName = user.firstName || 'Kavindi';
      const lastName = user.lastName || 'Perera';
      setStudent({
        id: user.id || 'usr_student',
        firstName,
        lastName,
        fullName: `${firstName} ${lastName}`.trim(),
        email: user.email || 'student@lpf.lk',
        initials: `${firstName[0] || 'K'}${lastName[0] || 'P'}`.toUpperCase(),
        studentCode: (user as any).classCode || `LPF-ST-${(user.id || '0284').slice(-4).toUpperCase()}`,
      });
    }
    setLoading(true);
    fetchAPI<any>('/student/performance')
      .then((res) => {
        if (res?.success && res?.data) setData(res.data);
      })
      .catch(() => {})
      .finally(() => setLoading(false));
  }, []);

  const uniqueSubjects = useMemo(() => {
    const names = [...new Set(data.topicEvidence.map((t) => t.subjectName))];
    return ['All', ...names];
  }, [data]);

  const filteredTopics = useMemo(() => {
    return data.topicEvidence.filter((t) => {
      const tierMatch = filterTier === 'All' || t.diagnosticTier === filterTier;
      const subjectMatch = filterSubject === 'All' || t.subjectName === filterSubject;
      const searchMatch = !searchQuery || t.topicName.toLowerCase().includes(searchQuery.toLowerCase()) || t.subjectName.toLowerCase().includes(searchQuery.toLowerCase());
      return tierMatch && subjectMatch && searchMatch;
    });
  }, [data, filterTier, filterSubject, searchQuery]);

  const weakTopics = data.topicEvidence.filter((t) => t.diagnosticTier === 'Weak');
  const veryGoodTopics = data.topicEvidence.filter((t) => t.diagnosticTier === 'Very Good');

  // KPI cards
  const kpiCards = [
    {
      label: 'Overall Growth',
      value: `+${data.overallGrowth}%`,
      sub: 'Term 1 → Term 2 average',
      icon: <TrendingUp size={18} />,
      color: 'text-emerald-600 bg-emerald-50',
    },
    {
      label: 'Weak Topics',
      value: String(weakTopics.length),
      sub: 'Need focused revision',
      icon: <AlertTriangle size={18} />,
      color: 'text-rose-600 bg-rose-50',
    },
    {
      label: 'Strong Topics',
      value: String(veryGoodTopics.length),
      sub: 'Performing above 75%',
      icon: <Award size={18} />,
      color: 'text-[#6C5CE7] bg-[#F0EBFA]',
    },
    {
      label: 'Topics Assessed',
      value: String(data.topicEvidence.length),
      sub: 'Across all subjects',
      icon: <BookOpen size={18} />,
      color: 'text-sky-600 bg-sky-50',
    },
  ];

  return (
    <>
      <StudentHeader
        student={student}
        breadcrumbCurrent="My Performance"
        breadcrumbParent={{ label: 'Home', href: '/student/home' }}
        searchPlaceholder="Search topics, term exam marks..."
        searchValue={searchQuery}
        onSearchChange={setSearchQuery}
        rightBadge={
          <div className="hidden sm:flex items-center gap-1.5 px-3 py-1.5 bg-[#F0EBFA] border border-[#DDD6FE] rounded-xl text-xs font-bold text-[#6C5CE7]">
            <BarChart2 size={13} />
            <span>2026 - Term 2</span>
          </div>
        }
      />

      <main className="p-4 sm:p-6 lg:p-8 max-w-7xl mx-auto w-full space-y-6">
        {/* Page Title */}
        <div>
          <h1 className="text-2xl sm:text-3xl font-extrabold text-[#1F2937] tracking-tight">Performance and Term Marks Analysis</h1>
          <p className="text-xs sm:text-sm text-[#6B7280] mt-1">
            Topic diagnostic evidence from MCQ and Essay assessments, plus term marks progression.
          </p>
        </div>

        {/* KPI Cards */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          {kpiCards.map((kpi) => (
            <div key={kpi.label} className="bg-white border border-[#EAE7F0] rounded-2xl p-4 shadow-xs flex flex-col gap-2">
              <div className={`w-9 h-9 rounded-xl flex items-center justify-center ${kpi.color}`}>
                {kpi.icon}
              </div>
              <div>
                <p className="text-[11px] font-semibold text-[#6B7280]">{kpi.label}</p>
                <p className="text-xl font-extrabold text-[#1F2937] leading-tight">{kpi.value}</p>
                <p className="text-[10px] text-[#9CA3AF] mt-0.5">{kpi.sub}</p>
              </div>
            </div>
          ))}
        </div>

        {/* Weak Topics AI CTA Banner */}
        {weakTopics.length > 0 && (
          <div className="bg-gradient-to-r from-[#6C5CE7] to-[#8B5CF6] rounded-2xl p-5 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 text-white">
            <div className="flex items-start gap-3">
              <div className="w-10 h-10 rounded-xl bg-white/15 flex items-center justify-center shrink-0">
                <Sparkles size={20} className="text-yellow-300" />
              </div>
              <div>
                <p className="text-sm font-bold">
                  You have {weakTopics.length} weak topic{weakTopics.length > 1 ? 's' : ''} — let AI help you revise!
                </p>
                <p className="text-xs text-white/80 mt-0.5">
                  {weakTopics.map((t) => t.topicName).join(', ')} — targeted AI revision can boost these scores significantly.
                </p>
              </div>
            </div>
            <Link
              href="/student/ai-assistant"
              className="shrink-0 px-4 py-2 bg-white text-[#6C5CE7] text-xs font-bold rounded-xl hover:bg-white/90 transition-colors flex items-center gap-1.5"
            >
              <Sparkles size={13} />
              Revise with AI
            </Link>
          </div>
        )}

        {/* Main Content: 2-column layout */}
        <div className="grid grid-cols-1 lg:grid-cols-[1fr_380px] gap-6">
          {/* LEFT: Topic Evidence Table */}
          <div className="bg-white border border-[#EAE7F0] rounded-2xl shadow-xs overflow-hidden">
            {/* Table Header */}
            <div className="px-5 pt-5 pb-4 border-b border-[#EAE7F0] space-y-3">
              <div className="flex items-center justify-between flex-wrap gap-2">
                <div>
                  <p className="text-sm font-bold text-[#1F2937]">Topic-Level Diagnostic Evidence</p>
                  <p className="text-[11px] text-[#9CA3AF]">All-time average from completed MCQ and Essay assignments.</p>
                </div>
                <div className="flex items-center gap-2">
                  {(['All', 'Weak'] as const).map((tier) => (
                    <button
                      key={tier}
                      onClick={() => setFilterTier(tier)}
                      className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all ${
                        filterTier === tier
                          ? 'bg-[#6C5CE7] text-white'
                          : 'bg-[#F8F9FC] border border-[#EAE7F0] text-[#6B7280] hover:border-[#6C5CE7] hover:text-[#6C5CE7]'
                      }`}
                    >
                      {tier === 'Weak' ? `Weak (${weakTopics.length})` : 'All Topics'}
                    </button>
                  ))}
                </div>
              </div>

              {/* Subject filter pills */}
              <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
                <Filter size={12} className="text-[#9CA3AF] shrink-0" />
                {uniqueSubjects.map((s) => (
                  <button
                    key={s}
                    onClick={() => setFilterSubject(s)}
                    className={`shrink-0 px-2.5 py-1 rounded-lg text-[10px] font-semibold transition-all ${
                      filterSubject === s
                        ? 'bg-[#F0EBFA] text-[#6C5CE7] border border-[#DDD6FE]'
                        : 'bg-[#F8F9FC] border border-transparent text-[#6B7280] hover:border-[#EAE7F0]'
                    }`}
                  >
                    {s}
                  </button>
                ))}
              </div>
            </div>

            {/* Column labels */}
            <div className="grid grid-cols-[1fr_80px_140px] px-5 py-2 border-b border-[#F3F4F6] bg-[#FAFBFC]">
              <p className="text-[10px] font-bold text-[#9CA3AF] uppercase tracking-wider">Topic and Subject</p>
              <p className="text-[10px] font-bold text-[#9CA3AF] uppercase tracking-wider text-center">Score</p>
              <p className="text-[10px] font-bold text-[#9CA3AF] uppercase tracking-wider text-right">Status</p>
            </div>

            {/* Topic Rows */}
            <div className="divide-y divide-[#F3F4F6]">
              {filteredTopics.length === 0 ? (
                <div className="p-8 text-center text-sm text-[#9CA3AF]">No topics match your filters.</div>
              ) : (
                filteredTopics.map((topic) => {
                  const cfg = getTierConfig(topic.diagnosticTier);
                  return (
                    <div
                      key={topic.topicId}
                      className={`grid grid-cols-[1fr_80px_140px] items-center px-5 py-3.5 hover:bg-[#FAFBFC] transition-colors ${
                        topic.diagnosticTier === 'Weak' ? 'border-l-2 border-l-rose-400' : ''
                      }`}
                    >
                      {/* Name + Subject */}
                      <div className="min-w-0">
                        <p className="text-xs font-bold text-[#1F2937] truncate">{topic.topicName}</p>
                        <p className="text-[10px] text-[#9CA3AF] truncate">{topic.subjectName}</p>
                      </div>

                      {/* Score + Bar */}
                      <div className="flex flex-col items-center gap-1 px-2">
                        <span className={`text-xs font-extrabold ${cfg.text}`}>{topic.percentage}%</span>
                        <div className="w-full h-1.5 rounded-full bg-gray-100 overflow-hidden">
                          <div
                            className={`h-full rounded-full ${cfg.bar}`}
                            style={{ width: `${topic.percentage}%` }}
                          />
                        </div>
                      </div>

                      {/* Tier Badge */}
                      <div className="flex justify-end">
                        <span className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[10px] font-bold ${cfg.badge}`}>
                          {topic.diagnosticTier === 'Weak' && <AlertTriangle size={10} />}
                          {topic.diagnosticTier === 'Very Good' && <CheckCircle2 size={10} />}
                          {cfg.label}
                        </span>
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          </div>

          {/* RIGHT: Charts */}
          <div className="space-y-5">
            {/* Term Marks Progression Chart */}
            <div className="bg-white border border-[#EAE7F0] rounded-2xl shadow-xs p-5 space-y-4">
              <div className="flex items-center justify-between">
                <p className="text-sm font-bold text-[#1F2937]">Term Marks Progression Analysis</p>
                <div className="flex items-center gap-3">
                  <div className="flex items-center gap-1 text-[10px] font-semibold text-[#9CA3AF]">
                    <span className="w-3 h-2 rounded-sm bg-[#C4B5FD] inline-block" /> Term 1
                  </div>
                  <div className="flex items-center gap-1 text-[10px] font-semibold text-[#9CA3AF]">
                    <span className="w-3 h-2 rounded-sm bg-[#6C5CE7] inline-block" /> Term 2
                  </div>
                </div>
              </div>

              {/* Bar Chart */}
              <div className="flex items-end gap-6 justify-center">
                {data.subjectTermMarks.map((subj) => {
                  const t1Avg = Math.round((subj.term1Exam + subj.term1Assignment) / 2);
                  const t2Avg = Math.round((subj.term2Exam + subj.term2Assignment) / 2);
                  return (
                    <div key={subj.subjectId} className="flex flex-col items-center gap-2">
                      <div className="flex items-end gap-1">
                        <TermBar value={t1Avg} color="bg-[#C4B5FD]" label="Term 1" />
                        <TermBar value={t2Avg} color="bg-[#6C5CE7]" label="Term 2" />
                      </div>
                      <div className="text-center">
                        <p className="text-[9px] font-bold text-[#6B7280] leading-snug max-w-[70px] text-center">{subj.subjectName}</p>
                        <p className="text-[9px] font-bold text-emerald-600">+{subj.growthPct}.0% Growth</p>
                      </div>
                    </div>
                  );
                })}
              </div>

              {/* Overall Growth Notice */}
              <div className="flex items-center gap-2 p-3 rounded-xl bg-[#F0EBFA] border border-[#DDD6FE] text-xs">
                <Info size={14} className="text-[#6C5CE7] shrink-0" />
                <span className="text-[#6C5CE7] font-semibold">
                  Overall Term Growth: +{data.overallGrowth}% across {data.subjectTermMarks.length} subjects from Term 1 to Term 2
                </span>
              </div>
            </div>

            {/* Term 2 Evaluation Component Breakdown */}
            <div className="bg-white border border-[#EAE7F0] rounded-2xl shadow-xs p-5 space-y-4">
              <div className="flex items-center justify-between">
                <p className="text-sm font-bold text-[#1F2937]">Term 2 Evaluation Component Analysis</p>
                <div className="flex items-center gap-2">
                  <div className="flex items-center gap-1 text-[10px] font-semibold text-[#9CA3AF]">
                    <span className="w-2 h-2 rounded-full bg-[#6C5CE7] inline-block" /> Exam
                  </div>
                  <div className="flex items-center gap-1 text-[10px] font-semibold text-[#9CA3AF]">
                    <span className="w-2 h-2 rounded-full bg-[#C4B5FD] inline-block" /> Assignments
                  </div>
                </div>
              </div>

              <div className="space-y-4">
                {data.subjectTermMarks.map((subj) => (
                  <div key={subj.subjectId} className="space-y-1.5">
                    <div className="flex items-center justify-between">
                      <p className="text-xs font-bold text-[#1F2937]">{subj.subjectName}</p>
                      <p className="text-[10px] text-[#6B7280]">
                        Exam: <strong className="text-[#6C5CE7]">{subj.term2Exam}%</strong>{' '}
                        | Assgn: <strong className="text-[#8B5CF6]">{subj.term2Assignment}%</strong>
                      </p>
                    </div>
                    {/* Exam bar */}
                    <div className="h-2 rounded-full bg-gray-100 overflow-hidden">
                      <div className="h-full rounded-full bg-[#6C5CE7]" style={{ width: `${subj.term2Exam}%` }} />
                    </div>
                    {/* Assignment bar */}
                    <div className="h-2 rounded-full bg-gray-100 overflow-hidden">
                      <div className="h-full rounded-full bg-[#C4B5FD]" style={{ width: `${subj.term2Assignment}%` }} />
                    </div>
                  </div>
                ))}
              </div>
            </div>

            {/* AI Revise Card */}
            <div className="bg-gradient-to-br from-[#1F2937] to-[#374151] rounded-2xl p-5 flex items-start gap-3 text-white">
              <div className="w-10 h-10 rounded-xl bg-[#6C5CE7] flex items-center justify-center shrink-0">
                <Sparkles size={18} className="text-yellow-300" />
              </div>
              <div className="flex-1 min-w-0">
                <p className="text-sm font-bold">Revise Weak Topics with AI</p>
                <p className="text-xs text-white/70 mt-0.5 leading-relaxed">
                  Generate custom practice questions for Algebra and Rotational Motion and track improvement in real-time.
                </p>
                <Link
                  href="/student/ai-assistant"
                  className="inline-flex items-center gap-1.5 mt-3 px-3 py-1.5 rounded-lg bg-[#6C5CE7] text-white text-xs font-bold hover:bg-[#5b4cc4] transition-colors"
                >
                  Start Revision <ChevronRight size={13} />
                </Link>
              </div>
            </div>
          </div>
        </div>
      </main>
    </>
  );
}
