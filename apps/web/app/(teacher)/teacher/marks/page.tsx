'use client';

import React, { useState, useEffect, useMemo } from 'react';
import Link from 'next/link';
import {
  Download,
  CheckCircle2,
  AlertCircle,
  X,
  ChevronRight,
  RefreshCw,
  Users,
  Save,
  Lock,
} from 'lucide-react';
import {
  DEFAULT_INTERNAL_EXAM_BOUNDARIES,
  evaluateInternalGrade,
  type InternalGradeBoundary,
} from '@lpf/shared';
import { TeacherHeader, TeacherProfile } from '@/components/teacher';
import { CambridgeMarksPanel } from '@/components/teacher/CambridgeMarksPanel';
import { fetchAPI } from '@/lib/api';
import { getStoredUser } from '@/lib/auth';

interface StudentMarkRow {
  studentId: string;
  studentDisplayId: string;
  studentName: string;
  email: string;
  physicalExamMark: number | null;
  maxMark?: number;
  mcqAssignmentScore: number | null;
  essayAssignmentScore: number | null;
  attendancePercentage: number | null;
  attendanceDisplayRate?: string;
  grade: string | null;
  isLocked?: boolean;
  isMarked: boolean;
}

interface MetaOption {
  id: string;
  name: string;
  code?: string;
  academic_year_id?: string;
}

interface MarksMetaResponse {
  years?: MetaOption[];
  terms?: MetaOption[];
  groups?: MetaOption[];
  subjects?: MetaOption[];
}

interface PhysicalMarksResponse {
  students?: StudentMarkRow[];
  stats?: { total: number; marked: number; pending: number };
  gradingScheme?: {
    id: string | null;
    code: string;
    name: string;
    version: number;
    boundaries: InternalGradeBoundary[];
  };
}

