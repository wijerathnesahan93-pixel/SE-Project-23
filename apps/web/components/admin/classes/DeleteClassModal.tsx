'use client';

import React from 'react';
import { X, AlertTriangle } from 'lucide-react';
import { ClassCohort } from './types';

interface DeleteClassModalProps {
  isOpen: boolean;
  cohort: ClassCohort | null;
  onClose: () => void;
  onConfirm: (id: string) => void;
}

export const DeleteClassModal: React.FC<DeleteClassModalProps> = ({
  isOpen,
  cohort,
  onClose,
  onConfirm,
}) => {
  if (!isOpen || !cohort) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/40 backdrop-blur-xs animate-in fade-in duration-200">
      <div className="bg-white rounded-2xl w-full max-w-md shadow-xl border border-[#EAE7F0] overflow-hidden">
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-[#EAE7F0]">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-red-50 text-red-600 flex items-center justify-center">
              <AlertTriangle size={18} />
            </div>
            <div>
              <h3 className="text-base font-bold text-[#24212D]">Delete Class Cohort</h3>
              <p className="text-xs text-[#777386]">This action cannot be undone</p>
            </div>
          </div>
          <button onClick={onClose} className="p-2 text-[#777386] hover:text-[#24212D] hover:bg-[#F7F6FA] rounded-xl transition-colors">
            <X size={18} />
          </button>
        </div>

        {/* Content */}
        <div className="p-6">
          <p className="text-sm text-[#24212D] leading-relaxed">
            Are you sure you want to permanently delete{' '}
            <strong className="text-[var(--brand-primary,#7655C9)]">{cohort.name}</strong>{' '}
            (<span className="font-mono text-xs">{cohort.classCode}</span>)?
          </p>

          <div className="mt-3 p-3 bg-amber-50 border border-amber-200 rounded-xl">
            <p className="text-xs text-amber-700 font-medium">
              ⚠️ This will remove all academic terms ({cohort.terms.length} terms) and
              unenrol all students ({cohort.enrolledCount} students) associated with this class.
            </p>
          </div>

          <div className="flex items-center justify-end gap-3 pt-5 mt-4 border-t border-[#EAE7F0]">
            <button type="button" onClick={onClose} className="px-4 py-2 text-xs font-semibold text-[#777386] hover:text-[#24212D] hover:bg-[#F7F6FA] rounded-xl transition-colors">
              Cancel
            </button>
            <button
              type="button"
              onClick={() => { onConfirm(cohort.id); onClose(); }}
              className="px-5 py-2.5 bg-[#DC2626] text-white hover:bg-[#B91C1C] rounded-xl text-xs font-bold transition-all shadow-xs"
            >
              Yes, Delete Class
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
