'use client';

import React from 'react';
import { ClassCohort } from './types';

interface ClassCohortCardProps {
  cohort: ClassCohort;
  isSelected: boolean;
  onSelect: (cohortId: string) => void;
}

export const ClassCohortCard: React.FC<ClassCohortCardProps> = ({
  cohort,
  isSelected,
  onSelect,
}) => {
  const getBadgeStyles = () => {
    if (isSelected) {
      return 'bg-[#7655C9] text-white';
    }
    switch (cohort.badgeColor) {
      case 'amber':
        return 'bg-[#FEF3C7] text-[#D97706]';
      case 'indigo':
        return 'bg-[#EDE9FE] text-[#7C3AED]';
      case 'purple':
        return 'bg-[#F0EBFA] text-[#7655C9]';
      case 'green':
        return 'bg-[#DCFCE7] text-[#15803D]';
      default:
        return 'bg-[#F0EBFA] text-[#7655C9]';
    }
  };

  return (
    <div
      onClick={() => onSelect(cohort.id)}
      role="button"
      tabIndex={0}
      onKeyDown={(e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          onSelect(cohort.id);
        }
      }}
      className={`group relative flex items-center justify-between p-3.5 rounded-xl transition-all duration-150 cursor-pointer text-left ${
        isSelected
          ? 'border-2 border-[#7655C9] bg-white shadow-xs ring-1 ring-[#7655C9]/10'
          : 'border border-[#EAE7F0] bg-white hover:border-[#7655C9]/40 hover:bg-[#FAF9FD]'
      }`}
    >
      {/* Left Icon Badge & Text Content */}
      <div className="flex items-center gap-2.5 min-w-0 pr-1.5 flex-1">
        <div
          className={`w-8 h-8 rounded-full flex items-center justify-center font-bold text-xs shrink-0 transition-transform group-hover:scale-105 ${getBadgeStyles()}`}
        >
          {cohort.badgeText}
        </div>
        <div className="min-w-0 flex-1">
          <h4
            className={`text-[13px] font-bold leading-snug truncate ${
              isSelected ? 'text-[#24212D]' : 'text-[#24212D] group-hover:text-[#7655C9]'
            }`}
          >
            {cohort.name}
          </h4>
          <p
            className={`text-[11px] truncate mt-0.5 ${
              isSelected ? 'text-[#7655C9] font-medium' : 'text-[#777386]'
            }`}
          >
            Code: {cohort.classCode} - {cohort.termsSummary}
          </p>
          <p className="text-[11px] font-semibold text-[#24212D] mt-0.5">
            {cohort.enrolledCount} Enrolled Students
          </p>
        </div>
      </div>

      {/* Right Action / Selection Badge */}
      <div className="shrink-0 pl-1">
        {isSelected ? (
          <span className="inline-flex items-center justify-center px-2.5 py-0.5 bg-[#7655C9] text-white text-[10px] font-bold rounded-md uppercase tracking-wider shadow-2xs">
            Selected
          </span>
        ) : (
          <button
            type="button"
            className="px-2 py-0.5 text-xs font-medium text-[#24212D] bg-white border border-[#EAE7F0] rounded-md hover:bg-[#F7F6FA] hover:border-[#7655C9]/40 transition-colors"
          >
            View Class
          </button>
        )}
      </div>
    </div>
  );
};
