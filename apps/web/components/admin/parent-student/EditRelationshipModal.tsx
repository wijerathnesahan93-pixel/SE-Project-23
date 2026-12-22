'use client';

import React, { useState, useEffect, useMemo } from 'react';
import { X, Plus, Trash2, AlertCircle, Search } from 'lucide-react';
import { ParentStudentRelationship, CandidateUser } from './types';

interface EditRelationshipModalProps {
  isOpen: boolean;
  onClose: () => void;
  relationship: ParentStudentRelationship | null;
  academicGroups?: string[];
  candidateStudents?: CandidateUser[];
  onUpdate: (updated: {
    parentId: string;
    parentPhone: string;
    academicGroup: string;
    unlinkStudentId?: string;
    addStudentId?: string;
    addStudentIds?: string[];
  }) => Promise<void>;
}

export const EditRelationshipModal: React.FC<EditRelationshipModalProps> = ({
  isOpen,
  onClose,
  relationship,
  academicGroups = [],
  candidateStudents = [],
  onUpdate,
}) => {
  const [phone, setPhone] = useState('');
  const [academicGroup, setAcademicGroup] = useState('');
  const [studentSearchQuery, setStudentSearchQuery] = useState('');
  const [selectedAddStudentId, setSelectedAddStudentId] = useState('');
  const [stagedAddStudents, setStagedAddStudents] = useState<CandidateUser[]>([]);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorText, setErrorText] = useState('');

  useEffect(() => {
    if (relationship) {
      setPhone(relationship.parentPhone || '');
      setAcademicGroup(
        relationship.academicGroupDisplay ||
        relationship.linkedStudents[0]?.academicGroup ||
        academicGroups[0] ||
        ''
      );
      setStudentSearchQuery('');
      setSelectedAddStudentId('');
      setStagedAddStudents([]);
      setErrorText('');
    }
  }, [relationship, academicGroups]);

  // Compute unlinked candidate students
  const currentlyLinkedIds = useMemo(() => {
    if (!relationship) return new Set<string>();
    return new Set([
      ...relationship.linkedStudents.map((s) => s.studentId),
      ...stagedAddStudents.map((s) => s.id),
    ]);
  }, [relationship, stagedAddStudents]);

  const unlinkedStudents = useMemo(() => {
    return candidateStudents.filter((s) => !currentlyLinkedIds.has(s.id));
  }, [candidateStudents, currentlyLinkedIds]);

  const filteredCandidates = useMemo(() => {
    if (!studentSearchQuery.trim()) return unlinkedStudents;
    const q = studentSearchQuery.toLowerCase().trim();
    return unlinkedStudents.filter((s) => {
      const fullName = `${s.firstName} ${s.lastName}`.toLowerCase();
      const email = (s.email || '').toLowerCase();
      const code = (s.userCode || '').toLowerCase();
      const grp = (s.academicGroup || '').toLowerCase();
      return fullName.includes(q) || email.includes(q) || code.includes(q) || grp.includes(q);
    });
  }, [unlinkedStudents, studentSearchQuery]);

  if (!isOpen || !relationship) return null;

  const handleStageStudent = () => {
    if (!selectedAddStudentId) return;
    const stu = candidateStudents.find((s) => s.id === selectedAddStudentId);
    if (stu && !stagedAddStudents.some((s) => s.id === stu.id)) {
      setStagedAddStudents((prev) => [...prev, stu]);
      setSelectedAddStudentId('');
      setStudentSearchQuery('');
    }
  };

  const handleUnstageStudent = (stuId: string) => {
    setStagedAddStudents((prev) => prev.filter((s) => s.id !== stuId));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      setIsSubmitting(true);
      setErrorText('');

      const addIds = stagedAddStudents.map((s) => s.id);
      if (selectedAddStudentId && !addIds.includes(selectedAddStudentId)) {
        addIds.push(selectedAddStudentId);
      }

      await onUpdate({
        parentId: relationship.parentId,
        parentPhone: phone.trim(),
        academicGroup: academicGroup || academicGroups[0] || relationship.academicGroupDisplay || 'General',
        addStudentIds: addIds.length > 0 ? addIds : undefined,
      });
      onClose();
    } catch (err: unknown) {
      setErrorText(err instanceof Error ? err.message : 'Failed to update relationship.');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleRemoveSingleChild = async (studentId: string) => {
    try {
      setIsSubmitting(true);
      await onUpdate({
        parentId: relationship.parentId,
        parentPhone: phone.trim(),
        academicGroup: academicGroup || academicGroups[0] || relationship.academicGroupDisplay || 'General',
        unlinkStudentId: studentId,
      });
      onClose();
    } catch (err: unknown) {
      setErrorText(err instanceof Error ? err.message : 'Failed to unlink student.');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/40 backdrop-blur-xs transition-opacity animate-fade-in">
      <div className="relative w-full max-w-lg bg-white rounded-2xl shadow-xl border border-[#EAE7F0] overflow-hidden flex flex-col max-h-[90vh]">
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-[#EAE7F0] bg-white">
          <div>
            <h3 className="text-base font-bold text-[#24212D]">
              Edit Relationship Details
            </h3>
            <p className="text-xs text-[#777386]">
              {relationship.parentName} ({relationship.parentEmail})
            </p>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 rounded-lg text-[#777386] hover:bg-[#F7F6FA] hover:text-[#24212D] transition-colors"
            aria-label="Close"
          >
            <X size={18} />
          </button>
        </div>

        {/* Form Body */}
        <form onSubmit={handleSubmit} className="p-6 space-y-4 text-xs text-[#24212D] overflow-y-auto">
          {errorText && (
            <div className="p-3 bg-[#FEF2F2] border border-[#FCA5A5] rounded-xl text-xs text-[#DC2626] flex items-center gap-2">
              <AlertCircle size={15} />
              <span>{errorText}</span>
            </div>
          )}

          {/* Contact Phone */}
          <div className="space-y-1">
            <label className="font-bold text-[#24212D] block">
              Contact Phone Number
            </label>
            <input
              type="text"
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              placeholder="+94 77 123 4567"
              className="w-full bg-[#F7F6FA] border border-[#EAE7F0] focus:border-[var(--brand-primary,#7655C9)] focus:bg-white rounded-xl px-3.5 py-2 outline-none font-medium"
            />
          </div>

          {/* Academic Group (Only Admin Created Classes) */}
          <div className="space-y-1">
            <label className="font-bold text-[#24212D] block">
              Student Academic Group
            </label>
            <select
              value={academicGroup}
              onChange={(e) => setAcademicGroup(e.target.value)}
              className="w-full bg-[#F7F6FA] border border-[#EAE7F0] focus:border-[var(--brand-primary,#7655C9)] focus:bg-white rounded-xl px-3.5 py-2 outline-none font-medium text-xs text-[#24212D]"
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

          {/* Linked Children List */}
          <div className="space-y-2 pt-1">
            <label className="font-bold text-[#24212D] block">
              Currently Linked Student(s) ({relationship.linkedStudents.length + stagedAddStudents.length})
            </label>
            <div className="space-y-1.5 max-h-36 overflow-y-auto">
              {relationship.linkedStudents.map((stu) => (
                <div
                  key={stu.studentId}
                  className="flex items-center justify-between p-2 rounded-xl bg-[var(--brand-soft,#F0EBFA)] border border-[#E0D5F7] text-[var(--brand-primary,#7655C9)]"
                >
                  <div className="flex items-center gap-2">
                    {stu.studentCode && (
                      <span className="font-mono text-[10px] font-bold text-[#7655C9] bg-white px-1.5 py-0.5 rounded border border-[#E0D5F7]">
                        {stu.studentCode}
                      </span>
                    )}
                    <span className="font-semibold text-xs text-[#24212D]">{stu.studentName}</span>
                    <span className="text-[10px] text-[#777386]">({stu.academicGroup || 'Unassigned'})</span>
                  </div>
                  {relationship.linkedStudents.length > 1 && (
                    <button
                      type="button"
                      onClick={() => handleRemoveSingleChild(stu.studentId)}
                      className="text-[#DC2626] hover:bg-white p-1 rounded transition-colors"
                      title="Unlink this student"
                    >
                      <Trash2 size={13} />
                    </button>
                  )}
                </div>
              ))}

              {/* Staged students to be linked on save */}
              {stagedAddStudents.map((stu) => (
                <div
                  key={stu.id}
                  className="flex items-center justify-between p-2 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800"
                >
                  <div className="flex items-center gap-2">
                    {stu.userCode && (
                      <span className="font-mono text-[10px] font-bold text-emerald-700 bg-white px-1.5 py-0.5 rounded border border-emerald-300">
                        {stu.userCode}
                      </span>
                    )}
                    <span className="font-semibold text-xs">{stu.firstName} {stu.lastName}</span>
                    <span className="text-[10px] bg-emerald-100 text-emerald-700 px-1.5 py-0.2 rounded font-medium">To be linked</span>
                  </div>
                  <button
                    type="button"
                    onClick={() => handleUnstageStudent(stu.id)}
                    className="text-emerald-700 hover:text-emerald-900 p-1 rounded transition-colors"
                    title="Remove from staging"
                  >
                    <X size={14} />
                  </button>
                </div>
              ))}
            </div>
          </div>

          {/* Add Another Registered Child Section */}
          <div className="space-y-2 pt-2 border-t border-[#EAE7F0]">
            <label className="font-bold text-[#24212D] block">
              Add Another Child to this Parent (Select from Registered Students)
            </label>

            {/* Search Filter for Student Finder */}
            <div className="relative">
              <Search size={14} className="absolute left-3 top-2.5 text-[#777386]" />
              <input
                type="text"
                value={studentSearchQuery}
                onChange={(e) => setStudentSearchQuery(e.target.value)}
                placeholder="Filter registered students by name, ID code, or class..."
                className="w-full pl-9 pr-3 py-2 bg-[#F7F6FA] border border-[#EAE7F0] focus:border-[var(--brand-primary,#7655C9)] focus:bg-white rounded-xl text-xs outline-none font-medium"
              />
            </div>

            {/* Select Dropdown of Available Registered Students */}
            <div className="flex items-center gap-2">
              <select
                value={selectedAddStudentId}
                onChange={(e) => setSelectedAddStudentId(e.target.value)}
                className="flex-1 bg-[#F7F6FA] border border-[#EAE7F0] focus:border-[var(--brand-primary,#7655C9)] focus:bg-white rounded-xl px-3 py-2 outline-none font-medium text-xs text-[#24212D]"
              >
                <option value="">-- Choose Registered Student --</option>
                {filteredCandidates.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.userCode ? `[${s.userCode}] ` : ''}{s.firstName} {s.lastName} ({s.email}) — {s.academicGroup || 'Unassigned'}
                  </option>
                ))}
              </select>

              <button
                type="button"
                onClick={handleStageStudent}
                disabled={!selectedAddStudentId}
                className="px-3.5 py-2 rounded-xl bg-[var(--brand-soft,#F0EBFA)] hover:bg-[#E5DCF8] text-[var(--brand-primary,#7655C9)] font-semibold text-xs border border-[#E0D5F7] disabled:opacity-40 disabled:cursor-not-allowed flex items-center gap-1.5 shrink-0"
              >
                <Plus size={14} />
                <span>Add Child</span>
              </button>
            </div>

            {filteredCandidates.length === 0 && (
              <p className="text-[11px] text-[#777386] italic">
                {studentSearchQuery ? 'No unlinked registered students match the search filter.' : 'All registered students are already linked.'}
              </p>
            )}
          </div>

          {/* Actions */}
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
              {isSubmitting ? 'Saving...' : 'Save Changes'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
