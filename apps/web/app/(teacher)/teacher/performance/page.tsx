'use client';

import React, { useState, useEffect, useMemo } from 'react';
import Link from 'next/link';
import {
  BarChart3,
  BookOpen,
  TrendingUp,
  AlertTriangle,
  Users,
  Filter,
  RotateCcw,
  Download,
  RefreshCw,
  Layers,
  ChevronRight,
  Zap,
  Check,
  AlertCircle,
  X,
  Mail,
  FileSpreadsheet,
  CheckCircle2,
  ExternalLink,
} from 'lucide-react';
import { TeacherHeader, TeacherProfile } from '@/components/teacher';
import { fetchAPI } from '@/lib/api';
import { getStoredUser } from '@/lib/auth';

interface StrugglingStudent {
  id: string;
  name: string;
  studentId: string;
  email: string;
  score: number;
  status: string;
  lastAssessment: string;
  completedTasks: number;
}

interface TopicPerformance {
  id: string;
  name: string;
  masteryPercentage: number;
  diagnosticTier: string;
  tierColor: 'red' | 'amber' | 'green';
  studentsBelow50Count: number;
  supportNote: string;
  totalStudentsAssessed: number;
  assessmentsCount: number;
  strugglingStudents?: StrugglingStudent[];
}

interface PerformanceKPIs {
  topicsAnalysed: number;
  averageMastery: number;
  weakTopicsCount: number;
  studentsNeedingSupportCount: number;
}

interface InsightItem {
  title: string;
  description: string;
  count?: number;
  topicId?: string | null;
}

interface FilterOption {
  id: string;
  name?: string;
  label?: string;
  code?: string;
}

