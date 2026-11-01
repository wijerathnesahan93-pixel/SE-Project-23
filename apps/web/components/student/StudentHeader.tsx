'use client';

import React from 'react';
import Link from 'next/link';
import { Search, Bell, ChevronDown, Menu, Calendar } from 'lucide-react';
import { StudentProfile } from './types';
import { useStudentLayout } from './StudentLayoutContext';
import { useAcademicTerm } from '@/context/AcademicTermContext';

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
  const { toggleMobileOpen } = useStudentLayout();
  const handleToggle = onToggleMobileMenu || toggleMobileOpen;
  const academicTerm = useAcademicTerm();

  return (
    <header className="h-[72px] bg-white/95 backdrop-blur-md border-b border-[#EAE7F0] px-6 sm:px-8 flex items-center justify-between gap-4 sticky top-0 z-30 select-none shadow-[0_1px_3px_rgba(0,0,0,0.02)]">
      {/* Left: Mobile menu button + Breadcrumbs */}
      <div className="flex items-center gap-3 min-w-0">
        <button
          type="button"
          onClick={handleToggle}
          className="lg:hidden text-gray-500 hover:text-gray-800 p-1"
          aria-label="Open mobile menu"
        >
          <Menu size={20} />
        </button>

        <div className="flex items-center gap-2 text-xs font-semibold">
          {breadcrumbParent && (
            <>
              <Link
                href={breadcrumbParent.href}
                className="text-[#6B7280] hover:text-[#7655C9] transition-colors"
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
        <div className="flex-1 max-w-md hidden md:block">
          <div className="relative">
            <Search
              size={16}
              className="absolute left-3.5 top-1/2 -translate-y-1/2 text-gray-400"
            />
            <input
              type="text"
              placeholder={searchPlaceholder}
              value={searchValue || ''}
              onChange={(e) => onSearchChange(e.target.value)}
              className="w-full pl-9 pr-4 py-2 bg-[#F8F9FC] border border-[#EAE7F0] rounded-xl text-xs text-gray-800 placeholder-gray-400 focus:outline-none focus:ring-1 focus:ring-[#7655C9] focus:bg-white transition-all"
            />
          </div>
        </div>
      ) : (
        <div className="flex-1" />
      )}

      {/* Right: Actions, Badges & User summary */}
      <div className="flex items-center gap-3 shrink-0">
        {rightBadge}

        <div className="hidden sm:flex items-center gap-1.5 px-3 py-1.5 bg-[#F4F0FF] border border-[#DDD6FE] rounded-xl text-xs font-bold text-[#7655C9] max-w-[190px]">
          <Calendar size={13} className="shrink-0" />
          <span className="truncate">{academicTerm}</span>
        </div>

        {/* Notifications Icon */}
        <button
          type="button"
          className="relative p-2 text-gray-400 hover:text-gray-600 rounded-xl hover:bg-gray-100 transition-colors"
          title="Notifications"
        >
          <Bell size={18} />
          <span className="absolute top-1.5 right-1.5 w-2 h-2 rounded-full bg-rose-500 ring-2 ring-white" />
        </button>

        {/* User Mini Identity */}
        <div className="flex items-center gap-2.5 pl-2 border-l border-gray-200">
          <div className="w-8 h-8 rounded-full bg-[#7655C9] text-white flex items-center justify-center text-xs font-bold shrink-0">
            {student.initials}
          </div>
          <div className="hidden sm:flex flex-col text-left">
            <span className="text-xs font-bold text-[#1F2937] leading-none">
              {student.fullName}
            </span>
          </div>
          <ChevronDown size={14} className="text-gray-400 hidden sm:block" />
        </div>
      </div>
    </header>
  );
};
