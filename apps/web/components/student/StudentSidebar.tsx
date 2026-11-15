'use client';

import React, { useEffect } from 'react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import {
  Home,
  BookOpen,
  FileText,
  BarChart3,
  Calendar,
  FileSpreadsheet,
  Sparkles,
  Lock,
  LogOut,
  GraduationCap,
  X,
} from 'lucide-react';
import { StudentProfile } from './types';
import { useInstitute } from '@/context/InstituteContext';
import { clearAuthSession } from '@/lib/auth';

interface StudentSidebarProps {
  student?: StudentProfile;
  mobileOpen?: boolean;
  onCloseMobile?: () => void;
  isExamLocked?: boolean;
  pendingAssignmentsCount?: number;
}

export const StudentSidebar: React.FC<StudentSidebarProps> = ({
  student = {
    id: 'usr_student',
    firstName: 'Kavindi',
    lastName: 'Perera',
    fullName: 'Kavindi Perera',
    email: 'kavindi.perera@student.lpf.lk',
    initials: 'KP',
    studentCode: 'LPF-ST-0284',
  },
  mobileOpen = false,
  onCloseMobile,
  isExamLocked = false,
  pendingAssignmentsCount = 0,
}) => {
  const pathname = usePathname();
  const { institute } = useInstitute();
  const router = useRouter();

  // Route pre-warming: pre-compiles student subpages in background
  useEffect(() => {
    if (typeof window === 'undefined') return;
    const timer = setTimeout(() => {
      navItems.forEach((item) => {
        try {
          router.prefetch(item.href);
        } catch {}
      });
    }, 500);
    return () => clearTimeout(timer);
  }, [router]);

  const handleLogout = () => {
    clearAuthSession();
    router.push('/login');
  };

  const navItems = [
    { label: 'Home', href: '/student/home', icon: Home },
    { label: 'My Subjects', href: '/student/subjects', icon: BookOpen },
    {
      label: 'Assignments',
      href: '/student/assignments',
      icon: FileText,
      badge: pendingAssignmentsCount > 0 ? String(pendingAssignmentsCount) : undefined,
    },
    { label: 'My Performance', href: '/student/performance', icon: BarChart3 },
    { label: 'Attendance', href: '/student/attendance', icon: Calendar },
    { label: 'Term Reports', href: '/student/reports', icon: FileSpreadsheet },
  ];

  const sidebarContent = (
    <div className="flex flex-col h-full bg-white justify-between select-none">
      {/* Top Brand + Navigation (Scrollable if height constrained) */}
      <div className="flex flex-col flex-1 overflow-y-auto">
        {/* Brand Lockup */}
        <div className="h-[72px] flex items-center justify-between px-5 border-b border-[#EAE7F0] shrink-0">
          <Link href="/student/home" className="flex items-center gap-3 group min-w-0" suppressHydrationWarning>
            {institute.logoUrl ? (
              <div className="h-10 w-10 max-h-[40px] max-w-[40px] flex items-center justify-center shrink-0">
                <img
                  src={institute.logoUrl}
                  alt={institute.name || 'Institute Logo'}
                  className="w-full h-full object-contain"
                  onError={(e) => {
                    (e.currentTarget as HTMLImageElement).style.display = 'none';
                  }}
                />
              </div>
            ) : (
              <div className="w-10 h-10 rounded-xl bg-[#7655C9] flex items-center justify-center text-white shadow-sm shrink-0 group-hover:scale-105 transition-transform">
                <GraduationCap size={22} className="stroke-[2.2]" />
              </div>
            )}
            <div className="flex flex-col min-w-0">
              <span className="text-sm font-bold tracking-tight text-[#1F2937] truncate">
                {institute.name || 'LPF IntelliLearn'}
              </span>
              <span className="text-[11px] font-semibold text-[#7655C9] truncate">
                Student Portal
              </span>
            </div>
          </Link>
          {onCloseMobile && (
            <button
              onClick={onCloseMobile}
              className="lg:hidden text-gray-400 hover:text-gray-700 p-1"
            >
              <X size={20} />
            </button>
          )}
        </div>

        {/* Academic Menu Group */}
        <div className="px-3 pt-5">
          <p className="px-3 text-[10px] font-bold tracking-wider text-[#9CA3AF] uppercase mb-2">
            Academic Menu
          </p>
          <nav className="space-y-1">
            {navItems.map((item) => {
              const Icon = item.icon;
              const isActive = pathname.startsWith(item.href);

              return (
                <Link
                  key={item.label}
                  href={item.href}
                  prefetch={true}
                  onMouseEnter={() => {
                    try {
                      router.prefetch(item.href);
                    } catch {}
                  }}
                  className={`flex items-center justify-between px-3.5 py-2.5 rounded-xl text-xs font-semibold transition-all ${
                    isActive
                      ? 'bg-[#F4F0FF] text-[#7655C9] shadow-2xs font-bold'
                      : 'text-[#4B5563] hover:bg-gray-50 hover:text-gray-900'
                  }`}
                >
                  <div className="flex items-center gap-3">
                    <Icon
                      size={17}
                      className={isActive ? 'text-[#7655C9]' : 'text-gray-400'}
                    />
                    <span>{item.label}</span>
                  </div>
                  {item.badge && (
                    <span
                      className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                        isActive
                          ? 'bg-[#7655C9] text-white'
                          : 'bg-gray-100 text-gray-600'
                      }`}
                    >
                      {item.badge}
                    </span>
                  )}
                </Link>
              );
            })}
          </nav>
        </div>

        {/* Support and Updates */}
        <div className="px-3 pt-6 pb-4">
          <p className="px-3 text-[10px] font-bold tracking-wider text-[#9CA3AF] uppercase mb-2">
            Support and Updates
          </p>
          {isExamLocked ? (
            <div className="flex items-center justify-between px-3.5 py-2.5 rounded-xl text-xs font-semibold bg-gray-50 text-gray-400 border border-dashed border-gray-200 cursor-not-allowed">
              <div className="flex items-center gap-3">
                <Sparkles size={16} className="text-gray-300" />
                <span>AI Assistant (Locked)</span>
              </div>
              <Lock size={13} className="text-gray-400" />
            </div>
          ) : (
            <Link
              href="/student/ai-assistant"
              className={`flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-xs font-semibold transition-all ${
                pathname.startsWith('/student/ai-assistant')
                  ? 'bg-[#F4F0FF] text-[#7655C9] font-bold'
                  : 'text-[#4B5563] hover:bg-gray-50'
              }`}
            >
              <Sparkles size={16} className="text-[#7655C9]" />
              <span>AI Learning Assistant</span>
            </Link>
          )}
        </div>
      </div>

      {/* Bottom User Pill */}
      <div className="p-3 border-t border-[#EAE7F0] shrink-0 bg-white">
        <div className="flex items-center justify-between p-2.5 rounded-xl bg-[#F8F9FC] border border-gray-100">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-8 h-8 rounded-full bg-[#7655C9] text-white flex items-center justify-center text-xs font-bold shrink-0">
              {student.initials}
            </div>
            <div className="min-w-0">
              <p className="text-xs font-bold text-[#1F2937] truncate">
                {student.fullName}
              </p>
              <p className="text-[10px] text-[#6B7280] truncate font-medium">
                ID: {student.studentCode}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={handleLogout}
            title="Log Out"
            className="text-gray-400 hover:text-rose-600 p-1.5 transition-colors shrink-0"
          >
            <LogOut size={16} />
          </button>
        </div>
      </div>
    </div>
  );

  return (
    <>
      {/* Desktop Persistent Fixed Sidebar (240px) */}
      <aside className="hidden lg:flex flex-col fixed inset-y-0 left-0 w-[240px] z-40 border-r border-[#EAE7F0] bg-white">
        {sidebarContent}
      </aside>

      {/* Mobile Backdrop and Slide-over Drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div
            className="fixed inset-0 bg-black/40 backdrop-blur-xs transition-opacity"
            onClick={onCloseMobile}
          />
          <div className="relative w-[260px] max-w-[80%] h-full bg-white z-10 shadow-2xl">
            {sidebarContent}
          </div>
        </div>
      )}
    </>
  );
};
