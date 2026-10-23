'use client';

import React, { useState } from 'react';
import { X, AlertTriangle } from 'lucide-react';
import { ParentStudentRelationship } from './types';

interface UnlinkConfirmModalProps {
  isOpen: boolean;
  onClose: () => void;
  relationship: ParentStudentRelationship | null;
  onConfirmUnlink: (relationship: ParentStudentRelationship) => Promise<void>;
}

export const UnlinkConfirmModal: React.FC<UnlinkConfirmModalProps> = ({
  isOpen,
  onClose,
  relationship,
  onConfirmUnlink,
}) => {
  const [isDeleting, setIsDeleting] = useState(false);

  if (!isOpen || !relationship) return null;

  const handleConfirm = async () => {
    try {
      setIsDeleting(true);
      await onConfirmUnlink(relationship);
      onClose();
    } catch {
      // Handled in parent
    } finally {
      setIsDeleting(false);
    }
  };

  const studentNames = relationship.linkedStudents.map((s) => s.studentName).join(', ');

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/40 backdrop-blur-xs transition-opacity animate-fade-in">
      <div className="relative w-full max-w-md bg-white rounded-2xl shadow-xl border border-[#EAE7F0] overflow-hidden flex flex-col">
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-5 border-b border-[#EAE7F0] bg-white">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-[#FEF2F2] text-[#DC2626] flex items-center justify-center shrink-0">
              <AlertTriangle size={20} className="stroke-[2.2]" />
            </div>
            <div>
              <h3 className="text-base font-bold text-[#24212D]">
                Unlink Relationship
              </h3>
              <p className="text-xs text-[#777386]">
                Revoke parent-student association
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

        {/* Content */}
        <div className="p-6 space-y-3 text-xs text-[#24212D] leading-relaxed">
          <p>
            Are you sure you want to unlink{' '}
            <strong className="text-[#24212D]">{relationship.parentName}</strong> from{' '}
            <strong className="text-[#24212D]">{studentNames || 'the linked student(s)'}</strong>?
          </p>
          <div className="p-3 bg-[#FFFBEB] border border-[#FDE68A] rounded-xl text-[11px] text-[#92400E]">
            ⚠️ Unlinking will prevent this parent from viewing student attendance logs, marks, and term reports in their Parent Portal until re-linked.
          </div>
        </div>

        {/* Actions */}
        <div className="px-6 py-4 bg-[#F7F6FA]/50 border-t border-[#EAE7F0] flex items-center justify-end gap-2.5">
          <button
            type="button"
            onClick={onClose}
            disabled={isDeleting}
            className="px-4 py-2 rounded-xl border border-[#EAE7F0] bg-white text-xs font-semibold text-[#777386] hover:bg-[#F7F6FA]"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={handleConfirm}
            disabled={isDeleting}
            className="px-5 py-2 rounded-xl bg-[#DC2626] hover:bg-[#B91C1C] text-xs font-semibold text-white shadow-sm disabled:opacity-50 transition-colors"
          >
            {isDeleting ? 'Unlinking...' : 'Confirm Unlink'}
          </button>
        </div>
      </div>
    </div>
  );
};
