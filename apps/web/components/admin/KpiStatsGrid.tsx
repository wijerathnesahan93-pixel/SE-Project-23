'use client';

import React from 'react';
import { User, Layers, CheckSquare, BookOpen } from 'lucide-react';
import { KpiStat } from './types';
import { DEFAULT_KPI_STATS } from './data';

interface KpiStatsGridProps {
  stats?: KpiStat[];
  loading?: boolean;
}

export const KpiStatsGrid: React.FC<KpiStatsGridProps> = ({
  stats = DEFAULT_KPI_STATS,
  loading = false,
}) => {
  const renderIcon = (type: KpiStat['iconType']) => {
    switch (type) {
      case 'students':
        return (
          <div className="w-10 h-10 rounded-xl bg-[var(--brand-soft,#F0EBFA)] text-[var(--brand-primary,#7655C9)] flex items-center justify-center shrink-0">
            <User size={19} className="stroke-[1.75]" />
          </div>
        );
      case 'teachers':
        return (
          <div className="w-10 h-10 rounded-xl bg-[#FFF5E6] text-[#C88724] flex items-center justify-center shrink-0">
            <CheckSquare size={19} className="stroke-[1.75]" />
          </div>
        );
      case 'parents':
        return (
          <div className="w-10 h-10 rounded-xl bg-[#EAF5EE] text-[#25855A] flex items-center justify-center shrink-0">
            <User size={19} className="stroke-[1.75]" />
          </div>
        );
      case 'groups':
        return (
          <div className="w-10 h-10 rounded-xl bg-[var(--brand-soft,#F0EBFA)] text-[var(--brand-primary,#7655C9)] flex items-center justify-center shrink-0">
            <BookOpen size={19} className="stroke-[1.75]" />
          </div>
        );
      default:
        return (
          <div className="w-10 h-10 rounded-xl bg-[var(--brand-soft,#F0EBFA)] text-[var(--brand-primary,#7655C9)] flex items-center justify-center shrink-0">
            <Layers size={19} className="stroke-[1.75]" />
          </div>
        );
    }
  };

  const getBadgeClass = (type: KpiStat['badgeType']) => {
    switch (type) {
      case 'success':
        return 'bg-[#EAF5EE] text-[#25855A]';
      case 'warning':
        return 'bg-[#FFF5E6] text-[#C88724]';
      case 'brand':
        return 'bg-[var(--brand-soft,#F0EBFA)] text-[var(--brand-primary,#7655C9)]';
      default:
        return 'bg-[#F7F6FA] text-[#777386]';
    }
  };

  if (loading) {
    return (
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5 md:gap-4 animate-pulse">
        {[1, 2, 3, 4].map((i) => (
          <div
            key={i}
            className="bg-white rounded-2xl border border-[#EAE7F0] p-4 sm:p-4.5 flex items-center justify-between gap-2.5 shadow-sm"
          >
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-[#F0EDF7]" />
              <div className="flex flex-col gap-1.5">
                <div className="w-16 h-2.5 bg-[#EAE7F0] rounded" />
                <div className="w-10 h-6 bg-[#E0DCE8] rounded" />
              </div>
            </div>
            <div className="w-16 h-5 bg-[#F0EDF7] rounded-full" />
          </div>
        ))}
      </div>
    );
  }

  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5 md:gap-4">
      {stats.map((stat) => (
        <div
          key={stat.id}
          className="bg-white rounded-2xl border border-[#EAE7F0] p-4 sm:p-4.5 flex items-center justify-between gap-2.5 shadow-sm hover:shadow-md hover:-translate-y-0.5 transition-all duration-200"
        >
          {/* Left: Icon + (Label & Metric Stack) */}
          <div className="flex items-center gap-3 min-w-0">
            {renderIcon(stat.iconType)}
            <div className="flex flex-col min-w-0">
              <span className="text-[11px] text-[#777386] font-medium leading-tight mb-1 whitespace-nowrap">
                {stat.label}
              </span>
              <span
                className={`text-2xl font-extrabold tracking-tight leading-none ${
                  stat.iconType === 'groups' ? 'text-[var(--brand-primary,#7655C9)]' : 'text-[#24212D]'
                }`}
              >
                {stat.value}
              </span>
            </div>
          </div>

          {/* Right: Badge Pill */}
          <span
            className={`px-2.5 py-0.5 rounded-full text-[11px] font-semibold whitespace-nowrap shrink-0 ${getBadgeClass(
              stat.badgeType
            )}`}
          >
            {stat.badgeText}
          </span>
        </div>
      ))}
    </div>
  );
};

export default KpiStatsGrid;
