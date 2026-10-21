'use client';

import React from 'react';
import { Users, School, Layers, UserCheck } from 'lucide-react';
import { KpiStat } from './types';
import { DEFAULT_KPI_STATS } from './data';

interface KpiStatsGridProps {
  stats?: KpiStat[];
}

export const KpiStatsGrid: React.FC<KpiStatsGridProps> = ({
  stats = DEFAULT_KPI_STATS,
}) => {
  const renderIcon = (type: KpiStat['iconType']) => {
    switch (type) {
      case 'students':
        return (
          <div className="w-9 h-9 rounded-xl bg-[#F0EBFA] text-[#7655C9] flex items-center justify-center shrink-0">
            <Users size={18} />
          </div>
        );
      case 'teachers':
        return (
          <div className="w-9 h-9 rounded-xl bg-[#FFF3E4] text-[#C88724] flex items-center justify-center shrink-0">
            <School size={18} />
          </div>
        );
      case 'parents':
        return (
          <div className="w-9 h-9 rounded-xl bg-[#EAF5EE] text-[#25855A] flex items-center justify-center shrink-0">
            <UserCheck size={18} />
          </div>
        );
      case 'groups':
        return (
          <div className="w-9 h-9 rounded-xl bg-[#F0EBFA] text-[#7655C9] flex items-center justify-center shrink-0">
            <Layers size={18} />
          </div>
        );
      default:
        return (
          <div className="w-9 h-9 rounded-xl bg-[#F0EBFA] text-[#7655C9] flex items-center justify-center shrink-0">
            <Users size={18} />
          </div>
        );
    }
  };

  const getBadgeClass = (type: KpiStat['badgeType']) => {
    switch (type) {
      case 'success':
        return 'bg-[#EAF6EF] text-[#218358]';
      case 'warning':
        return 'bg-[#FFF3E4] text-[#C88724]';
      case 'brand':
        return 'bg-[#F0EBFA] text-[#7655C9]';
      default:
        return 'bg-[#F0EBFA] text-[#7655C9]';
    }
  };

  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 md:gap-5">
      {stats.map((stat) => (
        <div
          key={stat.id}
          className="bg-white rounded-2xl border border-[#EAE7F0] p-5 flex flex-col justify-between gap-3 shadow-sm hover:shadow-md hover:-translate-y-0.5 transition-all duration-200"
        >
          {/* Header Row: Icon + Label on left, Badge on right */}
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2.5 min-w-0">
              {renderIcon(stat.iconType)}
              <span className="text-xs md:text-sm font-semibold text-[#777386] truncate">
                {stat.label}
              </span>
            </div>
            <span
              className={`px-2.5 py-0.5 rounded-full text-[11px] font-bold whitespace-nowrap shrink-0 ${getBadgeClass(
                stat.badgeType
              )}`}
            >
              {stat.badgeText}
            </span>
          </div>

          {/* Metric Value */}
          <div className="mt-1">
            <span
              className={`text-2xl md:text-3xl font-extrabold tracking-tight ${
                stat.iconType === 'groups' ? 'text-[#7655C9]' : 'text-[#24212D]'
              }`}
            >
              {stat.value}
            </span>
          </div>

          {/* Subtext */}
          {stat.subtext && (
            <p className="text-[11px] text-[#777386] truncate">
              {stat.subtext}
            </p>
          )}
        </div>
      ))}
    </div>
  );
};

export default KpiStatsGrid;
