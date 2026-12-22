'use client';

import React, { useState, useEffect, useRef } from 'react';
import Link from 'next/link';
import {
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
  AlertCircle,
  X,
  Mail,
  FileSpreadsheet,
  CheckCircle2,
  Clock,
  Check,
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
  hasSubmissions?: boolean;
  strugglingStudents?: StrugglingStudent[];
}

interface PerformanceKPIs {
  topicsAnalysed: number;
  averageMastery: number;
  weakTopicsCount: number;
  studentsNeedingSupportCount: number;
}

interface FilterOption {
  id: string;
  name?: string;
  label?: string;
  code?: string;
}

interface TeacherPerformanceResponse {
  kpis?: PerformanceKPIs;
  topics?: TopicPerformance[];
  filterOptions?: {
    academicGroups?: FilterOption[];
    subjects?: FilterOption[];
  };
  selectedFilters?: {
    subjectId?: string;
    academicGroupId?: string;
  };
}

export default function TeacherPerformancePage() {
  const [teacher, setTeacher] = useState<TeacherProfile>({
    id: 'usr_teacher',
    firstName: 'Teacher',
    lastName: '',
    fullName: 'Teacher Account',
    email: 'teacher@lpf.lk',
    initials: 'TC',
    roleTitle: 'Teacher Account',
  });

  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');

  // Dropdown options purely loaded from backend database
  const [academicGroups, setAcademicGroups] = useState<FilterOption[]>([]);
  const [subjects, setSubjects] = useState<FilterOption[]>([]);

  // Selected filters
  const [selectedGroup, setSelectedGroup] = useState('');
  const [selectedSubject, setSelectedSubject] = useState('');
  const [selectedDiagnosticStatus, setSelectedDiagnosticStatus] = useState('ALL');

  // Real Diagnostic Data from PostgreSQL
  const [kpis, setKpis] = useState<PerformanceKPIs>({
    topicsAnalysed: 0,
    averageMastery: 0,
    weakTopicsCount: 0,
    studentsNeedingSupportCount: 0,
  });

  const [topics, setTopics] = useState<TopicPerformance[]>([]);

  // Interactive Student Drill-down Drawer
  const [selectedTopicForDrilldown, setSelectedTopicForDrilldown] = useState<TopicPerformance | null>(null);
  const [toastMessage, setToastMessage] = useState<{ text: string; type: 'success' | 'error' } | null>(null);
  const [exportingPdf, setExportingPdf] = useState(false);

  // Remedial Assign Modal (SD-04)
  const [assignTarget, setAssignTarget] = useState<{
    topic: TopicPerformance;
    student?: StrugglingStudent;
  } | null>(null);
  const [remedialTitle, setRemedialTitle] = useState('');
  const [remedialType, setRemedialType] = useState<'ESSAY' | 'MCQ'>('ESSAY');
  const [remedialInstructions, setRemedialInstructions] = useState('');
  const [remedialMaxMark, setRemedialMaxMark] = useState('50');
  const [assigning, setAssigning] = useState(false);

  const openAssignModal = (topic: TopicPerformance, student?: StrugglingStudent) => {
    setAssignTarget({ topic, student });
    setRemedialTitle(`Remedial Practice: ${topic.name}`);
    setRemedialType('ESSAY');
    setRemedialInstructions(
      student
        ? `Targeted topic revision on ${topic.name} prepared for ${student.name} (current score ${student.score.toFixed(1)}%).`
        : `Cohort reinforcement practice on ${topic.name} (current mastery ${topic.masteryPercentage}%).`
    );
    setRemedialMaxMark('50');
  };

  const handleConfirmAssignRemedial = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!assignTarget || !selectedSubject) return;
    const targetGroupId =
      selectedGroup || academicGroups[0]?.id || '';
    if (!targetGroupId) {
      showToast('Select a specific class group first before publishing a remedial task.', 'error');
      return;
    }

    setAssigning(true);
    try {
      const res = await fetchAPI<{ assignmentId?: string; message?: string }>(
        '/teacher/performance/assign',
        {
          method: 'POST',
          body: JSON.stringify({
            title: remedialTitle.trim(),
            subjectId: selectedSubject,
            academicGroupId: targetGroupId,
            topicId: assignTarget.topic.id,
            topicName: assignTarget.topic.name,
            assignmentType: remedialType,
            instructions: remedialInstructions.trim(),
            maxMark: Number(remedialMaxMark) || 50,
            studentIds: assignTarget.student ? [assignTarget.student.id] : undefined,
          }),
        }
      );
      if (res.success) {
        showToast(
          res.data?.message ||
            `Remedial assignment published for ${assignTarget.student ? assignTarget.student.name : assignTarget.topic.name}.`
        );
        setAssignTarget(null);
      } else {
        showToast(res.error?.message || 'Unable to assign remedial practice.', 'error');
      }
    } finally {
      setAssigning(false);
    }
  };

  const handleExportSummaryPdf = async () => {
    setExportingPdf(true);
    try {
      const params = new URLSearchParams();
      if (selectedGroup) params.set('academicGroupId', selectedGroup);
      if (selectedSubject) params.set('subjectId', selectedSubject);
      if (selectedDiagnosticStatus) params.set('diagnosticStatus', selectedDiagnosticStatus);
      if (searchQuery.trim()) params.set('search', searchQuery.trim());

      const res = await fetch(`/api/v1/teacher/performance/export-pdf?${params.toString()}`, {
        credentials: 'include',
      });
      if (!res.ok) {
        showToast('Failed to export Diagnostic Summary PDF.', 'error');
        return;
      }
      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `Diagnostic_Summary_${new Date().toISOString().split('T')[0]}.pdf`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
      showToast('Diagnostic Summary PDF downloaded.');
    } catch {
      showToast('Network error while exporting Diagnostic Summary PDF.', 'error');
    } finally {
      setExportingPdf(false);
    }
  };

  // Trigger feedback toast
  const showToast = (text: string, type: 'success' | 'error' = 'success') => {
    setToastMessage({ text, type });
    setTimeout(() => setToastMessage(null), 3500);
  };

  const perfRequestSeqRef = useRef(0);

  // Fetch real performance diagnostic data
  const loadPerformanceData = async (
    isManualRefresh = false,
    subjectOverride?: string,
    groupOverride?: string,
    statusOverride?: string,
    signal?: AbortSignal
  ) => {
    const requestSeq = ++perfRequestSeqRef.current;
    if (isManualRefresh) setRefreshing(true);
    else setLoading(true);

    try {
      const params = new URLSearchParams();
      const s = subjectOverride !== undefined ? subjectOverride : selectedSubject;
      const g = groupOverride !== undefined ? groupOverride : selectedGroup;
      const st = statusOverride !== undefined ? statusOverride : selectedDiagnosticStatus;

      if (g) params.append('academicGroupId', g);
      if (s) params.append('subjectId', s);
      if (st) params.append('diagnosticStatus', st);
      if (searchQuery.trim()) params.append('search', searchQuery.trim());

      const res = await fetchAPI<TeacherPerformanceResponse>(
        `/teacher/performance?${params.toString()}`,
        signal ? { signal } : {}
      );
      if (signal?.aborted || requestSeq !== perfRequestSeqRef.current) return;
      if (res.success && res.data) {
        if (res.data.kpis) setKpis(res.data.kpis);
        if (res.data.topics) setTopics(res.data.topics);

        if (res.data.filterOptions?.academicGroups) {
          setAcademicGroups(res.data.filterOptions.academicGroups);
        }
        if (res.data.filterOptions?.subjects) {
          setSubjects(res.data.filterOptions.subjects);
        }

        // Initialize selected filters if not set yet
        if (!selectedSubject && res.data.selectedFilters?.subjectId) {
          setSelectedSubject(res.data.selectedFilters.subjectId);
        }
        if (!selectedGroup && res.data.selectedFilters?.academicGroupId) {
          setSelectedGroup(res.data.selectedFilters.academicGroupId);
        }
      } else if (res.error?.code !== 'ABORTED') {
        showToast(res.error?.message || 'Unable to load performance diagnostics.', 'error');
      }
    } catch (err) {
      if (!signal?.aborted) {
        console.warn('Failed to load performance diagnostics:', err);
      }
    } finally {
      if (!signal?.aborted && requestSeq === perfRequestSeqRef.current) {
        setLoading(false);
        setRefreshing(false);
      }
    }
  };

  // Initial load
  useEffect(() => {
    if (typeof window !== 'undefined') {
      const u = getStoredUser();
      if (u) {
        const firstName = u.firstName || 'Teacher';
        const lastName = u.lastName || 'User';
        setTeacher({
          id: u.id || 'usr_teacher',
          firstName,
          lastName,
          fullName: `${firstName} ${lastName}`.trim(),
          email: u.email || 'teacher@lpf.lk',
          initials: `${firstName[0] || 'T'}${lastName[0] || 'U'}`.toUpperCase(),
          roleTitle: u.role === 'ADMIN' ? 'Administrator (Preview)' : 'Teacher Account',
        });
      }
    }

    const controller = new AbortController();
    loadPerformanceData(false, undefined, undefined, undefined, controller.signal);
    return () => controller.abort();
  }, []);

  // Filter apply handler
  const handleApplyFilters = () => {
    loadPerformanceData(true);
  };

  // Reset filters
  const handleResetFilters = () => {
    setSelectedDiagnosticStatus('ALL');
    setSearchQuery('');
    loadPerformanceData(true, selectedSubject, selectedGroup, 'ALL');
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
      t.totalStudentsAssessed || 0,
      t.assessmentsCount || 0,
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
          <div
            className={`fixed bottom-6 right-6 z-50 text-white px-5 py-3.5 rounded-2xl shadow-xl flex items-center gap-3 border animate-in fade-in slide-in-from-bottom-3 duration-200 ${
              toastMessage.type === 'error'
                ? 'bg-rose-950 border-rose-500/40'
                : 'bg-[#1E1B4B] border-white/10'
            }`}
          >
            {toastMessage.type === 'error' ? (
              <AlertCircle size={18} className="text-rose-400 shrink-0" />
            ) : (
              <CheckCircle2 size={18} className="text-[#10B981] shrink-0" />
            )}
            <span className="text-xs font-semibold">{toastMessage.text}</span>
            <button
              onClick={() => setToastMessage(null)}
              className="ml-2 text-white/60 hover:text-white"
            >
              <X size={14} />
            </button>
          </div>
        )}

        {/* Page Title & Top Actions (Icon removed as requested) */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-1">
          <div>
            <h1 className="text-2xl sm:text-[26px] font-extrabold text-[#1E1B4B] tracking-tight">
              Student Performance Diagnostics
            </h1>
            <p className="text-xs sm:text-sm text-[#64748B] mt-0.5 font-medium">
              Monitor topic mastery and identify students who need additional academic support.
            </p>
          </div>

          {/* Action Buttons */}
          <div className="flex items-center gap-2.5 self-start sm:self-auto shrink-0">
            <button
              onClick={handleExportSummaryPdf}
              disabled={topics.length === 0 || exportingPdf}
              className="px-3.5 py-2 rounded-xl bg-[#7655C9] hover:bg-[#6544B5] text-white font-bold text-xs flex items-center gap-2 shadow-sm transition-all disabled:opacity-50"
              title="Export official diagnostic summary PDF"
            >
              <FileSpreadsheet size={14} />
              <span>{exportingPdf ? 'Exporting PDF...' : 'Export Summary PDF'}</span>
            </button>
            <button
              onClick={handleExportCSV}
              disabled={topics.length === 0}
              className="px-3.5 py-2 rounded-xl border border-[#EAE7F0] bg-white hover:bg-[#F8F9FC] text-[#334155] font-bold text-xs flex items-center gap-2 shadow-sm transition-all disabled:opacity-50"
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
                {kpis.topicsAnalysed === 1 ? '1 active topic' : `${kpis.topicsAnalysed} active topics`}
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
                Across evaluated topics
              </span>
            </div>
          </div>

          {/* Card 3: Weak Topics */}
          <div className="bg-white rounded-2xl p-5 border border-[#EAE7F0] shadow-[0_1px_3px_rgba(0,0,0,0.02)] flex items-start gap-4 transition-all hover:border-[#FEE2E2]">
            <div className={`w-12 h-12 rounded-xl flex items-center justify-center shrink-0 ${kpis.weakTopicsCount > 0 ? 'bg-[#FEE2E2] text-[#DC2626]' : 'bg-[#F1F3F9] text-[#64748B]'}`}>
              <AlertTriangle size={22} />
            </div>
            <div className="min-w-0">
              <span className="text-xs font-semibold text-[#64748B]">Weak Topics</span>
              <div className={`text-3xl font-extrabold tracking-tight mt-0.5 ${kpis.weakTopicsCount > 0 ? 'text-[#DC2626]' : 'text-[#1E1B4B]'}`}>
                {kpis.weakTopicsCount}
              </div>
              <span className="text-[11px] text-[#94A3B8] font-medium block mt-0.5">
                Below 50%
              </span>
            </div>
          </div>

          {/* Card 4: Students Needing Support */}
          <div className="bg-white rounded-2xl p-5 border border-[#EAE7F0] shadow-[0_1px_3px_rgba(0,0,0,0.02)] flex items-start gap-4 transition-all hover:border-[#DCFCE7]">
            <div className={`w-12 h-12 rounded-xl flex items-center justify-center shrink-0 ${kpis.studentsNeedingSupportCount > 0 ? 'bg-[#FEE2E2] text-[#DC2626]' : 'bg-[#DCFCE7] text-[#16A34A]'}`}>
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
                  onChange={(e) => {
                    setSelectedGroup(e.target.value);
                    loadPerformanceData(false, selectedSubject, e.target.value);
                  }}
                  className="w-full h-10 px-3.5 pr-8 rounded-xl bg-[#F8F9FC] border border-[#EAE7F0] text-xs font-semibold text-[#1E1B4B] focus:outline-none focus:border-[#7655C9] focus:bg-white appearance-none transition-colors cursor-pointer"
                >
                  {academicGroups.length === 0 ? (
                    <option value="">No academic groups registered</option>
                  ) : (
                    academicGroups.map((g) => (
                      <option key={g.id} value={g.id}>
                        {g.name}
                      </option>
                    ))
                  )}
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
                  onChange={(e) => {
                    setSelectedSubject(e.target.value);
                    loadPerformanceData(false, e.target.value, selectedGroup);
                  }}
                  className="w-full h-10 px-3.5 pr-8 rounded-xl bg-[#F8F9FC] border border-[#EAE7F0] text-xs font-semibold text-[#1E1B4B] focus:outline-none focus:border-[#7655C9] focus:bg-white appearance-none transition-colors cursor-pointer"
                >
                  {subjects.length === 0 ? (
                    <option value="">No subjects assigned</option>
                  ) : (
                    subjects.map((s) => (
                      <option key={s.id} value={s.id}>
                        {s.name} {s.code ? `(${s.code})` : ''}
                      </option>
                    ))
                  )}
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

        {/* Full-Width Topic Mastery Table (Key Insights & Recommended Actions Removed) */}
        <div className="w-full bg-white rounded-2xl p-5 sm:p-6 border border-[#EAE7F0] shadow-[0_1px_3px_rgba(0,0,0,0.02)] space-y-4">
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
          {topics.length > 0 && (
            <div className="hidden sm:grid grid-cols-12 gap-3 px-5 py-2.5 bg-[#FAF9FD] rounded-xl text-[11px] font-bold tracking-wider text-[#7655C9] uppercase">
              <div className="col-span-4">SYLLABUS TOPIC</div>
              <div className="col-span-2 text-left">TOPIC MASTERY</div>
              <div className="col-span-3 text-center">DIAGNOSTIC STATUS</div>
              <div className="col-span-2 text-left">STUDENTS BELOW 50%</div>
              <div className="col-span-1 text-right">ACTION</div>
            </div>
          )}

          {/* Topic Rows or Empty State */}
          {loading ? (
            <div className="py-14 flex flex-col items-center justify-center gap-3">
              <RefreshCw size={24} className="text-[#7655C9] animate-spin" />
              <span className="text-xs font-semibold text-[#64748B]">
                Analyzing student performance records...
              </span>
            </div>
          ) : topics.length === 0 ? (
            <div className="py-14 text-center rounded-2xl border border-dashed border-[#DDD4F4] bg-[#FAF9FD]/60 p-8 space-y-3">
              <div className="w-14 h-14 rounded-2xl bg-[#F0EBFA] text-[#7655C9] flex items-center justify-center mx-auto shadow-sm">
                <BookOpen size={28} />
              </div>
              <div className="max-w-md mx-auto">
                <p className="text-base font-bold text-[#1E1B4B]">No Topic Assignments Created Yet</p>
                <p className="text-xs text-[#64748B] mt-1 leading-relaxed">
                  Create assignments for syllabus topics in the Teacher Portal to start monitoring cohort mastery and diagnostics.
                </p>
              </div>
              <div className="flex items-center justify-center gap-3 pt-2">
                <Link
                  href="/teacher/assignments/create"
                  className="px-4 py-2 bg-[#7655C9] text-white text-xs font-bold rounded-xl hover:bg-[#6544B5] transition-colors shadow-sm"
                >
                  Create Assignment
                </Link>
                <Link
                  href="/teacher/subjects"
                  className="px-4 py-2 bg-white border border-[#EAE7F0] text-[#1E1B4B] text-xs font-bold rounded-xl hover:bg-[#F8F9FC] transition-colors"
                >
                  Manage Subject Topics
                </Link>
              </div>
            </div>
          ) : (
            <div className="space-y-3">
              {topics.map((t) => {
                const hasData = t.hasSubmissions !== false && t.totalStudentsAssessed > 0;
                const isWeak = hasData && t.masteryPercentage < 50;
                const isVeryGood = hasData && t.masteryPercentage >= 75;

                const borderAccentClass = !hasData
                  ? 'border-l-[#CBD5E1]'
                  : isWeak
                  ? 'border-l-[#EF4444]'
                  : isVeryGood
                  ? 'border-l-[#10B981]'
                  : 'border-l-[#F59E0B]';

                const progressColorClass = !hasData
                  ? 'bg-[#CBD5E1]'
                  : isWeak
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
                      {t.assessmentsCount > 0 && (
                        <span className="text-[10px] text-[#94A3B8] font-medium block mt-0.5">
                          {t.assessmentsCount} {t.assessmentsCount === 1 ? 'assignment' : 'assignments'} active
                        </span>
                      )}
                    </div>

                    {/* Topic Mastery Progress Bar */}
                    <div className="sm:col-span-2 flex flex-col justify-center">
                      <span className="font-bold text-sm text-[#1E1B4B] tabular-nums">
                        {hasData ? `${t.masteryPercentage.toFixed(1)}%` : '0.0%'}
                      </span>
                      <div className="w-full h-1.5 bg-[#F1F3F9] rounded-full overflow-hidden mt-1.5">
                        <div
                          className={`h-full rounded-full transition-all duration-500 ${progressColorClass}`}
                          style={{ width: `${hasData ? Math.min(100, Math.max(0, t.masteryPercentage)) : 0}%` }}
                        />
                      </div>
                    </div>

                    {/* Diagnostic Status Pill */}
                    <div className="sm:col-span-3 flex sm:justify-center">
                      {!hasData ? (
                        <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold bg-[#F1F3F9] text-[#64748B]">
                          <Clock size={13} className="shrink-0" />
                          <span>Pending Submissions</span>
                        </span>
                      ) : isWeak ? (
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
                    {selectedTopicForDrilldown.hasSubmissions !== false
                      ? `${selectedTopicForDrilldown.masteryPercentage.toFixed(1)}%`
                      : '0.0%'}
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
                    {selectedTopicForDrilldown.totalStudentsAssessed} Students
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
                    <p className="text-sm font-bold text-[#1E1B4B]">No Struggling Students Detected</p>
                    <p className="text-xs text-[#64748B] mt-0.5">
                      {selectedTopicForDrilldown.hasSubmissions === false
                        ? 'No submissions have been graded for this topic yet.'
                        : 'All assessed students in this cohort are performing at or above target mastery.'}
                    </p>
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
                            type="button"
                            onClick={() => openAssignModal(selectedTopicForDrilldown, std)}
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
              <div className="px-6 py-4 bg-[#FAF9FD] border-t border-[#EAE7F0] flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    disabled={exportingPdf}
                    onClick={handleExportSummaryPdf}
                    className="px-4 py-2 rounded-xl bg-[#7655C9] hover:bg-[#6544B5] text-white font-bold text-xs flex items-center gap-2 shadow-sm transition-all disabled:opacity-50"
                  >
                    <FileSpreadsheet size={14} />
                    <span>{exportingPdf ? 'Exporting...' : 'Export Diagnostic Summary'}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => openAssignModal(selectedTopicForDrilldown)}
                    className="px-3.5 py-2 rounded-xl border border-[#7655C9] bg-white hover:bg-[#F4F0FF] text-[#7655C9] font-bold text-xs transition-colors"
                  >
                    Assign Cohort Task
                  </button>
                </div>
                <button
                  type="button"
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

      {/* Confirmation Modal for Assigning Remedial Practice (SD-04) */}
      {assignTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-xs">
          <div className="bg-white rounded-2xl border border-[#EAE7F0] shadow-xl w-full max-w-md overflow-hidden">
            <div className="px-5 py-4 border-b border-[#EAE7F0] flex items-center justify-between bg-[#FAF9FD]">
              <h3 className="text-sm font-bold text-[#1E1B4B]">
                Confirm Remedial Assignment
              </h3>
              <button
                type="button"
                onClick={() => setAssignTarget(null)}
                className="p-1 text-[#64748B] hover:text-[#1E1B4B]"
              >
                <X size={16} />
              </button>
            </div>
            <form onSubmit={handleConfirmAssignRemedial} className="p-5 space-y-3.5">
              <div className="p-3 rounded-xl bg-[#F4F0FF] border border-[#DDD4F4] text-xs text-[#4C1D95]">
                Target Topic: <strong>{assignTarget.topic.name}</strong>
                {assignTarget.student ? (
                  <>
                    <br />
                    Student: <strong>{assignTarget.student.name}</strong> ({assignTarget.student.score.toFixed(1)}%)
                  </>
                ) : (
                  <>
                    <br />
                    Audience: Entire assigned class cohort
                  </>
                )}
              </div>

              <div>
                <label className="block text-[11px] font-bold text-[#334155] uppercase mb-1">
                  Assignment Title *
                </label>
                <input
                  type="text"
                  required
                  value={remedialTitle}
                  onChange={(e) => setRemedialTitle(e.target.value)}
                  className="w-full px-3 py-2 text-xs border border-[#EAE7F0] rounded-xl"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-[11px] font-bold text-[#334155] uppercase mb-1">
                    Type
                  </label>
                  <select
                    value={remedialType}
                    onChange={(e) => setRemedialType(e.target.value as 'ESSAY' | 'MCQ')}
                    className="w-full px-3 py-2 text-xs border border-[#EAE7F0] rounded-xl bg-white"
                  >
                    <option value="ESSAY">ESSAY / Structured Task</option>
                    <option value="MCQ">MCQ Revision Quiz</option>
                  </select>
                </div>
                <div>
                  <label className="block text-[11px] font-bold text-[#334155] uppercase mb-1">
                    Max Mark
                  </label>
                  <input
                    type="number"
                    min={1}
                    max={1000}
                    value={remedialMaxMark}
                    onChange={(e) => setRemedialMaxMark(e.target.value)}
                    className="w-full px-3 py-2 text-xs border border-[#EAE7F0] rounded-xl"
                  />
                </div>
              </div>

              <div>
                <label className="block text-[11px] font-bold text-[#334155] uppercase mb-1">
                  Instructions
                </label>
                <textarea
                  rows={3}
                  value={remedialInstructions}
                  onChange={(e) => setRemedialInstructions(e.target.value)}
                  className="w-full px-3 py-2 text-xs border border-[#EAE7F0] rounded-xl resize-none"
                />
              </div>

              <div className="flex justify-end gap-2 pt-2 border-t border-[#EAE7F0]">
                <button
                  type="button"
                  onClick={() => setAssignTarget(null)}
                  className="px-4 py-2 rounded-xl border border-[#EAE7F0] text-xs font-semibold text-[#64748B]"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={assigning}
                  className="px-4 py-2 rounded-xl bg-[#7655C9] text-white text-xs font-bold hover:bg-[#6544B5] disabled:opacity-50"
                >
                  {assigning ? 'Assigning...' : 'Publish & Notify'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
