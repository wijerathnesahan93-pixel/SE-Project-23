'use client';

import React, { useState, useEffect } from 'react';
import { X, UserCheck, Plus, Trash2, AlertCircle } from 'lucide-react';
import { ParentStudentRelationship } from './types';

interface EditRelationshipModalProps {
  isOpen: boolean;
  onClose: () => void;
  relationship: ParentStudentRelationship | null;
  onUpdate: (updated: {
    parentId: string;
    parentPhone: string;
    academicGroup: string;
    newStudentName?: string;
    unlinkStudentId?: string;
  }) => Promise<void>;
}

export const EditRelationshipModal: React.FC<EditRelationshipModalProps> = ({
  isOpen,
  onClose,
  relationship,
  onUpdate,
}) => {
  const [phone, setPhone] = useState('');
  const [academicGroup, setAcademicGroup] = useState('Grade 11');
  const [newStudentName, setNewStudentName] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorText, setErrorText] = useState('');

  useEffect(() => {
    if (relationship) {
      setPhone(relationship.parentPhone || '');
      setAcademicGroup(relationship.academicGroupDisplay || 'Grade 11');
      setNewStudentName('');
      setErrorText('');
    }
  }, [relationship]);

  if (!isOpen || !relationship) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      setIsSubmitting(true);
      setErrorText('');
      await onUpdate({
        parentId: relationship.parentId,
        parentPhone: phone.trim(),
        academicGroup,
        newStudentName: newStudentName.trim() || undefined,
      });
      onClose();
    } catch (err: any) {
      setErrorText(err.message || 'Failed to update relationship.');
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
        academicGroup,
        unlinkStudentId: studentId,
      });
      onClose();
    } catch (err: any) {
      setErrorText(err.message || 'Failed to unlink student.');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/40 backdrop-blur-xs transition-opacity animate-fade-in">
      <div className="relative w-full max-w-md bg-white rounded-2xl shadow-xl border border-[#EAE7F0] overflow-hidden flex flex-col">
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-5 border-b border-[#EAE7F0] bg-white">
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
        <form onSubmit={handleSubmit} className="p-6 space-y-4 text-xs text-[#24212D]">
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

          {/* Academic Group */}
          <div className="space-y-1">
            <label className="font-bold text-[#24212D] block">
              Student Academic Group
            </label>
            <select
              value={academicGroup}
              onChange={(e) => setAcademicGroup(e.target.value)}
              className="w-full bg-[#F7F6FA] border border-[#EAE7F0] focus:border-[var(--brand-primary,#7655C9)] focus:bg-white rounded-xl px-3.5 py-2 outline-none font-medium"
            >
              <option value="Grade 6">Grade 6</option>
              <option value="Grade 7">Grade 7</option>
              <option value="Grade 8">Grade 8</option>
              <option value="Grade 9">Grade 9</option>
              <option value="Grade 10">Grade 10</option>
              <option value="Grade 11">Grade 11</option>
              <option value="Grade 12">Grade 12</option>
              <option value="Grade 13">Grade 13</option>
            </select>
          </div>

          {/* Linked Children List */}
          <div className="space-y-2 pt-1">
            <label className="font-bold text-[#24212D] block">
              Currently Linked Student(s) ({relationship.linkedStudents.length})
            </label>
            <div className="space-y-1.5 max-h-36 overflow-y-auto">
              {relationship.linkedStudents.map((stu) => (
                <div
                  key={stu.studentId}
                  className="flex items-center justify-between p-2 rounded-xl bg-[var(--brand-soft,#F0EBFA)] border border-[#E0D5F7] text-[var(--brand-primary,#7655C9)]"
                >
                  <span className="font-semibold text-xs">{stu.studentName}</span>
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
            </div>
          </div>

          {/* Add Another Child to this Parent */}
          <div className="space-y-1 pt-1">
            <label className="font-bold text-[#24212D] block">
              Add Another Child to this Parent (Optional)
            </label>
            <input
              type="text"
              value={newStudentName}
              onChange={(e) => setNewStudentName(e.target.value)}
              placeholder="e.g. Dilshan Fernando"
              className="w-full bg-[#F7F6FA] border border-[#EAE7F0] focus:border-[var(--brand-primary,#7655C9)] focus:bg-white rounded-xl px-3.5 py-2 outline-none font-medium"
            />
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
