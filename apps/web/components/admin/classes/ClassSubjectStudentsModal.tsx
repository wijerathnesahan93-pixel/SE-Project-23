'use client';

import React, { useState, useEffect, useMemo } from 'react';
import { X, Users, Search, CheckCircle2, Info } from 'lucide-react';
import { ClassSubjectItem, EnrolledStudent } from './types';

interface ClassSubjectStudentsModalProps {
  isOpen: boolean;
  subject: ClassSubjectItem | null;
  classCohortName: string;
  students: EnrolledStudent[];
  onClose: () => void;
  onSave: (subjectId: string, studentIds: string[]) => Promise<void>;
}

export const ClassSubjectStudentsModal: React.FC<ClassSubjectStudentsModalProps> = ({
  isOpen,
  subject,
  classCohortName,
  students,
  onClose,
  onSave,
}) => {
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [search, setSearch] = useState('');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (isOpen && subject) {
      const currentEnrolled = students
        .filter((s) => (s.enrolledSubjectIds || []).includes(subject.id))
        .map((s) => s.id);
      setSelectedIds(currentEnrolled);
      setSearch('');
      setError('');
    }
  }, [isOpen, subject, students]);

  const filteredStudents = useMemo(() => {
    const q = search.toLowerCase().trim();
    if (!q) return students;
    return students.filter(
      (s) =>
        `${s.firstName} ${s.lastName}`.toLowerCase().includes(q) ||
        s.userCode.toLowerCase().includes(q) ||
        s.email.toLowerCase().includes(q)
    );
  }, [students, search]);

  if (!isOpen || !subject) return null;

  const toggleStudent = (id: string) => {
    setSelectedIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  };

  const handleSave = async () => {
    setSaving(true);
    setError('');
    try {
      await onSave(subject.id, selectedIds);
      onClose();
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Failed to update class subject students.');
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
              <Users size={18} />
            </div>
            <div className="min-w-0">
              <h3 className="text-sm font-bold text-[#24212D] truncate">
                Students Taking {subject.name} ({subject.code})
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

        {/* Helper Banner */}
        <div className="px-6 pt-4 space-y-3">
          <div className="p-3 rounded-xl bg-[#FAF9FD] border border-[#EAE7F0] text-[11px] text-[#6D677E] flex items-start gap-2">
            <Info size={14} className="text-[var(--brand-primary,#7655C9)] shrink-0 mt-0.5" />
            <span>
              Select which students in <strong>{classCohortName}</strong> study{' '}
              <strong>{subject.name}</strong> (ideal for optional subjects such as IT vs Chemistry).
              Unchecked students are withdrawn safely while preserving past marks.
            </span>
          </div>

          {error && (
            <div className="p-2.5 rounded-xl bg-rose-50 border border-rose-200 text-xs text-rose-700 font-medium">
              {error}
            </div>
          )}

          {/* Search & Quick Actions */}
          <div className="flex items-center gap-2">
            <div className="flex-1 flex items-center gap-2 px-3 py-2 bg-[#F7F6FA] border border-[#EAE7F0] rounded-xl focus-within:bg-white focus-within:border-[var(--brand-primary,#7655C9)]">
              <Search size={14} className="text-[#777386]" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search students in class..."
                className="w-full bg-transparent outline-none text-xs text-[#24212D] placeholder-[#777386]"
              />
            </div>
            <button
              type="button"
              onClick={() => setSelectedIds(students.map((s) => s.id))}
              className="px-2.5 py-2 text-[11px] font-bold text-[var(--brand-primary,#7655C9)] bg-[var(--brand-soft,#F0EBFA)] hover:bg-[#E7DFF8] rounded-xl cursor-pointer shrink-0"
            >
              All ({students.length})
            </button>
            <button
              type="button"
              onClick={() => setSelectedIds([])}
              className="px-2.5 py-2 text-[11px] font-bold text-[#777386] bg-[#F7F6FA] hover:bg-[#EAE7F0] rounded-xl cursor-pointer shrink-0"
            >
              Clear
            </button>
          </div>
        </div>

        {/* Checklist */}
        <div className="p-6 pt-3 overflow-y-auto flex-1">
          {students.length === 0 ? (
            <div className="p-6 text-center bg-[#FAF9FD] rounded-xl border border-dashed border-[#EAE7F0] text-xs text-[#777386]">
              No students are enrolled in {classCohortName} yet. Add students to the class first.
            </div>
          ) : filteredStudents.length === 0 ? (
            <div className="p-6 text-center text-xs text-[#777386]">
              No students match your search.
            </div>
          ) : (
            <div className="border border-[#EAE7F0] rounded-xl divide-y divide-[#F0EDF5] overflow-hidden">
              {filteredStudents.map((student) => {
                const checked = selectedIds.includes(student.id);
                return (
                  <label
                    key={student.id}
                    className={`flex items-center justify-between px-3.5 py-2.5 cursor-pointer transition-colors ${
                      checked ? 'bg-[var(--brand-soft,#F0EBFA)]/45' : 'hover:bg-[#FAF9FD]'
                    }`}
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <input
                        type="checkbox"
                        checked={checked}
                        onChange={() => toggleStudent(student.id)}
                        className="w-4 h-4 accent-[#7655C9] rounded cursor-pointer"
                      />
                      <div className="min-w-0">
                        <p className="text-xs font-bold text-[#24212D] truncate">
                          {student.firstName} {student.lastName}
                        </p>
                        <p className="text-[11px] text-[#777386] truncate">
                          {student.userCode} · {student.email}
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
          )}
        </div>

        {/* Footer */}
        <div className="px-6 py-4 border-t border-[#EAE7F0] bg-[#FAF9FD] flex items-center justify-between gap-3">
          <span className="text-xs font-semibold text-[#777386]">
            <strong className="text-[#24212D]">{selectedIds.length}</strong> of {students.length}{' '}
            students selected
          </span>
          <div className="flex items-center gap-2.5">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 text-xs font-semibold text-[#777386] hover:text-[#24212D] rounded-xl cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={handleSave}
              disabled={saving || students.length === 0}
              className="px-5 py-2 bg-[var(--brand-primary,#7655C9)] hover:bg-[var(--brand-strong,#6543B5)] disabled:opacity-50 text-white text-xs font-bold rounded-xl shadow-2xs cursor-pointer"
            >
              {saving ? 'Saving...' : 'Save Subject Roster'}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};

export default ClassSubjectStudentsModal;
