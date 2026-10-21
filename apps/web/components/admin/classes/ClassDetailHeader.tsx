'use client';

import React from 'react';
import { Plus } from 'lucide-react';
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
    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-5 border-b border-[#EAE7F0]">
      {/* Title & Metadata */}
      <div className="min-w-0">
        <h2 className="text-xl font-bold text-[#24212D] tracking-tight">
          {cohort.name}
        </h2>
        <div className="text-xs text-[#777386] mt-1 flex flex-wrap sm:flex-nowrap items-center gap-2 whitespace-nowrap">
          <span>
            Class Code: <strong className="text-[#24212D] font-medium">{cohort.classCode}</strong>
          </span>
          <span className="text-[#EAE7F0]">|</span>
          <span>
            Stream: <strong className="text-[#24212D] font-medium">{cohort.stream}</strong>
          </span>
          <span className="text-[#EAE7F0]">|</span>
          <span>
            Enrolled: <strong className="text-[#24212D] font-medium">{cohort.enrolledCount} Students</strong>
          </span>
        </div>
      </div>

      {/* Action Buttons */}
      <div className="flex items-center gap-2.5 shrink-0">
        <button
          type="button"
          onClick={onAddTerm}
          className="flex items-center gap-1.5 px-4 py-2 bg-[#F0EBFA] text-[#7655C9] hover:bg-[#E7DFF8] rounded-lg text-xs sm:text-sm font-semibold transition-colors duration-150 shadow-2xs"
        >
          <Plus size={16} className="shrink-0" />
          <span>Add Term</span>
        </button>

        <button
          type="button"
          onClick={onEnrolStudent}
          className="flex items-center gap-1.5 px-4 py-2 bg-[#7655C9] text-white hover:bg-[#6543B5] rounded-lg text-xs sm:text-sm font-semibold transition-colors duration-150 shadow-xs"
        >
          <Plus size={16} className="shrink-0" />
          <span>Enrol Student</span>
        </button>
      </div>
    </div>
  );
};
