'use client';

import React from 'react';
import { ClassCohort } from './types';
import { ClassCohortCard } from './ClassCohortCard';

interface ClassListSidebarProps {
  cohorts: ClassCohort[];
  selectedCohortId: string;
  onSelectCohort: (id: string) => void;
  onEditCohort?: (cohort: ClassCohort) => void;
  onDeleteCohort?: (cohort: ClassCohort) => void;
}

export const ClassListSidebar: React.FC<ClassListSidebarProps> = ({
  cohorts,
  selectedCohortId,
  onSelectCohort,
  onEditCohort,
  onDeleteCohort,
}) => {
  const countDisplay = String(cohorts.length).padStart(2, '0');

  return (
    <aside className="bg-white border border-[#EAE7F0] rounded-2xl p-5 shadow-2xs w-full lg:w-[390px] xl:w-[400px] shrink-0">
      {/* Header */}
      <div className="mb-4">
        <h3 className="text-base font-bold text-[#24212D]">
          Created LMS Classes ({countDisplay})
        </h3>
        <p className="text-xs text-[#777386] mt-0.5">
          Click a class to view terms and students
        </p>
      </div>

      {/* Cohorts List */}
      <div className="flex flex-col gap-3">
        {cohorts.map((cohort) => (
          <ClassCohortCard
            key={cohort.id}
            cohort={cohort}
            isSelected={cohort.id === selectedCohortId}
            onSelect={onSelectCohort}
            onEdit={onEditCohort}
            onDelete={onDeleteCohort}
          />
        ))}

        {cohorts.length === 0 && (
          <div className="flex flex-col items-center justify-center text-center py-12 px-4 border border-dashed border-[#D9D2ED] rounded-xl bg-[#FAF9FD]">
            <div className="w-12 h-12 rounded-xl bg-[var(--brand-soft,#F0EBFA)] flex items-center justify-center mb-3">
              <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="#7655C9" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round">
                <rect x="2" y="3" width="20" height="14" rx="2"/>
                <path d="M8 21h8"/>
                <path d="M12 17v4"/>
              </svg>
            </div>
            <p className="text-sm font-bold text-[#24212D]">No Classes Yet</p>
            <p className="text-xs text-[#777386] mt-1 leading-relaxed">
              Use <strong className="text-[var(--brand-primary,#7655C9)]">+ Create New Class</strong> to add your first LMS class cohort.
            </p>
          </div>
        )}
      </div>
    </aside>
  );
};
