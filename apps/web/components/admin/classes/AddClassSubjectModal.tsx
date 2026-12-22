'use client';

import React, { useState, useMemo, useEffect } from 'react';
import { X, BookOpen, Plus, UserCheck, AlertTriangle, CheckCircle2, Users } from 'lucide-react';
import { fetchAPI } from '@/lib/api';
import {
  TeacherOption,
  STAGE_KEY_MAP,
  STAGE_LABELS,
  resolveCambridgeStage,
  getEligibleTeachers,
} from './teacher-suitability';
import { CambridgeStage } from './types';

interface ClassStudentCandidate {
  id: string;
  firstName: string;
  lastName: string;
  userCode: string;
}

interface AddClassSubjectModalProps {
  isOpen: boolean;
  classCohortName: string;
  cohortStage?: string;
  cohortClassCode?: string;
  cohortYearGroup?: string;
  allSubjects: { id: string; name: string; code: string; keyStage?: string; examBoard?: string }[];
  alreadyAssignedIds: string[];
  teachers: TeacherOption[];
  classStudents?: ClassStudentCandidate[];
  onClose: () => void;
  onSubmit: (payload: {
    subjectId: string;
    teacherId?: string;
    studentIds?: string[];
  }) => void | boolean | Promise<void | boolean>;
}

interface CreatedSubjectResponse {
  id: string;
  name: string;
  code: string;
  key_stage?: string;
  exam_board?: string;
}

const STAGES: CambridgeStage[] = ['PRIMARY', 'LOWER_SECONDARY', 'IGCSE', 'ADVANCED'];

