'use client';

import React from 'react';
import { Search, Bell, ChevronDown, Menu } from 'lucide-react';
import { AdminUserProfile } from './types';
import { DEFAULT_ADMIN_USER } from './data';

interface AdminHeaderProps {
  user?: AdminUserProfile;
  breadcrumbCurrent?: string;
  academicPeriodText?: string;
  searchPlaceholder?: string;
  onOpenMobileMenu?: () => void;
  onSearchChange?: (query: string) => void;
}

export const AdminHeader: React.FC<AdminHeaderProps> = ({
  user = DEFAULT_ADMIN_USER,
  breadcrumbCurrent = 'Admin Dashboard',
  academicPeriodText = '2026 - Term 2',
  searchPlaceholder = 'Search users, groups, terms...',
  onOpenMobileMenu,
  onSearchChange,
}) => {
  return (
    <header className="sticky top-0 z-30 h-[72px] bg-white/95 backdrop-blur-md border-b border-[#EAE7F0] px-3.5 sm:px-8 flex items-center justify-between gap-2 sm:gap-4 max-w-full w-full shadow-[0_1px_3px_rgba(0,0,0,0.02)]">
      {/* Left: Mobile Drawer Trigger + Breadcrumb */}
      <div className="flex items-center gap-2.5 sm:gap-3 min-w-0 flex-1 mr-2">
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
            Administrator Portal
          </span>
          <span className="text-[#777386]/40 mx-2 hidden sm:inline">/</span>
          <span className="font-bold text-[#24212D] truncate">{breadcrumbCurrent}</span>
        </div>
      </div>

      {/* Right: Search + Active Period + Notifications + Profile Pill */}
      <div className="flex items-center gap-2 sm:gap-3.5 shrink-0">
        {/* Search Input Box */}
        <div className="hidden md:flex items-center gap-2.5 px-3.5 py-2 bg-[#F7F6FA] border border-[#EAE7F0] rounded-xl w-60 lg:w-72 transition-all focus-within:border-[var(--brand-primary,#7655C9)] focus-within:bg-white focus-within:ring-2 focus-within:ring-[var(--brand-ring,rgba(118,85,201,0.2))]">
          <Search size={15} className="text-[#777386] shrink-0" />
          <input
            type="text"
            placeholder={searchPlaceholder}
            onChange={(e) => onSearchChange?.(e.target.value)}
            className="w-full bg-transparent border-none outline-none text-xs text-[#24212D] placeholder-[#777386]"
          />
        </div>

        {/* Notification Bell */}
        <button
          className="relative w-8 h-8 sm:w-9 sm:h-9 rounded-xl border border-[#EAE7F0] bg-white text-[#777386] hover:bg-[#F7F6FA] hover:text-[#24212D] flex items-center justify-center transition-colors shadow-2xs shrink-0"
          aria-label="Notifications"
        >
          <Bell size={16} className="sm:w-[17px] sm:h-[17px]" />
          <span className="absolute top-1.5 right-1.5 sm:top-2 sm:right-2 w-2 h-2 rounded-full bg-[#D95364] ring-2 ring-white" />
        </button>

        {/* User Profile Pill */}
        <div className="flex items-center gap-2 sm:gap-2.5 p-1 sm:pl-1.5 sm:pr-3 sm:py-1 bg-white border border-[#EAE7F0] rounded-full hover:bg-[#F7F6FA] cursor-pointer transition-colors shadow-2xs shrink-0">
          <div className="w-6 h-6 sm:w-7 sm:h-7 rounded-full bg-[var(--brand-primary,#7655C9)] text-white flex items-center justify-center font-bold text-[10px] sm:text-[11px] shrink-0">
            {user.initials}
          </div>
          <span className="text-xs font-semibold text-[#24212D] hidden sm:inline">
            {user.fullName} ({user.portalRole})
          </span>
          <ChevronDown size={14} className="text-[#777386] hidden sm:inline" />
        </div>
      </div>
    </header>
  );
};

export default AdminHeader;
