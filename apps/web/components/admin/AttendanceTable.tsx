'use client';

import React from 'react';
import { ArrowRight, Layers } from 'lucide-react';
import { AttendanceGroupRow } from './types';
import { DEFAULT_ATTENDANCE_GROUPS } from './data';

interface AttendanceTableProps {
  groups?: AttendanceGroupRow[];
  totalGroupsCount?: number;
  loading?: boolean;
  onViewDetails?: (group: AttendanceGroupRow) => void;
  onManageGroups?: () => void;
}

export const AttendanceTable: React.FC<AttendanceTableProps> = ({
  groups = DEFAULT_ATTENDANCE_GROUPS,
  totalGroupsCount = 0,
  loading = false,
  onViewDetails,
  onManageGroups,
}) => {
  return (
    <div className="bg-white rounded-2xl border border-[#EAE7F0] p-4 sm:p-7 shadow-sm flex flex-col gap-4 sm:gap-6 w-full max-w-full min-w-0 overflow-hidden">
      <div className="sm:hidden flex items-center justify-between px-1 text-[11px] text-[#777386] font-medium">
        <span>← Swipe horizontally to view full attendance details →</span>
      </div>
      {/* Table Title */}
      <h2 className="text-xl font-bold text-[#24212D] tracking-tight">
        Attendance by Academic Level and Group
      </h2>

      {/* Responsive Table Container */}
      <div className="w-full max-w-full min-w-0 overflow-x-auto rounded-xl">
        <table className="w-full min-w-[640px] text-left border-separate border-spacing-y-2.5">
          <thead>
            <tr className="text-[11px] font-bold text-[#777386] tracking-wider uppercase">
              <th className="pb-2 px-4">Academic Group</th>
              <th className="pb-2 px-4">Students</th>
              <th className="pb-2 px-4">Turnout</th>
              <th className="pb-2 px-4">Term Average</th>
              <th className="pb-2 px-4 text-center">Action</th>
            </tr>
          </thead>
          <tbody>
            {loading ? (
              // Shimmer loading rows
              [1, 2].map((i) => (
                <tr key={i} className="animate-pulse bg-[#FBFBFE]">
                  <td className="py-4 px-4 rounded-l-xl border-y border-l border-[#F0EDF5]">
                    <div className="flex flex-col gap-1.5">
                      <div className="w-36 h-3.5 bg-[#EAE7F0] rounded" />
                      <div className="w-24 h-2.5 bg-[#F0EDF5] rounded" />
                    </div>
                  </td>
                  <td className="py-4 px-4 border-y border-[#F0EDF5]">
                    <div className="w-12 h-3.5 bg-[#EAE7F0] rounded" />
                  </td>
                  <td className="py-4 px-4 border-y border-[#F0EDF5]">
                    <div className="w-16 h-3.5 bg-[#EAE7F0] rounded" />
                  </td>
                  <td className="py-4 px-4 border-y border-[#F0EDF5]">
                    <div className="w-20 h-5 bg-[#EAE7F0] rounded-full" />
                  </td>
                  <td className="py-4 px-4 rounded-r-xl border-y border-r border-[#F0EDF5] text-center">
                    <div className="w-16 h-6 bg-[#F0EDF5] rounded-lg mx-auto" />
                  </td>
                </tr>
              ))
            ) : groups.length === 0 ? (
              // Real empty state when zero groups configured
              <tr>
                <td colSpan={5} className="py-12 text-center bg-[#FAF9FC] rounded-xl border border-dashed border-[#EAE7F0]">
                  <div className="flex flex-col items-center justify-center gap-2">
                    <div className="w-10 h-10 rounded-full bg-[var(--brand-soft,#F0EBFA)] text-[var(--brand-primary,#7655C9)] flex items-center justify-center">
                      <Layers size={18} />
                    </div>
                    <span className="text-sm font-bold text-[#24212D]">No academic groups configured yet</span>
                    <span className="text-xs text-[#777386]">Turnouts will appear once class cohorts are active.</span>
                  </div>
                </td>
              </tr>
            ) : (
              // Live real database groups
              groups.map((group) => (
                <tr
                  key={group.id}
                  className="bg-[#FBFBFE] hover:bg-[#F3EEFC] transition-colors rounded-xl shadow-xs"
                >
                  {/* Academic Group & Level Label */}
                  <td className="py-3.5 px-4 rounded-l-xl border-y border-l border-[#F0EDF5]">
                    <div className="flex flex-col">
                      <span className="font-bold text-sm text-[#24212D]">{group.groupName}</span>
                      <span className="text-[11px] text-[#777386] font-medium">{group.facultySubtitle}</span>
                    </div>
                  </td>

                  {/* Student Count */}
                  <td className="py-3.5 px-4 border-y border-[#F0EDF5] text-sm font-semibold text-[#24212D]">
                    {group.studentCount}
                  </td>

                  {/* Turnout Percentage */}
                  <td className="py-3.5 px-4 border-y border-[#F0EDF5] text-[13px] font-bold text-[#218358] whitespace-nowrap">
                    {group.turnoutText}
                  </td>

                  {/* Term Average Status Pill */}
                  <td className="py-3.5 px-4 border-y border-[#F0EDF5] whitespace-nowrap">
                    <span
                      className={`inline-flex items-center px-3 py-1 rounded-full text-xs font-semibold ${
                        group.termAverageStatus === 'eligible'
                          ? 'bg-[#EAF6EF] text-[#218358]'
                          : 'bg-[#FFF3E4] text-[#C88724]'
                      }`}
                    >
                      {group.termAverageText}
                    </span>
                  </td>

                  {/* Action Button */}
                  <td className="py-3.5 px-4 rounded-r-xl border-y border-r border-[#F0EDF5] text-center whitespace-nowrap">
                    <button
                      onClick={() => onViewDetails?.(group)}
                      className="inline-flex items-center justify-center px-5 py-1.5 rounded-lg bg-[var(--brand-soft,#F0EBFA)] text-[var(--brand-primary,#7655C9)] text-xs font-bold hover:bg-[var(--brand-soft,#F0EBFA)] transition-colors"
                    >
                      Details
                    </button>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      {/* Table Footer Banner Container */}
      <div className="bg-[#FAF9FC] border border-[#F0EDF5] rounded-xl px-5 py-3 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 text-xs">
        <span className="text-[#777386]">
          {loading ? 'Refreshing live attendance records...' : `Showing ${groups.length} of ${totalGroupsCount} custom academic levels and groups`}
        </span>
        <button
          onClick={onManageGroups}
          className="font-bold text-[var(--brand-primary,#7655C9)] hover:text-[#6543B5] inline-flex items-center gap-1.5 transition-colors cursor-pointer"
        >
          <span>Manage Classes & Cohorts</span>
          <ArrowRight size={14} />
        </button>
      </div>
    </div>
  );
};

export default AttendanceTable;
