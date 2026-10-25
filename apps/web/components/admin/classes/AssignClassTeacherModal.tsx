'use client';

import React, { useState } from 'react';
import { X, UserCheck, Check, UserMinus } from 'lucide-react';
import { ClassSubjectItem } from './types';

interface TeacherOption {
  id: string;
  name: string;
  email: string;
}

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

  if (!isOpen || !subject) return null;

  const handleSave = () => {
    onAssign(subject.id, selectedTeacherId || null);
    onClose();
  };

  const handleUnassign = () => {
    onAssign(subject.id, null);
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/40 backdrop-blur-xs animate-in fade-in duration-200">
      <div className="bg-white rounded-2xl w-full max-w-md shadow-2xl border border-[#EAE7F0] overflow-hidden">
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
                {subject.name} ({subject.code}) • {classCohortName}
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-2 text-[#777386] hover:text-[#24212D] hover:bg-[#F7F6FA] rounded-xl transition-colors"
          >
            <X size={18} />
          </button>
        </div>

        {/* Content */}
        <div className="p-6 space-y-4">
          <div>
            <label className="block text-xs font-bold text-[#24212D] mb-2 uppercase tracking-wider">
              Select Active Teacher ({teachers.length} Available)
            </label>
            <div className="max-h-60 overflow-y-auto border border-[#EAE7F0] rounded-xl divide-y divide-[#F0EDF5]">
              {teachers.length === 0 ? (
                <div className="p-4 text-center text-xs text-[#777386]">
                  No active teachers found. Register teachers in User Management first.
                </div>
              ) : (
                teachers.map((teacher) => {
                  const isSelected = selectedTeacherId === teacher.id;
                  const initials = teacher.name
                    ?.split(' ')
                    .map((n) => n[0])
                    .slice(0, 2)
                    .join('')
                    .toUpperCase() || 'TR';

                  return (
                    <div
                      key={teacher.id}
                      onClick={() => setSelectedTeacherId(teacher.id)}
                      className={`p-3 flex items-center justify-between cursor-pointer transition-colors ${
                        isSelected ? 'bg-[var(--brand-soft,#F0EBFA)]/60 font-semibold' : 'hover:bg-[#FAF9FD]'
                      }`}
                    >
                      <div className="flex items-center gap-3">
                        <div className="w-8 h-8 rounded-full bg-[var(--brand-soft,#F0EBFA)] text-[var(--brand-primary,#7655C9)] font-bold text-xs flex items-center justify-center shrink-0">
                          {initials}
                        </div>
                        <div>
                          <p className="text-xs font-bold text-[#24212D]">{teacher.name}</p>
                          <p className="text-[10px] text-[#777386]">{teacher.email}</p>
                        </div>
                      </div>

                      <div
                        className={`w-5 h-5 rounded-full border flex items-center justify-center transition-colors ${
                          isSelected
                            ? 'border-[var(--brand-primary,#7655C9)] bg-[var(--brand-primary,#7655C9)] text-white'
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
            <p className="text-[11px] text-[#777386] mt-2">
              Note: Teachers can be assigned to multiple subjects and multiple classes without conflict.
            </p>
          </div>

          {/* Action Footer */}
          <div className="flex items-center justify-between pt-3 border-t border-[#EAE7F0]">
            {subject.teacherId ? (
              <button
                type="button"
                onClick={handleUnassign}
                className="flex items-center gap-1.5 px-3 py-2 text-rose-600 hover:bg-rose-50 rounded-xl text-xs font-bold transition-colors"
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
                className="px-4 py-2 text-xs font-semibold text-[#777386] hover:text-[#24212D] hover:bg-[#F7F6FA] rounded-xl transition-colors"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleSave}
                disabled={!selectedTeacherId && !subject.teacherId}
                className="px-5 py-2.5 bg-[var(--brand-primary,#7655C9)] hover:bg-[var(--brand-strong,#6543B5)] disabled:opacity-50 text-white rounded-xl text-xs font-bold transition-all shadow-xs"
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
