'use client';

import React from 'react';
import { Plus } from 'lucide-react';

interface EmptyCohortsStateProps {
  hasAnyCohorts: boolean;
  onCreateClass: () => void;
}

export function EmptyCohortsState({ hasAnyCohorts, onCreateClass }: EmptyCohortsStateProps) {
  return (
    <div className="bg-white border border-[#EAE7F0] rounded-2xl flex-1 flex flex-col items-center justify-center p-12 text-center shadow-2xs min-h-[420px]">
      <div className="w-16 h-16 rounded-2xl bg-[var(--brand-soft,#F0EBFA)] flex items-center justify-center mb-4">
        <svg
          width="32"
          height="32"
          viewBox="0 0 24 24"
          fill="none"
          stroke="#7655C9"
          strokeWidth="1.5"
          strokeLinecap="round"
          strokeLinejoin="round"
        >
          <path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2" />
          <circle cx="9" cy="7" r="4" />
          <path d="M23 21v-2a4 4 0 0 0-3-3.87" />
          <path d="M16 3.13a4 4 0 0 1 0 7.75" />
        </svg>
      </div>
      {!hasAnyCohorts ? (
        <>
          <h3 className="text-base font-bold text-[#24212D]">No Classes Created Yet</h3>
          <p className="text-xs text-[#777386] mt-1.5 max-w-xs">
            Click{' '}
            <strong className="text-[var(--brand-primary,#7655C9)]">+ Create New Class</strong> to
            create your first Cambridge class cohort, then configure terms, subjects and students.
          </p>
          <button
            type="button"
            onClick={onCreateClass}
            className="mt-5 flex items-center gap-2 px-5 py-2.5 bg-[var(--brand-primary,#7655C9)] text-white hover:bg-[var(--brand-strong,#6543B5)] rounded-xl text-sm font-bold transition-all shadow-xs"
          >
            <Plus size={16} />
            <span>Create First Cambridge Class</span>
          </button>
        </>
      ) : (
        <>
          <h3 className="text-base font-bold text-[#24212D]">No Class Selected</h3>
          <p className="text-xs text-[#777386] mt-1.5">
            Select a class cohort to view terms, subjects, and students.
          </p>
        </>
      )}
    </div>
  );
}