export default function TeacherPerformancePage() {
  const [teacher, setTeacher] = useState<TeacherProfile>({
    id: 'usr_teacher',
    firstName: 'Nuwan',
    lastName: 'Pradeep',
    fullName: 'Nuwan Pradeep',
    email: 'nuwan.pradeep@teacher.lpf.lk',
    initials: 'NP',
    roleTitle: 'Teacher Account',
  });

  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');

  // Dropdown options from backend
  const [academicGroups, setAcademicGroups] = useState<FilterOption[]>([
    { id: 'grp_grade12', name: 'Grade 12' },
    { id: 'grp_igcse_10a', name: 'Year 10-A (Cambridge IGCSE)' },
    { id: 'grp_grade11', name: 'Grade 11' },
  ]);

  const [subjects, setSubjects] = useState<FilterOption[]>([
    { id: 'sbj_math_0580', name: 'Mathematics', code: '0580' },
    { id: 'sbj_caie_0620', name: 'Cambridge IGCSE Chemistry', code: '0620' },
    { id: 'sbj_caie_0625', name: 'Cambridge IGCSE Physics', code: '0625' },
  ]);

  // Selected filters
  const [selectedGroup, setSelectedGroup] = useState('grp_grade12');
  const [selectedSubject, setSelectedSubject] = useState('sbj_math_0580');
  const [selectedDiagnosticStatus, setSelectedDiagnosticStatus] = useState('ALL');

  // Diagnostic Data
  const [kpis, setKpis] = useState<PerformanceKPIs>({
    topicsAnalysed: 5,
    averageMastery: 62.7,
    weakTopicsCount: 1,
    studentsNeedingSupportCount: 18,
  });

  const [topics, setTopics] = useState<TopicPerformance[]>([]);
  const [insights, setInsights] = useState<{
    focusArea: InsightItem;
    strongestTopic: InsightItem;
    studentsNeedingSupport: InsightItem;
  }>({
    focusArea: {
      title: 'Focus Area',
      description: 'Algebra has the lowest mastery (42.0%).',
      topicId: 'top_algebra',
    },
    strongestTopic: {
      title: 'Strongest Topic',
      description: 'Graph Theory & Numerical Analysis (76.5%).',
      topicId: 'top_graph_theory',
    },
    studentsNeedingSupport: {
      title: 'Students Needing Support',
      description: '18 students are below 50% in Algebra.',
      count: 18,
      topicId: 'top_algebra',
    },
  });

  const [recommendedActions, setRecommendedActions] = useState<string[]>([
    'Review and reinforce Algebra topics.',
    'Provide additional practice (MCQ and essay).',
    'Schedule a revision session for affected students.',
    'Monitor progress after the intervention.',
  ]);

  // Interactive Student Drill-down Drawer
  const [selectedTopicForDrilldown, setSelectedTopicForDrilldown] = useState<TopicPerformance | null>(null);
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  // Trigger feedback toast
  const showToast = (msg: string) => {
    setToastMessage(msg);
    setTimeout(() => setToastMessage(null), 3500);
  };

  // Fetch performance diagnostic data
  const loadPerformanceData = async (isManualRefresh = false) => {
    if (isManualRefresh) setRefreshing(true);
    else setLoading(true);

    try {
      const params = new URLSearchParams();
      if (selectedGroup) params.append('academicGroupId', selectedGroup);
      if (selectedSubject) params.append('subjectId', selectedSubject);
      if (selectedDiagnosticStatus) params.append('diagnosticStatus', selectedDiagnosticStatus);
      if (searchQuery.trim()) params.append('search', searchQuery.trim());

      const res = await fetchAPI<any>(`/teacher/performance?${params.toString()}`);
      if (res.success && res.data) {
        if (res.data.kpis) setKpis(res.data.kpis);
        if (res.data.topics) setTopics(res.data.topics);
        if (res.data.keyInsights) setInsights(res.data.keyInsights);
        if (res.data.recommendedActions) setRecommendedActions(res.data.recommendedActions);

        if (res.data.filterOptions?.academicGroups?.length > 0) {
          setAcademicGroups(res.data.filterOptions.academicGroups);
        }
        if (res.data.filterOptions?.subjects?.length > 0) {
          setSubjects(res.data.filterOptions.subjects);
        }
      }
    } catch (err) {
      console.warn('Failed to load performance diagnostics:', err);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  // Initial user resolution
  useEffect(() => {
    if (typeof window !== 'undefined') {
      const u = getStoredUser();
      if (u) {
        const firstName = u.firstName || 'Nuwan';
        const lastName = u.lastName || 'Pradeep';
        setTeacher({
          id: u.id || 'usr_teacher',
          firstName,
          lastName,
          fullName: `${firstName} ${lastName}`.trim(),
          email: u.email || 'teacher@lpf.lk',
          initials: `${firstName[0] || 'T'}${lastName[0] || 'P'}`.toUpperCase(),
          roleTitle: u.role === 'ADMIN' ? 'Administrator (Preview)' : 'Teacher Account',
        });
      }
    }

    loadPerformanceData();
  }, []);

  // Filter apply handler
  const handleApplyFilters = () => {
    loadPerformanceData(true);
  };

  // Reset filters
  const handleResetFilters = () => {
    setSelectedGroup('grp_grade12');
    setSelectedSubject('sbj_math_0580');
    setSelectedDiagnosticStatus('ALL');
    setSearchQuery('');
    setTimeout(() => {
      loadPerformanceData(true);
    }, 50);
  };

  // Export to CSV
  const handleExportCSV = () => {
    if (!topics || topics.length === 0) {
      showToast('No topic diagnostic data to export.');
      return;
    }

    const headers = [
      'Syllabus Topic',
      'Topic Mastery (%)',
      'Diagnostic Status',
      'Students Below 50%',
      'Diagnostic Note',
      'Total Assessed Students',
      'Assessments Count',
    ];

    const rows = topics.map((t) => [
      `"${t.name.replace(/"/g, '""')}"`,
      t.masteryPercentage,
      `"${t.diagnosticTier}"`,
      t.studentsBelow50Count,
      `"${t.supportNote}"`,
      t.totalStudentsAssessed || 28,
      t.assessmentsCount || 1,
    ]);

    const csvContent = '\uFEFF' + [headers.join(','), ...rows.map((r) => r.join(','))].join('\r\n');
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.setAttribute('href', url);
    link.setAttribute('download', `Student_Performance_Diagnostics_${new Date().toISOString().split('T')[0]}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);

    showToast('Exported Student Performance Diagnostics CSV successfully!');
  };

  // Open drawer from insight
  const handleOpenInsightTopic = (topicId?: string | null) => {
    if (!topicId) return;
    const target = topics.find((t) => t.id === topicId || t.name.toLowerCase().includes('algebra'));
    if (target) {
      setSelectedTopicForDrilldown(target);
    }
  };

  return (
    <div className="min-h-screen bg-[#F8F9FC] flex flex-col">
      {/* Teacher Top Navigation Header */}
      <TeacherHeader
        teacher={teacher}
        breadcrumbCurrent="Student Performance Diagnostics"
        searchPlaceholder="Search students, topics, materials..."
        onSearchChange={(q) => setSearchQuery(q)}
      />

      {/* Main Container */}
      <main className="flex-1 px-4 sm:px-8 py-6 sm:py-8 max-w-[1600px] w-full mx-auto space-y-6">
        {/* Toast Alert */}
        {toastMessage && (
          <div className="fixed bottom-6 right-6 z-50 bg-[#1E1B4B] text-white px-5 py-3.5 rounded-2xl shadow-xl flex items-center gap-3 border border-white/10 animate-in fade-in slide-in-from-bottom-3 duration-200">
            <CheckCircle2 size={18} className="text-[#10B981] shrink-0" />
            <span className="text-xs font-semibold">{toastMessage}</span>
            <button
              onClick={() => setToastMessage(null)}
              className="ml-2 text-white/60 hover:text-white"
            >
              <X size={14} />
            </button>
          </div>
        )}

        {/* Page Title & Top Actions */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-1">
          <div className="flex items-center gap-3.5">
            <div className="w-12 h-12 rounded-2xl bg-[#7655C9] flex items-center justify-center text-white shadow-md shadow-[#7655C9]/20 shrink-0">
              <BarChart3 size={24} />
            </div>
            <div>
              <h1 className="text-2xl sm:text-[26px] font-extrabold text-[#1E1B4B] tracking-tight">
                Student Performance Diagnostics
              </h1>
              <p className="text-xs sm:text-sm text-[#64748B] mt-0.5 font-medium">
                Monitor topic mastery and identify students who need additional academic support.
              </p>
            </div>
          </div>

          {/* Action Buttons */}
          <div className="flex items-center gap-2.5 self-start sm:self-auto shrink-0">
            <button
              onClick={handleExportCSV}
              className="px-3.5 py-2 rounded-xl border border-[#EAE7F0] bg-white hover:bg-[#F8F9FC] text-[#334155] font-bold text-xs flex items-center gap-2 shadow-sm transition-all"
              title="Export diagnostic report as CSV"
            >
              <Download size={14} className="text-[#64748B]" />
              <span>Export CSV</span>
            </button>
            <button
              onClick={() => loadPerformanceData(true)}
              disabled={refreshing}
              className="px-3.5 py-2 rounded-xl border border-[#EAE7F0] bg-white hover:bg-[#F8F9FC] text-[#334155] font-bold text-xs flex items-center gap-2 shadow-sm transition-all disabled:opacity-50"
              title="Refresh diagnostic metrics"
            >
              <RefreshCw size={14} className={`text-[#64748B] ${refreshing ? 'animate-spin' : ''}`} />
              <span>Refresh</span>
            </button>
          </div>
        </div>

        {/* 4 Executive KPI Cards */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {/* Card 1: Topics Analysed */}
          <div className="bg-white rounded-2xl p-5 border border-[#EAE7F0] shadow-[0_1px_3px_rgba(0,0,0,0.02)] flex items-start gap-4 transition-all hover:border-[#DDD4F4]">
            <div className="w-12 h-12 rounded-xl bg-[#F0EBFA] text-[#7655C9] flex items-center justify-center shrink-0">
              <BookOpen size={22} />
            </div>
            <div className="min-w-0">
              <span className="text-xs font-semibold text-[#64748B]">Topics Analysed</span>
              <div className="text-3xl font-extrabold text-[#1E1B4B] tracking-tight mt-0.5">
                {kpis.topicsAnalysed}
              </div>
              <span className="text-[11px] text-[#94A3B8] font-medium block mt-0.5">
                Available topics
              </span>
            </div>
          </div>

          {/* Card 2: Average Mastery */}
          <div className="bg-white rounded-2xl p-5 border border-[#EAE7F0] shadow-[0_1px_3px_rgba(0,0,0,0.02)] flex items-start gap-4 transition-all hover:border-[#DDD4F4]">
            <div className="w-12 h-12 rounded-xl bg-[#F0EBFA] text-[#7655C9] flex items-center justify-center shrink-0">
              <TrendingUp size={22} />
            </div>
            <div className="min-w-0">
              <span className="text-xs font-semibold text-[#64748B]">Average Mastery</span>
              <div className="text-3xl font-extrabold text-[#1E1B4B] tracking-tight mt-0.5">
                {typeof kpis.averageMastery === 'number' ? kpis.averageMastery.toFixed(1) : kpis.averageMastery}%
              </div>
              <span className="text-[11px] text-[#94A3B8] font-medium block mt-0.5">
                Across selected topics
              </span>
            </div>
          </div>

          {/* Card 3: Weak Topics */}
          <div className="bg-white rounded-2xl p-5 border border-[#EAE7F0] shadow-[0_1px_3px_rgba(0,0,0,0.02)] flex items-start gap-4 transition-all hover:border-[#FEE2E2]">
            <div className="w-12 h-12 rounded-xl bg-[#FEE2E2] text-[#DC2626] flex items-center justify-center shrink-0">
              <AlertTriangle size={22} />
            </div>
            <div className="min-w-0">
              <span className="text-xs font-semibold text-[#64748B]">Weak Topics</span>
              <div className="text-3xl font-extrabold text-[#DC2626] tracking-tight mt-0.5">
                {kpis.weakTopicsCount}
              </div>
              <span className="text-[11px] text-[#94A3B8] font-medium block mt-0.5">
                Below 50%
              </span>
            </div>
          </div>

          {/* Card 4: Students Needing Support */}
          <div className="bg-white rounded-2xl p-5 border border-[#EAE7F0] shadow-[0_1px_3px_rgba(0,0,0,0.02)] flex items-start gap-4 transition-all hover:border-[#DCFCE7]">
            <div className="w-12 h-12 rounded-xl bg-[#DCFCE7] text-[#16A34A] flex items-center justify-center shrink-0">
              <Users size={22} />
            </div>
            <div className="min-w-0">
              <span className="text-xs font-semibold text-[#64748B]">Students Needing Support</span>
              <div className="text-3xl font-extrabold text-[#1E1B4B] tracking-tight mt-0.5">
                {kpis.studentsNeedingSupportCount}
              </div>
              <span className="text-[11px] text-[#94A3B8] font-medium block mt-0.5">
                With topic mastery below 50%
              </span>
            </div>
          </div>
        </div>

        {/* Filter Control Bar */}
        <div className="bg-white rounded-2xl p-4 sm:p-5 border border-[#EAE7F0] shadow-[0_1px_3px_rgba(0,0,0,0.02)]">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-12 gap-3.5 items-end">
            {/* Academic Group Dropdown */}
            <div className="lg:col-span-3">
              <label className="block text-xs font-bold text-[#1E1B4B] mb-1.5">
                Academic Group
              </label>
              <div className="relative">
                <select
                  value={selectedGroup}
                  onChange={(e) => setSelectedGroup(e.target.value)}
                  className="w-full h-10 px-3.5 pr-8 rounded-xl bg-[#F8F9FC] border border-[#EAE7F0] text-xs font-semibold text-[#1E1B4B] focus:outline-none focus:border-[#7655C9] focus:bg-white appearance-none transition-colors cursor-pointer"
                >
                  {academicGroups.map((g) => (
                    <option key={g.id} value={g.id}>
                      {g.name}
                    </option>
                  ))}
                </select>
                <div className="pointer-events-none absolute inset-y-0 right-0 flex items-center px-3 text-[#64748B]">
                  <ChevronRight size={14} className="rotate-90" />
                </div>
              </div>
            </div>

            {/* Subject Dropdown */}
            <div className="lg:col-span-3">
              <label className="block text-xs font-bold text-[#1E1B4B] mb-1.5">
                Subject
              </label>
              <div className="relative">
                <select
                  value={selectedSubject}
                  onChange={(e) => setSelectedSubject(e.target.value)}
                  className="w-full h-10 px-3.5 pr-8 rounded-xl bg-[#F8F9FC] border border-[#EAE7F0] text-xs font-semibold text-[#1E1B4B] focus:outline-none focus:border-[#7655C9] focus:bg-white appearance-none transition-colors cursor-pointer"
                >
                  {subjects.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.name} {s.code ? `(${s.code})` : ''}
                    </option>
                  ))}
                </select>
                <div className="pointer-events-none absolute inset-y-0 right-0 flex items-center px-3 text-[#64748B]">
                  <ChevronRight size={14} className="rotate-90" />
                </div>
              </div>
            </div>

            {/* Diagnostic Status Dropdown */}
            <div className="lg:col-span-3">
              <label className="block text-xs font-bold text-[#1E1B4B] mb-1.5">
                Diagnostic Status
              </label>
              <div className="relative">
                <select
                  value={selectedDiagnosticStatus}
                  onChange={(e) => setSelectedDiagnosticStatus(e.target.value)}
                  className="w-full h-10 px-3.5 pr-8 rounded-xl bg-[#F8F9FC] border border-[#EAE7F0] text-xs font-semibold text-[#1E1B4B] focus:outline-none focus:border-[#7655C9] focus:bg-white appearance-none transition-colors cursor-pointer"
                >
                  <option value="ALL">All Categories</option>
                  <option value="WEAK">Weak (&lt; 50%)</option>
                  <option value="GOOD">Good (50% – 74%)</option>
                  <option value="VERY_GOOD">Very Good (≥ 75%)</option>
                </select>
                <div className="pointer-events-none absolute inset-y-0 right-0 flex items-center px-3 text-[#64748B]">
                  <ChevronRight size={14} className="rotate-90" />
                </div>
              </div>
            </div>

            {/* Filter Buttons */}
            <div className="lg:col-span-3 flex items-center gap-2">
              <button
                onClick={handleApplyFilters}
                className="flex-1 h-10 px-4 rounded-xl bg-[#7655C9] hover:bg-[#6544B5] active:bg-[#5839A3] text-white font-bold text-xs flex items-center justify-center gap-2 shadow-sm shadow-[#7655C9]/25 transition-all"
              >
                <Filter size={14} />
                <span>Apply Filters</span>
              </button>
              <button
                onClick={handleResetFilters}
                className="h-10 px-3.5 rounded-xl border border-[#EAE7F0] bg-white hover:bg-[#F8F9FC] text-[#64748B] hover:text-[#1E1B4B] font-bold text-xs flex items-center justify-center gap-1.5 transition-colors"
                title="Reset filters to default"
              >
                <RotateCcw size={14} />
                <span className="hidden sm:inline">Reset</span>
              </button>
            </div>
          </div>
        </div>

        {/* 2-Column Responsive Layout */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Left Column (68% width): Topic Mastery Card */}
          <div className="lg:col-span-8 bg-white rounded-2xl p-5 sm:p-6 border border-[#EAE7F0] shadow-[0_1px_3px_rgba(0,0,0,0.02)] space-y-4">
            {/* Header */}
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-[#F0EBFA] text-[#7655C9] flex items-center justify-center shrink-0">
                <Layers size={20} />
              </div>
              <div>
                <h2 className="text-base sm:text-lg font-bold text-[#1E1B4B]">
                  Topic Mastery
                </h2>
                <p className="text-xs text-[#64748B] mt-0.5">
                  Performance of syllabus topics based on all completed MCQ and essay/file assignments.
                </p>
              </div>
            </div>

            {/* Table Header Row */}
            <div className="hidden sm:grid grid-cols-12 gap-3 px-5 py-2.5 bg-[#FAF9FD] rounded-xl text-[11px] font-bold tracking-wider text-[#7655C9] uppercase">
              <div className="col-span-4">SYLLABUS TOPIC</div>
              <div className="col-span-2 text-left">TOPIC MASTERY</div>
              <div className="col-span-3 text-center">DIAGNOSTIC STATUS</div>
              <div className="col-span-2 text-left">STUDENTS BELOW 50%</div>
              <div className="col-span-1 text-right">ACTION</div>
            </div>

            {/* Topic Rows */}
            {loading ? (
              <div className="py-12 flex flex-col items-center justify-center gap-3">
                <RefreshCw size={24} className="text-[#7655C9] animate-spin" />
                <span className="text-xs font-semibold text-[#64748B]">
                  Analyzing student performance records...
                </span>
              </div>
            ) : topics.length === 0 ? (
              <div className="py-12 text-center rounded-xl border border-dashed border-[#EAE7F0] p-8">
                <AlertCircle size={28} className="mx-auto text-[#94A3B8] mb-2" />
                <p className="text-sm font-bold text-[#1E1B4B]">No topics match the selected filters</p>
                <p className="text-xs text-[#64748B] mt-1">Try resetting the diagnostic tier filter to view all syllabus topics.</p>
                <button
                  onClick={handleResetFilters}
                  className="mt-3.5 px-4 py-2 bg-[#F0EBFA] text-[#7655C9] text-xs font-bold rounded-xl hover:bg-[#E2D6F6] transition-colors"
                >
                  Reset All Filters
                </button>
              </div>
            ) : (
              <div className="space-y-3">
                {topics.map((t) => {
                  const isWeak = t.masteryPercentage < 50;
                  const isVeryGood = t.masteryPercentage >= 75;
                  const borderAccentClass = isWeak
                    ? 'border-l-[#EF4444]'
                    : isVeryGood
                    ? 'border-l-[#10B981]'
                    : 'border-l-[#F59E0B]';

                  const progressColorClass = isWeak
                    ? 'bg-[#EF4444]'
                    : isVeryGood
                    ? 'bg-[#10B981]'
                    : 'bg-[#F59E0B]';

                  return (
                    <div
                      key={t.id}
                      className={`border border-[#EAE7F0] border-l-4 ${borderAccentClass} rounded-xl p-4 bg-white hover:shadow-md transition-all flex flex-col sm:grid sm:grid-cols-12 gap-3 sm:items-center`}
                    >
                      {/* Topic Name */}
                      <div className="sm:col-span-4 min-w-0">
                        <span className="font-bold text-[#1E1B4B] text-sm leading-tight block truncate">
                          {t.name}
                        </span>
                      </div>

                      {/* Topic Mastery Progress Bar */}
                      <div className="sm:col-span-2 flex flex-col justify-center">
                        <span className="font-bold text-sm text-[#1E1B4B] tabular-nums">
                          {t.masteryPercentage.toFixed(1)}%
                        </span>
                        <div className="w-full h-1.5 bg-[#F1F3F9] rounded-full overflow-hidden mt-1.5">
                          <div
                            className={`h-full rounded-full transition-all duration-500 ${progressColorClass}`}
                            style={{ width: `${Math.min(100, Math.max(0, t.masteryPercentage))}%` }}
                          />
                        </div>
                      </div>

                      {/* Diagnostic Status Pill */}
                      <div className="sm:col-span-3 flex sm:justify-center">
                        {isWeak ? (
                          <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold bg-[#FEE2E2] text-[#DC2626]">
                            <AlertCircle size={13} className="shrink-0" />
                            <span>Weak (&lt; 50%)</span>
                          </span>
                        ) : isVeryGood ? (
                          <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold bg-[#DCFCE7] text-[#16A34A]">
                            <Check size={13} className="shrink-0 stroke-[2.5]" />
                            <span>Very Good (≥ 75%)</span>
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold bg-[#FEF3C7] text-[#D97706]">
                            <Check size={13} className="shrink-0 stroke-[2.5]" />
                            <span>Good (50% – 74%)</span>
                          </span>
                        )}
                      </div>

                      {/* Students Below 50% */}
                      <div className="sm:col-span-2 flex flex-col justify-center">
                        <span
                          className={`text-xs font-bold ${
                            isWeak ? 'text-[#DC2626]' : 'text-[#1E1B4B]'
                          }`}
                        >
                          {String(t.studentsBelow50Count).padStart(2, '0')} Students
                        </span>
                        <span className="text-[11px] text-[#64748B] font-medium leading-tight">
                          {t.supportNote}
                        </span>
                      </div>

                      {/* Action */}
                      <div className="sm:col-span-1 flex items-center sm:justify-end pt-2 sm:pt-0 border-t sm:border-t-0 border-[#F1F3F9]">
                        <button
                          onClick={() => setSelectedTopicForDrilldown(t)}
                          className="text-xs font-bold text-[#7655C9] hover:text-[#5839A3] hover:underline flex items-center gap-1 whitespace-nowrap transition-colors"
                        >
                          <span>View Details</span>
                          <span aria-hidden="true">&rarr;</span>
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          {/* Right Column (32% width): Key Insights & Recommended Actions */}
          <div className="lg:col-span-4 space-y-4">
            {/* Card 1: Key Insights */}
            <div className="bg-white rounded-2xl p-5 border border-[#EAE7F0] shadow-[0_1px_3px_rgba(0,0,0,0.02)] space-y-3.5">
              <div className="flex items-center gap-2.5 pb-1">
                <div className="w-8 h-8 rounded-xl bg-[#F0EBFA] text-[#7655C9] flex items-center justify-center shrink-0">
                  <BarChart3 size={17} />
                </div>
                <h3 className="text-base font-bold text-[#1E1B4B]">
                  Key Insights
                </h3>
              </div>

              {/* Insight 1: Focus Area */}
              <div
                onClick={() => handleOpenInsightTopic(insights.focusArea?.topicId)}
                className="p-3.5 rounded-xl border border-[#FEE2E2] bg-[#FEF2F2]/40 hover:bg-[#FEF2F2] transition-colors flex items-center justify-between cursor-pointer group"
                title="Click to view struggling students in Algebra"
              >
                <div className="flex items-start gap-3 min-w-0">
                  <div className="w-8 h-8 rounded-full bg-[#FEE2E2] text-[#DC2626] flex items-center justify-center shrink-0 mt-0.5">
                    <AlertCircle size={16} />
                  </div>
                  <div className="min-w-0">
                    <h4 className="text-xs font-bold text-[#DC2626]">
                      {insights.focusArea.title}
                    </h4>
                    <p className="text-xs text-[#475569] font-medium leading-relaxed mt-0.5">
                      {insights.focusArea.description}
                    </p>
                  </div>
                </div>
                <ChevronRight
                  size={16}
                  className="text-[#94A3B8] group-hover:text-[#DC2626] group-hover:translate-x-0.5 transition-all shrink-0 ml-2"
                />
              </div>

              {/* Insight 2: Strongest Topic */}
              <div
                onClick={() => handleOpenInsightTopic(insights.strongestTopic?.topicId)}
                className="p-3.5 rounded-xl border border-[#DCFCE7] bg-[#F0FDF4]/40 hover:bg-[#F0FDF4] transition-colors flex items-center justify-between cursor-pointer group"
                title="Click to view topic analytics"
              >
                <div className="flex items-start gap-3 min-w-0">
                  <div className="w-8 h-8 rounded-full bg-[#DCFCE7] text-[#16A34A] flex items-center justify-center shrink-0 mt-0.5">
                    <TrendingUp size={16} />
                  </div>
                  <div className="min-w-0">
                    <h4 className="text-xs font-bold text-[#16A34A]">
                      {insights.strongestTopic.title}
                    </h4>
                    <p className="text-xs text-[#475569] font-medium leading-relaxed mt-0.5">
                      {insights.strongestTopic.description}
                    </p>
                  </div>
                </div>
                <ChevronRight
                  size={16}
                  className="text-[#94A3B8] group-hover:text-[#16A34A] group-hover:translate-x-0.5 transition-all shrink-0 ml-2"
                />
              </div>

              {/* Insight 3: Students Needing Support */}
              <div
                onClick={() => handleOpenInsightTopic(insights.studentsNeedingSupport?.topicId)}
                className="p-3.5 rounded-xl border border-[#EAE7F0] bg-[#FAF9FD] hover:bg-[#F0EBFA]/60 transition-colors flex items-center justify-between cursor-pointer group"
                title="Click to view students needing support"
              >
                <div className="flex items-start gap-3 min-w-0">
                  <div className="w-8 h-8 rounded-full bg-[#F0EBFA] text-[#7655C9] flex items-center justify-center shrink-0 mt-0.5">
                    <Users size={16} />
                  </div>
                  <div className="min-w-0">
                    <h4 className="text-xs font-bold text-[#7655C9]">
                      {insights.studentsNeedingSupport.title}
                    </h4>
                    <p className="text-xs text-[#475569] font-medium leading-relaxed mt-0.5">
                      {insights.studentsNeedingSupport.description}
                    </p>
                  </div>
                </div>
                <ChevronRight
                  size={16}
                  className="text-[#94A3B8] group-hover:text-[#7655C9] group-hover:translate-x-0.5 transition-all shrink-0 ml-2"
                />
              </div>
            </div>

            {/* Card 2: Recommended Actions */}
            <div className="bg-gradient-to-br from-[#FAF8FF] via-[#F4F0FC] to-[#EEE8FA] rounded-2xl p-5 border border-[#DDD4F4] shadow-[0_1px_3px_rgba(0,0,0,0.02)] space-y-3.5">
              <div className="flex items-center gap-2.5 pb-1">
                <div className="w-8 h-8 rounded-xl bg-[#7655C9] text-white flex items-center justify-center shrink-0 shadow-sm shadow-[#7655C9]/30">
                  <Zap size={16} />
                </div>
                <h3 className="text-base font-bold text-[#2D1B69]">
                  Recommended Actions
                </h3>
              </div>

              <div className="space-y-2.5">
                {recommendedActions.map((actionText, idx) => (
                  <div
                    key={idx}
                    className="flex items-start gap-2.5 p-2 rounded-xl hover:bg-white/60 transition-colors"
                  >
                    <div className="w-5 h-5 rounded-full bg-[#7655C9]/15 text-[#7655C9] flex items-center justify-center shrink-0 mt-0.5">
                      <Check size={12} className="stroke-[3]" />
                    </div>
                    <span className="text-xs font-semibold text-[#3B286D] leading-snug">
                      {actionText}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      </main>

      {/* Interactive Topic Drilldown Slide-Over Drawer / Modal */}
      {selectedTopicForDrilldown && (
        <div className="fixed inset-0 z-50 overflow-hidden">
          {/* Backdrop */}
          <div
            className="fixed inset-0 bg-black/40 backdrop-blur-sm transition-opacity"
            onClick={() => setSelectedTopicForDrilldown(null)}
          />

          <div className="fixed inset-y-0 right-0 max-w-full flex pl-10">
            <div className="w-screen max-w-xl bg-white shadow-2xl flex flex-col">
              {/* Drawer Header */}
              <div className="px-6 py-5 bg-[#FAF9FD] border-b border-[#EAE7F0] flex items-center justify-between">
                <div>
                  <div className="flex items-center gap-2">
                    <span className="text-xs font-bold text-[#7655C9] uppercase tracking-wider">
                      Topic Diagnostic Drilldown
                    </span>
                    <span className="text-[#94A3B8]">•</span>
                    <span className="text-xs font-semibold text-[#64748B]">
                      {selectedTopicForDrilldown.diagnosticTier}
                    </span>
                  </div>
                  <h3 className="text-xl font-extrabold text-[#1E1B4B] mt-1">
                    {selectedTopicForDrilldown.name}
                  </h3>
                </div>
                <button
                  onClick={() => setSelectedTopicForDrilldown(null)}
                  className="p-2 rounded-xl hover:bg-[#EAE7F0] text-[#64748B] hover:text-[#1E1B4B] transition-colors"
                  aria-label="Close drawer"
                >
                  <X size={20} />
                </button>
              </div>

              {/* Topic Quick Metrics Strip */}
              <div className="px-6 py-4 bg-white border-b border-[#EAE7F0] grid grid-cols-3 gap-4 text-center">
                <div className="p-3 bg-[#F8F9FC] rounded-xl border border-[#EAE7F0]">
                  <span className="text-[11px] font-semibold text-[#64748B]">Topic Mastery</span>
                  <div className="text-lg font-extrabold text-[#1E1B4B] mt-0.5">
                    {selectedTopicForDrilldown.masteryPercentage.toFixed(1)}%
                  </div>
                </div>
                <div className="p-3 bg-[#FEE2E2]/30 rounded-xl border border-[#FEE2E2]">
                  <span className="text-[11px] font-semibold text-[#DC2626]">Below 50%</span>
                  <div className="text-lg font-extrabold text-[#DC2626] mt-0.5">
                    {selectedTopicForDrilldown.studentsBelow50Count} Students
                  </div>
                </div>
                <div className="p-3 bg-[#F8F9FC] rounded-xl border border-[#EAE7F0]">
                  <span className="text-[11px] font-semibold text-[#64748B]">Assessed Total</span>
                  <div className="text-lg font-extrabold text-[#1E1B4B] mt-0.5">
                    {selectedTopicForDrilldown.totalStudentsAssessed || 28} Students
                  </div>
                </div>
              </div>

              {/* Struggling Students List */}
              <div className="flex-1 overflow-y-auto px-6 py-5 space-y-3">
                <div className="flex items-center justify-between pb-1">
                  <h4 className="text-xs font-bold text-[#1E1B4B] uppercase tracking-wider">
                    Struggling Students Requiring Academic Intervention ({selectedTopicForDrilldown.strugglingStudents?.length || 0})
                  </h4>
                  <span className="text-[11px] font-medium text-[#64748B]">
                    Sorted by score (lowest first)
                  </span>
                </div>

                {!selectedTopicForDrilldown.strugglingStudents || selectedTopicForDrilldown.strugglingStudents.length === 0 ? (
                  <div className="py-12 text-center border border-dashed border-[#EAE7F0] rounded-xl p-6">
                    <CheckCircle2 size={32} className="mx-auto text-[#10B981] mb-2" />
                    <p className="text-sm font-bold text-[#1E1B4B]">High Cohort Mastery!</p>
                    <p className="text-xs text-[#64748B] mt-0.5">No students are currently scoring below 50% in this topic.</p>
                  </div>
                ) : (
                  <div className="space-y-2.5">
                    {selectedTopicForDrilldown.strugglingStudents.map((std) => (
                      <div
                        key={std.id}
                        className="p-3.5 rounded-xl border border-[#EAE7F0] bg-white hover:border-[#DDD4F4] transition-all flex items-center justify-between gap-3 shadow-sm"
                      >
                        <div className="flex items-center gap-3 min-w-0">
                          <div className="w-9 h-9 rounded-full bg-[#7655C9] text-white font-bold text-xs flex items-center justify-center shrink-0">
                            {std.name
                              .split(' ')
                              .map((n) => n[0])
                              .join('')
                              .slice(0, 2)
                              .toUpperCase()}
                          </div>
                          <div className="min-w-0">
                            <div className="flex items-center gap-2">
                              <span className="text-xs font-bold text-[#1E1B4B] truncate">
                                {std.name}
                              </span>
                              <span className="text-[10px] font-semibold text-[#64748B] bg-[#F1F3F9] px-1.5 py-0.5 rounded">
                                {std.studentId}
                              </span>
                            </div>
                            <span className="text-[11px] text-[#64748B] truncate block">
                              {std.lastAssessment}
                            </span>
                          </div>
                        </div>

                        <div className="flex items-center gap-3 shrink-0">
                          <div className="text-right">
                            <span className="text-xs font-bold text-[#DC2626] block">
                              {std.score.toFixed(1)}%
                            </span>
                            <span className="text-[10px] text-[#94A3B8]">
                              {std.completedTasks} tasks done
                            </span>
                          </div>

                          <button
                            onClick={() =>
                              showToast(
                                `Remedial practice pack assigned to ${std.name} for ${selectedTopicForDrilldown.name}.`
                              )
                            }
                            className="px-2.5 py-1.5 rounded-lg border border-[#EAE7F0] hover:bg-[#F0EBFA] hover:text-[#7655C9] text-[#64748B] font-semibold text-xs transition-colors flex items-center gap-1"
                            title="Assign extra revision work"
                          >
                            <Mail size={12} />
                            <span className="hidden sm:inline">Assign</span>
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {/* Drawer Footer Actions */}
              <div className="px-6 py-4 bg-[#FAF9FD] border-t border-[#EAE7F0] flex items-center justify-between gap-3">
                <button
                  onClick={() => {
                    showToast(`Diagnostic action report generated for ${selectedTopicForDrilldown.name}.`);
                    setSelectedTopicForDrilldown(null);
                  }}
                  className="px-4 py-2 rounded-xl bg-[#7655C9] hover:bg-[#6544B5] text-white font-bold text-xs flex items-center gap-2 shadow-sm transition-all"
                >
                  <FileSpreadsheet size={14} />
                  <span>Export Diagnostic Summary</span>
                </button>
                <button
                  onClick={() => setSelectedTopicForDrilldown(null)}
                  className="px-4 py-2 rounded-xl border border-[#EAE7F0] bg-white hover:bg-[#F8F9FC] text-[#64748B] font-bold text-xs transition-colors"
                >
                  Close
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
