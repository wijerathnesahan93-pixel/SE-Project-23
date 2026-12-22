'use client';

import React, { useState, useEffect, useMemo } from 'react';
import { X, Search, Link2, AlertCircle } from 'lucide-react';
import { CandidateUser } from './types';

interface LinkParentModalProps {
  isOpen: boolean;
  onClose: () => void;
  candidateParents: CandidateUser[];
  candidateStudents: CandidateUser[];
  academicGroups?: string[];
  onSubmitLink: (data: {
    parentId: string;
    parentName?: string;
    parentEmail?: string;
    parentPhone?: string;
    studentIds: string[];
    academicGroup?: string;
    isVerified: boolean;
  }) => Promise<void>;
}

export const LinkParentModal: React.FC<LinkParentModalProps> = ({
  isOpen,
  onClose,
  candidateParents,
  candidateStudents,
  academicGroups = [],
  onSubmitLink,
}) => {
  const [selectedParentId, setSelectedParentId] = useState<string>('');
  const [manualParentName, setManualParentName] = useState<string>('');
  const [manualParentEmail, setManualParentEmail] = useState<string>('');
  const [parentPhone, setParentPhone] = useState<string>('');

  const [selectedStudentIds, setSelectedStudentIds] = useState<string[]>([]);
  const [studentFilterQuery, setStudentFilterQuery] = useState<string>('');
  const [academicGroup, setAcademicGroup] = useState<string>(academicGroups[0] || '');
  const [isVerified, setIsVerified] = useState<boolean>(true);
  const [isSubmitting, setIsSubmitting] = useState<boolean>(false);
  const [errorText, setErrorText] = useState<string>('');

  useEffect(() => {
    if (academicGroups.length > 0 && (!academicGroup || !academicGroups.includes(academicGroup))) {
      setAcademicGroup(academicGroups[0]);
    }
  }, [academicGroups, academicGroup]);

  // Filter candidate students
  const filteredStudents = useMemo(() => {
    if (!studentFilterQuery.trim()) return candidateStudents;
    const q = studentFilterQuery.toLowerCase().trim();
    return candidateStudents.filter((s) => {
      const fullName = `${s.firstName} ${s.lastName}`.toLowerCase();
      const email = (s.email || '').toLowerCase();
      const code = (s.userCode || '').toLowerCase();
      const grp = (s.academicGroup || '').toLowerCase();
      return fullName.includes(q) || email.includes(q) || code.includes(q) || grp.includes(q);
    });
  }, [candidateStudents, studentFilterQuery]);

  if (!isOpen) return null;

  const handleStudentToggle = (student: CandidateUser) => {
    setSelectedStudentIds((prev) => {
      const exists = prev.includes(student.id);
      const next = exists ? prev.filter((id) => id !== student.id) : [...prev, student.id];
      // Auto-set academic group if selecting student with defined class
      if (!exists && student.academicGroup && academicGroups.includes(student.academicGroup)) {
        setAcademicGroup(student.academicGroup);
      }
      return next;
    });
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorText('');

    const parentIdToUse = selectedParentId || (manualParentName.trim() ? `parent_manual_${Date.now()}` : '');
    if (!parentIdToUse) {
      setErrorText('Please select an existing parent or enter a parent name.');
      return;
    }

    if (selectedStudentIds.length === 0) {
      setErrorText('Please select at least one registered student to link.');
      return;
    }

    try {
      setIsSubmitting(true);
      await onSubmitLink({
        parentId: parentIdToUse,
        parentName: manualParentName.trim() || undefined,
        parentEmail: manualParentEmail.trim() || undefined,
        parentPhone: parentPhone.trim() || '+94 77 123 4567',
        studentIds: selectedStudentIds,
        academicGroup: academicGroup || academicGroups[0] || 'General',
        isVerified,
      });

      onClose();
    } catch (err: unknown) {
      setErrorText(err instanceof Error ? err.message : 'Failed to create parent-student relationship link.');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/40 backdrop-blur-xs transition-opacity animate-fade-in">
      <div className="relative w-full max-w-lg bg-white rounded-2xl shadow-xl border border-[#EAE7F0] overflow-hidden flex flex-col max-h-[92vh]">
        {/* Modal Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-[#EAE7F0] bg-white">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-xl bg-[var(--brand-soft,#F0EBFA)] text-[var(--brand-primary,#7655C9)] flex items-center justify-center">
              <Link2 size={18} />
            </div>
            <div>
              <h3 className="text-base font-bold text-[#24212D]">
                Link Parent to Student
              </h3>
              <p className="text-xs text-[#777386]">
                Map registered students to parent portal accounts
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 rounded-lg text-[#777386] hover:bg-[#F7F6FA] hover:text-[#24212D] transition-colors"
            aria-label="Close"
          >
            <X size={18} />
          </button>
        </div>

        {/* Modal Body */}
        <form onSubmit={handleSubmit} className="p-6 space-y-4 text-xs text-[#24212D] overflow-y-auto">
          {errorText && (
            <div className="p-3 bg-[#FEF2F2] border border-[#FCA5A5] rounded-xl text-xs text-[#DC2626] flex items-center gap-2">
              <AlertCircle size={15} />
              <span>{errorText}</span>
            </div>
          )}

          {/* 1. Parent Account */}
          <div className="space-y-2">
            <label className="font-bold text-[#24212D] block">
              1. Parent Account <span className="text-[#DC2626]">*</span>
            </label>

            {candidateParents.length > 0 && (
              <select
                value={selectedParentId}
                onChange={(e) => {
                  setSelectedParentId(e.target.value);
                  if (e.target.value) {
                    setManualParentName('');
                    setManualParentEmail('');
                  }
                }}
                className="w-full bg-[#F7F6FA] border border-[#EAE7F0] focus:border-[var(--brand-primary,#7655C9)] focus:bg-white rounded-xl px-3.5 py-2.5 outline-none font-medium text-xs text-[#24212D]"
              >
                <option value="">-- Choose Existing Registered Parent --</option>
                {candidateParents.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.userCode ? `[${p.userCode}] ` : ''}{p.firstName} {p.lastName} ({p.email})
                  </option>
                ))}
              </select>
            )}

            {/* Quick new parent details */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 pt-1">
              <div>
                <input
                  type="text"
                  placeholder="Parent Full Name (e.g. Sunil Perera)"
                  value={manualParentName}
                  onChange={(e) => {
                    setManualParentName(e.target.value);
                    if (e.target.value) setSelectedParentId('');
                  }}
                  className="w-full bg-[#F7F6FA] border border-[#EAE7F0] focus:border-[var(--brand-primary,#7655C9)] focus:bg-white rounded-xl px-3.5 py-2 outline-none font-medium"
                />
              </div>
              <div>
                <input
                  type="email"
                  placeholder="Parent Email (e.g. sunil.p@gmail.com)"
                  value={manualParentEmail}
                  onChange={(e) => {
                    setManualParentEmail(e.target.value);
                    if (e.target.value) setSelectedParentId('');
                  }}
                  className="w-full bg-[#F7F6FA] border border-[#EAE7F0] focus:border-[var(--brand-primary,#7655C9)] focus:bg-white rounded-xl px-3.5 py-2 outline-none font-medium"
                />
              </div>
            </div>

            <div>
              <input
                type="text"
                placeholder="Parent Phone Number (e.g. +94 77 123 4567)"
                value={parentPhone}
                onChange={(e) => setParentPhone(e.target.value)}
                className="w-full bg-[#F7F6FA] border border-[#EAE7F0] focus:border-[var(--brand-primary,#7655C9)] focus:bg-white rounded-xl px-3.5 py-2 outline-none font-medium"
              />
            </div>
          </div>

          {/* 2. Registered Students Selection (With Search Filter) */}
          <div className="space-y-1.5">
            <div className="flex items-center justify-between">
              <label className="font-bold text-[#24212D]">
                2. Student(s) to Link <span className="text-[#DC2626]">*</span>
              </label>
              {selectedStudentIds.length > 0 && (
                <span className="text-[11px] font-semibold text-[var(--brand-primary,#7655C9)]">
                  {selectedStudentIds.length} student{selectedStudentIds.length > 1 ? 's' : ''} selected
                </span>
              )}
            </div>

            {/* Search Filter for Student List */}
            <div className="relative">
              <Search size={14} className="absolute left-3 top-2.5 text-[#777386]" />
              <input
                type="text"
                value={studentFilterQuery}
                onChange={(e) => setStudentFilterQuery(e.target.value)}
                placeholder="Search registered student by name, ID code, email, or class..."
                className="w-full pl-9 pr-3 py-2 bg-[#F7F6FA] border border-[#EAE7F0] focus:border-[var(--brand-primary,#7655C9)] focus:bg-white rounded-xl text-xs outline-none font-medium"
              />
            </div>

            {/* List of Registered Students */}
            <div className="max-h-44 overflow-y-auto border border-[#EAE7F0] rounded-xl p-2 space-y-1 bg-[#FBFBFE]">
              {filteredStudents.length > 0 ? (
                filteredStudents.map((s) => {
                  const isChecked = selectedStudentIds.includes(s.id);
                  return (
                    <label
                      key={s.id}
                      className={`flex items-center justify-between p-2 rounded-lg cursor-pointer transition-colors ${
                        isChecked ? 'bg-[var(--brand-soft,#F0EBFA)] text-[var(--brand-primary,#7655C9)] ring-1 ring-[#7655C9]/20' : 'hover:bg-white'
                      }`}
                    >
                      <div className="flex items-center gap-2.5">
                        <input
                          type="checkbox"
                          checked={isChecked}
                          onChange={() => handleStudentToggle(s)}
                          className="accent-[#7655C9] rounded"
                        />
                        {s.userCode && (
                          <span className="font-mono text-[10px] font-bold text-[#7655C9] bg-white px-1.5 py-0.5 rounded border border-[#EAE7F0]">
                            {s.userCode}
                          </span>
                        )}
                        <span className="font-semibold text-xs text-[#24212D]">
                          {s.firstName} {s.lastName}
                        </span>
                        <span className="text-[10px] text-[#777386]">
                          ({s.email})
                        </span>
                      </div>
                      <span className="text-[10px] font-bold bg-white px-2 py-0.5 rounded border border-[#EAE7F0] text-[#777386] shrink-0">
                        {s.academicGroup || 'Unassigned'}
                      </span>
                    </label>
                  );
                })
              ) : (
                <p className="text-[11px] text-[#777386] italic text-center py-3">
                  {studentFilterQuery ? `No registered students matching "${studentFilterQuery}"` : 'No registered students found in system.'}
                </p>
              )}
            </div>
          </div>

          {/* 3. Academic Group (Admin Created Classes Only) */}
          <div className="space-y-1.5">
            <label className="font-bold text-[#24212D] block">
              3. Student Academic Group
            </label>
            <select
              value={academicGroup}
              onChange={(e) => setAcademicGroup(e.target.value)}
              className="w-full bg-[#F7F6FA] border border-[#EAE7F0] focus:border-[var(--brand-primary,#7655C9)] focus:bg-white rounded-xl px-3.5 py-2.5 outline-none font-medium text-xs text-[#24212D]"
            >
              {academicGroups.length === 0 ? (
                <option value="">No classes created yet</option>
              ) : (
                academicGroups.map((grp) => (
                  <option key={grp} value={grp}>
                    {grp}
                  </option>
                ))
              )}
            </select>
          </div>

          {/* 4. Verification Checkbox */}
          <div className="pt-1">
            <label className="flex items-center gap-2 cursor-pointer select-none">
              <input
                type="checkbox"
                checked={isVerified}
                onChange={(e) => setIsVerified(e.target.checked)}
                className="w-4 h-4 accent-[#7655C9] rounded"
              />
              <span className="text-xs font-semibold text-[#24212D]">
                Mark as Verified Link (immediate Parent Portal access)
              </span>
            </label>
          </div>

          {/* Footer Actions */}
          <div className="pt-4 flex items-center justify-end gap-2.5 border-t border-[#EAE7F0]">
            <button
              type="button"
              onClick={onClose}
              disabled={isSubmitting}
              className="px-4 py-2 rounded-xl border border-[#EAE7F0] bg-white text-xs font-semibold text-[#777386] hover:bg-[#F7F6FA]"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={isSubmitting}
              className="px-5 py-2 rounded-xl bg-[var(--brand-primary,#7655C9)] hover:bg-[var(--brand-strong,#6543B5)] text-xs font-semibold text-white shadow-sm disabled:opacity-50"
            >
              {isSubmitting ? 'Linking...' : 'Link Parent to Student'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
