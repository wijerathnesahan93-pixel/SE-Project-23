'use client';

import React from 'react';
import { AlertTriangle, X } from 'lucide-react';
import { EnrolledStudent } from './types';

interface UnmapStudentModalProps {
  isOpen: boolean;
  student: EnrolledStudent | null;
  classCohortName: string;
  onClose: () => void;
  onConfirm: () => void;
}

export const UnmapStudentModal: React.FC<UnmapStudentModalProps> = ({
  isOpen,
  student,
  classCohortName,
  onClose,
  onConfirm,
}) => {
  if (!isOpen || !student) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/40 backdrop-blur-xs animate-in fade-in duration-200">
      <div className="bg-white rounded-2xl w-full max-w-md shadow-xl border border-[#EAE7F0] overflow-hidden">
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-[#EAE7F0]">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-red-50 text-red-600 flex items-center justify-center font-bold">
              <AlertTriangle size={18} />
            </div>
            <div>
              <h3 className="text-base font-bold text-[#24212D]">
                Unmap Student
              </h3>
              <p className="text-xs text-[#777386]">
                Remove student from active class cohort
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
        <div className="p-6">
          <p className="text-sm text-[#24212D] leading-relaxed">
            Are you sure you want to unmap{' '}
            <strong className="text-[var(--brand-primary,#7655C9)]">
              {student.firstName} {student.lastName} ({student.userCode})
            </strong>{' '}
            from <strong className="text-[#24212D]">{classCohortName}</strong>?
          </p>
          <p className="text-xs text-[#777386] mt-2">
            The student&apos;s RFID card mapping will remain intact, but they will no longer be listed in this batch roster.
          </p>

          {/* Action Footer */}
          <div className="flex items-center justify-end gap-3 pt-6 mt-4 border-t border-[#EAE7F0]">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 text-xs font-semibold text-[#777386] hover:text-[#24212D] hover:bg-[#F7F6FA] rounded-xl transition-colors"
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={() => {
                onConfirm();
                onClose();
              }}
              className="px-5 py-2.5 bg-[#DC2626] text-white hover:bg-[#B91C1C] rounded-xl text-xs font-bold transition-all shadow-xs"
            >
              Confirm Unmap
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
