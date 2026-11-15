'use client';

import React, { useState, useMemo } from 'react';
import { X, UserCheck, Check, UserMinus, AlertTriangle, CheckCircle2, ShieldAlert } from 'lucide-react';
import { ClassSubjectItem } from './types';
import { TeacherOption, checkSuitability } from './teacher-suitability';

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
  const [errorWarning, setErrorWarning] = useState<string>('');

  // Sync state when opened
  React.useEffect(() => {
    setSelectedTeacherId(subject?.teacherId || '');
    setErrorWarning('');
  }, [subject]);

  const teacherSuitabilityMap = useMemo(() => {
    const map: Record<string, ReturnType<typeof checkSuitability>> = {};
    if (!subject) return map;
    for (const t of teachers) {
      map[t.id] = checkSuitability(t, subject.name, subject.id);
    }
    return map;
  }, [teachers, subject]);

  if (!isOpen || !subject) return null;

  const selectedSuitability = selectedTeacherId ? teacherSuitabilityMap[selectedTeacherId] : null;

  const handleSelectTeacher = (teacher: TeacherOption) => {
    const suit = teacherSuitabilityMap[teacher.id];
    if (suit && !suit.isSuitable) {
      setErrorWarning(suit.reason || 'This teacher is not qualified to teach this subject.');
    } else {
      setErrorWarning('');
    }
    setSelectedTeacherId(teacher.id);
  };

  const handleSave = () => {
    if (selectedSuitability && !selectedSuitability.isSuitable) {
      setErrorWarning(selectedSuitability.reason || 'Cannot assign unsuitable teacher.');
      return;
    }
    onAssign(subject.id, selectedTeacherId || null);
    onClose();
  };

  const handleUnassign = () => {
    onAssign(subject.id, null);
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/40 backdrop-blur-xs animate-in fade-in duration-200">
      <div className="bg-white rounded-2xl w-full max-w-lg shadow-2xl border border-[#EAE7F0] overflow-hidden">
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
          {errorWarning && (
            <div className="p-3 bg-rose-50 border border-rose-200 rounded-xl text-xs text-rose-800 font-medium flex items-start gap-2.5">
              <ShieldAlert size={16} className="text-rose-600 shrink-0 mt-0.5" />
              <div>
                <p className="font-bold">Unsuitable Teacher Allocation Blocked</p>
                <p className="mt-0.5 text-rose-700 leading-relaxed">{errorWarning}</p>
              </div>
            </div>
          )}

          <div>
            <div className="flex items-center justify-between mb-2">
              <label className="block text-xs font-bold text-[#24212D] uppercase tracking-wider">
                Select Qualified Faculty ({teachers.length} Active)
              </label>
              <span className="text-[10px] text-[#777386]">Specialization matching enforced</span>
            </div>

            <div className="max-h-64 overflow-y-auto border border-[#EAE7F0] rounded-xl divide-y divide-[#F0EDF5]">
              {teachers.length === 0 ? (
                <div className="p-4 text-center text-xs text-[#777386]">
                  No active teachers found. Register teachers in User Management first.
                </div>
              ) : (
                teachers.map((teacher) => {
                  const isSelected = selectedTeacherId === teacher.id;
                  const suitability = teacherSuitabilityMap[teacher.id];
                  const initials = teacher.name
                    ?.split(' ')
                    .map((n) => n[0])
                    .slice(0, 2)
                    .join('')
                    .toUpperCase() || 'TR';

                  return (
                    <div
                      key={teacher.id}
                      onClick={() => handleSelectTeacher(teacher)}
                      className={`p-3.5 flex items-center justify-between cursor-pointer transition-colors ${
                        isSelected
                          ? suitability?.isSuitable
                            ? 'bg-[var(--brand-soft,#F0EBFA)]/60 border-l-4 border-l-[var(--brand-primary,#7655C9)]'
                            : 'bg-rose-50/70 border-l-4 border-l-rose-500'
                          : 'hover:bg-[#FAF9FD]'
                      }`}
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <div
                          className={`w-9 h-9 rounded-full font-bold text-xs flex items-center justify-center shrink-0 ${
                            suitability?.isSuitable
                              ? 'bg-[var(--brand-soft,#F0EBFA)] text-[var(--brand-primary,#7655C9)]'
                              : 'bg-rose-100 text-rose-700'
                          }`}
                        >
                          {initials}
                        </div>
                        <div className="min-w-0">
                          <p className="text-xs font-bold text-[#24212D] truncate">{teacher.name}</p>
                          <div className="flex items-center gap-2 mt-0.5">
                            <span className="text-[10px] text-[#777386] truncate">{teacher.email}</span>
                            <span
                              className={`text-[9px] font-bold px-1.5 py-0.5 rounded border shrink-0 ${
                                suitability?.badgeColor || 'bg-gray-50 text-gray-700 border-gray-200'
                              }`}
                            >
                              {suitability?.badgeText || 'General'}
                            </span>
                          </div>
                        </div>
                      </div>

                      <div
                        className={`w-5 h-5 rounded-full border flex items-center justify-center shrink-0 transition-colors ${
                          isSelected
                            ? suitability?.isSuitable
                              ? 'border-[var(--brand-primary,#7655C9)] bg-[var(--brand-primary,#7655C9)] text-white'
                              : 'border-rose-600 bg-rose-600 text-white'
                            : 'border-[#D1CADF] bg-white'
                        }`}
                      >
                        {isSelected && <Check size={12} strokeWidth={3} />}
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          </div>

          {/* Action Footer */}
          <div className="flex items-center justify-between pt-3 border-t border-[#EAE7F0]">
            {subject.teacherId ? (
              <button
                type="button"
                onClick={handleUnassign}
                className="flex items-center gap-1.5 px-3 py-2 text-rose-600 hover:bg-rose-50 rounded-xl text-xs font-bold transition-colors cursor-pointer"
              >
                <UserMinus size={14} />
                <span>Unassign Teacher</span>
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
                disabled={Boolean(selectedSuitability && !selectedSuitability.isSuitable)}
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
