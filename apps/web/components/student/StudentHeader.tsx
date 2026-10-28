'use client';

import React from 'react';
import Link from 'next/link';
import { Search, Bell, ChevronDown, Menu } from 'lucide-react';
import { StudentProfile } from './types';

interface StudentHeaderProps {
  student?: StudentProfile;
  breadcrumbCurrent?: string;
  breadcrumbParent?: { label: string; href: string };
  searchPlaceholder?: string;
  searchValue?: string;
  onSearchChange?: (val: string) => void;
  onToggleMobileMenu?: () => void;
  rightBadge?: React.ReactNode;
}

export const StudentHeader: React.FC<StudentHeaderProps> = ({
  student = {
    id: 'usr_student',
    firstName: 'Kavindi',
    lastName: 'Perera',
    fullName: 'Kavindi Perera',
    email: 'kavindi.perera@student.lpf.lk',
    initials: 'KP',
    studentCode: 'LPF-ST-0284',
  },
  breadcrumbCurrent = 'Assignments',
  breadcrumbParent = { label: 'Home', href: '/student/assignments' },
  searchPlaceholder = 'Search assignments by title, topic...',
  searchValue,
  onSearchChange,
  onToggleMobileMenu,
  rightBadge,
}) => {
  return (
    <header className="h-[72px] bg-white border-b border-[#EAE7F0] px-6 sm:px-8 flex items-center justify-between gap-4 sticky top-0 z-20 select-none">
      {/* Left: Mobile menu button + Breadcrumbs */}
      <div className="flex items-center gap-3 min-w-0">
        {onToggleMobileMenu && (
          <button
            type="button"
            onClick={onToggleMobileMenu}
            className="lg:hidden text-gray-500 hover:text-gray-800 p-1"
          >
            <Menu size={20} />
          </button>
        )}

        <div className="flex items-center gap-2 text-xs font-semibold">
          {breadcrumbParent && (
            <>
              <Link
                href={breadcrumbParent.href}
                className="text-[#6B7280] hover:text-[#6C5CE7] transition-colors"
              >
                {breadcrumbParent.label}
              </Link>
              <span className="text-[#D1D5DB]">/</span>
            </>
          )}
          <span className="text-[#1F2937] font-bold truncate">
            {breadcrumbCurrent}
          </span>
        </div>
      </div>

      {/* Center: Search input if applicable */}
      {onSearchChange !== undefined ? (
        <div className="hidden md:flex items-center gap-2.5 px-3.5 py-2 rounded-xl bg-[#F8F9FC] border border-gray-200 w-full max-w-md">
          <Search size={15} className="text-[#9CA3AF] shrink-0" />
          <input
            type="text"
            placeholder={searchPlaceholder}
            value={searchValue || ''}
            onChange={(e) => onSearchChange(e.target.value)}
            className="w-full text-xs text-[#1F2937] placeholder-[#9CA3AF] bg-transparent focus:outline-none"
          />
        </div>
      ) : null}

      {/* Right: Actions, Badges & Profile */}
      <div className="flex items-center gap-3 shrink-0">
        {rightBadge}

        {/* Notifications */}
        <button
          type="button"
          title="Notifications"
          className="w-9 h-9 rounded-xl border border-gray-200 bg-white hover:bg-gray-50 flex items-center justify-center text-gray-500 transition-colors relative"
        >
          <Bell size={16} />
          <span className="w-2 h-2 rounded-full bg-rose-500 absolute top-2 right-2 ring-2 ring-white" />
        </button>

        {/* User Pill */}
        <div className="flex items-center gap-2 pl-1 sm:pl-2">
          <div className="w-8 h-8 rounded-full bg-[#6C5CE7] text-white flex items-center justify-center text-xs font-bold shrink-0">
            {student.initials}
          </div>
          <span className="hidden sm:inline text-xs font-bold text-[#1F2937]">
            {student.firstName} {student.lastName ? `${student.lastName[0]}.` : ''}
          </span>
          <ChevronDown size={14} className="text-gray-400" />
        </div>
      </div>
    </header>
  );
};
