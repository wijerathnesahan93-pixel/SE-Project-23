'use client';

import React from 'react';
import { ArrowRight } from 'lucide-react';
import { AttendanceGroupRow } from './types';
import { DEFAULT_ATTENDANCE_GROUPS } from './data';

interface AttendanceTableProps {
  groups?: AttendanceGroupRow[];
  totalGroupsCount?: number;
  onViewDetails?: (group: AttendanceGroupRow) => void;
  onManageGroups?: () => void;
}

export const AttendanceTable: React.FC<AttendanceTableProps> = ({
  groups = DEFAULT_ATTENDANCE_GROUPS,
  totalGroupsCount = 12,
  onViewDetails,
  onManageGroups,
}) => {
  return (
    <div className="bg-white rounded-2xl border border-[#EAE7F0] p-6 shadow-sm flex flex-col gap-5">
      {/* Table Title */}
      <div className="flex items-center justify-between">
        <h2 className="text-lg font-bold text-[#24212D] tracking-tight">
          Attendance by Academic Level and Group
        </h2>
      </div>

      {/* Responsive Table Container */}
      <div className="overflow-x-auto -mx-6 px-6">
        <table className="w-full min-w-[620px] text-left border-collapse">
          <thead>
            <tr className="border-b border-[#EAE7F0] text-[11px] font-bold text-[#777386] tracking-wider uppercase">
              <th className="pb-3.5 pr-4">Academic Group</th>
              <th className="pb-3.5 px-4">Students</th>
              <th className="pb-3.5 px-4">Turnout</th>
              <th className="pb-3.5 px-4">Term Average</th>
              <th className="pb-3.5 pl-4 text-right">Action</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#F5F2F8]">
            {groups.map((group) => (
              <tr
                key={group.id}
                className="hover:bg-[#F7F6FA]/50 transition-colors"
              >
                {/* Academic Group Name + Faculty Stream */}
                <td className="py-4 pr-4">
                  <div className="font-bold text-sm text-[#24212D]">
                    {group.groupName}
                  </div>
                  <div className="text-xs text-[#777386] mt-0.5">
                    {group.facultySubtitle}
                  </div>
                </td>

                {/* Students Count */}
                <td className="py-4 px-4 text-sm font-semibold text-[#24212D] whitespace-nowrap">
                  {group.studentCount} Students
                </td>

                {/* Turnout Percentage */}
                <td className="py-4 px-4 text-sm font-bold text-[#218358] whitespace-nowrap">
                  {group.turnoutText}
                </td>

                {/* Term Average Status Pill */}
                <td className="py-4 px-4 whitespace-nowrap">
                  <span
                    className={`inline-flex items-center px-2.5 py-1 rounded-md text-xs font-semibold ${
                      group.termAverageStatus === 'eligible'
                        ? 'bg-[#EAF6EF] text-[#218358]'
                        : 'bg-[#FFF3E4] text-[#C88724]'
                    }`}
                  >
                    {group.termAverageText}
                  </span>
                </td>

                {/* Action Button */}
                <td className="py-4 pl-4 text-right whitespace-nowrap">
                  <button
                    onClick={() => onViewDetails?.(group)}
                    className="inline-flex items-center justify-center px-4 py-1.5 rounded-lg border border-[#EAE7F0] bg-white text-[#7655C9] text-xs font-bold hover:bg-[#F0EBFA] hover:border-[#7655C9]/30 transition-all shadow-2xs"
                  >
                    Details
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {/* Table Footer Banner */}
      <div className="pt-4 border-t border-[#F5F2F8] flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 text-xs">
        <span className="text-[#777386]">
          Showing {groups.length} of {totalGroupsCount} custom academic levels and groups
        </span>
        <button
          onClick={onManageGroups}
          className="font-bold text-[#7655C9] hover:text-[#6543B5] inline-flex items-center gap-1 transition-colors cursor-pointer"
        >
          <span>Manage All Groups in Module 04</span>
          <ArrowRight size={14} />
        </button>
      </div>
    </div>
  );
};

export default AttendanceTable;
