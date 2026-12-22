'use client';

import React, { useState, useEffect } from 'react';
import { X, Calendar, Save } from 'lucide-react';
import { AcademicTermItem, TermStatus } from './types';

interface EditTermModalProps {
  isOpen: boolean;
  term: AcademicTermItem | null;
  onClose: () => void;
  onSubmit: (updated: AcademicTermItem) => void;
}

export const EditTermModal: React.FC<EditTermModalProps> = ({
  isOpen,
  term,
  onClose,
  onSubmit,
}) => {
  const [termName, setTermName] = useState('');
  const [cycleCode, setCycleCode] = useState('');
  const [dateRange, setDateRange] = useState('');
  const [dateNote, setDateNote] = useState('');
  const [status, setStatus] = useState<TermStatus>('in-progress');
  const [isCurrentSession, setIsCurrentSession] = useState(false);

  useEffect(() => {
    if (term) {
      setTermName(term.termName);
      setCycleCode(term.cycleCode);
      setDateRange(term.dateRange);
      setDateNote(term.dateNote || 'Term Opening to Vacation');
      setStatus(term.status);
      setIsCurrentSession(!!term.isCurrentSession);
    }
  }, [term]);

  if (!isOpen || !term) return null;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    onSubmit({
      ...term,
      termName: termName.trim(),
      cycleCode: cycleCode.trim(),
      dateRange: dateRange.trim(),
      dateNote: dateNote.trim(),
      status,
      isCurrentSession,
    });
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/40 backdrop-blur-xs animate-in fade-in duration-200">
      <div className="bg-white rounded-2xl w-full max-w-lg shadow-xl border border-[#EAE7F0] overflow-hidden">
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-[#EAE7F0]">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-[var(--brand-soft,#F0EBFA)] text-[var(--brand-primary,#7655C9)] flex items-center justify-center font-bold">
              <Calendar size={18} />
            </div>
            <div>
              <h3 className="text-base font-bold text-[#24212D]">
                Edit Academic Term
              </h3>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-2 text-[#777386] hover:text-[#24212D] hover:bg-[#F7F6FA] rounded-xl transition-colors"
          >
            <X size={18} />
          </button>
        </div>

        {/* Form */}
        <form onSubmit={handleSubmit} className="p-6 space-y-4">
          <div>
            <label className="block text-xs font-bold text-[#24212D] mb-1.5 uppercase tracking-wider">
              Term Title
            </label>
            <input
              type="text"
              required
              value={termName}
              onChange={(e) => setTermName(e.target.value)}
              className="w-full px-3.5 py-2.5 text-xs text-[#24212D] bg-[#F7F6FA] border border-[#EAE7F0] rounded-xl focus:bg-white focus:border-[var(--brand-primary,#7655C9)] focus:ring-2 focus:ring-[var(--brand-ring,rgba(118,85,201,0.2))] outline-none transition-all"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-bold text-[#24212D] mb-1.5 uppercase tracking-wider">
                Cycle Code
              </label>
              <input
                type="text"
                required
                value={cycleCode}
                onChange={(e) => setCycleCode(e.target.value)}
                className="w-full px-3.5 py-2.5 text-xs text-[#24212D] bg-[#F7F6FA] border border-[#EAE7F0] rounded-xl focus:bg-white focus:border-[var(--brand-primary,#7655C9)] focus:ring-2 focus:ring-[var(--brand-ring,rgba(118,85,201,0.2))] outline-none transition-all"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-[#24212D] mb-1.5 uppercase tracking-wider">
                Status
              </label>
              <select
                value={status}
                onChange={(e) => {
                  const nextStatus = e.target.value as TermStatus;
                  setStatus(nextStatus);
                  if (nextStatus !== 'in-progress') setIsCurrentSession(false);
                }}
                className="w-full px-3.5 py-2.5 text-xs text-[#24212D] bg-[#F7F6FA] border border-[#EAE7F0] rounded-xl focus:bg-white focus:border-[var(--brand-primary,#7655C9)] focus:ring-2 focus:ring-[var(--brand-ring,rgba(118,85,201,0.2))] outline-none transition-all"
              >
                <option value="in-progress">In Progress</option>
                <option value="completed">Completed</option>
                <option value="upcoming">Upcoming</option>
              </select>
            </div>
          </div>

          <div>
            <label className="block text-xs font-bold text-[#24212D] mb-1.5 uppercase tracking-wider">
              Date Range String
            </label>
            <input
              type="text"
              required
              placeholder="e.g. 05 Jan 2026 - 10 Apr 2026"
              value={dateRange}
              onChange={(e) => setDateRange(e.target.value)}
              className="w-full px-3.5 py-2.5 text-xs text-[#24212D] bg-[#F7F6FA] border border-[#EAE7F0] rounded-xl focus:bg-white focus:border-[var(--brand-primary,#7655C9)] focus:ring-2 focus:ring-[var(--brand-ring,rgba(118,85,201,0.2))] outline-none transition-all"
            />
          </div>

          <div>
            <label className="block text-xs font-bold text-[#24212D] mb-1.5 uppercase tracking-wider">
              Date Description
            </label>
            <input
              type="text"
              value={dateNote}
              onChange={(e) => setDateNote(e.target.value)}
              placeholder="e.g. Term Opening to Vacation"
              className="w-full px-3.5 py-2.5 text-xs text-[#24212D] bg-[#F7F6FA] border border-[#EAE7F0] rounded-xl focus:bg-white focus:border-[var(--brand-primary,#7655C9)] focus:ring-2 focus:ring-[var(--brand-ring,rgba(118,85,201,0.2))] outline-none transition-all"
            />
          </div>

          <div className="flex items-center gap-2 pt-1">
            <input
              type="checkbox"
              id="editIsCurrentSession"
              checked={isCurrentSession}
              onChange={(e) => setIsCurrentSession(e.target.checked)}
              className="w-4 h-4 rounded text-[var(--brand-primary,#7655C9)] focus:ring-[var(--brand-primary,#7655C9)]"
            />
            <label htmlFor="editIsCurrentSession" className="text-xs text-[#24212D] font-medium cursor-pointer">
              Set as the current term for this class
            </label>
          </div>
          <p className="text-[11px] text-[#777386] -mt-2">Students and teachers assigned to this class will see this term.</p>

          {/* Action Footer */}
          <div className="flex items-center justify-end gap-3 pt-4 border-t border-[#EAE7F0]">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 text-xs font-semibold text-[#777386] hover:text-[#24212D] hover:bg-[#F7F6FA] rounded-xl transition-colors"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="flex items-center gap-1.5 px-5 py-2.5 bg-[var(--brand-primary,#7655C9)] text-white hover:bg-[var(--brand-strong,#6543B5)] rounded-xl text-xs font-bold transition-all shadow-xs"
            >
              <Save size={16} />
              <span>Save Changes</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
