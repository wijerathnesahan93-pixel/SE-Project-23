'use client';

import React, { useState, useEffect, useRef } from 'react';
import {
  Filter,
  RotateCcw,
  Download,
  RefreshCw,
  ChevronRight,
  AlertCircle,
  X,
  FileSpreadsheet,
  CheckCircle2,
} from 'lucide-react';
import { TeacherHeader, TeacherProfile } from '@/components/teacher';
import { PerformanceKpiStrip } from '@/components/teacher/performance/PerformanceKpiStrip';
import { TopicMasteryTable } from '@/components/teacher/performance/TopicMasteryTable';
import { TopicDrilldownDrawer } from '@/components/teacher/performance/TopicDrilldownDrawer';
import { RemedialAssignModal } from '@/components/teacher/performance/RemedialAssignModal';
import {
  buildTopicsDiagnosticCsv,
  type FilterOption,
  type PerformanceKPIs,
  type StrugglingStudent,
  type TeacherPerformanceResponse,
  type TopicPerformance,
} from '@/components/teacher/performance/types';
import { fetchAPI } from '@/lib/api';
import { getStoredUser } from '@/lib/auth';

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

  const [academicGroups, setAcademicGroups] = useState<FilterOption[]>([]);
  const [subjects, setSubjects] = useState<FilterOption[]>([]);

  const [selectedGroup, setSelectedGroup] = useState('');
  const [selectedSubject, setSelectedSubject] = useState('');
  const [selectedDiagnosticStatus, setSelectedDiagnosticStatus] = useState('ALL');

  const [kpis, setKpis] = useState<PerformanceKPIs>({
    topicsAnalysed: 0,
    averageMastery: 0,
    weakTopicsCount: 0,
    studentsNeedingSupportCount: 0,
  });

  const [topics, setTopics] = useState<TopicPerformance[]>([]);

  const [selectedTopicForDrilldown, setSelectedTopicForDrilldown] =
    useState<TopicPerformance | null>(null);
  const [toastMessage, setToastMessage] = useState<{
    text: string;
    type: 'success' | 'error';
  } | null>(null);
  const [exportingPdf, setExportingPdf] = useState(false);

  const [assignTarget, setAssignTarget] = useState<{
    topic: TopicPerformance;
    student?: StrugglingStudent;
  } | null>(null);
  const [remedialTitle, setRemedialTitle] = useState('');
  const [remedialType, setRemedialType] = useState<'ESSAY' | 'MCQ'>('ESSAY');
  const [remedialInstructions, setRemedialInstructions] = useState('');
  const [remedialMaxMark, setRemedialMaxMark] = useState('50');
  const [assigning, setAssigning] = useState(false);

  const showToast = (text: string, type: 'success' | 'error' = 'success') => {
    setToastMessage({ text, type });
    setTimeout(() => setToastMessage(null), 3500);
  };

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
    const targetGroupId = selectedGroup || academicGroups[0]?.id || '';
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

  const perfRequestSeqRef = useRef(0);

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

  const handleApplyFilters = () => {
    loadPerformanceData(true);
  };

  const handleResetFilters = () => {
    setSelectedDiagnosticStatus('ALL');
    setSearchQuery('');
    loadPerformanceData(true, selectedSubject, selectedGroup, 'ALL');
  };

  const handleExportCSV = () => {
    if (!topics || topics.length === 0) {
      showToast('No topic diagnostic data to export.');
      return;
    }

    const csvContent = buildTopicsDiagnosticCsv(topics);
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.setAttribute('href', url);
    link.setAttribute(
      'download',
      `Student_Performance_Diagnostics_${new Date().toISOString().split('T')[0]}.csv`
    );
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);

    showToast('Exported Student Performance Diagnostics CSV successfully!');
  };

  return (
    <div className="min-h-screen bg-[#F8F9FC] flex flex-col">
      <TeacherHeader
        teacher={teacher}
        breadcrumbCurrent="Student Performance Diagnostics"
        searchPlaceholder="Search students, topics, materials..."
        onSearchChange={(q) => setSearchQuery(q)}
      />

      <main className="flex-1 px-4 sm:px-8 py-6 sm:py-8 max-w-[1600px] w-full mx-auto space-y-6">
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

        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-1">
          <div>
            <h1 className="text-2xl sm:text-[26px] font-extrabold text-[#1E1B4B] tracking-tight">
              Student Performance Diagnostics
            </h1>
            <p className="text-xs sm:text-sm text-[#64748B] mt-0.5 font-medium">
              Monitor topic mastery and identify students who need additional academic support.
            </p>
          </div>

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

        <PerformanceKpiStrip kpis={kpis} />

        <div className="bg-white rounded-2xl p-4 sm:p-5 border border-[#EAE7F0] shadow-[0_1px_3px_rgba(0,0,0,0.02)]">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-12 gap-3.5 items-end">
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

            <div className="lg:col-span-3">
              <label className="block text-xs font-bold text-[#1E1B4B] mb-1.5">Subject</label>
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

        <TopicMasteryTable
          loading={loading}
          topics={topics}
          onSelectTopic={setSelectedTopicForDrilldown}
        />
      </main>

      {selectedTopicForDrilldown && (
        <TopicDrilldownDrawer
          topic={selectedTopicForDrilldown}
          exportingPdf={exportingPdf}
          onClose={() => setSelectedTopicForDrilldown(null)}
          onExportSummaryPdf={handleExportSummaryPdf}
          onOpenAssignModal={openAssignModal}
        />
      )}

      {assignTarget && (
        <RemedialAssignModal
          assignTarget={assignTarget}
          remedialTitle={remedialTitle}
          remedialType={remedialType}
          remedialMaxMark={remedialMaxMark}
          remedialInstructions={remedialInstructions}
          assigning={assigning}
          onTitleChange={setRemedialTitle}
          onTypeChange={setRemedialType}
          onMaxMarkChange={setRemedialMaxMark}
          onInstructionsChange={setRemedialInstructions}
          onClose={() => setAssignTarget(null)}
          onSubmit={handleConfirmAssignRemedial}
        />
      )}
    </div>
  );
}
