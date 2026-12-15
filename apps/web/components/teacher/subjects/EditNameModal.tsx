'use client';

import React from 'react';
import { Pencil, X } from 'lucide-react';

export interface EditNameModalState {
  isOpen: boolean;
  entityType: 'topic' | 'subtopic';
  id: string;
  name: string;
}

interface EditNameModalProps {
  modal: EditNameModalState;
  actionLoading: boolean;
  onChangeName: (name: string) => void;
  onClose: () => void;
  onSubmit: (e: React.FormEvent) => void;
}

/** Shared modal for renaming a curriculum topic or subtopic. */
export function EditNameModal({
  modal,
  actionLoading,
  onChangeName,
  onClose,
  onSubmit,
}: EditNameModalProps) {
  if (!modal.isOpen) return null;

  const label = modal.entityType === 'topic' ? 'Topic' : 'Subtopic';

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/40 backdrop-blur-xs animate-in fade-in duration-150">
      <form
        onSubmit={onSubmit}
        className="bg-white rounded-2xl w-full max-w-md shadow-xl border border-[#EAE7F0] p-6 space-y-4"
      >
        <div className="flex items-center justify-between pb-3 border-b border-[#EAE7F0]">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-[#F0EBFA] text-[var(--brand-primary,#7655C9)] flex items-center justify-center shrink-0">
              <Pencil size={16} />
            </div>
            <h3 className="text-base font-bold text-[#24212D]">Edit {label} Name</h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg text-[#777386] hover:bg-[#F7F6FA]"
          >
            <X size={18} />
          </button>
        </div>

        <div className="space-y-1.5">
          <label className="text-xs font-bold text-[#24212D]">
            {label} Name <span className="text-red-500">*</span>
          </label>
          <input
            type="text"
            value={modal.name}
            onChange={(e) => onChangeName(e.target.value)}
            required
            className="w-full px-3.5 py-2.5 bg-[#F7F6FA] border border-[#EAE7F0] rounded-xl text-xs sm:text-sm text-[#24212D] focus:outline-none focus:border-[var(--brand-primary,#7655C9)] focus:bg-white transition-all"
          />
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
            type="submit"
            disabled={actionLoading || !modal.name.trim()}
            className="px-4 py-2 rounded-xl bg-[var(--brand-primary,#7655C9)] hover:bg-[#6342B5] text-white text-xs font-bold transition-all shadow-xs disabled:opacity-50"
          >
            {actionLoading ? 'Saving...' : 'Save Changes'}
          </button>
        </div>
      </form>
    </div>
  );
}
