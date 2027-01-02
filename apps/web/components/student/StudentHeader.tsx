'use client';

import React, { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { Search, ChevronDown, Menu, Calendar, History, LogOut } from 'lucide-react';
import { StudentProfile } from './types';
import { useStudentLayout } from './StudentLayoutContext';
import { useAcademicTerm } from '@/context/AcademicTermContext';
import { useStudentAcademicYear } from '@/context/StudentAcademicYearContext';
import { NotificationBell } from '@/components/shared/NotificationBell';
import { performLogout } from '@/lib/auth';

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
    firstName: 'Student',
    lastName: '',
    fullName: 'Student Account',
    email: 'student@lpf.lk',
    initials: 'ST',
    studentCode: 'LPF-ST',
  },
  breadcrumbCurrent = ' Student Assignments',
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
  const { years, selectedYearId, setSelectedYearId, isReadOnlyArchive } = useStudentAcademicYear();
  const [userMenuOpen, setUserMenuOpen] = useState(false);
  const userMenuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    function handleClickOutside(event: MouseEvent) {
      if (userMenuRef.current && !userMenuRef.current.contains(event.target as Node)) {
        setUserMenuOpen(false);
      }
    }
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const handleLogout = () => {
    setUserMenuOpen(false);
    void performLogout('/login');
  };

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

        {years.length > 1 ? (
          <label
            className={`hidden sm:flex items-center gap-1.5 px-2.5 py-1 border rounded-xl text-xs font-bold transition-colors ${
              isReadOnlyArchive
                ? 'bg-amber-50 border-amber-300 text-amber-800'
                : 'bg-[#F4F0FF] border-[#DDD6FE] text-[#7655C9]'
            }`}
            title="Switch academic year to view current or past classes"
          >
            {isReadOnlyArchive ? (
              <History size={13} className="shrink-0" />
            ) : (
              <Calendar size={13} className="shrink-0" />
            )}
            <select
              value={selectedYearId || ''}
              onChange={(e) => setSelectedYearId(e.target.value)}
              aria-label="Select academic year"
              className="bg-transparent text-xs font-bold focus:outline-none cursor-pointer max-w-[190px] truncate"
            >
              {years.map((y) => (
                <option key={y.academicYearId} value={y.academicYearId}>
                  {y.yearName} · {y.className}
                  {y.isActive ? '' : ' (Archive)'}
                </option>
              ))}
            </select>
          </label>
        ) : (
          <div className="hidden sm:flex items-center gap-1.5 px-3 py-1.5 bg-[#F4F0FF] border border-[#DDD6FE] rounded-xl text-xs font-bold text-[#7655C9] max-w-[190px]">
            <Calendar size={13} className="shrink-0" />
            <span className="truncate">{academicTerm}</span>
          </div>
        )}

        {/* Notifications Popover */}
        <NotificationBell />

        {/* User Mini Identity & Dropdown */}
        <div className="relative pl-2 border-l border-gray-200" ref={userMenuRef}>
          <button
            type="button"
            onClick={() => setUserMenuOpen((prev) => !prev)}
            className="flex items-center gap-2.5 p-1 rounded-xl hover:bg-gray-50 transition-colors cursor-pointer"
            aria-label="Account menu"
            aria-expanded={userMenuOpen}
          >
            <div className="w-8 h-8 rounded-full bg-[#7655C9] text-white flex items-center justify-center text-xs font-bold shrink-0">
              {student.initials}
            </div>
            <div className="hidden sm:flex flex-col text-left">
              <span className="text-xs font-bold text-[#1F2937] leading-none">
                {student.fullName}
              </span>
            </div>
            <ChevronDown
              size={14}
              className={`text-gray-400 hidden sm:block transition-transform ${userMenuOpen ? 'rotate-180' : ''}`}
            />
          </button>

          {userMenuOpen && (
            <div className="absolute right-0 mt-2 w-56 bg-white rounded-2xl border border-[#EAE7F0] shadow-xl p-2 z-50">
              <div className="px-3 py-2 border-b border-gray-100 mb-1">
                <p className="text-xs font-bold text-[#1F2937] truncate">{student.fullName}</p>
                <p className="text-[11px] text-gray-400 truncate">{student.email}</p>
                <span className="inline-block mt-1 px-2 py-0.5 rounded-full bg-[#F4F0FF] text-[#7655C9] text-[9px] font-bold">
                  Student · {student.studentCode}
                </span>
              </div>
              <button
                type="button"
                onClick={handleLogout}
                className="w-full flex items-center gap-2 px-3 py-2 text-xs font-semibold text-rose-600 hover:bg-rose-50 rounded-xl transition-colors cursor-pointer"
              >
                <LogOut size={14} />
                <span>Sign Out</span>
              </button>
            </div>
          )}
        </div>
      </div>
    </header>
  );
};
