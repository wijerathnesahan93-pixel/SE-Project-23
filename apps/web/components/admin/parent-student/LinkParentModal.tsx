'use client';

import React, { useState, useEffect } from 'react';
import { X, Plus, CheckCircle2, Search, Link2, AlertCircle } from 'lucide-react';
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
    studentNames?: string[];
    academicGroup?: string;
    isVerified: boolean;
  }) => Promise<void>;
}

export const LinkParentModal: React.FC<LinkParentModalProps> = ({
  isOpen,
  onClose,
  candidateParents,
  candidateStudents,
  academicGroups,
  onSubmitLink,
}) => {
  const [selectedParentId, setSelectedParentId] = useState<string>('');
  const [manualParentName, setManualParentName] = useState<string>('');
  const [manualParentEmail, setManualParentEmail] = useState<string>('');
  const [parentPhone, setParentPhone] = useState<string>('');
  
  const [selectedStudentIds, setSelectedStudentIds] = useState<string[]>([]);
  const [manualStudentName, setManualStudentName] = useState<string>('');
  const groupsToUse = (academicGroups && academicGroups.length > 0) ? academicGroups : [
    'Year 10-A Cambridge IGCSE',
    'Year 11-A Cambridge IGCSE',
    'Year 12-A Cambridge A Level',
    'Year 13-A Cambridge A Level',
  ];
  const [academicGroup, setAcademicGroup] = useState<string>(groupsToUse[0] || 'Year 10-A Cambridge IGCSE');

  useEffect(() => {
    if (academicGroups && academicGroups.length > 0 && (!academicGroup || !academicGroups.includes(academicGroup))) {
      setAcademicGroup(academicGroups[0]);
    }
  }, [academicGroups]);
  const [isVerified, setIsVerified] = useState<boolean>(true);
  const [isSubmitting, setIsSubmitting] = useState<boolean>(false);
  const [errorText, setErrorText] = useState<string>('');

  if (!isOpen) return null;

  const handleStudentToggle = (studentId: string) => {
    setSelectedStudentIds((prev) =>
      prev.includes(studentId)
        ? prev.filter((id) => id !== studentId)
        : [...prev, studentId]
    );
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorText('');

    const parentIdToUse = selectedParentId || (manualParentName.trim() ? `parent_manual_${Date.now()}` : '');
    if (!parentIdToUse) {
      setErrorText('Please select an existing parent or enter a parent name.');
      return;
    }

    const hasStudents = selectedStudentIds.length > 0 || manualStudentName.trim();
    if (!hasStudents) {
      setErrorText('Please select at least one student or specify a student name to link.');
      return;
    }

    try {
      setIsSubmitting(true);
      const studentNames: string[] = [];
      if (manualStudentName.trim()) {
        studentNames.push(manualStudentName.trim());
      }

      await onSubmitLink({
        parentId: parentIdToUse,
        parentName: manualParentName.trim() || undefined,
        parentEmail: manualParentEmail.trim() || undefined,
        parentPhone: parentPhone.trim() || '+94 77 123 4567',
        studentIds: selectedStudentIds,
        studentNames: studentNames.length > 0 ? studentNames : undefined,
        academicGroup: academicGroup || groupsToUse[0] || 'Year 10-A Cambridge IGCSE',
        isVerified,
      });

      onClose();
    } catch (err: any) {
      setErrorText(err.message || 'Failed to create parent-student relationship link.');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/40 backdrop-blur-xs transition-opacity animate-fade-in">
      <div className="relative w-full max-w-lg bg-white rounded-2xl shadow-xl border border-[#EAE7F0] overflow-hidden flex flex-col max-h-[90vh]">
        {/* Modal Header */}
        <div className="flex items-center justify-between px-6 py-5 border-b border-[#EAE7F0] bg-white">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-[var(--brand-soft,#F0EBFA)] text-[var(--brand-primary,#7655C9)] flex items-center justify-center shrink-0">
              <Link2 size={20} className="stroke-[2.2]" />
            </div>
            <div>
              <h3 className="text-base font-bold text-[#24212D]">
                Link Parent to Student
              </h3>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 rounded-lg text-[#777386] hover:bg-[#F7F6FA] hover:text-[#24212D] transition-colors"
            aria-label="Close dialog"
          >
            <X size={18} />
          </button>
        </div>

        {/* Modal Body */}
        <form onSubmit={handleSubmit} className="p-6 overflow-y-auto space-y-5 text-xs text-[#24212D]">
          {errorText && (
            <div className="p-3 bg-[#FEF2F2] border border-[#FCA5A5] rounded-xl text-xs text-[#DC2626] flex items-center gap-2">
              <AlertCircle size={16} className="shrink-0" />
              <span>{errorText}</span>
            </div>
          )}

          {/* 1. Parent Account Selection */}
          <div className="space-y-1.5">
            <label className="font-bold text-[#24212D] block">
              1. Parent Account <span className="text-[#DC2626]">*</span>
            </label>
            {candidateParents.length > 0 ? (
              <select
                value={selectedParentId}
                onChange={(e) => {
                  setSelectedParentId(e.target.value);
                  const p = candidateParents.find((x) => x.id === e.target.value);
                  if (p) {
                    setManualParentName(`${p.firstName} ${p.lastName}`);
                    setManualParentEmail(p.email);
                    if (p.phone) setParentPhone(p.phone);
                  }
                }}
                className="w-full bg-[#F7F6FA] border border-[#EAE7F0] focus:border-[var(--brand-primary,#7655C9)] focus:bg-white rounded-xl px-3.5 py-2.5 outline-none font-medium transition-all"
              >
                <option value="">-- Choose Existing Registered Parent --</option>
                {candidateParents.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.firstName} {p.lastName} ({p.email})
                  </option>
                ))}
              </select>
            ) : null}

            {/* Manual Parent Input if not chosen */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 pt-1">
              <div>
                <input
                  type="text"
                  placeholder="Parent Full Name (e.g. Sunil Perera)"
                  value={manualParentName}
                  onChange={(e) => {
                    setManualParentName(e.target.value);
                    if (selectedParentId) setSelectedParentId('');
                  }}
                  className="w-full bg-[#F7F6FA] border border-[#EAE7F0] focus:border-[var(--brand-primary,#7655C9)] focus:bg-white rounded-xl px-3.5 py-2 outline-none font-medium"
                />
              </div>
              <div>
                <input
                  type="email"
                  placeholder="Parent Email (e.g. sunil.p@gmail.com)"
                  value={manualParentEmail}
                  onChange={(e) => setManualParentEmail(e.target.value)}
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

          {/* 2. Student Selection */}
          <div className="space-y-1.5">
            <label className="font-bold text-[#24212D] block">
              2. Student(s) to Link <span className="text-[#DC2626]">*</span>
            </label>

            {candidateStudents.length > 0 && (
              <div className="max-h-36 overflow-y-auto border border-[#EAE7F0] rounded-xl p-2 space-y-1 bg-[#FBFBFE]">
                {candidateStudents.map((s) => {
                  const isChecked = selectedStudentIds.includes(s.id);
                  return (
                    <label
                      key={s.id}
                      className={`flex items-center justify-between p-2 rounded-lg cursor-pointer transition-colors ${
                        isChecked ? 'bg-[var(--brand-soft,#F0EBFA)] text-[var(--brand-primary,#7655C9)]' : 'hover:bg-white'
                      }`}
                    >
                      <div className="flex items-center gap-2">
                        <input
                          type="checkbox"
                          checked={isChecked}
                          onChange={() => handleStudentToggle(s.id)}
                          className="accent-[#7655C9] rounded"
                        />
                        <span className="font-semibold text-xs text-[#24212D]">
                          {s.firstName} {s.lastName}
                        </span>
                        <span className="text-[10px] text-[#777386]">
                          ({s.email})
                        </span>
                      </div>
                      <span className="text-[10px] font-bold bg-white px-2 py-0.5 rounded border border-[#EAE7F0] text-[#777386]">
                        {s.academicGroup || groupsToUse[0] || 'Year 10-A Cambridge IGCSE'}
                      </span>
                    </label>
                  );
                })}
              </div>
            )}

            {/* Quick manual add student if not in candidate list */}
            <div className="pt-1">
              <input
                type="text"
                placeholder="Or type student full name (e.g. Kavindi Perera)"
                value={manualStudentName}
                onChange={(e) => setManualStudentName(e.target.value)}
                className="w-full bg-[#F7F6FA] border border-[#EAE7F0] focus:border-[var(--brand-primary,#7655C9)] focus:bg-white rounded-xl px-3.5 py-2 outline-none font-medium"
              />
            </div>
          </div>

          {/* 3. Academic Group */}
          <div className="space-y-1.5">
            <label className="font-bold text-[#24212D] block">
              3. Student Academic Group
            </label>
            <select
              value={academicGroup}
              onChange={(e) => setAcademicGroup(e.target.value)}
              className="w-full bg-[#F7F6FA] border border-[#EAE7F0] focus:border-[var(--brand-primary,#7655C9)] focus:bg-white rounded-xl px-3.5 py-2.5 outline-none font-medium text-xs text-[#24212D]"
            >
              {groupsToUse.map((grp) => (
                <option key={grp} value={grp}>
                  {grp}
                </option>
              ))}
            </select>
          </div>

          {/* 4. Verification Checkbox */}
          <div className="pt-2">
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
              className="px-4 py-2 rounded-xl border border-[#EAE7F0] bg-white text-xs font-semibold text-[#777386] hover:bg-[#F7F6FA] transition-colors"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={isSubmitting}
              className="px-5 py-2 rounded-xl bg-[var(--brand-primary,#7655C9)] hover:bg-[var(--brand-strong,#6543B5)] text-xs font-semibold text-white shadow-sm flex items-center gap-1.5 transition-all disabled:opacity-50"
            >
              {isSubmitting ? 'Linking...' : 'Link Parent to Student'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
