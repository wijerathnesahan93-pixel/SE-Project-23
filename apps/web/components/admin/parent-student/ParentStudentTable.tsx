'use client';

import React from 'react';
import { ChevronLeft, ChevronRight, Edit3, UserMinus } from 'lucide-react';
import { ParentStudentRelationship } from './types';

interface ParentStudentTableProps {
  relationships: ParentStudentRelationship[];
  currentPage: number;
  totalCount: number;
  pageSize: number;
  onPageChange: (page: number) => void;
  onEditRelationship: (relationship: ParentStudentRelationship) => void;
  onUnlinkRelationship: (relationship: ParentStudentRelationship) => void;
}

// Color generator for parent initials avatar matching Figma design palette
const getAvatarStyles = (initials: string) => {
  const code = (initials.charCodeAt(0) || 0) + (initials.charCodeAt(1) || 0);
  const colorMap = [
    { bg: 'bg-[#D1FAE5]', text: 'text-[#065F46]' }, // Soft Emerald
    { bg: 'bg-[#FEF3C7]', text: 'text-[#92400E]' }, // Soft Amber
    { bg: 'bg-[#E0F2FE]', text: 'text-[#0369A1]' }, // Soft Cyan
    { bg: 'bg-[#DCFCE7]', text: 'text-[#15803D]' }, // Soft Lime
    { bg: 'bg-[var(--brand-soft,#F0EBFA)]', text: 'text-[var(--brand-primary,#7655C9)]' }, // Soft Lilac
  ];
  return colorMap[code % colorMap.length];
};

