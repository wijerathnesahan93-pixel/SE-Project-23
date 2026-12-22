'use client';

import React from 'react';
import Link from 'next/link';
import { Calendar, ArrowRight } from 'lucide-react';
import { AcademicTermItem } from './types';

interface ClassTermsSectionProps {
  terms: AcademicTermItem[];
}

export const ClassTermsSection: React.FC<ClassTermsSectionProps> = ({ terms }) => {
  const countDisplay = String(terms.length).padStart(2, '0');

  return (
    <div className="pt-5">
      {/* Section Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 mb-3.5">
        <div>
          <h3 className="text-xs font-bold uppercase tracking-wider text-[#24212D]">
            Shared Academic Terms — All Classes ({countDisplay})
          </h3>
          <p className="text-[11px] text-[#777386] mt-0.5">
            Terms are managed centrally for the entire school year and apply automatically to all classes.
          </p>
        </div>
        <Link
          href="/admin/academic-calendar"
          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[var(--brand-soft,#F0EBFA)] text-[var(--brand-primary,#7655C9)] hover:bg-[#E7DFF8] text-xs font-semibold transition-colors shrink-0 w-fit"
        >
          <Calendar size={13} />
          <span>Manage in Calendar</span>
          <ArrowRight size={13} />
        </Link>
      </div>

      {/* Read-Only Shared Terms Cards */}
      <div className="flex flex-col gap-3">
        {terms.map((term, index) => {
          const isCurrent = term.isCurrentSession === true && term.status === 'in-progress';
          const termBadge = `T${term.termNumber || index + 1}`;

          return (
            <div
              key={term.id}
              className={`rounded-xl p-3.5 transition-all flex flex-col md:flex-row md:items-center justify-between gap-3 ${
                isCurrent
                  ? 'border-2 border-[var(--brand-primary,#7655C9)] bg-[#FAF9FD] shadow-2xs'
                  : 'border border-[#EAE7F0] bg-white'
              }`}
            >
              {/* Left Column: Badge & Title */}
              <div className="flex items-center gap-3 min-w-0 md:w-5/12">
                <div
                  className={`w-8 h-8 rounded-lg flex items-center justify-center font-bold text-xs shrink-0 ${
                    isCurrent
                      ? 'bg-[var(--brand-primary,#7655C9)] text-white shadow-xs'
                      : term.status === 'completed'
                      ? 'bg-[#DCFCE7] text-[#15803D]'
                      : 'bg-[var(--brand-soft,#F0EBFA)] text-[var(--brand-primary,#7655C9)]'
                  }`}
                >
                  {termBadge}
                </div>
                <div className="min-w-0">
                  <h4
                    className={`text-sm font-bold truncate leading-snug ${
                      isCurrent ? 'text-[var(--brand-primary,#7655C9)]' : 'text-[#24212D]'
                    }`}
                  >
                    {term.termName}
                  </h4>
                  <p
                    className={`text-xs truncate mt-0.5 ${
                      isCurrent ? 'text-[var(--brand-primary,#7655C9)] font-medium' : 'text-[#777386]'
                    }`}
                  >
                    {term.cycleCode}
                  </p>
                </div>
              </div>

              {/* Center Column: Date Range */}
              <div className="md:w-4/12 min-w-0">
                <p className="text-xs font-bold text-[#24212D] truncate">
                  {term.dateRange}
                </p>
                <p className="text-xs text-[#777386] truncate mt-0.5">
                  {term.dateNote || 'Academic Session Dates'}
                </p>
              </div>

              {/* Right Column: Status Badge */}
              <div className="flex items-center justify-between md:justify-end gap-2.5 shrink-0 pt-2 md:pt-0 border-t md:border-t-0 border-[#EAE7F0]">
                {term.status === 'completed' ? (
                  <span className="px-2.5 py-1 bg-[#DCFCE7] text-[#16A34A] text-xs font-semibold rounded-full">
                    Completed
                  </span>
                ) : term.status === 'in-progress' ? (
                  <span className="px-2.5 py-1 bg-[#FEF3C7] text-[#D97706] text-xs font-semibold rounded-full">
                    In Progress
                  </span>
                ) : (
                  <span className="px-2.5 py-1 bg-[var(--brand-soft,#F0EBFA)] text-[var(--brand-primary,#7655C9)] text-xs font-semibold rounded-full">
                    Upcoming
                  </span>
                )}
              </div>
            </div>
          );
        })}

        {terms.length === 0 && (
          <div className="text-center py-6 border border-dashed border-[#EAE7F0] rounded-xl bg-[#FAF9FD]">
            <p className="text-xs font-semibold text-[#24212D]">No shared academic terms configured yet</p>
            <p className="text-xs text-[#777386] mt-0.5">
              Go to <Link href="/admin/academic-calendar" className="text-[var(--brand-primary,#7655C9)] font-semibold hover:underline">Academic Calendar &amp; Promotions</Link> to add Term 1, Term 2, and Term 3.
            </p>
          </div>
        )}
      </div>
    </div>
  );
};