export const AddClassSubjectModal: React.FC<AddClassSubjectModalProps> = ({
  isOpen,
  classCohortName,
  cohortStage,
  cohortClassCode,
  cohortYearGroup,
  allSubjects = [],
  alreadyAssignedIds = [],
  teachers = [],
  classStudents = [],
  onClose,
  onSubmit,
}) => {
  // 1. Resolve true Cambridge stage of target cohort
  const cohortResolvedStage = useMemo(
    () => resolveCambridgeStage(cohortStage, classCohortName, cohortClassCode, cohortYearGroup),
    [cohortStage, classCohortName, cohortClassCode, cohortYearGroup]
  );

  const [activeStage, setActiveStage] = useState<CambridgeStage>(cohortResolvedStage);
  const [selectedSubjectId, setSelectedSubjectId] = useState('');
  const [selectedTeacherId, setSelectedTeacherId] = useState('');
  const [enrollmentMode, setEnrollmentMode] = useState<'ALL' | 'OPTIONAL'>('ALL');
  const [selectedStudentIds, setSelectedStudentIds] = useState<string[]>([]);
  const [error, setError] = useState('');

  // Inline custom subject creator
  const [extraSubjects, setExtraSubjects] = useState<{ id: string; name: string; code: string; keyStage?: string; examBoard?: string }[]>([]);
  const [isAddingCustom, setIsAddingCustom] = useState(false);
  const [customName, setCustomName] = useState('');
  const [customCode, setCustomCode] = useState('');
  const [customLoading, setCustomLoading] = useState(false);
  const [customError, setCustomError] = useState('');

  // Sync active stage whenever cohort changes or modal opens
  useEffect(() => {
    setActiveStage(cohortResolvedStage);
    setSelectedSubjectId('');
    setSelectedTeacherId('');
    setEnrollmentMode('ALL');
    setSelectedStudentIds(classStudents.map((s) => s.id));
    setError('');
    setIsAddingCustom(false);
  }, [cohortResolvedStage, isOpen, classStudents]);

  // Reset teacher selection whenever selected subject changes
  useEffect(() => {
    setSelectedTeacherId('');
    setError('');
  }, [selectedSubjectId]);

  // Target Key Stage for the active tab (e.g. KS1_KS2, KS3, KS4, KS5)
  const targetKeyStage = STAGE_KEY_MAP[activeStage] || 'KS4';

  // 2. Strict Stage-Filtered Subjects (exclude already assigned)
  const combinedSubjects = useMemo(() => [...allSubjects, ...extraSubjects], [allSubjects, extraSubjects]);
  const unassignedSubjects = useMemo(
    () => combinedSubjects.filter((s) => !alreadyAssignedIds.includes(s.id)),
    [combinedSubjects, alreadyAssignedIds]
  );

  const displaySubjects = useMemo(() => {
    return unassignedSubjects.filter((s) => s.keyStage === targetKeyStage);
  }, [unassignedSubjects, targetKeyStage]);

  const selectedSubject = useMemo(
    () => combinedSubjects.find((s) => s.id === selectedSubjectId) || null,
    [combinedSubjects, selectedSubjectId]
  );

  // 3. Strict Teacher Filtering: ONLY teachers qualified/suitable for this selected subject
  const { eligibleTeachers } = useMemo(() => {
    if (!selectedSubject) return { eligibleTeachers: [] };
    const { eligible } = getEligibleTeachers(teachers, selectedSubject.name, selectedSubject.id);
    return { eligibleTeachers: eligible };
  }, [selectedSubject, teachers]);

  if (!isOpen) return null;

  const handleCreateCustom = async () => {
    if (!customName.trim() || !customCode.trim()) {
      setCustomError('Subject name and code are required.');
      return;
    }
    setCustomLoading(true);
    setCustomError('');
    try {
      const res = await fetchAPI<CreatedSubjectResponse>('/admin/subjects', {
        method: 'POST',
        body: JSON.stringify({
          name: customName.trim(),
          code: customCode.trim().toUpperCase(),
          keyStage: targetKeyStage,
          examBoard: 'CAIE',
        }),
      });

      if (res.success && res.data) {
        const newSbj = {
          id: res.data.id,
          name: res.data.name,
          code: res.data.code,
          keyStage: res.data.key_stage || targetKeyStage,
          examBoard: res.data.exam_board || 'CAIE',
        };
        setExtraSubjects((prev) => [...prev, newSbj]);
        setSelectedSubjectId(newSbj.id);
        setCustomName('');
        setCustomCode('');
        setIsAddingCustom(false);
      } else {
        setCustomError(res.error?.message || 'Failed to create subject.');
      }
    } catch (err: unknown) {
      setCustomError(err instanceof Error ? err.message : 'Error creating subject.');
    } finally {
      setCustomLoading(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedSubjectId) {
      setError('Please select a Cambridge subject from the list.');
      return;
    }

    try {
      const ok = await Promise.resolve(
        onSubmit({
          subjectId: selectedSubjectId,
          teacherId: selectedTeacherId || undefined,
          studentIds:
            classStudents.length > 0 && enrollmentMode === 'OPTIONAL'
              ? selectedStudentIds
              : undefined,
        })
      );
      if (ok === false) {
        setError('Failed to add subject to class. Please try again.');
        return;
      }
      setSelectedSubjectId('');
      setSelectedTeacherId('');
      onClose();
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Failed to add subject to class.');
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/40 backdrop-blur-xs animate-in fade-in duration-200 overflow-y-auto">
      <div className="bg-white rounded-2xl w-full max-w-xl shadow-2xl border border-[#EAE7F0] overflow-hidden my-6">
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-[#EAE7F0]">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-[var(--brand-soft,#F0EBFA)] text-[var(--brand-primary,#7655C9)] flex items-center justify-center font-bold">
              <BookOpen size={18} />
            </div>
            <div>
              <h3 className="text-base font-bold text-[#24212D]">
                Add Cambridge Subject to Class
              </h3>
              <p className="text-xs text-[#777386]">
                Target Cohort: <strong className="text-[#24212D]">{classCohortName}</strong> • {STAGE_LABELS[cohortResolvedStage].title}
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-2 text-[#777386] hover:text-[#24212D] hover:bg-[#F7F6FA] rounded-xl transition-colors cursor-pointer"
          >
            <X size={18} />
          </button>
        </div>

        {/* Form */}
        <form onSubmit={handleSubmit} className="p-6 space-y-4">
          {error && (
            <div className="p-3 bg-red-50 border border-red-200 rounded-xl text-xs text-red-600 font-medium flex items-center gap-2">
              <AlertTriangle size={15} className="shrink-0" />
              <span>{error}</span>
            </div>
          )}

          {/* 1. Cambridge Stage Navigation Tabs */}
          <div>
            <div className="flex items-center justify-between mb-1.5">
              <label className="block text-xs font-bold text-[#24212D] uppercase tracking-wider">
                1. Cambridge Education Stage
              </label>
              <span className="text-[10px] font-semibold text-[var(--brand-primary,#7655C9)] bg-[var(--brand-soft,#F0EBFA)] px-2 py-0.5 rounded-full">
                Cohort: {STAGE_LABELS[cohortResolvedStage].title}
              </span>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5 p-1 bg-[#F7F6FA] border border-[#EAE7F0] rounded-xl">
              {STAGES.map((stg) => {
                const isSelected = activeStage === stg;
                const isCohortDefault = cohortResolvedStage === stg;
                return (
                  <button
                    key={stg}
                    type="button"
                    onClick={() => {
                      setActiveStage(stg);
                      setSelectedSubjectId('');
                    }}
                    className={`py-2 px-2 rounded-lg text-center transition-all cursor-pointer ${
                      isSelected
                        ? 'bg-white text-[var(--brand-primary,#7655C9)] font-extrabold shadow-2xs border border-[var(--brand-primary,#7655C9)]/20'
                        : 'text-[#777386] hover:text-[#24212D] font-semibold hover:bg-white/50'
                    }`}
                  >
                    <span className="block text-[11px] leading-tight">
                      {stg === 'PRIMARY'
                        ? 'Primary'
                        : stg === 'LOWER_SECONDARY'
                        ? 'Lower Sec'
                        : stg === 'IGCSE'
                        ? 'IGCSE / OL'
                        : 'AS & A Level'}
                    </span>
                    <span className="block text-[9px] text-[#A5A0B5] mt-0.5 font-mono">
                      {STAGE_KEY_MAP[stg]}
                      {isCohortDefault ? ' ★' : ''}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* 2. Subject Dropdown (Strictly filtered by active Cambridge stage) */}
          <div>
            <div className="flex items-center justify-between mb-1.5">
              <label className="block text-xs font-bold text-[#24212D] uppercase tracking-wider">
                2. Select Cambridge Syllabus Subject ({STAGE_LABELS[activeStage].keyStage}) *
              </label>
              <button
                type="button"
                onClick={() => setIsAddingCustom((prev) => !prev)}
                className="text-xs text-[var(--brand-primary,#7655C9)] font-bold hover:underline flex items-center gap-1 cursor-pointer"
              >
                <Plus size={13} />
                <span>{isAddingCustom ? 'Close Custom' : '+ Create Custom'}</span>
              </button>
            </div>

            {/* Inline Custom Creator */}
            {isAddingCustom && (
              <div className="mb-3 p-3 bg-[var(--brand-soft,#F0EBFA)]/70 border border-[#D1CADF] rounded-xl flex flex-col gap-2">
                <span className="text-[11px] font-extrabold text-[var(--brand-primary,#7655C9)] uppercase tracking-wider">
                  Add Custom Subject for {STAGE_LABELS[activeStage].title} ({targetKeyStage})
                </span>
                {customError && <p className="text-xs text-rose-600 font-semibold">{customError}</p>}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  <input
                    type="text"
                    value={customName}
                    onChange={(e) => setCustomName(e.target.value)}
                    placeholder="Subject Name (e.g. Environmental Management)"
                    className="px-3 py-1.5 bg-white border border-[#EAE7F0] rounded-lg text-xs outline-none focus:border-[var(--brand-primary,#7655C9)]"
                  />
                  <input
                    type="text"
                    value={customCode}
                    onChange={(e) => setCustomCode(e.target.value)}
                    placeholder="Syllabus Code (e.g. 0680)"
                    className="px-3 py-1.5 bg-white border border-[#EAE7F0] rounded-lg text-xs outline-none focus:border-[var(--brand-primary,#7655C9)] font-mono"
                  />
                </div>
                <div className="flex justify-end gap-2 pt-1">
                  <button
                    type="button"
                    onClick={() => setIsAddingCustom(false)}
                    className="px-3 py-1 text-xs font-semibold text-[#777386] hover:bg-white rounded-lg transition-colors cursor-pointer"
                  >
                    Cancel
                  </button>
                  <button
                    type="button"
                    onClick={handleCreateCustom}
                    disabled={customLoading}
                    className="px-4 py-1 bg-[var(--brand-primary,#7655C9)] text-white rounded-lg text-xs font-bold hover:bg-[var(--brand-strong,#6543B5)] transition-colors shadow-2xs cursor-pointer disabled:opacity-50"
                  >
                    {customLoading ? 'Saving...' : 'Save & Select'}
                  </button>
                </div>
              </div>
            )}

            {displaySubjects.length > 0 ? (
              <select
                value={selectedSubjectId}
                onChange={(e) => setSelectedSubjectId(e.target.value)}
                className="w-full px-3.5 py-2.5 text-xs font-semibold text-[#24212D] bg-[#F7F6FA] border border-[#EAE7F0] rounded-xl focus:bg-white focus:border-[var(--brand-primary,#7655C9)] outline-none transition-all cursor-pointer"
              >
                <option value="">-- Choose {STAGE_LABELS[activeStage].title} Subject ({displaySubjects.length} available) --</option>
                {displaySubjects.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.name} ({s.code} • {s.keyStage || 'CAIE'})
                  </option>
                ))}
              </select>
            ) : (
              <p className="text-xs text-[#777386] p-3 bg-[#F7F6FA] rounded-xl border border-[#EAE7F0]">
                All standard syllabus subjects for {STAGE_LABELS[activeStage].title} ({targetKeyStage}) are already allocated.
              </p>
            )}
          </div>

          {/* 3. Strict Teacher Selection: ONLY teachers qualified to teach this subject */}
          <div>
            <div className="flex items-center justify-between mb-1.5">
              <label className="block text-xs font-bold text-[#24212D] uppercase tracking-wider">
                3. Teaching Faculty Allocation (Discipline-Matched)
              </label>
              {selectedSubject && (
                <span className="text-[10px] text-[#777386]">
                  {eligibleTeachers.length} qualified teacher{eligibleTeachers.length === 1 ? '' : 's'}
                </span>
              )}
            </div>

            {!selectedSubject ? (
              <div className="px-3.5 py-2.5 bg-[#F7F6FA] border border-dashed border-[#D1CADF] rounded-xl text-xs text-[#777386] flex items-center gap-2">
                <UserCheck size={14} className="text-[#A5A0B5]" />
                <span>Select a Cambridge subject above to filter qualified teachers.</span>
              </div>
            ) : (
              <select
                value={selectedTeacherId}
                onChange={(e) => setSelectedTeacherId(e.target.value)}
                className="w-full px-3.5 py-2.5 text-xs font-semibold text-[#24212D] bg-[#F7F6FA] border border-[#EAE7F0] rounded-xl focus:bg-white focus:border-[var(--brand-primary,#7655C9)] outline-none transition-all cursor-pointer"
              >
                <option value="">-- Assign Teacher Later --</option>
                {eligibleTeachers.map((t) => (
                  <option key={t.id} value={t.id}>
                    {t.name} • {t.specializationName ? `[Specialist: ${t.specializationName}]` : '[General Faculty]'} ({t.suitability.badgeText})
                  </option>
                ))}
              </select>
            )}

            {/* Qualified faculty feedback */}
            {selectedSubject && (
              <div className="mt-2">
                {eligibleTeachers.length > 0 ? (
                  <div className="p-2.5 bg-emerald-50/80 border border-emerald-200 rounded-xl text-xs text-emerald-900 flex items-start gap-2">
                    <CheckCircle2 size={15} className="text-emerald-600 shrink-0 mt-0.5" />
                    <div>
                      <span className="font-bold">Faculty Suitability Protection Active</span>
                      <p className="text-[11px] text-emerald-800 mt-0.5">
                        Showing only {eligibleTeachers.length} faculty member{eligibleTeachers.length === 1 ? '' : 's'} qualified in this discipline domain. Unsuitable faculty are strictly excluded.
                      </p>
                    </div>
                  </div>
                ) : (
                  <div className="p-2.5 bg-amber-50/80 border border-amber-200 rounded-xl text-xs text-amber-900 flex items-start gap-2">
                    <AlertTriangle size={15} className="text-amber-600 shrink-0 mt-0.5" />
                    <div>
                      <span className="font-bold">No Specialized Teacher Found for this Discipline</span>
                      <p className="text-[11px] text-amber-800 mt-0.5">
                        You can add <strong>{selectedSubject.name}</strong> now without a teacher, and allocate a teacher later once registered in User Management.
                      </p>
                    </div>
                  </div>
                )}
              </div>
            )}
          </div>

          {/* 4. Class Student Enrolment Mode (Core vs Optional Stream) */}
          {classStudents.length > 0 && (
            <div className="pt-1">
              <label className="block text-xs font-bold text-[#24212D] uppercase tracking-wider mb-1.5">
                4. Student Enrolment in {classCohortName}
              </label>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => setEnrollmentMode('ALL')}
                  className={`p-2.5 rounded-xl border text-left transition-all cursor-pointer ${
                    enrollmentMode === 'ALL'
                      ? 'bg-[var(--brand-soft,#F0EBFA)] border-[var(--brand-primary,#7655C9)] text-[#24212D]'
                      : 'bg-[#FAF9FD] border-[#EAE7F0] text-[#777386] hover:border-[#D1CADF]'
                  }`}
                >
                  <div className="flex items-center gap-1.5 text-xs font-bold">
                    <Users size={13} className="text-[var(--brand-primary,#7655C9)]" />
                    <span>All Students ({classStudents.length})</span>
                  </div>
                  <p className="text-[10px] mt-0.5 text-[#777386]">
                    Core subject for the whole class.
                  </p>
                </button>

                <button
                  type="button"
                  onClick={() => setEnrollmentMode('OPTIONAL')}
                  className={`p-2.5 rounded-xl border text-left transition-all cursor-pointer ${
                    enrollmentMode === 'OPTIONAL'
                      ? 'bg-[var(--brand-soft,#F0EBFA)] border-[var(--brand-primary,#7655C9)] text-[#24212D]'
                      : 'bg-[#FAF9FD] border-[#EAE7F0] text-[#777386] hover:border-[#D1CADF]'
                  }`}
                >
                  <div className="flex items-center gap-1.5 text-xs font-bold">
                    <CheckCircle2 size={13} className="text-[var(--brand-primary,#7655C9)]" />
                    <span>Optional / Select Students</span>
                  </div>
                  <p className="text-[10px] mt-0.5 text-[#777386]">
                    For electives (e.g. IT instead of Chemistry).
                  </p>
                </button>
              </div>

              {enrollmentMode === 'OPTIONAL' && (
                <div className="mt-2.5 border border-[#EAE7F0] rounded-xl overflow-hidden bg-[#FAF9FD]/50">
                  <div className="flex items-center justify-between px-3 py-2 bg-[#FAF9FD] border-b border-[#EAE7F0] text-[11px]">
                    <span className="font-bold text-[#24212D]">
                      Selected: {selectedStudentIds.length} / {classStudents.length}
                    </span>
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => setSelectedStudentIds(classStudents.map((s) => s.id))}
                        className="font-bold text-[var(--brand-primary,#7655C9)] hover:underline cursor-pointer"
                      >
                        Select All
                      </button>
                      <button
                        type="button"
                        onClick={() => setSelectedStudentIds([])}
                        className="font-semibold text-[#777386] hover:text-[#24212D] cursor-pointer"
                      >
                        Clear
                      </button>
                    </div>
                  </div>
                  <div className="max-h-36 overflow-y-auto divide-y divide-[#F0EDF5]">
                    {classStudents.map((st) => {
                      const checked = selectedStudentIds.includes(st.id);
                      return (
                        <label
                          key={st.id}
                          className="flex items-center gap-2.5 px-3 py-2 text-xs cursor-pointer hover:bg-white"
                        >
                          <input
                            type="checkbox"
                            checked={checked}
                            onChange={() =>
                              setSelectedStudentIds((prev) =>
                                prev.includes(st.id)
                                  ? prev.filter((id) => id !== st.id)
                                  : [...prev, st.id]
                              )
                            }
                            className="w-3.5 h-3.5 accent-[#7655C9] rounded cursor-pointer"
                          />
                          <span className="font-semibold text-[#24212D]">
                            {st.firstName} {st.lastName}
                          </span>
                          <span className="text-[10px] text-[#777386] font-mono">{st.userCode}</span>
                        </label>
                      );
                    })}
                  </div>
                </div>
              )}
            </div>
          )}

          {/* Actions */}
          <div className="flex items-center justify-end gap-3 pt-3 border-t border-[#EAE7F0]">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 text-xs font-semibold text-[#777386] hover:text-[#24212D] hover:bg-[#F7F6FA] rounded-xl transition-colors cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={!selectedSubjectId}
              className="flex items-center gap-1.5 px-5 py-2.5 bg-[var(--brand-primary,#7655C9)] hover:bg-[var(--brand-strong,#6543B5)] disabled:opacity-50 text-white rounded-xl text-xs font-bold transition-all shadow-xs cursor-pointer"
            >
              <Plus size={15} />
              <span>Add Subject to Class</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};

export default AddClassSubjectModal;