export default function TeacherPhysicalMarksPage() {
  const [teacher, setTeacher] = useState<TeacherProfile>({
    id: 'usr_teacher',
    firstName: 'Teacher',
    lastName: '',
    fullName: 'Teacher Account',
    email: 'teacher@lpf.lk',
    initials: 'TC',
    roleTitle: 'Teacher Account',
  });

  const [marksMode, setMarksMode] = useState<'physical' | 'cambridge'>('physical');
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [focusedStudentId, setFocusedStudentId] = useState<string | null>(null);
  const [maxExamMark, setMaxExamMark] = useState<number>(100);
  const [examBoundaries, setExamBoundaries] = useState<InternalGradeBoundary[]>(
    DEFAULT_INTERNAL_EXAM_BOUNDARIES
  );
  const [schemeTitle, setSchemeTitle] = useState<string>(
    'Academy Physical Examination Scale (A-F)'
  );

  // Meta Options from backend database
  const [years, setYears] = useState<MetaOption[]>([]);
  const [terms, setTerms] = useState<MetaOption[]>([]);
  const [groups, setGroups] = useState<MetaOption[]>([]);
  const [subjects, setSubjects] = useState<MetaOption[]>([]);

  // Selected Filters
  const [selectedYearId, setSelectedYearId] = useState('');
  const [selectedTermId, setSelectedTermId] = useState('');
  const [selectedGroupId, setSelectedGroupId] = useState('');
  const [selectedSubjectId, setSelectedSubjectId] = useState('');
  const [selectedStatus, setSelectedStatus] = useState<'ALL' | 'MARKED' | 'PENDING'>('ALL');
  const [examinations, setExaminations] = useState<Array<{ id: string; title: string; exam_type: string; max_mark: number | string }>>([]);
  const [selectedExaminationId, setSelectedExaminationId] = useState('');
  const [newExamTitle, setNewExamTitle] = useState('');
  const [newExamType, setNewExamType] = useState<'MONTHLY_TEST' | 'MID_TERM' | 'END_TERM' | 'MOCK_EXAM' | 'PRACTICAL' | 'OTHER'>('MID_TERM');
  const [creatingExam, setCreatingExam] = useState(false);

  // Real Student Data
  const [students, setStudents] = useState<StudentMarkRow[]>([]);
  const [stats, setStats] = useState({ total: 0, marked: 0, pending: 0 });

  // Marks Editing State: Map of studentId -> string value
  const [marksState, setMarksState] = useState<Record<string, string>>({});
  const [initialMarksState, setInitialMarksState] = useState<Record<string, string>>({});

  useEffect(() => {
    if (!selectedYearId || !selectedTermId || !selectedGroupId) {
      setExaminations([]);
      setSelectedExaminationId('');
      return;
    }
    const qs = new URLSearchParams({
      academicYearId: selectedYearId,
      academicTermId: selectedTermId,
      academicGroupId: selectedGroupId,
    });
    fetchAPI<{ examinations: Array<{ id: string; title: string; exam_type: string; max_mark: number | string }> }>(
      `/teacher/examinations?${qs.toString()}`
    )
      .then((res) => {
        if (res.success && Array.isArray(res.data?.examinations)) {
          setExaminations(res.data.examinations);
          if (res.data.examinations.length > 0) {
            setSelectedExaminationId((prev) =>
              res.data!.examinations.some((ex) => ex.id === prev) ? prev : res.data!.examinations[0].id
            );
          } else {
            setSelectedExaminationId('');
          }
        }
      })
      .catch(() => {});
  }, [selectedYearId, selectedTermId, selectedGroupId]);

  const handleCreateExam = async () => {
    if (!newExamTitle.trim() || !selectedYearId || !selectedTermId || !selectedGroupId) return;
    setCreatingExam(true);
    try {
      const res = await fetchAPI<{ examination: { id: string; title: string; exam_type: string; max_mark: number | string } }>(
        '/teacher/examinations',
        {
          method: 'POST',
          body: JSON.stringify({
            academicYearId: selectedYearId,
            academicTermId: selectedTermId,
            academicGroupId: selectedGroupId,
            title: newExamTitle.trim(),
            examType: newExamType,
            maxMark: maxExamMark,
          }),
        }
      );
      if (res.success && res.data?.examination) {
        const created = res.data.examination;
        setExaminations((prev) => [...prev, created]);
        setSelectedExaminationId(created.id);
        setNewExamTitle('');
        showToast(`Created examination "${created.title}".`);
      } else {
        showToast(res.error?.message || 'Failed to create examination.', 'error');
      }
    } finally {
      setCreatingExam(false);
    }
  };

  // Toast feedback
  const [toastMessage, setToastMessage] = useState<{ text: string; type: 'success' | 'error' } | null>(null);
  const showToast = (text: string, type: 'success' | 'error' = 'success') => {
    setToastMessage({ text, type });
    setTimeout(() => setToastMessage(null), 3500);
  };

  // Determine if there are unsaved edits
  const hasUnsavedChanges = useMemo(() => {
    const keys = Object.keys(marksState);
    for (const k of keys) {
      if (marksState[k] !== (initialMarksState[k] || '')) {
        return true;
      }
    }
    return false;
  }, [marksState, initialMarksState]);

  // Load Meta Options
  const loadMetaOptions = async () => {
    try {
      const res = await fetchAPI<MarksMetaResponse>('/teacher/marks/meta');
      if (res.success && res.data) {
        if (res.data.years) setYears(res.data.years);
        if (res.data.terms) setTerms(res.data.terms);
        if (res.data.groups) setGroups(res.data.groups);
        if (res.data.subjects) setSubjects(res.data.subjects);

        // Auto select defaults
        const defaultYear = res.data.years?.[0]?.id || '';
        const defaultTerm = res.data.terms?.[0]?.id || '';
        const defaultGroup = res.data.groups?.[0]?.id || '';
        const defaultSubject = res.data.subjects?.[0]?.id || '';

        setSelectedYearId(defaultYear);
        setSelectedTermId(defaultTerm);
        setSelectedGroupId(defaultGroup);
        setSelectedSubjectId(defaultSubject);

        // Now load marks for these defaults
        loadMarksData(defaultYear, defaultTerm, defaultGroup, defaultSubject, selectedStatus);
      }
    } catch (err) {
      console.warn('Failed to load marks meta:', err);
      setLoading(false);
    }
  };

  // Load Physical Marks for selected filters
  const loadMarksData = async (
    yearId = selectedYearId,
    termId = selectedTermId,
    groupId = selectedGroupId,
    subjectId = selectedSubjectId,
    status = selectedStatus
  ) => {
    setLoading(true);
    try {
      const params = new URLSearchParams();
      if (yearId) params.append('yearId', yearId);
      if (termId) params.append('termId', termId);
      if (groupId) params.append('groupId', groupId);
      if (subjectId) params.append('subjectId', subjectId);
      if (status && status !== 'ALL') params.append('status', status);
      if (searchQuery.trim()) params.append('search', searchQuery.trim());

      const res = await fetchAPI<PhysicalMarksResponse>(`/teacher/marks/physical?${params.toString()}`);
      if (res.success && res.data) {
        const studentList: StudentMarkRow[] = res.data.students || [];
        setStudents(studentList);
        if (res.data.stats) setStats(res.data.stats);
        if (res.data.gradingScheme?.boundaries?.length) {
          setExamBoundaries(res.data.gradingScheme.boundaries);
          setSchemeTitle(`${res.data.gradingScheme.name} (v${res.data.gradingScheme.version})`);
        }
        const firstMax = studentList.find((s) => s.maxMark)?.maxMark;
        if (firstMax) setMaxExamMark(firstMax);

        // Build marks state map
        const stateMap: Record<string, string> = {};
        studentList.forEach((s) => {
          stateMap[s.studentId] = s.physicalExamMark !== null ? String(s.physicalExamMark) : '';
        });
        setMarksState(stateMap);
        setInitialMarksState(stateMap);
      }
    } catch (err) {
      console.warn('Failed to load marks data:', err);
    } finally {
      setLoading(false);
    }
  };

  // Initial user resolution & meta load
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

    loadMetaOptions();
  }, []);

  // Compute live letter grade using active configured grading scheme
  const computeLiveGrade = (valStr: string): string | null => {
    if (!valStr || valStr.trim() === '') return null;
    const num = Number(valStr);
    if (isNaN(num) || num < 0 || num > maxExamMark) return null;
    const pct = maxExamMark > 0 ? (num / maxExamMark) * 100 : num;
    return evaluateInternalGrade(pct, examBoundaries).grade;
  };

  // Handle Mark Change
  const handleMarkChange = (studentId: string, value: string) => {
    if (value !== '' && (!/^\d*\.?\d*$/.test(value) || Number(value) > maxExamMark)) {
      return;
    }
    setMarksState((prev) => ({
      ...prev,
      [studentId]: value,
    }));
  };

  // Discard edits
  const handleDiscardEdits = () => {
    setMarksState(initialMarksState);
    showToast('Discarded unsaved mark modifications.');
  };

  // Submit all marks
  const handleSubmitMarks = async () => {
    if (!selectedGroupId || !selectedTermId || !selectedSubjectId || !selectedYearId) {
      showToast('Please select Academic Year, Term, Group, and Subject.', 'error');
      return;
    }

    const marksToSubmit = Object.entries(marksState)
      .filter(([, val]) => val.trim() !== '')
      .map(([studentId, val]) => ({
        studentId,
        mark: Number(val),
      }));

    if (marksToSubmit.length === 0) {
      showToast('Please enter at least one examination mark.', 'error');
      return;
    }

    setSaving(true);
    try {
      const res = await fetchAPI<{ message?: string }>('/teacher/marks/physical', {
        method: 'POST',
        body: JSON.stringify({
          academicYearId: selectedYearId,
          academicTermId: selectedTermId,
          academicGroupId: selectedGroupId,
          subjectId: selectedSubjectId,
          examinationId: selectedExaminationId || null,
          maxMark: maxExamMark,
          marks: marksToSubmit,
        }),
      });

      if (res.success) {
        showToast(res.data?.message || 'Examination marks recorded successfully!');
        setInitialMarksState(marksState);
        // Refresh live stats
        loadMarksData();
      } else {
        showToast(res.error?.message || 'Failed to save examination marks.', 'error');
      }
    } catch (err) {
      console.error('Error submitting marks:', err);
      showToast('Failed to save examination marks. Please try again.', 'error');
    } finally {
      setSaving(false);
    }
  };

  // Export CSV
  const handleExportCSV = () => {
    if (students.length === 0) {
      showToast('No student mark records to export.', 'error');
      return;
    }

    const headers = [
      'Student ID',
      'Student Name',
      'Email',
      'Physical Exam Mark (0-100)',
      'MCQ Assignment (%)',
      'Essay Assignment (%)',
      'Attendance (%)',
      'Grade',
    ];

    const rows = students.map((s) => [
      `"${s.studentDisplayId}"`,
      `"${s.studentName.replace(/"/g, '""')}"`,
      `"${s.email}"`,
      marksState[s.studentId] !== undefined && marksState[s.studentId] !== ''
        ? marksState[s.studentId]
        : (s.physicalExamMark !== null ? s.physicalExamMark : ''),
      s.mcqAssignmentScore !== null ? s.mcqAssignmentScore : '',
      s.essayAssignmentScore !== null ? s.essayAssignmentScore : '',
      s.attendancePercentage !== null ? s.attendancePercentage : '',
      `"${computeLiveGrade(marksState[s.studentId] || '') || s.grade || ''}"`,
    ]);

    const csvContent = '\uFEFF' + [headers.join(','), ...rows.map((r) => r.join(','))].join('\r\n');
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.setAttribute('href', url);
    link.setAttribute('download', `Physical_Exam_Marks_${new Date().toISOString().split('T')[0]}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);

    showToast('Exported Physical Examination Marks CSV successfully!');
  };

  // Filtered term list based on selected year
  const filteredTerms = useMemo(() => {
    if (!selectedYearId) return terms;
    return terms.filter((t) => !t.academic_year_id || t.academic_year_id === selectedYearId);
  }, [terms, selectedYearId]);

  return (
    <div className="min-h-screen bg-[#F8F9FC] flex flex-col">
      {/* Teacher Navigation Header */}
      <TeacherHeader
        teacher={teacher}
        breadcrumbCurrent="Physical Exam Mark Entry"
        searchPlaceholder="Search students, ID, marks..."
        onSearchChange={(q) => {
          setSearchQuery(q);
        }}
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

        {/* Page Title & Mode Switcher */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-1">
          <div>
            <h1 className="text-2xl sm:text-[26px] font-extrabold text-[#1E1B4B] tracking-tight">
              {marksMode === 'physical'
                ? 'Physical Term Examination Marks'
                : 'Cambridge Examination Series & Components'}
            </h1>
            <p className="text-xs sm:text-sm text-[#64748B] mt-0.5 font-medium">
              {marksMode === 'physical'
                ? `Grading scale: ${schemeTitle}. Separate from official CAIE series thresholds.`
                : 'Record candidate marks per assessment component (Paper 1/2/3). Series grades & PUM use official series thresholds.'}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <div className="flex bg-white p-1 rounded-xl border border-[#EAE7F0] shadow-2xs">
              <button
                type="button"
                onClick={() => setMarksMode('physical')}
                className={`px-3.5 py-1.5 rounded-lg text-xs font-bold transition-all ${
                  marksMode === 'physical'
                    ? 'bg-[#7655C9] text-white'
                    : 'text-[#64748B] hover:text-[#1E1B4B]'
                }`}
              >
                Internal Term Exams
              </button>
              <button
                type="button"
                onClick={() => setMarksMode('cambridge')}
                className={`px-3.5 py-1.5 rounded-lg text-xs font-bold transition-all ${
                  marksMode === 'cambridge'
                    ? 'bg-[#7655C9] text-white'
                    : 'text-[#64748B] hover:text-[#1E1B4B]'
                }`}
              >
                Cambridge Components
              </button>
            </div>
            {marksMode === 'physical' && (
              <button
                onClick={handleSubmitMarks}
                disabled={!hasUnsavedChanges || saving}
                className={`text-xs font-bold transition-colors flex items-center gap-1.5 ${
                  hasUnsavedChanges
                    ? 'text-[#7655C9] hover:text-[#5839A3] hover:underline cursor-pointer'
                    : 'text-[#94A3B8] cursor-not-allowed'
                }`}
              >
                <Save size={14} />
                <span>{saving ? 'Saving...' : 'Save All Changes'}</span>
              </button>
            )}
          </div>
        </div>

        {marksMode === 'cambridge' ? (
          <CambridgeMarksPanel />
        ) : (
        <>

        {/* Filter & Action Toolbar */}
        <div className="bg-white rounded-2xl p-4 sm:p-5 border border-[#EAE7F0] shadow-[0_1px_3px_rgba(0,0,0,0.02)] flex flex-wrap items-center justify-between gap-3.5">
          <div className="flex flex-wrap items-center gap-3">
            {/* Year Dropdown */}
            <div className="relative">
              <select
                value={selectedYearId}
                onChange={(e) => {
                  setSelectedYearId(e.target.value);
                  loadMarksData(e.target.value, selectedTermId, selectedGroupId, selectedSubjectId);
                }}
                className="h-10 px-3.5 pr-8 rounded-xl bg-[#F8F9FC] border border-[#EAE7F0] text-xs font-semibold text-[#1E1B4B] focus:outline-none focus:border-[#7655C9] focus:bg-white appearance-none transition-colors cursor-pointer"
              >
                {years.length === 0 ? (
                  <option value="">Year: Academic Year 2026</option>
                ) : (
                  years.map((y) => (
                    <option key={y.id} value={y.id}>
                      Year: {y.name}
                    </option>
                  ))
                )}
              </select>
              <div className="pointer-events-none absolute inset-y-0 right-0 flex items-center px-2.5 text-[#64748B]">
                <ChevronRight size={13} className="rotate-90" />
              </div>
            </div>

            {/* Term Dropdown */}
            <div className="relative">
              <select
                value={selectedTermId}
                onChange={(e) => {
                  setSelectedTermId(e.target.value);
                  loadMarksData(selectedYearId, e.target.value, selectedGroupId, selectedSubjectId);
                }}
                className="h-10 px-3.5 pr-8 rounded-xl bg-[#F8F9FC] border border-[#EAE7F0] text-xs font-semibold text-[#1E1B4B] focus:outline-none focus:border-[#7655C9] focus:bg-white appearance-none transition-colors cursor-pointer"
              >
                {filteredTerms.length === 0 ? (
                  <option value="">Term: Term 1</option>
                ) : (
                  filteredTerms.map((t) => (
                    <option key={t.id} value={t.id}>
                      Term: {t.name}
                    </option>
                  ))
                )}
              </select>
              <div className="pointer-events-none absolute inset-y-0 right-0 flex items-center px-2.5 text-[#64748B]">
                <ChevronRight size={13} className="rotate-90" />
              </div>
            </div>

            {/* Group Dropdown */}
            <div className="relative">
              <select
                value={selectedGroupId}
                onChange={(e) => {
                  setSelectedGroupId(e.target.value);
                  loadMarksData(selectedYearId, selectedTermId, e.target.value, selectedSubjectId);
                }}
                className="h-10 px-3.5 pr-8 rounded-xl bg-[#F8F9FC] border border-[#EAE7F0] text-xs font-semibold text-[#1E1B4B] focus:outline-none focus:border-[#7655C9] focus:bg-white appearance-none transition-colors cursor-pointer max-w-[260px] truncate"
              >
                {groups.length === 0 ? (
                  <option value="">Group: Academic Class</option>
                ) : (
                  groups.map((g) => (
                    <option key={g.id} value={g.id}>
                      Group: {g.name}
                    </option>
                  ))
                )}
              </select>
              <div className="pointer-events-none absolute inset-y-0 right-0 flex items-center px-2.5 text-[#64748B]">
                <ChevronRight size={13} className="rotate-90" />
              </div>
            </div>

            {/* Subject Dropdown */}
            {subjects.length > 0 && (
              <div className="relative">
                <select
                  value={selectedSubjectId}
                  onChange={(e) => {
                    setSelectedSubjectId(e.target.value);
                    loadMarksData(selectedYearId, selectedTermId, selectedGroupId, e.target.value);
                  }}
                  className="h-10 px-3.5 pr-8 rounded-xl bg-[#F8F9FC] border border-[#EAE7F0] text-xs font-semibold text-[#1E1B4B] focus:outline-none focus:border-[#7655C9] focus:bg-white appearance-none transition-colors cursor-pointer max-w-[220px] truncate"
                >
                  {subjects.map((s) => (
                    <option key={s.id} value={s.id}>
                      Subject: {s.name}
                    </option>
                  ))}
                </select>
                <div className="pointer-events-none absolute inset-y-0 right-0 flex items-center px-2.5 text-[#64748B]">
                  <ChevronRight size={13} className="rotate-90" />
                </div>
              </div>
            )}

            {/* Examination Picker (Multi-Exam per Term) */}
            <div className="flex flex-wrap items-center gap-2">
              <div className="relative">
                <select
                  value={selectedExaminationId}
                  onChange={(e) => setSelectedExaminationId(e.target.value)}
                  className="h-10 px-3.5 pr-8 rounded-xl bg-[#F8F9FC] border border-[#EAE7F0] text-xs font-semibold text-[#1E1B4B] focus:outline-none focus:border-[#7655C9] focus:bg-white appearance-none transition-colors cursor-pointer max-w-[240px] truncate"
                >
                  <option value="">Exam: End-of-Term (Default)</option>
                  {examinations.map((ex) => (
                    <option key={ex.id} value={ex.id}>
                      {ex.title} ({ex.exam_type})
                    </option>
                  ))}
                </select>
                <div className="pointer-events-none absolute inset-y-0 right-0 flex items-center px-2.5 text-[#64748B]">
                  <ChevronRight size={13} className="rotate-90" />
                </div>
              </div>
              <input
                type="text"
                placeholder="New exam title…"
                value={newExamTitle}
                onChange={(e) => setNewExamTitle(e.target.value)}
                className="h-10 px-3 rounded-xl bg-[#F8F9FC] border border-[#EAE7F0] text-xs text-[#1E1B4B] focus:outline-none focus:border-[#7655C9] focus:bg-white w-40"
              />
              <select
                value={newExamType}
                onChange={(e) =>
                  setNewExamType(
                    e.target.value as 'MONTHLY_TEST' | 'MID_TERM' | 'END_TERM' | 'MOCK_EXAM' | 'PRACTICAL' | 'OTHER'
                  )
                }
                className="h-10 px-2.5 rounded-xl bg-[#F8F9FC] border border-[#EAE7F0] text-xs font-semibold text-[#1E1B4B]"
              >
                <option value="MONTHLY_TEST">Monthly</option>
                <option value="MID_TERM">Mid-Term</option>
                <option value="END_TERM">End-Term</option>
                <option value="MOCK_EXAM">Mock</option>
                <option value="PRACTICAL">Practical</option>
              </select>
              <button
                type="button"
                disabled={creatingExam || !newExamTitle.trim()}
                onClick={() => void handleCreateExam()}
                className="h-10 px-3 rounded-xl bg-[var(--brand-soft,#F0EBFA)] text-[var(--brand-primary,#7655C9)] text-xs font-bold hover:bg-[#E7DFF8] disabled:opacity-50"
              >
                + Exam
              </button>
            </div>

            {/* Status Filter */}
            <div className="relative">
              <select
                value={selectedStatus}
                onChange={(e) => {
                  const val = e.target.value as 'ALL' | 'MARKED' | 'PENDING';
                  setSelectedStatus(val);
                  loadMarksData(selectedYearId, selectedTermId, selectedGroupId, selectedSubjectId, val);
                }}
                className="h-10 px-3.5 pr-8 rounded-xl bg-[#F8F9FC] border border-[#EAE7F0] text-xs font-semibold text-[#1E1B4B] focus:outline-none focus:border-[#7655C9] focus:bg-white appearance-none transition-colors cursor-pointer"
              >
                <option value="ALL">Status: All ({stats.total} Students)</option>
                <option value="MARKED">Status: Marks Entered ({stats.marked})</option>
                <option value="PENDING">Status: Pending Marks ({stats.pending})</option>
              </select>
              <div className="pointer-events-none absolute inset-y-0 right-0 flex items-center px-2.5 text-[#64748B]">
                <ChevronRight size={13} className="rotate-90" />
              </div>
            </div>
          </div>

          {/* Export CSV Button */}
          <button
            onClick={handleExportCSV}
            disabled={students.length === 0}
            className="h-10 px-4 rounded-xl border border-[#EAE7F0] bg-white hover:bg-[#F8F9FC] text-[#334155] font-bold text-xs flex items-center gap-2 shadow-sm transition-all disabled:opacity-50"
            title="Download marks table as CSV"
          >
            <Download size={14} className="text-[#64748B]" />
            <span>Export CSV</span>
          </button>
        </div>

        {/* Physical Term Examination Marks Table Card */}
        <div className="bg-white rounded-2xl p-5 sm:p-6 border border-[#EAE7F0] shadow-[0_1px_3px_rgba(0,0,0,0.02)] space-y-3.5">
          {/* Table Column Headers */}
          {students.length > 0 && (
            <div className="hidden lg:grid grid-cols-12 gap-3 px-5 py-3 bg-[#FAF9FD] rounded-xl text-[11px] font-bold tracking-wider text-[#7655C9] uppercase">
              <div className="col-span-2">STUDENT ID</div>
              <div className="col-span-2">STUDENT NAME</div>
              <div className="col-span-2 text-center">PHYSICAL EXAM MARK (0 - {maxExamMark})</div>
              <div className="col-span-2 text-center">MCQ ASSIGNMENT</div>
              <div className="col-span-2 text-center">ESSAY ASSIGNMENT</div>
              <div className="col-span-1 text-center">ATTENDANCE</div>
              <div className="col-span-1 text-center">GRADE</div>
            </div>
          )}

          {/* Loading Indicator */}
          {loading ? (
            <div className="py-16 flex flex-col items-center justify-center gap-3">
              <RefreshCw size={24} className="text-[#7655C9] animate-spin" />
              <span className="text-xs font-semibold text-[#64748B]">
                Loading student examination records...
              </span>
            </div>
          ) : students.length === 0 ? (
            /* Clean Empty State */
            <div className="py-16 text-center rounded-2xl border border-dashed border-[#DDD4F4] bg-[#FAF9FD]/60 p-8 space-y-3">
              <div className="w-14 h-14 rounded-2xl bg-[#F0EBFA] text-[#7655C9] flex items-center justify-center mx-auto shadow-sm">
                <Users size={28} />
              </div>
              <div className="max-w-md mx-auto">
                <p className="text-base font-bold text-[#1E1B4B]">
                  No Students Enrolled in this Cohort
                </p>
                <p className="text-xs text-[#64748B] mt-1 leading-relaxed">
                  No active student enrollments were found for the selected academic group. Assign students to this group to record physical examination marks.
                </p>
              </div>
              <div className="pt-2">
                <Link
                  href="/teacher/subjects"
                  className="px-4 py-2 bg-[#7655C9] text-white text-xs font-bold rounded-xl hover:bg-[#6544B5] transition-colors shadow-sm inline-block"
                >
                  Manage Class Enrollments
                </Link>
              </div>
            </div>
          ) : (
            /* Student Mark Rows */
            <div className="space-y-2.5">
              {students.map((st) => {
                const currentVal = marksState[st.studentId] !== undefined ? marksState[st.studentId] : '';
                const liveGrade = computeLiveGrade(currentVal) || st.grade;
                const isFocused = focusedStudentId === st.studentId;

                return (
                  <div
                    key={st.studentId}
                    className={`border rounded-xl p-3 sm:px-5 sm:py-3.5 transition-all flex flex-col lg:grid lg:grid-cols-12 gap-3 lg:items-center ${
                      isFocused
                        ? 'bg-[#F9F7FD] border-[#7655C9] shadow-sm ring-1 ring-[#7655C9]/25'
                        : 'bg-white border-[#EAE7F0] hover:border-[#DDD4F4]'
                    }`}
                  >
                    {/* Student ID */}
                    <div className="lg:col-span-2">
                      <span className="text-xs font-bold text-[#7655C9] font-mono tracking-tight">
                        {st.studentDisplayId}
                      </span>
                    </div>

                    {/* Student Name */}
                    <div className="lg:col-span-2 min-w-0">
                      <span className="text-xs font-bold text-[#1E1B4B] block truncate">
                        {st.studentName}
                      </span>
                    </div>

                    {/* Physical Exam Mark Input */}
                    <div className="lg:col-span-2 flex items-center lg:justify-center gap-1.5">
                      <input
                        type="text"
                        inputMode="decimal"
                        placeholder={`0 - ${maxExamMark}`}
                        disabled={Boolean(st.isLocked)}
                        value={currentVal}
                        onFocus={() => setFocusedStudentId(st.studentId)}
                        onBlur={() => setFocusedStudentId(null)}
                        onChange={(e) => handleMarkChange(st.studentId, e.target.value)}
                        className={`w-full max-w-[130px] h-10 px-3 text-center rounded-xl border font-extrabold text-sm text-[#1E1B4B] transition-all outline-none disabled:bg-slate-100 disabled:text-slate-500 ${
                          isFocused
                            ? 'border-[#7655C9] ring-2 ring-[#7655C9]/20 bg-white'
                            : 'border-[#EAE7F0] bg-[#FAF9FD]/80 hover:bg-white focus:bg-white'
                        }`}
                      />
                      {st.isLocked && (
                        <span title="Locked (Term Report Released)">
                          <Lock size={14} className="text-emerald-600 shrink-0" />
                        </span>
                      )}
                    </div>

                    {/* MCQ Assignment Score */}
                    <div className="lg:col-span-2 flex items-center lg:justify-center">
                      <div className="w-full max-w-[130px] h-10 px-3 rounded-xl border border-[#EAE7F0] bg-[#FAF9FD] flex items-center justify-center font-bold text-xs text-[#475569]">
                        {st.mcqAssignmentScore !== null ? `${st.mcqAssignmentScore}%` : '—'}
                      </div>
                    </div>

                    {/* Essay Assignment Score */}
                    <div className="lg:col-span-2 flex items-center lg:justify-center">
                      <div className="w-full max-w-[130px] h-10 px-3 rounded-xl border border-[#EAE7F0] bg-[#FAF9FD] flex items-center justify-center font-bold text-xs text-[#475569]">
                        {st.essayAssignmentScore !== null ? `${st.essayAssignmentScore}%` : '—'}
                      </div>
                    </div>

                    {/* Attendance Percentage */}
                    <div className="lg:col-span-1 flex items-center lg:justify-center">
                      <div className="w-full max-w-[100px] h-10 px-2 rounded-xl border border-[#EAE7F0] bg-[#FAF9FD] flex items-center justify-center font-bold text-[11px] text-[#475569]">
                        {st.attendancePercentage !== null
                          ? `${st.attendancePercentage}%`
                          : st.attendanceDisplayRate || 'No Data'}
                      </div>
                    </div>

                    {/* Letter Grade Badge */}
                    <div className="lg:col-span-1 flex items-center lg:justify-center">
                      {liveGrade ? (
                        <div
                          className={`w-8 h-8 rounded-xl font-extrabold text-xs flex items-center justify-center shadow-xs ${
                            liveGrade === 'A'
                              ? 'bg-[#DCFCE7] text-[#16A34A]'
                              : liveGrade === 'B'
                              ? 'bg-[#DBEAFE] text-[#2563EB]'
                              : liveGrade === 'C'
                              ? 'bg-[#FEF3C7] text-[#D97706]'
                              : liveGrade === 'S'
                              ? 'bg-[#FFEDD5] text-[#EA580C]'
                              : 'bg-[#FEE2E2] text-[#DC2626]'
                          }`}
                        >
                          {liveGrade}
                        </div>
                      ) : (
                        <div className="w-8 h-8 rounded-xl bg-[#FAF9FD] border border-[#EAE7F0] text-[#94A3B8] font-bold text-xs flex items-center justify-center">
                          —
                        </div>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* Bottom Action Footer */}
        {students.length > 0 && (
          <div className="flex flex-col sm:flex-row items-center justify-end gap-3 pt-2">
            <button
              onClick={handleDiscardEdits}
              disabled={!hasUnsavedChanges || saving}
              className="w-full sm:w-auto h-11 px-5 rounded-xl border border-[#EAE7F0] bg-white hover:bg-[#F8F9FC] text-[#64748B] hover:text-[#1E1B4B] font-bold text-xs transition-colors disabled:opacity-50"
            >
              Discard Edits
            </button>
            <button
              onClick={handleSubmitMarks}
              disabled={saving}
              className="w-full sm:w-auto h-11 px-6 rounded-xl bg-[#7655C9] hover:bg-[#6544B5] active:bg-[#5839A3] text-white font-bold text-xs shadow-md shadow-[#7655C9]/25 transition-all flex items-center justify-center gap-2 disabled:opacity-50"
            >
              {saving ? (
                <>
                  <RefreshCw size={14} className="animate-spin" />
                  <span>Submitting Marks...</span>
                </>
              ) : (
                <span>Submit All Marks ({students.length})</span>
              )}
            </button>
          </div>
        )}
        </>
        )}
      </main>
    </div>
  );
}
