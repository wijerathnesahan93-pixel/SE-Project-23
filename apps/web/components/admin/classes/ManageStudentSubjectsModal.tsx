'use client';

import React, { useState, useEffect } from 'react';
import { X, BookOpen, CheckCircle2, Info } from 'lucide-react';
import { ClassSubjectItem, EnrolledStudent } from './types';

type BulkSubjectAction = 'UNCHANGED' | 'ADD' | 'REMOVE';

interface ManageStudentSubjectsModalProps {
  isOpen: boolean;
  targetStudents: EnrolledStudent[];
  classCohortName: string;
  classSubjects: ClassSubjectItem[];
  onClose: () => void;
  onSaveSingle: (studentId: string, exactSubjectIds: string[]) => Promise<void>;
  onSaveBulk: (payload: {
    studentIds: string[];
    addSubjectIds: string[];
    removeSubjectIds: string[];
  }) => Promise<void>;
}

export const ManageStudentSubjectsModal: React.FC<ManageStudentSubjectsModalProps> = ({
  isOpen,
  targetStudents,
  classCohortName,
  classSubjects,
  onClose,
  onSaveSingle,
  onSaveBulk,
}) => {
  const isBulk = targetStudents.length > 1;
  const singleStudent = targetStudents[0] || null;

  const [singleCheckedIds, setSingleCheckedIds] = useState<string[]>([]);
  const [bulkActions, setBulkActions] = useState<Record<string, BulkSubjectAction>>({});
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!isOpen) return;
    setError('');
    if (!isBulk && singleStudent) {
      const validIds = new Set(classSubjects.map((s) => s.id));
      setSingleCheckedIds((singleStudent.enrolledSubjectIds || []).filter((id) => validIds.has(id)));
    } else {
      const init: Record<string, BulkSubjectAction> = {};
      classSubjects.forEach((s) => {
        init[s.id] = 'UNCHANGED';
      });
      setBulkActions(init);
    }
  }, [isOpen, isBulk, singleStudent, classSubjects]);

  if (!isOpen || targetStudents.length === 0) return null;

  const toggleSingleSubject = (subjectId: string) => {
    setSingleCheckedIds((prev) =>
      prev.includes(subjectId) ? prev.filter((id) => id !== subjectId) : [...prev, subjectId]
    );
  };

  const setBulkSubjectAction = (subjectId: string, action: BulkSubjectAction) => {
    setBulkActions((prev) => ({ ...prev, [subjectId]: action }));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setError('');
    try {
      if (!isBulk && singleStudent) {
        await onSaveSingle(singleStudent.id, singleCheckedIds);
      } else {
        const addSubjectIds = Object.entries(bulkActions)
          .filter(([, action]) => action === 'ADD')
          .map(([id]) => id);
        const removeSubjectIds = Object.entries(bulkActions)
          .filter(([, action]) => action === 'REMOVE')
          .map(([id]) => id);
        if (addSubjectIds.length === 0 && removeSubjectIds.length === 0) {
          setError('Choose at least one subject to include or withdraw for the selected students.');
          setSaving(false);
          return;
        }
        await onSaveBulk({
          studentIds: targetStudents.map((s) => s.id),
          addSubjectIds,
          removeSubjectIds,
        });
      }
      onClose();
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Failed to update subject selections.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/40 backdrop-blur-xs animate-in fade-in duration-200">
      <div className="bg-white rounded-2xl w-full max-w-lg shadow-2xl border border-[#EAE7F0] overflow-hidden flex flex-col max-h-[88vh]">
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-[#EAE7F0]">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-9 h-9 rounded-xl bg-[var(--brand-soft,#F0EBFA)] text-[var(--brand-primary,#7655C9)] flex items-center justify-center font-bold shrink-0">
              <BookOpen size={18} />
            </div>
            <div className="min-w-0">
              <h3 className="text-sm font-bold text-[#24212D] truncate">
                {isBulk
                  ? `Update Subjects for ${targetStudents.length} Students`
                  : `Manage Subjects — ${singleStudent?.firstName} ${singleStudent?.lastName}`}
              </h3>
              <p className="text-xs text-[#777386] truncate">
                Class Cohort: <strong className="text-[#24212D]">{classCohortName}</strong>
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 text-[#777386] hover:text-[#24212D] hover:bg-[#F7F6FA] rounded-lg cursor-pointer"
          >
            <X size={18} />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="flex flex-col flex-1 overflow-hidden">
          <div className="p-6 space-y-4 overflow-y-auto flex-1">
            <div className="p-3 rounded-xl bg-[#FAF9FD] border border-[#EAE7F0] text-[11px] text-[#6D677E] flex items-start gap-2">
              <Info size={14} className="text-[var(--brand-primary,#7655C9)] shrink-0 mt-0.5" />
              <span>
                {isBulk
                  ? 'Select which class subjects to add or withdraw across the selected students (for example: Enrol in IT and Withdraw from Chemistry). Subjects left on "No Change" stay as-is for each student.'
                  : 'Choose which subjects taught in this class cohort this student follows.'}
              </span>
            </div>

            {error && (
              <div className="p-2.5 rounded-xl bg-rose-50 border border-rose-200 text-xs text-rose-700 font-medium">
                {error}
              </div>
            )}

            {classSubjects.length === 0 ? (
              <div className="p-6 text-center bg-[#FAF9FD] rounded-xl border border-dashed border-[#EAE7F0] text-xs text-[#777386]">
                No subjects have been added to {classCohortName} yet. Use &ldquo;Add Subject to Class&rdquo; first.
              </div>
            ) : !isBulk ? (
              <div className="border border-[#EAE7F0] rounded-xl divide-y divide-[#F0EDF5] overflow-hidden">
                {classSubjects.map((sbj) => {
                  const checked = singleCheckedIds.includes(sbj.id);
                  return (
                    <label
                      key={sbj.id}
                      className={`flex items-center justify-between px-3.5 py-3 cursor-pointer transition-colors ${
                        checked ? 'bg-[var(--brand-soft,#F0EBFA)]/45' : 'hover:bg-[#FAF9FD]'
                      }`}
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <input
                          type="checkbox"
                          checked={checked}
                          onChange={() => toggleSingleSubject(sbj.id)}
                          className="w-4 h-4 accent-[#7655C9] rounded cursor-pointer"
                        />
                        <div className="min-w-0">
                          <div className="flex items-center gap-2">
                            <span className="font-mono text-[10px] font-extrabold px-1.5 py-0.5 rounded bg-[var(--brand-soft,#F0EBFA)] text-[var(--brand-primary,#7655C9)]">
                              {sbj.code}
                            </span>
                            <span className="text-xs font-bold text-[#24212D] truncate">
                              {sbj.name}
                            </span>
                          </div>
                          <p className="text-[11px] text-[#777386] mt-0.5">
                            Teacher: {sbj.teacherName || 'Unassigned'}
                          </p>
                        </div>
                      </div>
                      {checked && (
                        <CheckCircle2
                          size={16}
                          className="text-[var(--brand-primary,#7655C9)] shrink-0"
                        />
                      )}
                    </label>
                  );
                })}
              </div>
            ) : (
              <div className="space-y-2.5">
                {classSubjects.map((sbj) => {
                  const currentAction = bulkActions[sbj.id] || 'UNCHANGED';
                  return (
                    <div
                      key={sbj.id}
                      className="p-3 rounded-xl border border-[#EAE7F0] bg-[#FAF9FD]/60 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5"
                    >
                      <div className="min-w-0">
                        <div className="flex items-center gap-1.5">
                          <span className="font-mono text-[10px] font-extrabold px-1.5 py-0.5 rounded bg-[var(--brand-soft,#F0EBFA)] text-[var(--brand-primary,#7655C9)]">
                            {sbj.code}
                          </span>
                          <span className="text-xs font-bold text-[#24212D] truncate">
                            {sbj.name}
                          </span>
                        </div>
                        <p className="text-[11px] text-[#777386] mt-0.5">
                          Teacher: {sbj.teacherName || 'Unassigned'}
                        </p>
                      </div>

                      <div className="inline-flex rounded-lg border border-[#EAE7F0] bg-white p-0.5 shrink-0">
                        <button
                          type="button"
                          onClick={() => setBulkSubjectAction(sbj.id, 'UNCHANGED')}
                          className={`px-2 py-1 text-[10px] font-bold rounded-md cursor-pointer ${
                            currentAction === 'UNCHANGED'
                              ? 'bg-[#EAE7F0] text-[#24212D]'
                              : 'text-[#777386] hover:text-[#24212D]'
                          }`}
                        >
                          No Change
                        </button>
                        <button
                          type="button"
                          onClick={() => setBulkSubjectAction(sbj.id, 'ADD')}
                          className={`px-2 py-1 text-[10px] font-bold rounded-md cursor-pointer ${
                            currentAction === 'ADD'
                              ? 'bg-emerald-600 text-white'
                              : 'text-emerald-700 hover:bg-emerald-50'
                          }`}
                        >
                          Include
                        </button>
                        <button
                          type="button"
                          onClick={() => setBulkSubjectAction(sbj.id, 'REMOVE')}
                          className={`px-2 py-1 text-[10px] font-bold rounded-md cursor-pointer ${
                            currentAction === 'REMOVE'
                              ? 'bg-rose-600 text-white'
                              : 'text-rose-700 hover:bg-rose-50'
                          }`}
                        >
                          Withdraw
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          <div className="px-6 py-4 border-t border-[#EAE7F0] bg-[#FAF9FD] flex items-center justify-end gap-2.5">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 text-xs font-semibold text-[#777386] hover:text-[#24212D] rounded-xl cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving || classSubjects.length === 0}
              className="px-5 py-2 bg-[var(--brand-primary,#7655C9)] hover:bg-[var(--brand-strong,#6543B5)] disabled:opacity-50 text-white text-xs font-bold rounded-xl shadow-2xs cursor-pointer"
            >
              {saving ? 'Saving...' : isBulk ? `Apply to ${targetStudents.length} Students` : 'Save Subject Selection'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};

export default ManageStudentSubjectsModal;
