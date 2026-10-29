'use client';

import React from 'react';
import { User, CheckSquare, BookOpen } from 'lucide-react';
import { UserStats } from './types';

interface UserStatsCardsProps {
  stats: UserStats;
  loading?: boolean;
}

export const UserStatsCards: React.FC<UserStatsCardsProps> = ({ stats, loading = false }) => {
  if (loading) {
    return (
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 md:gap-5">
        {[1, 2, 3, 4].map((i) => (
          <div
            key={i}
            className="bg-white rounded-2xl border border-[#EAE7F0] p-4.5 sm:p-5 flex items-center gap-3.5 shadow-sm animate-pulse"
          >
            <div className="w-11 h-11 rounded-xl bg-[#F0EBFA] shrink-0" />
            <div className="flex flex-col gap-2 flex-1">
              <div className="h-3 bg-[#EAE7F0] rounded w-24" />
              <div className="h-6 bg-[#F0EDF5] rounded w-16" />
            </div>
          </div>
        ))}
      </div>
    );
  }

  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 md:gap-5">
      {/* 1. Student Accounts */}
      <div className="bg-white rounded-2xl border border-[#EAE7F0] p-4.5 sm:p-5 flex items-center gap-3.5 shadow-sm hover:shadow-md hover:-translate-y-0.5 transition-all duration-200">
        <div className="w-11 h-11 rounded-xl bg-[var(--brand-soft,#F0EBFA)] text-[var(--brand-primary,#7655C9)] flex items-center justify-center shrink-0">
          <User size={20} className="stroke-[1.75]" />
        </div>
        <div className="flex flex-col min-w-0">
          <span className="text-xs text-[#777386] font-medium leading-none mb-1.5 truncate">
            Student Accounts
          </span>
          <span className="text-2xl font-extrabold text-[#24212D] tracking-tight leading-none">
            {stats.studentsActive} Active
          </span>
        </div>
      </div>

      {/* 2. Teacher Accounts */}
      <div className="bg-white rounded-2xl border border-[#EAE7F0] p-4.5 sm:p-5 flex items-center gap-3.5 shadow-sm hover:shadow-md hover:-translate-y-0.5 transition-all duration-200">
        <div className="w-11 h-11 rounded-xl bg-[#FFF5E6] text-[#C88724] flex items-center justify-center shrink-0">
          <CheckSquare size={20} className="stroke-[1.75]" />
        </div>
        <div className="flex flex-col min-w-0">
          <span className="text-xs text-[#777386] font-medium leading-none mb-1.5 truncate">
            Teacher Accounts
          </span>
          <span className="text-2xl font-extrabold text-[#24212D] tracking-tight leading-none">
            {stats.teachersActive} Active
          </span>
        </div>
      </div>

      {/* 3. Parent Accounts */}
      <div className="bg-white rounded-2xl border border-[#EAE7F0] p-4.5 sm:p-5 flex items-center gap-3.5 shadow-sm hover:shadow-md hover:-translate-y-0.5 transition-all duration-200">
        <div className="w-11 h-11 rounded-xl bg-[#EAF5EE] text-[#25855A] flex items-center justify-center shrink-0">
          <User size={20} className="stroke-[1.75]" />
        </div>
        <div className="flex flex-col min-w-0">
          <span className="text-xs text-[#777386] font-medium leading-none mb-1.5 truncate">
            Parent Accounts
          </span>
          <span className="text-2xl font-extrabold text-[#24212D] tracking-tight leading-none">
            {stats.parentsActive} Active
          </span>
        </div>
      </div>

      {/* 4. System Administrators */}
      <div className="bg-white rounded-2xl border border-[#EAE7F0] p-4.5 sm:p-5 flex items-center gap-3.5 shadow-sm hover:shadow-md hover:-translate-y-0.5 transition-all duration-200">
        <div className="w-11 h-11 rounded-xl bg-[var(--brand-soft,#F0EBFA)] text-[var(--brand-primary,#7655C9)] flex items-center justify-center shrink-0">
          <BookOpen size={20} className="stroke-[1.75]" />
        </div>
        <div className="flex flex-col min-w-0">
          <span className="text-xs text-[#777386] font-medium leading-none mb-1.5 truncate">
            System Administrators
          </span>
          <span className="text-2xl font-extrabold text-[#24212D] tracking-tight leading-none">
            {stats.adminsActive < 10 && stats.adminsActive > 0 ? `0${stats.adminsActive}` : stats.adminsActive} Active
          </span>
        </div>
      </div>
    </div>
  );
};

export default UserStatsCards;
