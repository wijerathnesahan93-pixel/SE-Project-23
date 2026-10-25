'use client';

import React from 'react';
import { Link2, Plus, RefreshCw, UserCheck } from 'lucide-react';

interface EmptyRelationshipsStateProps {
  isFiltered?: boolean;
  onOpenLinkModal: () => void;
  onResetFilter?: () => void;
}

export const EmptyRelationshipsState: React.FC<EmptyRelationshipsStateProps> = ({
  isFiltered = false,
  onOpenLinkModal,
  onResetFilter,
}) => {
  if (isFiltered) {
    return (
      <div className="bg-white rounded-2xl border border-[#EAE7F0] p-12 text-center flex flex-col items-center justify-center shadow-2xs">
        <div className="w-14 h-14 rounded-2xl bg-[#F7F6FA] text-[#777386] flex items-center justify-center mb-4">
          <RefreshCw size={24} />
        </div>
        <h3 className="text-base font-bold text-[#24212D] mb-1">
          No matching parent-student relationships found
        </h3>
        <p className="text-xs text-[#777386] max-w-md mb-6 leading-relaxed">
          No relationship mappings match your current search query or academic group filter. Try adjusting your search criteria or resetting filters.
        </p>
        {onResetFilter && (
          <button
            onClick={onResetFilter}
            className="px-4 py-2 bg-[var(--brand-soft,#F0EBFA)] text-[var(--brand-primary,#7655C9)] hover:bg-[var(--brand-soft,#F0EBFA)] text-xs font-semibold rounded-xl transition-colors"
          >
            Reset Filters
          </button>
        )}
      </div>
    );
  }

  return (
    <div className="bg-white rounded-2xl border border-[#EAE7F0] p-12 text-center flex flex-col items-center justify-center shadow-2xs">
      <div className="w-16 h-16 rounded-2xl bg-[var(--brand-soft,#F0EBFA)] text-[var(--brand-primary,#7655C9)] flex items-center justify-center mb-4 shadow-sm">
        <Link2 size={30} className="stroke-[2.2]" />
      </div>
      <h3 className="text-base font-bold text-[#24212D] mb-1.5">
        No Parent-Student Relationships Mapped Yet
      </h3>
      <p className="text-xs text-[#777386] max-w-md mb-6 leading-relaxed">
        Connect registered parent accounts with their enrolled children to enable real-time attendance notifications, exam marks access, and academic reports in the Parent Portal.
      </p>
      <button
        onClick={onOpenLinkModal}
        className="flex items-center gap-2 px-5 py-2.5 bg-[var(--brand-primary,#7655C9)] hover:bg-[var(--brand-strong,#6543B5)] text-white text-xs font-semibold rounded-xl shadow-sm transition-all"
      >
        <Plus size={16} />
        <span>Link Parent to Student</span>
      </button>
    </div>
  );
};
