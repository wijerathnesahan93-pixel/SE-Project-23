'use client';

import React from 'react';
import { ClassCohort } from './types';
import { ClassCohortCard } from './ClassCohortCard';

interface ClassListSidebarProps {
  cohorts: ClassCohort[];
  selectedCohortId: string;
  onSelectCohort: (id: string) => void;
}

export const ClassListSidebar: React.FC<ClassListSidebarProps> = ({
  cohorts,
  selectedCohortId,
  onSelectCohort,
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
          />
        ))}

        {cohorts.length === 0 && (
          <div className="text-center py-10 px-4 border border-dashed border-[#EAE7F0] rounded-xl">
            <p className="text-sm font-semibold text-[#24212D]">No classes found</p>
            <p className="text-xs text-[#777386] mt-1">
              Create a new class using the button above.
            </p>
          </div>
        )}
      </div>
    </aside>
  );
};
