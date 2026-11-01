'use client';

import React, { useState } from 'react';
import { X, Calendar, Plus } from 'lucide-react';
import { AddTermPayload, TermStatus } from './types';

interface AddTermModalProps {
  isOpen: boolean;
  classCohortName: string;
  onClose: () => void;
  onSubmit: (payload: AddTermPayload) => void;
}

export const AddTermModal: React.FC<AddTermModalProps> = ({
  isOpen,
  classCohortName,
  onClose,
  onSubmit,
}) => {
  const [termName, setTermName] = useState('');
  const [cycleCode, setCycleCode] = useState('');
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [dateNote, setDateNote] = useState('Term Opening to Vacation');
  const [status, setStatus] = useState<TermStatus>('in-progress');
  const [isCurrentSession, setIsCurrentSession] = useState(false);
  const [error, setError] = useState('');

  if (!isOpen) return null;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!termName.trim() || !cycleCode.trim() || !startDate || !endDate) {
      setError('Please fill in all required fields.');
      return;
    }
    setError('');

    // Format date string
    const sDate = new Date(startDate);
    const eDate = new Date(endDate);
    const formattedRange = `${sDate.toLocaleDateString('en-GB', {
      day: '2-digit',
      month: 'short',
      year: 'numeric',
    })} - ${eDate.toLocaleDateString('en-GB', {
      day: '2-digit',
      month: 'short',
      year: 'numeric',
    })}`;

    onSubmit({
      termName: termName.trim(),
      cycleCode: cycleCode.trim(),
      startDate,
      endDate,
      dateNote,
      status,
      isCurrentSession,
    });

    // Reset
    setTermName('');
    setCycleCode('');
    setStartDate('');
    setEndDate('');
    setStatus('in-progress');
    setIsCurrentSession(false);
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
                Add Academic Term
              </h3>
              <p className="text-xs font-semibold text-[var(--brand-primary,#7655C9)]">
                {classCohortName}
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

        {/* Form */}
        <form onSubmit={handleSubmit} className="p-6 space-y-4">
          {error && (
            <div className="p-3 bg-red-50 border border-red-200 rounded-xl text-xs text-red-600 font-medium">
              {error}
            </div>
          )}

          <div>
            <label className="block text-xs font-bold text-[#24212D] mb-1.5 uppercase tracking-wider">
              Term Title *
            </label>
            <input
              type="text"
              required
              placeholder="e.g. Term 3 (Third Term / Final Mocks)"
              value={termName}
              onChange={(e) => setTermName(e.target.value)}
              className="w-full px-3.5 py-2.5 text-xs text-[#24212D] bg-[#F7F6FA] border border-[#EAE7F0] rounded-xl focus:bg-white focus:border-[var(--brand-primary,#7655C9)] focus:ring-2 focus:ring-[var(--brand-ring,rgba(118,85,201,0.2))] outline-none transition-all"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-bold text-[#24212D] mb-1.5 uppercase tracking-wider">
                Cycle Code *
              </label>
              <input
                type="text"
                required
                placeholder="e.g. Cycle Code: 2026-T3"
                value={cycleCode}
                onChange={(e) => setCycleCode(e.target.value)}
                className="w-full px-3.5 py-2.5 text-xs text-[#24212D] bg-[#F7F6FA] border border-[#EAE7F0] rounded-xl focus:bg-white focus:border-[var(--brand-primary,#7655C9)] focus:ring-2 focus:ring-[var(--brand-ring,rgba(118,85,201,0.2))] outline-none transition-all"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-[#24212D] mb-1.5 uppercase tracking-wider">
                Status *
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

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-bold text-[#24212D] mb-1.5 uppercase tracking-wider">
                Start Date *
              </label>
              <input
                type="date"
                required
                value={startDate}
                onChange={(e) => setStartDate(e.target.value)}
                className="w-full px-3.5 py-2.5 text-xs text-[#24212D] bg-[#F7F6FA] border border-[#EAE7F0] rounded-xl focus:bg-white focus:border-[var(--brand-primary,#7655C9)] focus:ring-2 focus:ring-[var(--brand-ring,rgba(118,85,201,0.2))] outline-none transition-all"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-[#24212D] mb-1.5 uppercase tracking-wider">
                End Date *
              </label>
              <input
                type="date"
                required
                value={endDate}
                onChange={(e) => setEndDate(e.target.value)}
                className="w-full px-3.5 py-2.5 text-xs text-[#24212D] bg-[#F7F6FA] border border-[#EAE7F0] rounded-xl focus:bg-white focus:border-[var(--brand-primary,#7655C9)] focus:ring-2 focus:ring-[var(--brand-ring,rgba(118,85,201,0.2))] outline-none transition-all"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-bold text-[#24212D] mb-1.5 uppercase tracking-wider">
              Date Description / Notes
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
              id="isCurrentSession"
              checked={isCurrentSession}
              onChange={(e) => setIsCurrentSession(e.target.checked)}
              className="w-4 h-4 rounded text-[var(--brand-primary,#7655C9)] focus:ring-[var(--brand-primary,#7655C9)]"
            />
            <label htmlFor="isCurrentSession" className="text-xs text-[#24212D] font-medium cursor-pointer">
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
              <Plus size={16} />
              <span>Add Term</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
