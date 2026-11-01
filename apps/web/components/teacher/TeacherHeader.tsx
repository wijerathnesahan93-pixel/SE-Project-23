'use client';

import React from 'react';
import { Search, Bell, Menu, Calendar } from 'lucide-react';
import { TeacherProfile } from './types';
import { useAcademicTerm } from '@/context/AcademicTermContext';

interface TeacherHeaderProps {
  teacher?: TeacherProfile;
  breadcrumbCurrent?: string;
  searchPlaceholder?: string;
  onOpenMobileMenu?: () => void;
  onSearchChange?: (query: string) => void;
}

export const TeacherHeader: React.FC<TeacherHeaderProps> = ({
  teacher = {
    id: 'usr_teacher',
    firstName: 'Nuwan',
    lastName: 'Pradeep',
    fullName: 'Nuwan Pradeep',
    email: 'nuwan.pradeep@teacher.lpf.lk',
    initials: 'NP',
    roleTitle: 'Senior Specialist',
  },
  breadcrumbCurrent = 'Dashboard',
  searchPlaceholder = 'Search subjects, topics, or materials...',
  onOpenMobileMenu,
  onSearchChange,
}) => {
  const academicPeriodText = useAcademicTerm();

  return (
    <header className="sticky top-0 z-30 h-[72px] bg-white/95 backdrop-blur-md border-b border-[#EAE7F0] px-4 sm:px-8 flex items-center justify-between gap-3 max-w-full w-full shadow-[0_1px_3px_rgba(0,0,0,0.02)]">
      {/* Left: Mobile Drawer Trigger + Breadcrumb */}
      <div className="flex items-center gap-3 min-w-0 flex-1 mr-2">
        {onOpenMobileMenu && (
          <button
            onClick={onOpenMobileMenu}
            className="lg:hidden p-2 rounded-xl border border-[#EAE7F0] text-[#777386] hover:bg-[#F7F6FA] hover:text-[#24212D] transition-colors shrink-0"
            aria-label="Open navigation menu"
          >
            <Menu size={18} />
          </button>
        )}

        <div className="flex items-center text-xs whitespace-nowrap min-w-0 overflow-hidden">
          <span className="text-[#777386] font-medium hidden sm:inline">
            Teacher Portal
          </span>
          <span className="text-[#777386]/40 mx-2 hidden sm:inline">/</span>
          <span className="font-bold text-[#24212D] truncate">{breadcrumbCurrent}</span>
        </div>
      </div>

      {/* Right Controls */}
      <div className="flex items-center gap-2.5 sm:gap-4 shrink-0">
        {/* Quick Search Input */}
        <div className="hidden md:flex items-center gap-2 px-3 py-2 bg-[#F7F6FA] border border-[#EAE7F0] rounded-xl w-60 lg:w-72 transition-all focus-within:border-[var(--brand-primary,#7655C9)] focus-within:bg-white focus-within:ring-2 focus-within:ring-[var(--brand-ring,rgba(118,85,201,0.2))]">
          <Search size={15} className="text-[#777386] shrink-0" />
          <input
            type="text"
            placeholder={searchPlaceholder}
            onChange={(e) => onSearchChange?.(e.target.value)}
            className="w-full bg-transparent border-none outline-none text-xs text-[#24212D] placeholder-[#777386]"
          />
        </div>

        {/* Academic Period Pill */}
        <div className="hidden sm:flex items-center gap-2 px-3 py-1.5 rounded-xl bg-[#F0EBFA] border border-[#DDD4F4] text-xs font-semibold text-[var(--brand-primary,#7655C9)] max-w-[220px]">
          <Calendar size={13} className="shrink-0" />
          <span className="truncate">{academicPeriodText}</span>
        </div>

        {/* Notification Bell */}
        <button
          className="relative p-2 rounded-xl border border-[#EAE7F0] text-[#777386] hover:bg-[#F7F6FA] hover:text-[#24212D] transition-colors"
          title="Notifications"
          aria-label="Notifications"
        >
          <Bell size={17} />
          <span className="absolute top-1.5 right-1.5 w-2 h-2 rounded-full bg-[var(--brand-primary,#7655C9)] ring-2 ring-white" />
        </button>

        {/* User Avatar Mini Pill */}
        <div className="flex items-center gap-2 pl-1 border-l border-[#EAE7F0]">
          <div className="w-9 h-9 rounded-full bg-[var(--brand-primary,#7655C9)] text-white font-bold text-xs flex items-center justify-center shrink-0 shadow-sm">
            {teacher.initials || 'TP'}
          </div>
          <div className="hidden xl:flex flex-col text-left">
            <span className="text-xs font-bold text-[#24212D] leading-none truncate">
              {teacher.fullName}
            </span>
            <span className="text-[10px] text-[#777386] leading-tight truncate mt-0.5">
              Teacher
            </span>
          </div>
        </div>
      </div>
    </header>
  );
};
