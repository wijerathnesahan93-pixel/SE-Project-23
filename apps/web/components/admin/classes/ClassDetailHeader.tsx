'use client';

import React from 'react';
import { Plus, Users, Hash, Compass } from 'lucide-react';
import { ClassCohort } from './types';

interface ClassDetailHeaderProps {
  cohort: ClassCohort;
  onAddTerm: () => void;
  onEnrolStudent: () => void;
}

export const ClassDetailHeader: React.FC<ClassDetailHeaderProps> = ({
  cohort,
  onAddTerm,
  onEnrolStudent,
}) => {
  return (
    <div className="flex flex-col xl:flex-row xl:items-center justify-between gap-4 pb-5 border-b border-[#EAE7F0]">
      {/* Title & Metadata */}
      <div className="min-w-0 flex-1">
        <h2 className="text-xl sm:text-2xl font-extrabold text-[#24212D] tracking-tight">
          {cohort.name}
        </h2>
        
        {/* Responsive Metadata Pills - Never overlaps */}
        <div className="flex flex-wrap items-center gap-2 mt-2.5">
          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-[#F7F6FA] text-xs text-[#777386] font-medium border border-[#EAE7F0]">
            <Hash size={12} className="text-[var(--brand-primary,#7655C9)]" />
            <span>Class Code:</span>
            <strong className="text-[#24212D] font-bold font-mono">{cohort.classCode}</strong>
          </span>

          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-[#F7F6FA] text-xs text-[#777386] font-medium border border-[#EAE7F0]">
            <Compass size={12} className="text-[var(--brand-primary,#7655C9)]" />
            <span>Stream:</span>
            <strong className="text-[#24212D] font-bold">{cohort.stream || 'General'}</strong>
          </span>

          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-[var(--brand-soft,#F0EBFA)] text-xs text-[var(--brand-primary,#7655C9)] font-bold border border-[#E0D5F7]">
            <Users size={12} className="text-[var(--brand-primary,#7655C9)]" />
            <span>Enrolled:</span>
            <strong>{cohort.enrolledCount} Students</strong>
          </span>
        </div>
      </div>

      {/* Action Buttons */}
      <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2 sm:gap-2.5 w-full xl:w-auto shrink-0">
        <button
          type="button"
          onClick={onAddTerm}
          className="flex items-center justify-center gap-1.5 px-3.5 py-2 bg-[var(--brand-soft,#F0EBFA)] text-[var(--brand-primary,#7655C9)] hover:bg-[#E7DFF8] rounded-xl text-xs sm:text-sm font-bold transition-all shadow-2xs cursor-pointer active:scale-95 w-full sm:w-auto"
        >
          <Plus size={16} className="shrink-0" />
          <span>Add Term</span>
        </button>

        <button
          type="button"
          onClick={onEnrolStudent}
          className="flex items-center justify-center gap-1.5 px-4 py-2 bg-[var(--brand-primary,#7655C9)] text-white hover:bg-[var(--brand-strong,#6543B5)] rounded-xl text-xs sm:text-sm font-bold transition-all shadow-xs cursor-pointer active:scale-95 w-full sm:w-auto"
        >
          <Plus size={16} className="shrink-0" />
          <span>Add Student to Class</span>
        </button>
      </div>
    </div>
  );
};

export default ClassDetailHeader;
