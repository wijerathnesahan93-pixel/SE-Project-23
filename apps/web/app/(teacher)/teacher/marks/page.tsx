'use client';

import React, { useState, useEffect, useMemo } from 'react';
import { CheckCircle2, AlertCircle, X, RefreshCw, Save } from 'lucide-react';
import {
  DEFAULT_INTERNAL_EXAM_BOUNDARIES,
  evaluateInternalGrade,
  type InternalGradeBoundary,
} from '@lpf/shared';
import { TeacherHeader, TeacherProfile } from '@/components/teacher';
import { CambridgeMarksPanel } from '@/components/teacher/CambridgeMarksPanel';
import { MarksFilterToolbar } from '@/components/teacher/marks/MarksFilterToolbar';
import { PhysicalMarksTable } from '@/components/teacher/marks/PhysicalMarksTable';
import {
  buildPhysicalMarksCsv,
  type ExamTypeValue,
  type ExaminationOption,
  type MarksMetaResponse,
  type MetaOption,
  type PhysicalMarksResponse,
  type StudentMarkRow,
} from '@/components/teacher/marks/types';
import { fetchAPI } from '@/lib/api';
import { getStoredUser } from '@/lib/auth';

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

  const [years, setYears] = useState<MetaOption[]>([]);
  const [terms, setTerms] = useState<MetaOption[]>([]);
  const [groups, setGroups] = useState<MetaOption[]>([]);
  const [subjects, setSubjects] = useState<MetaOption[]>([]);

  const [selectedYearId, setSelectedYearId] = useState('');
  const [selectedTermId, setSelectedTermId] = useState('');
  const [selectedGroupId, setSelectedGroupId] = useState('');
  const [selectedSubjectId, setSelectedSubjectId] = useState('');
  const [selectedStatus, setSelectedStatus] = useState<'ALL' | 'MARKED' | 'PENDING'>('ALL');
  const [examinations, setExaminations] = useState<ExaminationOption[]>([]);
  const [selectedExaminationId, setSelectedExaminationId] = useState('');
  const [newExamTitle, setNewExamTitle] = useState('');
  const [newExamType, setNewExamType] = useState<ExamTypeValue>('MID_TERM');
  const [creatingExam, setCreatingExam] = useState(false);

  const [students, setStudents] = useState<StudentMarkRow[]>([]);
  const [stats, setStats] = useState({ total: 0, marked: 0, pending: 0 });

  const [marksState, setMarksState] = useState<Record<string, string>>({});
  const [initialMarksState, setInitialMarksState] = useState<Record<string, string>>({});

  const [toastMessage, setToastMessage] = useState<{
    text: string;
    type: 'success' | 'error';
  } | null>(null);
  const showToast = (text: string, type: 'success' | 'error' = 'success') => {
    setToastMessage({ text, type });
    setTimeout(() => setToastMessage(null), 3500);
  };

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
    fetchAPI<{ examinations: ExaminationOption[] }>(`/teacher/examinations?${qs.toString()}`)
      .then((res) => {
        if (res.success && Array.isArray(res.data?.examinations)) {
          setExaminations(res.data.examinations);
          if (res.data.examinations.length > 0) {
            setSelectedExaminationId((prev) =>
              res.data!.examinations.some((ex) => ex.id === prev)
                ? prev
                : res.data!.examinations[0].id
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
      const res = await fetchAPI<{ examination: ExaminationOption }>('/teacher/examinations', {
        method: 'POST',
        body: JSON.stringify({
          academicYearId: selectedYearId,
          academicTermId: selectedTermId,
          academicGroupId: selectedGroupId,
          title: newExamTitle.trim(),
          examType: newExamType,
          maxMark: maxExamMark,
        }),
      });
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

  const hasUnsavedChanges = useMemo(() => {
    const keys = Object.keys(marksState);
    for (const k of keys) {
      if (marksState[k] !== (initialMarksState[k] || '')) {
        return true;
      }
    }
    return false;
  }, [marksState, initialMarksState]);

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

      const res = await fetchAPI<PhysicalMarksResponse>(
        `/teacher/marks/physical?${params.toString()}`
      );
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

  const loadMetaOptions = async () => {
    try {
      const res = await fetchAPI<MarksMetaResponse>('/teacher/marks/meta');
      if (res.success && res.data) {
        if (res.data.years) setYears(res.data.years);
        if (res.data.terms) setTerms(res.data.terms);
        if (res.data.groups) setGroups(res.data.groups);
        if (res.data.subjects) setSubjects(res.data.subjects);

        const defaultYear = res.data.years?.[0]?.id || '';
        const defaultTerm = res.data.terms?.[0]?.id || '';
        const defaultGroup = res.data.groups?.[0]?.id || '';
        const defaultSubject = res.data.subjects?.[0]?.id || '';

        setSelectedYearId(defaultYear);
        setSelectedTermId(defaultTerm);
        setSelectedGroupId(defaultGroup);
        setSelectedSubjectId(defaultSubject);

        loadMarksData(defaultYear, defaultTerm, defaultGroup, defaultSubject, selectedStatus);
      }
    } catch (err) {
      console.warn('Failed to load marks meta:', err);
      setLoading(false);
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

    loadMetaOptions();
  }, []);

  const computeLiveGrade = (valStr: string): string | null => {
    if (!valStr || valStr.trim() === '') return null;
    const num = Number(valStr);
    if (isNaN(num) || num < 0 || num > maxExamMark) return null;
    const pct = maxExamMark > 0 ? (num / maxExamMark) * 100 : num;
    return evaluateInternalGrade(pct, examBoundaries).grade;
  };

  const handleMarkChange = (studentId: string, value: string) => {
    if (value !== '' && (!/^\d*\.?\d*$/.test(value) || Number(value) > maxExamMark)) {
      return;
    }
    setMarksState((prev) => ({
      ...prev,
      [studentId]: value,
    }));
  };

  const handleDiscardEdits = () => {
    setMarksState(initialMarksState);
    showToast('Discarded unsaved mark modifications.');
  };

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

  const handleExportCSV = () => {
    if (students.length === 0) {
      showToast('No student mark records to export.', 'error');
      return;
    }

    const csvContent = buildPhysicalMarksCsv(students, marksState, computeLiveGrade);
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.setAttribute('href', url);
    link.setAttribute(
      'download',
      `Physical_Exam_Marks_${new Date().toISOString().split('T')[0]}.csv`
    );
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);

    showToast('Exported Physical Examination Marks CSV successfully!');
  };

  const filteredTerms = useMemo(() => {
    if (!selectedYearId) return terms;
    return terms.filter((t) => !t.academic_year_id || t.academic_year_id === selectedYearId);
  }, [terms, selectedYearId]);

  return (
    <div className="min-h-screen bg-[#F8F9FC] flex flex-col">
      <TeacherHeader
        teacher={teacher}
        breadcrumbCurrent="Physical Exam Mark Entry"
        searchPlaceholder="Search students, ID, marks..."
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
            <MarksFilterToolbar
              years={years}
              filteredTerms={filteredTerms}
              groups={groups}
              subjects={subjects}
              examinations={examinations}
              selectedYearId={selectedYearId}
              selectedTermId={selectedTermId}
              selectedGroupId={selectedGroupId}
              selectedSubjectId={selectedSubjectId}
              selectedExaminationId={selectedExaminationId}
              selectedStatus={selectedStatus}
              stats={stats}
              newExamTitle={newExamTitle}
              newExamType={newExamType}
              creatingExam={creatingExam}
              hasStudents={students.length > 0}
              onYearChange={(yearId) => {
                setSelectedYearId(yearId);
                loadMarksData(yearId, selectedTermId, selectedGroupId, selectedSubjectId);
              }}
              onTermChange={(termId) => {
                setSelectedTermId(termId);
                loadMarksData(selectedYearId, termId, selectedGroupId, selectedSubjectId);
              }}
              onGroupChange={(groupId) => {
                setSelectedGroupId(groupId);
                loadMarksData(selectedYearId, selectedTermId, groupId, selectedSubjectId);
              }}
              onSubjectChange={(subjectId) => {
                setSelectedSubjectId(subjectId);
                loadMarksData(selectedYearId, selectedTermId, selectedGroupId, subjectId);
              }}
              onExaminationChange={setSelectedExaminationId}
              onNewExamTitleChange={setNewExamTitle}
              onNewExamTypeChange={setNewExamType}
              onCreateExam={() => void handleCreateExam()}
              onStatusChange={(val) => {
                setSelectedStatus(val);
                loadMarksData(
                  selectedYearId,
                  selectedTermId,
                  selectedGroupId,
                  selectedSubjectId,
                  val
                );
              }}
              onExportCsv={handleExportCSV}
            />

            <PhysicalMarksTable
              loading={loading}
              students={students}
              maxExamMark={maxExamMark}
              marksState={marksState}
              focusedStudentId={focusedStudentId}
              computeLiveGrade={computeLiveGrade}
              onFocusStudent={setFocusedStudentId}
              onMarkChange={handleMarkChange}
            />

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
