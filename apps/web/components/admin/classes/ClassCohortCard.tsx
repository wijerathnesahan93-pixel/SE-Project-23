'use client';

import React, { useState } from 'react';
import { Pencil, Trash2 } from 'lucide-react';
import { ClassCohort } from './types';

interface ClassCohortCardProps {
  cohort: ClassCohort;
  isSelected: boolean;
  onSelect: (cohortId: string) => void;
  onEdit?: (cohort: ClassCohort) => void;
  onDelete?: (cohort: ClassCohort) => void;
}

export const ClassCohortCard: React.FC<ClassCohortCardProps> = ({
  cohort,
  isSelected,
  onSelect,
  onEdit,
  onDelete,
}) => {
  const [showActions, setShowActions] = useState(false);

  const getBadgeStyles = () => {
    if (isSelected) return 'bg-[var(--brand-primary,#7655C9)] text-white';
    switch (cohort.badgeColor) {
      case 'amber':  return 'bg-[#FEF3C7] text-[#D97706]';
      case 'indigo': return 'bg-[var(--brand-soft,#F0EBFA)] text-[var(--brand-primary,#7655C9)]';
      case 'purple': return 'bg-[var(--brand-soft,#F0EBFA)] text-[var(--brand-primary,#7655C9)]';
      case 'green':  return 'bg-[#DCFCE7] text-[#15803D]';
      case 'blue':   return 'bg-[#DBEAFE] text-[#1D4ED8]';
      default:       return 'bg-[var(--brand-soft,#F0EBFA)] text-[var(--brand-primary,#7655C9)]';
    }
  };

  return (
    <div
      onClick={() => onSelect(cohort.id)}
      role="button"
      tabIndex={0}
      onMouseEnter={() => setShowActions(true)}
      onMouseLeave={() => setShowActions(false)}
      onKeyDown={(e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          onSelect(cohort.id);
        }
      }}
      className={`group relative flex items-center justify-between p-3.5 rounded-xl transition-all duration-150 cursor-pointer text-left ${
        isSelected
          ? 'border-2 border-[var(--brand-primary,#7655C9)] bg-white shadow-xs ring-1 ring-[var(--brand-ring,rgba(118,85,201,0.2))]'
          : 'border border-[#EAE7F0] bg-white hover:border-[var(--brand-primary,#7655C9)]/40 hover:bg-[#FAF9FD]'
      }`}
    >
      {/* Edit / Delete action icons — appear on hover */}
      <div
        className={`absolute top-2 right-2 flex items-center gap-1 transition-all duration-150 z-10 ${
          showActions ? 'opacity-100' : 'opacity-0 pointer-events-none'
        }`}
      >
        <button
          type="button"
          title="Edit class"
          onClick={(e) => {
            e.stopPropagation();
            onEdit?.(cohort);
          }}
          className="w-6 h-6 flex items-center justify-center rounded-md bg-white border border-[#EAE7F0] text-[#777386] hover:text-[var(--brand-primary,#7655C9)] hover:border-[var(--brand-primary,#7655C9)]/40 hover:bg-[var(--brand-soft,#F0EBFA)] transition-colors shadow-2xs"
        >
          <Pencil size={11} />
        </button>
        <button
          type="button"
          title="Delete class"
          onClick={(e) => {
            e.stopPropagation();
            onDelete?.(cohort);
          }}
          className="w-6 h-6 flex items-center justify-center rounded-md bg-white border border-[#EAE7F0] text-[#777386] hover:text-[#DC2626] hover:border-red-200 hover:bg-red-50 transition-colors shadow-2xs"
        >
          <Trash2 size={11} />
        </button>
      </div>

      {/* Left: Badge + Info */}
      <div className="flex items-center gap-2.5 min-w-0 pr-1.5 flex-1">
        <div
          className={`w-8 h-8 rounded-full flex items-center justify-center font-bold text-xs shrink-0 transition-transform group-hover:scale-105 ${getBadgeStyles()}`}
        >
          {cohort.badgeText}
        </div>
        <div className="min-w-0 flex-1">
          <h4
            className={`text-[13px] font-bold leading-snug truncate pr-8 ${
              isSelected ? 'text-[#24212D]' : 'text-[#24212D] group-hover:text-[var(--brand-primary,#7655C9)]'
            }`}
          >
            {cohort.name}
          </h4>
          <p
            className={`text-[11px] truncate mt-0.5 ${
              isSelected ? 'text-[var(--brand-primary,#7655C9)] font-medium' : 'text-[#777386]'
            }`}
          >
            Code: {cohort.classCode}
            {cohort.termsSummary && cohort.termsSummary !== 'No Terms Yet'
              ? ` - ${cohort.termsSummary}`
              : ''}
          </p>
          <p className="text-[11px] font-semibold text-[#24212D] mt-0.5">
            {cohort.enrolledCount} Enrolled Students
          </p>
        </div>
      </div>

      {/* Right: Selected / View Class button */}
      <div className="shrink-0 pl-1">
        {isSelected ? (
          <span className="inline-flex items-center justify-center px-2.5 py-0.5 bg-[var(--brand-primary,#7655C9)] text-white text-[10px] font-bold rounded-md uppercase tracking-wider shadow-2xs">
            Selected
          </span>
        ) : (
          <button
            type="button"
            className="px-2 py-0.5 text-xs font-medium text-[#24212D] bg-white border border-[#EAE7F0] rounded-md hover:bg-[#F7F6FA] hover:border-[var(--brand-primary,#7655C9)]/40 transition-colors whitespace-nowrap"
          >
            View Class
          </button>
        )}
      </div>
    </div>
  );
};
