'use client';

import React, { useState, useMemo } from 'react';
import { X, UserCheck, Check, UserMinus, AlertTriangle, CheckCircle2, ShieldAlert } from 'lucide-react';
import { ClassSubjectItem } from './types';
import { TeacherOption, getEligibleTeachers } from './teacher-suitability';

interface AssignClassTeacherModalProps {
  isOpen: boolean;
  subject: ClassSubjectItem | null;
  classCohortName: string;
  teachers: TeacherOption[];
  onClose: () => void;
  onAssign: (subjectId: string, teacherId: string | null) => void;
}

export const AssignClassTeacherModal: React.FC<AssignClassTeacherModalProps> = ({
  isOpen,
  subject,
  classCohortName,
  teachers = [],
  onClose,
  onAssign,
}) => {
  const [selectedTeacherId, setSelectedTeacherId] = useState<string>(subject?.teacherId || '');

  // Sync state when opened
  React.useEffect(() => {
    setSelectedTeacherId(subject?.teacherId || '');
  }, [subject]);

  // Segregate teachers into eligible (qualified) and ineligible (mismatch)
  const { eligibleTeachers, ineligibleTeachers } = useMemo(() => {
    if (!subject) return { eligibleTeachers: [], ineligibleTeachers: [] };
    const { eligible, ineligible } = getEligibleTeachers(teachers, subject.name, subject.id);
    return { eligibleTeachers: eligible, ineligibleTeachers: ineligible };
  }, [teachers, subject]);

  if (!isOpen || !subject) return null;

  const handleSelectTeacher = (teacherId: string) => {
    setSelectedTeacherId(teacherId);
  };

  const handleSave = () => {
    onAssign(subject.id, selectedTeacherId || null);
    onClose();
  };

  const handleUnassign = () => {
    onAssign(subject.id, null);
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/40 backdrop-blur-xs animate-in fade-in duration-200 overflow-y-auto">
      <div className="bg-white rounded-2xl w-full max-w-lg shadow-2xl border border-[#EAE7F0] overflow-hidden my-6">
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-[#EAE7F0]">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-[var(--brand-soft,#F0EBFA)] text-[var(--brand-primary,#7655C9)] flex items-center justify-center font-bold">
              <UserCheck size={18} />
            </div>
            <div>
              <h3 className="text-base font-bold text-[#24212D]">
                Allocate Subject Teacher
              </h3>
              <p className="text-xs text-[#777386]">
                {subject.name} ({subject.code}) • <strong className="text-[#24212D]">{classCohortName}</strong>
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

        {/* Content */}
        <div className="p-6 space-y-4">
          <div>
            <div className="flex items-center justify-between mb-2">
              <label className="block text-xs font-bold text-[#24212D] uppercase tracking-wider">
                Qualified Faculty ({eligibleTeachers.length} Eligible)
              </label>
              <span className="text-[10px] text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded-full font-semibold">
                Specialization Protection Active
              </span>
            </div>

            {/* List of Eligible Teachers */}
            <div className="max-h-60 overflow-y-auto border border-[#EAE7F0] rounded-xl divide-y divide-[#F0EDF5]">
              {eligibleTeachers.length === 0 ? (
                <div className="p-4 text-center text-xs text-[#777386] bg-[#FAF9FD]">
                  <p className="font-semibold text-[#24212D]">No qualified teachers registered for this subject.</p>
                  <p className="mt-1 text-[11px] text-[#777386]">
                    To assign a teacher, register or edit a faculty member in User Management with specialization in{' '}
                    <strong>{subject.name}</strong>.
                  </p>
                </div>
              ) : (
                eligibleTeachers.map((t) => {
                  const isSelected = selectedTeacherId === t.id;
                  const isCurrent = subject.teacherId === t.id;

                  return (
                    <div
                      key={t.id}
                      onClick={() => handleSelectTeacher(t.id)}
                      className={`flex items-center justify-between p-3.5 transition-all cursor-pointer ${
                        isSelected
                          ? 'bg-[var(--brand-soft,#F0EBFA)]/60 border-l-4 border-[var(--brand-primary,#7655C9)]'
                          : 'hover:bg-[#FAF9FD]'
                      }`}
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <div
                          className={`w-4 h-4 rounded-full border flex items-center justify-center shrink-0 ${
                            isSelected
                              ? 'border-[var(--brand-primary,#7655C9)] bg-[var(--brand-primary,#7655C9)] text-white'
                              : 'border-[#D1CADF] bg-white'
                          }`}
                        >
                          {isSelected && <Check size={11} strokeWidth={3} />}
                        </div>
                        <div className="min-w-0">
                          <div className="flex items-center gap-1.5 flex-wrap">
                            <span className="text-xs font-bold text-[#24212D]">{t.name}</span>
                            {isCurrent && (
                              <span className="text-[10px] px-1.5 py-0.2 rounded bg-gray-100 text-gray-700 font-semibold">
                                Current
                              </span>
                            )}
                            <span className={`text-[10px] px-2 py-0.5 rounded-md font-semibold border ${t.suitability.badgeColor}`}>
                              {t.suitability.badgeText}
                            </span>
                          </div>
                          <p className="text-[11px] text-[#777386] truncate mt-0.5">{t.email}</p>
                        </div>
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          </div>

          {/* Ineligible Teachers (Informational & Segregated) */}
          {ineligibleTeachers.length > 0 && (
            <div className="pt-2">
              <div className="flex items-center gap-1.5 mb-1.5 text-xs font-bold text-[#777386] uppercase tracking-wider">
                <ShieldAlert size={14} className="text-amber-500" />
                <span>Ineligible Faculty ({ineligibleTeachers.length} Excluded by Discipline Rule)</span>
              </div>
              <div className="bg-[#FAF9FD] border border-[#EAE7F0] rounded-xl divide-y divide-[#EAE7F0] max-h-36 overflow-y-auto">
                {ineligibleTeachers.map((t) => (
                  <div key={t.id} className="p-2.5 flex items-center justify-between opacity-70">
                    <div>
                      <span className="text-xs font-semibold text-[#24212D]">{t.name}</span>
                      <p className="text-[10px] text-rose-600 font-medium">{t.suitability.reason}</p>
                    </div>
                    <span className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-rose-50 text-rose-700 border border-rose-200 shrink-0">
                      Discipline Mismatch
                    </span>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Action Footer */}
          <div className="flex items-center justify-between pt-3 border-t border-[#EAE7F0]">
            {subject.teacherId ? (
              <button
                type="button"
                onClick={handleUnassign}
                className="flex items-center gap-1.5 px-3 py-2 text-rose-600 hover:bg-rose-50 rounded-xl text-xs font-bold transition-colors cursor-pointer"
              >
                <UserMinus size={14} />
                <span>Unassign Current Teacher</span>
              </button>
            ) : (
              <div />
            )}

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={onClose}
                className="px-4 py-2 text-xs font-semibold text-[#777386] hover:text-[#24212D] hover:bg-[#F7F6FA] rounded-xl transition-colors cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleSave}
                disabled={!selectedTeacherId || (selectedTeacherId === subject.teacherId)}
                className="px-5 py-2.5 bg-[var(--brand-primary,#7655C9)] hover:bg-[var(--brand-strong,#6543B5)] disabled:opacity-50 text-white rounded-xl text-xs font-bold transition-all shadow-xs cursor-pointer"
              >
                Save Allocation
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export default AssignClassTeacherModal;
