'use client';

import React from 'react';
import { BookOpen, TrendingUp, AlertTriangle, Users } from 'lucide-react';
import type { PerformanceKPIs } from './types';

interface PerformanceKpiStripProps {
  kpis: PerformanceKPIs;
}

export function PerformanceKpiStrip({ kpis }: PerformanceKpiStripProps) {
  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
      <div className="bg-white rounded-2xl p-5 border border-[#EAE7F0] shadow-[0_1px_3px_rgba(0,0,0,0.02)] flex items-start gap-4 transition-all hover:border-[#DDD4F4]">
        <div className="w-12 h-12 rounded-xl bg-[#F0EBFA] text-[#7655C9] flex items-center justify-center shrink-0">
          <BookOpen size={22} />
        </div>
        <div className="min-w-0">
          <span className="text-xs font-semibold text-[#64748B]">Topics Analysed</span>
          <div className="text-3xl font-extrabold text-[#1E1B4B] tracking-tight mt-0.5">
            {kpis.topicsAnalysed}
          </div>
          <span className="text-[11px] text-[#94A3B8] font-medium block mt-0.5">
            {kpis.topicsAnalysed === 1 ? '1 active topic' : `${kpis.topicsAnalysed} active topics`}
          </span>
        </div>
      </div>

      <div className="bg-white rounded-2xl p-5 border border-[#EAE7F0] shadow-[0_1px_3px_rgba(0,0,0,0.02)] flex items-start gap-4 transition-all hover:border-[#DDD4F4]">
        <div className="w-12 h-12 rounded-xl bg-[#F0EBFA] text-[#7655C9] flex items-center justify-center shrink-0">
          <TrendingUp size={22} />
        </div>
        <div className="min-w-0">
          <span className="text-xs font-semibold text-[#64748B]">Average Mastery</span>
          <div className="text-3xl font-extrabold text-[#1E1B4B] tracking-tight mt-0.5">
            {typeof kpis.averageMastery === 'number' ? kpis.averageMastery.toFixed(1) : kpis.averageMastery}%
          </div>
          <span className="text-[11px] text-[#94A3B8] font-medium block mt-0.5">
            Across evaluated topics
          </span>
        </div>
      </div>

      <div className="bg-white rounded-2xl p-5 border border-[#EAE7F0] shadow-[0_1px_3px_rgba(0,0,0,0.02)] flex items-start gap-4 transition-all hover:border-[#FEE2E2]">
        <div
          className={`w-12 h-12 rounded-xl flex items-center justify-center shrink-0 ${
            kpis.weakTopicsCount > 0 ? 'bg-[#FEE2E2] text-[#DC2626]' : 'bg-[#F1F3F9] text-[#64748B]'
          }`}
        >
          <AlertTriangle size={22} />
        </div>
        <div className="min-w-0">
          <span className="text-xs font-semibold text-[#64748B]">Weak Topics</span>
          <div
            className={`text-3xl font-extrabold tracking-tight mt-0.5 ${
              kpis.weakTopicsCount > 0 ? 'text-[#DC2626]' : 'text-[#1E1B4B]'
            }`}
          >
            {kpis.weakTopicsCount}
          </div>
          <span className="text-[11px] text-[#94A3B8] font-medium block mt-0.5">Below 50%</span>
        </div>
      </div>

      <div className="bg-white rounded-2xl p-5 border border-[#EAE7F0] shadow-[0_1px_3px_rgba(0,0,0,0.02)] flex items-start gap-4 transition-all hover:border-[#DCFCE7]">
        <div
          className={`w-12 h-12 rounded-xl flex items-center justify-center shrink-0 ${
            kpis.studentsNeedingSupportCount > 0
              ? 'bg-[#FEE2E2] text-[#DC2626]'
              : 'bg-[#DCFCE7] text-[#16A34A]'
          }`}
        >
          <Users size={22} />
        </div>
        <div className="min-w-0">
          <span className="text-xs font-semibold text-[#64748B]">Students Needing Support</span>
          <div className="text-3xl font-extrabold text-[#1E1B4B] tracking-tight mt-0.5">
            {kpis.studentsNeedingSupportCount}
          </div>
          <span className="text-[11px] text-[#94A3B8] font-medium block mt-0.5">
            With topic mastery below 50%
          </span>
        </div>
      </div>
    </div>
  );
}
