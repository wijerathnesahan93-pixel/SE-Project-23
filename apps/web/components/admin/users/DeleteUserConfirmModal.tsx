'use client';

import React from 'react';
import { AlertTriangle, Trash2, X } from 'lucide-react';
import { UserAccount } from './types';

interface DeleteUserConfirmModalProps {
  isOpen: boolean;
  user: UserAccount | null;
  onClose: () => void;
  onConfirm: (userId: string) => Promise<void>;
  loading?: boolean;
}

export const DeleteUserConfirmModal: React.FC<DeleteUserConfirmModalProps> = ({
  isOpen,
  user,
  onClose,
  onConfirm,
  loading = false,
}) => {
  if (!isOpen || !user) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      {/* Backdrop */}
      <div
        className="fixed inset-0 bg-[#24212D]/40 backdrop-blur-xs transition-opacity"
        onClick={loading ? undefined : onClose}
      />

      {/* Modal Dialog */}
      <div className="relative w-full max-w-md bg-white rounded-2xl border border-[#EAE7F0] shadow-2xl p-6 z-50 flex flex-col gap-5 animate-in fade-in zoom-in-95 duration-150">
        {/* Header */}
        <div className="flex items-center justify-between pb-3 border-b border-[#F0EDF5]">
          <div className="flex items-center gap-2.5">
            <div className="w-10 h-10 rounded-xl bg-rose-50 text-[#D95364] flex items-center justify-center shrink-0">
              <AlertTriangle size={20} />
            </div>
            <div>
              <h3 className="font-extrabold text-base text-[#24212D]">
                Permanently Delete User?
              </h3>
              <p className="text-xs text-[#777386]">
                This action cannot be undone
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            disabled={loading}
            className="p-1.5 rounded-lg text-[#777386] hover:bg-[#F7F6FA] hover:text-[#24212D] transition-colors"
          >
            <X size={18} />
          </button>
        </div>

        {/* User Details Summary */}
        <div className="p-3.5 bg-[#F7F6FA] rounded-xl border border-[#EAE7F0] flex flex-col gap-1.5 text-xs">
          <div className="flex items-center justify-between">
            <span className="text-[#777386]">Name:</span>
            <span className="font-bold text-[#24212D]">{user.firstName} {user.lastName}</span>
          </div>
          <div className="flex items-center justify-between">
            <span className="text-[#777386]">User Code:</span>
            <span className="font-mono font-semibold text-[var(--brand-primary,#7655C9)]">{user.userCode}</span>
          </div>
          <div className="flex items-center justify-between">
            <span className="text-[#777386]">Role:</span>
            <span className="font-bold text-[#24212D]">{user.role}</span>
          </div>
          <div className="flex items-center justify-between">
            <span className="text-[#777386]">Email:</span>
            <span className="text-[#24212D]">{user.email}</span>
          </div>
        </div>

        {/* Warning Banner */}
        <div className="p-3 bg-[#FCECEF] border border-rose-200 text-[#D95364] rounded-xl text-xs flex flex-col gap-1">
          <span className="font-bold">Permanent Database Deletion</span>
          <p className="text-[11.5px] leading-relaxed text-[#B83E4E]">
            Deleting this account will permanently erase the user record and cascade-remove all enrolled classes, subject allocations, submissions, and parent links from the PostgreSQL database.
          </p>
        </div>

        {/* Action Buttons */}
        <div className="flex items-center justify-end gap-2.5 pt-2 border-t border-[#F0EDF5]">
          <button
            type="button"
            onClick={onClose}
            disabled={loading}
            className="px-4 py-2.5 rounded-xl border border-[#EAE7F0] text-xs font-bold text-[#777386] hover:bg-[#F7F6FA] transition-colors cursor-pointer"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={() => onConfirm(user.id)}
            disabled={loading}
            className="px-5 py-2.5 bg-[#D95364] hover:bg-[#C24152] text-white rounded-xl text-xs font-bold transition-all shadow-sm flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
          >
            <Trash2 size={14} />
            <span>{loading ? 'Deleting...' : 'Permanently Delete'}</span>
          </button>
        </div>
      </div>
    </div>
  );
};

export default DeleteUserConfirmModal;
