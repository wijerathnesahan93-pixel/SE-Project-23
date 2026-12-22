'use client';

import React, { useState } from 'react';
import { Search, GraduationCap, Users, AlertTriangle, CheckCircle2 } from 'lucide-react';
import { AcademicClass } from './types';

interface ClassSelectorSidebarProps {
  classes: AcademicClass[];
  selectedClassId: string;
  onSelectClass: (classId: string) => void;
  isLoading?: boolean;
}

export const ClassSelectorSidebar: React.FC<ClassSelectorSidebarProps> = ({
  classes,
  selectedClassId,
  onSelectClass,
  isLoading = false,
}) => {
  const [searchTerm, setSearchTerm] = useState('');

  const filteredClasses = classes.filter((c) =>
    c.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
    c.level_name.toLowerCase().includes(searchTerm.toLowerCase())
  );

  return (
    <div className="bg-white rounded-2xl border border-[#EAE7F0] shadow-2xs flex flex-col overflow-hidden h-full">
      {/* Sidebar Header */}
      <div className="p-4 border-b border-[#F0EDF5]">
        <div className="flex items-center justify-between mb-3">
          <div className="flex items-center gap-2">
            <div className="w-8 h-8 rounded-lg bg-[var(--brand-soft,#F0EBFA)] text-[var(--brand-primary,#7655C9)] flex items-center justify-center">
              <GraduationCap size={18} />
            </div>
            <div>
              <h2 className="text-sm font-bold text-[#24212D]">Academic Batches</h2>
            </div>
          </div>
          <span className="text-[11px] font-bold px-2 py-0.5 rounded-full bg-[#FAF9FD] text-[#555062] border border-[#EAE7F0]">
            {classes.length} Classes
          </span>
        </div>

        {/* Search Input */}
        <div className="relative">
          <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-[#9A96A8]" />
          <input
            type="text"
            placeholder="Search class or stream..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="w-full pl-9 pr-3 py-1.5 text-xs bg-[#FAF9FD] border border-[#EAE7F0] rounded-lg text-[#24212D] placeholder-[#9A96A8] focus:outline-none focus:border-[var(--brand-primary,#7655C9)] focus:bg-white transition-all"
          />
        </div>
      </div>

      {/* Class List */}
      <div className="flex-1 overflow-y-auto p-2.5 space-y-2 max-h-[calc(100vh-280px)]">
        {isLoading ? (
          <div className="p-6 text-center text-xs text-[#777386] space-y-2">
            <div className="w-5 h-5 border-2 border-[var(--brand-primary,#7655C9)] border-t-transparent rounded-full animate-spin mx-auto" />
            <p>Loading classes...</p>
          </div>
        ) : filteredClasses.length === 0 ? (
          <div className="p-6 text-center text-xs text-[#777386]">
            No matching classes found.
          </div>
        ) : (
          filteredClasses.map((cls) => {
            const isSelected = cls.id === selectedClassId;
            const avgPct = cls.average_percentage || 0;
            const isHealthy = avgPct >= 80;

            return (
              <button
                key={cls.id}
                type="button"
                onClick={() => onSelectClass(cls.id)}
                className={`w-full text-left p-3 rounded-xl transition-all border ${
                  isSelected
                    ? 'bg-[var(--brand-soft,#F0EBFA)] border-[var(--brand-primary,#7655C9)] shadow-xs ring-1 ring-[var(--brand-primary,#7655C9)]'
                    : 'bg-white border-[#F0EDF5] hover:bg-[#FAF9FD] hover:border-[#DDD9E8]'
                }`}
              >
                <div className="flex items-start justify-between gap-2 mb-1.5">
                  <div className="flex-1 min-w-0">
                    <span className="inline-block text-[10px] font-semibold tracking-wide uppercase px-1.5 py-0.5 rounded bg-gray-100 text-[#555062] mb-1">
                      {cls.level_name.split('(')[0].trim()}
                    </span>
                    <h3 className={`text-xs font-bold truncate ${isSelected ? 'text-[var(--brand-primary,#7655C9)]' : 'text-[#24212D]'}`}>
                      {cls.name}
                    </h3>
                  </div>

                  {cls.at_risk_count > 0 ? (
                    <span className="inline-flex items-center gap-1 text-[10px] font-bold text-amber-600 bg-amber-50 px-1.5 py-0.5 rounded border border-amber-200 shrink-0">
                      <AlertTriangle size={10} />
                      {cls.at_risk_count} At-Risk
                    </span>
                  ) : (
                    <span className="inline-flex items-center gap-1 text-[10px] font-bold text-emerald-600 bg-emerald-50 px-1.5 py-0.5 rounded border border-emerald-200 shrink-0">
                      <CheckCircle2 size={10} />
                      All Clear
                    </span>
                  )}
                </div>

                {/* Progress bar and Student Count */}
                <div className="space-y-1 mt-2">
                  <div className="flex items-center justify-between text-[11px]">
                    <span className="flex items-center gap-1 text-[#777386]">
                      <Users size={11} />
                      {cls.student_count} Enrolled
                    </span>
                    <span
                      className={`font-bold ${
                        cls.average_percentage === null || cls.average_percentage === undefined
                          ? 'text-slate-500'
                          : isHealthy
                            ? 'text-emerald-600'
                            : 'text-amber-600'
                      }`}
                    >
                      {cls.average_percentage === null || cls.average_percentage === undefined
                        ? 'No Data'
                        : `${avgPct}% Turnout`}
                    </span>
                  </div>

                  <div className="w-full bg-[#EAE7F0] h-1.5 rounded-full overflow-hidden">
                    <div
                      className={`h-full rounded-full transition-all duration-300 ${
                        cls.average_percentage === null || cls.average_percentage === undefined
                          ? 'bg-slate-300'
                          : isHealthy
                            ? 'bg-emerald-500'
                            : 'bg-amber-500'
                      }`}
                      style={{
                        width: `${
                          cls.average_percentage === null || cls.average_percentage === undefined
                            ? 0
                            : Math.min(avgPct, 100)
                        }%`,
                      }}
                    />
                  </div>
                </div>
              </button>
            );
          })
        )}
      </div>
    </div>
  );
};
