'use client';

import React, { useState, useMemo } from 'react';
import { Search, ChevronDown, ChevronRight, ChevronLeft } from 'lucide-react';
import { EnrolledStudent } from './types';

interface ClassStudentsSectionProps {
  students: EnrolledStudent[];
  classTitle: string;
  totalEnrolledCount: number;
  onEditStudent?: (student: EnrolledStudent) => void;
  onUnmapStudent?: (student: EnrolledStudent) => void;
}

export const ClassStudentsSection: React.FC<ClassStudentsSectionProps> = ({
  students,
  classTitle,
  totalEnrolledCount,
  onEditStudent,
  onUnmapStudent,
}) => {
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | 'enrolled' | 'inactive'>('all');
  const [currentPage, setCurrentPage] = useState(1);
  const pageSize = 5;

  // Filter students based on search and status
  const filteredStudents = useMemo(() => {
    return students.filter((student) => {
      const q = searchQuery.toLowerCase().trim();
      const matchesSearch =
        !q ||
        student.firstName.toLowerCase().includes(q) ||
        student.lastName.toLowerCase().includes(q) ||
        student.userCode.toLowerCase().includes(q) ||
        student.email.toLowerCase().includes(q) ||
        student.rfidUid.toLowerCase().includes(q);

      const matchesStatus =
        statusFilter === 'all' || student.status === statusFilter;

      return matchesSearch && matchesStatus;
    });
  }, [students, searchQuery, statusFilter]);

  const totalPages = Math.max(1, Math.ceil(filteredStudents.length / pageSize));
  const currentStudents = useMemo(() => {
    const start = (currentPage - 1) * pageSize;
    return filteredStudents.slice(start, start + pageSize);
  }, [filteredStudents, currentPage, pageSize]);

  const getAvatarBg = (avatarBg?: string) => {
    switch (avatarBg) {
      case 'indigo':
        return 'bg-[var(--brand-soft,#F0EBFA)] text-[var(--brand-primary,#7655C9)]';
      case 'pink':
        return 'bg-[#FCE7F3] text-[#DB2777]';
      case 'blue':
        return 'bg-[#E0F2FE] text-[#0284C7]';
      case 'purple':
      default:
        return 'bg-[var(--brand-soft,#F0EBFA)] text-[var(--brand-primary,#7655C9)]';
    }
  };

  const startRecord = (currentPage - 1) * pageSize + 1;
  const endRecord = Math.min(currentPage * pageSize, totalEnrolledCount);

  return (
    <div className="pt-7">
      {/* Section Header */}
      <h3 className="text-xs font-bold uppercase tracking-wider text-[#24212D] mb-3.5">
        Enrolled Students in This Class ({totalEnrolledCount} Total)
      </h3>

      {/* Filter and Search Bar */}
      <div className="flex flex-col sm:flex-row items-center gap-3 mb-4">
        {/* Search Input */}
        <div className="w-full sm:flex-1 flex items-center gap-2.5 px-3.5 py-2 bg-[#F7F6FA] border border-[#EAE7F0] rounded-xl transition-all focus-within:border-[var(--brand-primary,#7655C9)] focus-within:bg-white focus-within:ring-2 focus-within:ring-[var(--brand-ring,rgba(118,85,201,0.2))]">
          <Search size={15} className="text-[#777386] shrink-0" />
          <input
            type="text"
            placeholder="Search student name or ID..."
            value={searchQuery}
            onChange={(e) => {
              setSearchQuery(e.target.value);
              setCurrentPage(1);
            }}
            className="w-full bg-transparent border-none outline-none text-xs text-[#24212D] placeholder-[#777386]"
          />
        </div>

        {/* Status Dropdown */}
        <div className="relative w-full sm:w-auto min-w-[210px]">
          <select
            value={statusFilter}
            onChange={(e) => {
              setStatusFilter(e.target.value as 'all' | 'enrolled' | 'inactive');
              setCurrentPage(1);
            }}
            aria-label="Filter students by status"
            className="w-full appearance-none px-3.5 py-2 pr-9 bg-white border border-[#EAE7F0] rounded-xl text-xs font-medium text-[#24212D] cursor-pointer hover:border-[var(--brand-primary,#7655C9)]/40 focus:outline-none focus:ring-2 focus:ring-[var(--brand-ring,rgba(118,85,201,0.2))]"
          >
            <option value="all">Status: All Enrolled Students ({totalEnrolledCount})</option>
            <option value="enrolled">Status: Enrolled Only</option>
            <option value="inactive">Status: Inactive</option>
          </select>
          <ChevronDown
            size={14}
            className="absolute right-3 top-1/2 -translate-y-1/2 text-[#777386] pointer-events-none"
          />
        </div>

        {/* Filter Trigger Button */}
        <button
          type="button"
          onClick={() => setCurrentPage(1)}
          className="w-full sm:w-auto px-5 py-2 bg-[var(--brand-primary,#7655C9)] text-white hover:bg-[var(--brand-strong,#6543B5)] rounded-xl text-xs sm:text-sm font-semibold transition-colors duration-150 shadow-2xs shrink-0"
        >
          Filter
        </button>
      </div>

      {/* Students Table */}
      <div className="overflow-x-auto rounded-xl border border-[#EAE7F0] bg-white">
        <table className="w-full text-left border-collapse table-fixed min-w-[640px]">
          <thead>
            <tr className="border-b border-[#EAE7F0] bg-[#FAF9FD]/50">
              <th className="py-2.5 px-3 w-[27%] text-[11px] font-bold text-[#777386] uppercase tracking-wider whitespace-nowrap">
                Student Name and ID
              </th>
              <th className="py-2.5 px-3 w-[25%] text-[11px] font-bold text-[#777386] uppercase tracking-wider whitespace-nowrap">
                Email Address
              </th>
              <th className="py-2.5 px-3 w-[18%] text-[11px] font-bold text-[#777386] uppercase tracking-wider whitespace-nowrap">
                Digital QR Token
              </th>
              <th className="py-2.5 px-3 w-[14%] text-[11px] font-bold text-[#777386] uppercase tracking-wider text-center whitespace-nowrap">
                Status
              </th>
              <th className="py-2.5 px-3 w-[16%] text-[11px] font-bold text-[#777386] uppercase tracking-wider text-right whitespace-nowrap">
                Actions
              </th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#F0EDF5]">
            {currentStudents.map((student) => {
              const fullName = `${student.firstName} ${student.lastName}`;
              const initials =
                student.initials ||
                `${student.firstName[0] || ''}${student.lastName[0] || ''}`.toUpperCase();

              return (
                <tr
                  key={student.id}
                  className="hover:bg-[#FAF9FD] transition-colors"
                >
                  {/* Name and ID */}
                  <td className="py-2.5 px-3">
                    <div className="flex items-center gap-2.5">
                      <div
                        className={`w-7 h-7 rounded-full flex items-center justify-center font-bold text-xs shrink-0 ${getAvatarBg(
                          student.avatarBg
                        )}`}
                      >
                        {initials}
                      </div>
                      <div className="min-w-0">
                        <p className="text-xs font-bold text-[#24212D] truncate">
                          {fullName}
                        </p>
                        <p className="text-[11px] font-medium text-[var(--brand-primary,#7655C9)] mt-0.5">
                          ID: {student.userCode}
                        </p>
                      </div>
                    </div>
                  </td>

                  {/* Email */}
                  <td className="py-2.5 px-3 text-xs text-[#777386] truncate">
                    {student.email}
                  </td>

                  {/* RFID Card UID */}
                  <td className="py-2.5 px-3 text-xs font-bold text-[#24212D] tracking-wide font-mono whitespace-nowrap">
                    {student.rfidUid}
                  </td>

                  {/* Status Badge */}
                  <td className="py-2.5 px-3 text-center">
                    {student.status === 'enrolled' ? (
                      <span className="inline-flex items-center px-2 py-0.5 rounded-full text-xs font-semibold bg-[#DCFCE7] text-[#15803D]">
                        Enrolled
                      </span>
                    ) : (
                      <span className="inline-flex items-center px-2 py-0.5 rounded-full text-xs font-semibold bg-[#F3F4F6] text-[#6B7280]">
                        Inactive
                      </span>
                    )}
                  </td>

                  {/* Action Buttons */}
                  <td className="py-2.5 px-3 text-right">
                    <div className="flex items-center justify-end gap-1.5">
                      <button
                        type="button"
                        onClick={() => onEditStudent?.(student)}
                        className="px-2 py-1 text-xs font-medium text-[#24212D] bg-white border border-[#EAE7F0] rounded-md hover:bg-gray-50 transition-colors shadow-2xs"
                      >
                        Edit
                      </button>
                      <button
                        type="button"
                        onClick={() => onUnmapStudent?.(student)}
                        className="px-2 py-1 text-xs font-medium text-[#DC2626] bg-[#FEF2F2] border border-[#FEE2E2] rounded-md hover:bg-[#FEE2E2] transition-colors shadow-2xs"
                      >
                        Unmap
                      </button>
                    </div>
                  </td>
                </tr>
              );
            })}

            {currentStudents.length === 0 && (
              <tr>
                <td colSpan={5} className="py-8 text-center text-xs text-[#777386]">
                  No enrolled students match your search criteria.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>

      {/* Pagination Footer */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-4 text-xs">
        <p className="text-[#777386]">
          Showing {filteredStudents.length > 0 ? startRecord : 0} to{' '}
          {Math.min(endRecord, filteredStudents.length)} of {totalEnrolledCount} students
          enrolled in {classTitle}
        </p>

        {totalPages > 1 && (
          <div className="flex items-center gap-1.5 self-end sm:self-auto">
            {currentPage > 1 && (
              <button
                type="button"
                onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
                aria-label="Previous page"
                className="w-7 h-7 flex items-center justify-center rounded-md border border-[#EAE7F0] bg-white text-[#24212D] hover:bg-[#F7F6FA] transition-colors"
              >
                <ChevronLeft size={14} />
              </button>
            )}

            {Array.from({ length: totalPages }).map((_, i) => {
              const page = i + 1;
              const isActive = page === currentPage;
              return (
                <button
                  key={page}
                  type="button"
                  onClick={() => setCurrentPage(page)}
                  className={`w-7 h-7 flex items-center justify-center rounded-md text-xs font-bold transition-colors ${
                    isActive
                      ? 'bg-[var(--brand-primary,#7655C9)] text-white shadow-2xs'
                      : 'border border-[#EAE7F0] bg-white text-[#24212D] hover:bg-[#F7F6FA]'
                  }`}
                >
                  {page}
                </button>
              );
            })}

            {currentPage < totalPages && (
              <button
                type="button"
                onClick={() => setCurrentPage((p) => Math.min(totalPages, p + 1))}
                aria-label="Next page"
                className="w-7 h-7 flex items-center justify-center rounded-md border border-[#EAE7F0] bg-white text-[#24212D] hover:bg-[#F7F6FA] transition-colors"
              >
                <ChevronRight size={14} />
              </button>
            )}
          </div>
        )}
      </div>
    </div>
  );
};