export const ParentStudentTable: React.FC<ParentStudentTableProps> = ({
  relationships,
  currentPage,
  totalCount,
  pageSize,
  onPageChange,
  onEditRelationship,
  onUnlinkRelationship,
}) => {
  const totalPages = Math.max(1, Math.ceil(totalCount / pageSize));
  const startIndex = (currentPage - 1) * pageSize + 1;
  const endIndex = Math.min(totalCount, currentPage * pageSize);

  return (
    <div className="bg-white rounded-2xl border border-[#EAE7F0] shadow-2xs overflow-hidden flex flex-col w-full max-w-full min-w-0">
      <div className="sm:hidden flex items-center justify-between px-4 py-2 border-b border-[#EAE7F0] text-[11px] text-[#777386] font-medium bg-[#FAF9FD]">
        <span>← Swipe horizontally to view full table columns →</span>
      </div>
      {/* Table Container */}
      <div className="w-full max-w-full min-w-0 overflow-x-auto rounded-xl">
        <table className="w-full min-w-[760px] text-left border-collapse">
          {/* Table Header */}
          <thead>
            <tr className="border-b border-[#EAE7F0] bg-[#F7F6FA]/50 text-[11px] font-bold tracking-wider text-[#777386] uppercase select-none">
              <th className="py-4 px-6 w-[22%]">Parent Account</th>
              <th className="py-4 px-6 w-[22%]">Contact & Email</th>
              <th className="py-4 px-6 w-[24%]">Linked Student(s)</th>
              <th className="py-4 px-6 w-[14%]">Student Academic Group</th>
              <th className="py-4 px-6 w-[10%]">Link Status</th>
              <th className="py-4 px-6 w-[8%] text-right">Actions</th>
            </tr>
          </thead>

          {/* Table Body */}
          <tbody className="divide-y divide-[#EAE7F0] text-sm">
            {relationships.map((rel) => {
              const avatar = getAvatarStyles(rel.parentInitials || 'PA');

              // Status badge formatting
              const isMultiChild = rel.linkedStudents.length > 1;
              const statusText = isMultiChild
                ? `${rel.linkedStudents.length} Children OK`
                : rel.linkStatus || 'Verified Link';

              const isVerified =
                rel.verified ||
                statusText.toLowerCase().includes('ok') ||
                statusText.toLowerCase().includes('verified');

              return (
                <tr
                  key={rel.id}
                  className="hover:bg-[#FBFBFE] transition-colors group"
                >
                  {/* Parent Account */}
                  <td className="py-4 px-6 align-middle">
                    <div className="flex items-center gap-3">
                      <div
                        className={`w-9 h-9 rounded-full ${avatar.bg} ${avatar.text} flex items-center justify-center font-bold text-xs shrink-0 shadow-2xs select-none`}
                      >
                        {rel.parentInitials || 'PA'}
                      </div>
                      <div className="min-w-0">
                        <span className="font-bold text-sm text-[#24212D] block truncate">
                          {rel.parentName}
                        </span>
                      </div>
                    </div>
                  </td>

                  {/* Contact & Email */}
                  <td className="py-4 px-6 align-middle">
                    <div className="flex flex-col leading-tight min-w-0">
                      <span className="text-xs font-semibold text-[#24212D] truncate">
                        {rel.parentEmail}
                      </span>
                      {rel.parentPhone && (
                        <span className="text-[11px] text-[#777386] mt-0.5 tracking-tight font-medium">
                          {rel.parentPhone}
                        </span>
                      )}
                    </div>
                  </td>

                  {/* Linked Student(s) */}
                  <td className="py-4 px-6 align-middle">
                    <div className="flex flex-col gap-1.5">
                      {rel.linkedStudents && rel.linkedStudents.length > 0 ? (
                        rel.linkedStudents.map((stu, sIndex) => (
                          <div
                            key={stu.linkId || `${rel.id}-stu-${sIndex}`}
                            className="inline-flex items-center gap-2 bg-[var(--brand-soft,#F0EBFA)] border border-[#E0D5F7] px-3 py-1.5 rounded-xl max-w-fit shadow-2xs"
                          >
                            <div className="w-4.5 h-4.5 rounded-full bg-[var(--brand-primary,#7655C9)] text-white font-bold text-[9px] flex items-center justify-center shrink-0">
                              {stu.studentInitials || 'S'}
                            </div>
                            <span className="text-xs font-semibold text-[var(--brand-primary,#7655C9)] whitespace-nowrap">
                              {isMultiChild && `${sIndex + 1}. `}
                              {stu.studentCode && (
                                <span className="font-mono text-[10px] text-[#777386] font-medium mr-1.5 bg-white px-1.5 py-0.5 rounded border border-[#EAE7F0]">
                                  {stu.studentCode}
                                </span>
                              )}
                              {stu.studentName}
                            </span>
                          </div>
                        ))
                      ) : (
                        <span className="text-xs text-[#777386] italic">
                          No student linked
                        </span>
                      )}
                    </div>
                  </td>

                  {/* Student Academic Group */}
                  <td className="py-4 px-6 align-middle">
                    <div className="flex flex-col gap-1.5 leading-snug">
                      {rel.linkedStudents && rel.linkedStudents.length > 0 ? (
                        rel.linkedStudents.map((stu, sIndex) => (
                          <div
                            key={`grp-${sIndex}`}
                            className="h-[28px] flex items-center"
                          >
                            <span className="text-xs font-bold text-[#24212D]">
                              {stu.academicGroup || rel.academicGroupDisplay || '—'}
                            </span>
                          </div>
                        ))
                      ) : (
                        <span className="text-xs text-[#777386]">—</span>
                      )}
                    </div>
                  </td>

                  {/* Link Status */}
                  <td className="py-4 px-6 align-middle whitespace-nowrap">
                    <span
                      className={`inline-flex items-center px-3 py-1 rounded-full text-xs font-semibold select-none ${
                        isVerified
                          ? 'bg-[#E6F9F0] text-[#10B981] border border-[#A7F3D0]/50'
                          : 'bg-[#FFFBEB] text-[#D97706] border border-[#FDE68A]/60'
                      }`}
                    >
                      {statusText}
                    </span>
                  </td>

                  {/* Actions */}
                  <td className="py-4 px-6 align-middle text-right whitespace-nowrap">
                    <div className="flex items-center justify-end gap-2">
                      <button
                        onClick={() => onEditRelationship(rel)}
                        className="px-3 py-1.5 rounded-lg border border-[#EAE7F0] bg-white hover:bg-[#F7F6FA] hover:border-[#D1CBDD] text-xs font-semibold text-[#24212D] transition-colors shadow-2xs"
                      >
                        Edit
                      </button>
                      <button
                        onClick={() => onUnlinkRelationship(rel)}
                        className="px-3 py-1.5 rounded-lg bg-[#FEE2E2] hover:bg-[#FEE2E2]/80 text-xs font-semibold text-[#DC2626] transition-colors"
                      >
                        Unlink
                      </button>
                    </div>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      {/* Pagination Footer */}
      <div className="p-4 px-6 border-t border-[#EAE7F0] bg-white flex flex-col sm:flex-row items-center justify-between gap-3 text-xs text-[#777386]">
        <div>
          Showing <span className="font-semibold text-[#24212D]">{totalCount > 0 ? startIndex : 0}</span> to{' '}
          <span className="font-semibold text-[#24212D]">{endIndex}</span> of{' '}
          <span className="font-semibold text-[#24212D]">{totalCount}</span> parent-student relationship mappings
        </div>

        {/* Page Switcher */}
        {totalPages > 1 && (
          <div className="flex items-center gap-1.5">
            <button
              onClick={() => onPageChange(currentPage - 1)}
              disabled={currentPage <= 1}
              className="w-8 h-8 rounded-lg border border-[#EAE7F0] bg-white flex items-center justify-center text-[#777386] hover:bg-[#F7F6FA] disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
              aria-label="Previous page"
            >
              <ChevronLeft size={15} />
            </button>

            {Array.from({ length: totalPages }, (_, i) => i + 1).map((p) => {
              const isActive = p === currentPage;
              return (
                <button
                  key={p}
                  onClick={() => onPageChange(p)}
                  className={`w-8 h-8 rounded-lg text-xs font-bold transition-colors ${
                    isActive
                      ? 'bg-[var(--brand-primary,#7655C9)] text-white shadow-xs'
                      : 'border border-[#EAE7F0] bg-white text-[#777386] hover:bg-[#F7F6FA] hover:text-[#24212D]'
                  }`}
                >
                  {p}
                </button>
              );
            })}

            <button
              onClick={() => onPageChange(currentPage + 1)}
              disabled={currentPage >= totalPages}
              className="w-8 h-8 rounded-lg border border-[#EAE7F0] bg-white flex items-center justify-center text-[#777386] hover:bg-[#F7F6FA] disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
              aria-label="Next page"
            >
              <ChevronRight size={15} />
            </button>
          </div>
        )}
      </div>
    </div>
  );
};
