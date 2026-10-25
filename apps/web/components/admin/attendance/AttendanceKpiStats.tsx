'use client';

import React from 'react';
import { Users, Radio, CheckCircle, AlertTriangle } from 'lucide-react';

interface AttendanceKpiStatsProps {
  totalStudents: number;
  presentToday: number;
  eligibleCount: number;
  atRiskCount: number;
  activeFilter: 'ALL' | 'ELIGIBLE' | 'AT_RISK';
  onFilterChange: (filter: 'ALL' | 'ELIGIBLE' | 'AT_RISK') => void;
}

export const AttendanceKpiStats: React.FC<AttendanceKpiStatsProps> = ({
  totalStudents,
  presentToday,
  eligibleCount,
  atRiskCount,
  activeFilter,
  onFilterChange,
}) => {
  const turnoutTodayPct = totalStudents > 0 ? Math.round((presentToday / totalStudents) * 100) : 0;
  const eligiblePct = totalStudents > 0 ? Math.round((eligibleCount / totalStudents) * 100) : 0;
  const atRiskPct = totalStudents > 0 ? Math.round((atRiskCount / totalStudents) * 100) : 0;

  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
      {/* 1. Total Enrolled */}
      <button
        type="button"
        onClick={() => onFilterChange('ALL')}
        className={`p-4 rounded-2xl border text-left transition-all cursor-pointer ${
          activeFilter === 'ALL'
            ? 'bg-white border-[var(--brand-primary,#7655C9)] shadow-sm ring-2 ring-[var(--brand-primary,#7655C9)]/20'
            : 'bg-white border-[#EAE7F0] hover:border-[#DDD9E8] shadow-2xs'
        }`}
      >
        <div className="flex items-center justify-between mb-2">
          <span className="text-xs font-semibold text-[#777386]">Class Enrollment</span>
          <div className="w-8 h-8 rounded-lg bg-[var(--brand-soft,#F0EBFA)] text-[var(--brand-primary,#7655C9)] flex items-center justify-center">
            <Users size={16} />
          </div>
        </div>
        <div className="text-2xl font-black text-[#24212D] tracking-tight">{totalStudents}</div>
        <div className="text-[11px] text-[#777386] mt-1 flex items-center gap-1.5">
          <span className="w-1.5 h-1.5 rounded-full bg-blue-500" />
          Active student roster
        </div>
      </button>

      {/* 2. Today's Attendance */}
      <div className="p-4 rounded-2xl border bg-white border-[#EAE7F0] shadow-2xs">
        <div className="flex items-center justify-between mb-2">
          <span className="text-xs font-semibold text-[#777386]">Today's Turnout</span>
          <div className="w-8 h-8 rounded-lg bg-emerald-50 text-emerald-600 flex items-center justify-center">
            <Radio size={16} />
          </div>
        </div>
        <div className="flex items-baseline gap-2">
          <span className="text-2xl font-black text-[#24212D] tracking-tight">{presentToday}</span>
          <span className="text-xs font-bold text-emerald-600">({turnoutTodayPct}%)</span>
        </div>
        <div className="text-[11px] text-emerald-600 font-medium mt-1 flex items-center gap-1.5">
          <span className="relative flex h-2 w-2">
            <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75"></span>
            <span className="relative inline-flex rounded-full h-2 w-2 bg-emerald-500"></span>
          </span>
          Live QR Gate Scanner sync
        </div>
      </div>

      {/* 3. CAIE Eligible */}
      <button
        type="button"
        onClick={() => onFilterChange('ELIGIBLE')}
        className={`p-4 rounded-2xl border text-left transition-all cursor-pointer ${
          activeFilter === 'ELIGIBLE'
            ? 'bg-emerald-50/50 border-emerald-500 shadow-sm ring-2 ring-emerald-500/20'
            : 'bg-white border-[#EAE7F0] hover:border-emerald-300 shadow-2xs'
        }`}
      >
        <div className="flex items-center justify-between mb-2">
          <span className="text-xs font-semibold text-[#777386]">Exam Eligible (≥80%)</span>
          <div className="w-8 h-8 rounded-lg bg-emerald-50 text-emerald-600 flex items-center justify-center">
            <CheckCircle size={16} />
          </div>
        </div>
        <div className="flex items-baseline gap-2">
          <span className="text-2xl font-black text-emerald-700 tracking-tight">{eligibleCount}</span>
          <span className="text-xs font-bold text-emerald-600">({eligiblePct}%)</span>
        </div>
        <div className="text-[11px] text-emerald-700 font-medium mt-1 flex items-center gap-1">
          ✓ Cambridge CAIE Qualified
        </div>
      </button>

      {/* 4. At-Risk Turnout */}
      <button
        type="button"
        onClick={() => onFilterChange('AT_RISK')}
        className={`p-4 rounded-2xl border text-left transition-all cursor-pointer ${
          activeFilter === 'AT_RISK'
            ? 'bg-amber-50/50 border-amber-500 shadow-sm ring-2 ring-amber-500/20'
            : 'bg-white border-[#EAE7F0] hover:border-amber-300 shadow-2xs'
        }`}
      >
        <div className="flex items-center justify-between mb-2">
          <span className="text-xs font-semibold text-[#777386]">At-Risk (&lt;80%)</span>
          <div className="w-8 h-8 rounded-lg bg-amber-50 text-amber-600 flex items-center justify-center">
            <AlertTriangle size={16} />
          </div>
        </div>
        <div className="flex items-baseline gap-2">
          <span className="text-2xl font-black text-amber-700 tracking-tight">{atRiskCount}</span>
          <span className="text-xs font-bold text-amber-600">({atRiskPct}%)</span>
        </div>
        <div className="text-[11px] text-amber-700 font-medium mt-1 flex items-center gap-1">
          ⚠ Requires Attendance Advisory
        </div>
      </button>
    </div>
  );
};
