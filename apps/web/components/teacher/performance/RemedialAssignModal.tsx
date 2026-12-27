'use client';

import React from 'react';
import { X } from 'lucide-react';
import type { StrugglingStudent, TopicPerformance } from './types';

interface RemedialAssignModalProps {
  assignTarget: {
    topic: TopicPerformance;
    student?: StrugglingStudent;
  };
  remedialTitle: string;
  remedialType: 'ESSAY' | 'MCQ';
  remedialMaxMark: string;
  remedialInstructions: string;
  assigning: boolean;
  onTitleChange: (value: string) => void;
  onTypeChange: (value: 'ESSAY' | 'MCQ') => void;
  onMaxMarkChange: (value: string) => void;
  onInstructionsChange: (value: string) => void;
  onClose: () => void;
  onSubmit: (e: React.FormEvent) => void;
}

export function RemedialAssignModal({
  assignTarget,
  remedialTitle,
  remedialType,
  remedialMaxMark,
  remedialInstructions,
  assigning,
  onTitleChange,
  onTypeChange,
  onMaxMarkChange,
  onInstructionsChange,
  onClose,
  onSubmit,
}: RemedialAssignModalProps) {
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-xs">
      <div className="bg-white rounded-2xl border border-[#EAE7F0] shadow-xl w-full max-w-md overflow-hidden">
        <div className="px-5 py-4 border-b border-[#EAE7F0] flex items-center justify-between bg-[#FAF9FD]">
          <h3 className="text-sm font-bold text-[#1E1B4B]">Confirm Remedial Assignment</h3>
          <button
            type="button"
            onClick={onClose}
            className="p-1 text-[#64748B] hover:text-[#1E1B4B]"
          >
            <X size={16} />
          </button>
        </div>
        <form onSubmit={onSubmit} className="p-5 space-y-3.5">
          <div className="p-3 rounded-xl bg-[#F4F0FF] border border-[#DDD4F4] text-xs text-[#4C1D95]">
            Target Topic: <strong>{assignTarget.topic.name}</strong>
            {assignTarget.student ? (
              <>
                <br />
                Student: <strong>{assignTarget.student.name}</strong> (
                {assignTarget.student.score.toFixed(1)}%)
              </>
            ) : (
              <>
                <br />
                Audience: Entire assigned class cohort
              </>
            )}
          </div>

          <div>
            <label className="block text-[11px] font-bold text-[#334155] uppercase mb-1">
              Assignment Title *
            </label>
            <input
              type="text"
              required
              value={remedialTitle}
              onChange={(e) => onTitleChange(e.target.value)}
              className="w-full px-3 py-2 text-xs border border-[#EAE7F0] rounded-xl"
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-[11px] font-bold text-[#334155] uppercase mb-1">
                Type
              </label>
              <select
                value={remedialType}
                onChange={(e) => onTypeChange(e.target.value as 'ESSAY' | 'MCQ')}
                className="w-full px-3 py-2 text-xs border border-[#EAE7F0] rounded-xl bg-white"
              >
                <option value="ESSAY">ESSAY / Structured Task</option>
                <option value="MCQ">MCQ Revision Quiz</option>
              </select>
            </div>
            <div>
              <label className="block text-[11px] font-bold text-[#334155] uppercase mb-1">
                Max Mark
              </label>
              <input
                type="number"
                min={1}
                max={1000}
                value={remedialMaxMark}
                onChange={(e) => onMaxMarkChange(e.target.value)}
                className="w-full px-3 py-2 text-xs border border-[#EAE7F0] rounded-xl"
              />
            </div>
          </div>

          <div>
            <label className="block text-[11px] font-bold text-[#334155] uppercase mb-1">
              Instructions
            </label>
            <textarea
              rows={3}
              value={remedialInstructions}
              onChange={(e) => onInstructionsChange(e.target.value)}
              className="w-full px-3 py-2 text-xs border border-[#EAE7F0] rounded-xl resize-none"
            />
          </div>

          <div className="flex justify-end gap-2 pt-2 border-t border-[#EAE7F0]">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-xl border border-[#EAE7F0] text-xs font-semibold text-[#64748B]"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={assigning}
              className="px-4 py-2 rounded-xl bg-[#7655C9] text-white text-xs font-bold hover:bg-[#6544B5] disabled:opacity-50"
            >
              {assigning ? 'Assigning...' : 'Publish & Notify'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
