'use client';

import React from 'react';
import { Trash2, X } from 'lucide-react';

export interface DeleteModalState {
  isOpen: boolean;
  type: 'topic' | 'subtopic' | 'material' | 'file';
  id: string;
  title: string;
  name: string;
  parentId?: string;
}

interface DeleteConfirmModalProps {
  modal: DeleteModalState;
  actionLoading: boolean;
  onClose: () => void;
  onConfirm: () => void;
}

/** Confirmation dialog for deleting curriculum topics, subtopics, materials, or files. */
export function DeleteConfirmModal({
  modal,
  actionLoading,
  onClose,
  onConfirm,
}: DeleteConfirmModalProps) {
  if (!modal.isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/40 backdrop-blur-xs animate-in fade-in duration-150">
      <div className="bg-white rounded-2xl w-full max-w-md shadow-xl border border-[#EAE7F0] p-6 space-y-4">
        <div className="flex items-center justify-between pb-3 border-b border-[#EAE7F0]">
          <div className="flex items-center gap-2.5 text-red-600">
            <div className="w-9 h-9 rounded-xl bg-[#FEE2E2] flex items-center justify-center shrink-0">
              <Trash2 size={18} />
            </div>
            <h3 className="text-base font-bold text-[#24212D]">Delete {modal.title}</h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg text-[#777386] hover:bg-[#F7F6FA]"
          >
            <X size={18} />
          </button>
        </div>

        <div className="space-y-2">
          <p className="text-xs sm:text-sm text-[#4D495A] leading-relaxed">
            Are you sure you want to delete{' '}
            <strong className="text-[#24212D]">&quot;{modal.name}&quot;</strong>?
          </p>
          {modal.type === 'topic' && (
            <p className="text-xs text-red-600 bg-[#FEF2F2] p-2.5 rounded-xl border border-[#FCA5A5]">
              Warning: All subtopics, materials, and attached files under this topic will be permanently deleted.
            </p>
          )}
          {modal.type === 'material' && (
            <p className="text-xs text-[#777386]">
              This will delete this learning material and all its uploaded attachments.
            </p>
          )}
        </div>

        <div className="flex items-center justify-end gap-3 pt-3 border-t border-[#EAE7F0]">
          <button
            type="button"
            disabled={actionLoading}
            onClick={onClose}
            className="px-4 py-2 rounded-xl border border-[#EAE7F0] text-xs font-semibold text-[#777386] hover:bg-[#F7F6FA]"
          >
            Cancel
          </button>
          <button
            type="button"
            disabled={actionLoading}
            onClick={onConfirm}
            className="px-4 py-2 rounded-xl bg-[#DC2626] hover:bg-[#B91C1C] text-white text-xs font-bold transition-all shadow-xs disabled:opacity-50"
          >
            {actionLoading ? 'Deleting...' : `Yes, Delete ${modal.title}`}
          </button>
        </div>
      </div>
    </div>
  );
}
