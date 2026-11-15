'use client';

import React, { useEffect } from 'react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import {
  LayoutDashboard,
  BookOpen,
  FolderUp,
  ClipboardList,
  BarChart3,
  CheckSquare,
  GraduationCap,
  LogOut,
  X,
} from 'lucide-react';
import { TeacherProfile } from './types';
import { useInstitute } from '@/context/InstituteContext';

interface TeacherSidebarProps {
  teacher?: TeacherProfile;
  mobileOpen?: boolean;
  onCloseMobile?: () => void;
  onLogout?: () => void;
}

interface TeacherNavItem {
  label: string;
  href: string;
  icon: React.ComponentType<{ size?: number; className?: string }>;
  exact?: boolean;
  badge?: string;
}

const TEACHER_NAV_ITEMS: TeacherNavItem[] = [
  {
    label: 'Dashboard',
    href: '/teacher',
    icon: LayoutDashboard,
    exact: true,
  },
  {
    label: 'My Subjects',
    href: '/teacher/subjects',
    icon: BookOpen,
  },
  {
    label: 'Learning Materials',
    href: '/teacher/materials/upload',
    icon: FolderUp,
  },
  {
    label: 'Assignments',
    href: '/teacher/assignments',
    icon: ClipboardList,
  },
  {
    label: 'Student Performance',
    href: '/teacher/performance',
    icon: BarChart3,
  },
  {
    label: 'Physical Exam Marks',
    href: '/teacher/marks',
    icon: CheckSquare,
  },
];

export const TeacherSidebar: React.FC<TeacherSidebarProps> = ({
  teacher = {
    id: 'usr_teacher',
    firstName: 'Nuwan',
    lastName: 'Pradeep',
    fullName: 'Nuwan Pradeep',
    email: 'nuwan.pradeep@teacher.lpf.lk',
    initials: 'NP',
    roleTitle: 'Senior Mathematics & Physics Specialist',
  },
  mobileOpen = false,
  onCloseMobile,
  onLogout,
}) => {
  const pathname = usePathname();
  const { institute } = useInstitute();
  const router = useRouter();

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const timer = setTimeout(() => {
      TEACHER_NAV_ITEMS.forEach((item) => {
        try {
          router.prefetch(item.href);
        } catch {}
      });
    }, 500);
    return () => clearTimeout(timer);
  }, [router]);

  const isItemActive = (itemHref: string, exact?: boolean) => {
    if (exact) {
      return pathname === itemHref;
    }
    return pathname.startsWith(itemHref);
  };

  const sidebarBody = (
    <div className="flex flex-col h-full bg-white justify-between select-none">
      {/* Top Brand Header + Navigation Items */}
      <div className="flex flex-col">
        {/* Brand Lockup */}
        <div className="h-[72px] flex items-center justify-between px-5 border-b border-[#EAE7F0]">
          <Link href="/teacher" className="flex items-center gap-3 group min-w-0" suppressHydrationWarning>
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
              <div className="w-10 h-10 rounded-xl bg-[var(--brand-primary,#7655C9)] flex items-center justify-center text-white shadow-sm shrink-0 group-hover:scale-105 transition-transform">
                <GraduationCap size={22} className="stroke-[2.2]" />
              </div>
            )}
            <div className="flex flex-col min-w-0">
              <span className="text-sm font-bold tracking-tight text-[#24212D] truncate">
                {institute.name || 'LPF IntelliLearn'}
              </span>
              <span className="text-[11px] font-semibold text-[var(--brand-primary,#7655C9)] truncate">
                Teacher Portal
              </span>
            </div>
          </Link>

          {/* Close button for Mobile drawer */}
          {mobileOpen && (
            <button
              onClick={onCloseMobile}
              className="lg:hidden p-2 rounded-xl text-[#777386] hover:bg-[#F7F6FA] hover:text-[#24212D] transition-colors"
              aria-label="Close navigation"
            >
              <X size={20} />
            </button>
          )}
        </div>

        {/* Navigation Section */}
        <div className="px-3.5 py-4">
          <div className="text-[10px] font-bold uppercase tracking-wider text-[#777386] px-3 mb-2.5">
            Teaching Management
          </div>

          <nav className="flex flex-col gap-1">
            {TEACHER_NAV_ITEMS.map((item) => {
              const active = isItemActive(item.href, item.exact);
              const Icon = item.icon;

              return (
                <Link
                  key={item.href}
                  href={item.href}
                  prefetch={true}
                  onMouseEnter={() => {
                    try {
                      router.prefetch(item.href);
                    } catch {}
                  }}
                  onClick={onCloseMobile}
                  className={`flex items-center justify-between px-3 py-2.5 rounded-xl text-xs font-semibold transition-all ${
                    active
                      ? 'bg-[#F0EBFA] text-[var(--brand-primary,#7655C9)] shadow-sm'
                      : 'text-[#4D495A] hover:bg-[#F7F6FA] hover:text-[#24212D]'
                  }`}
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <Icon
                      size={18}
                      className={`shrink-0 stroke-[1.8] ${
                        active ? 'text-[var(--brand-primary,#7655C9)]' : 'text-[#777386]'
                      }`}
                    />
                    <span className="truncate">{item.label}</span>
                  </div>

                  {item.badge && (
                    <span className="px-2 py-0.5 text-[10px] font-bold rounded-full bg-[#EDE9FE] text-[var(--brand-primary,#7655C9)]">
                      {item.badge}
                    </span>
                  )}
                </Link>
              );
            })}
          </nav>
        </div>
      </div>

      {/* Bottom User Profile Section */}
      <div className="p-3.5 border-t border-[#EAE7F0] bg-white">
        <div className="flex items-center justify-between gap-2 p-2 rounded-xl bg-[#F7F6FA] border border-[#EAE7F0]">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-9 h-9 rounded-full bg-[var(--brand-primary,#7655C9)] text-white font-bold text-xs flex items-center justify-center shrink-0">
              {teacher.initials || 'TP'}
            </div>
            <div className="flex flex-col min-w-0">
              <span className="text-xs font-bold text-[#24212D] truncate">
                {teacher.fullName}
              </span>
              <span className="text-[11px] text-[#777386] truncate">
                Teacher account
              </span>
            </div>
          </div>

          <button
            onClick={onLogout}
            title="Sign out of portal"
            className="p-1.5 text-[#777386] hover:text-[#DC2626] hover:bg-[#FEE2E2] rounded-lg transition-colors shrink-0"
          >
            <LogOut size={16} />
          </button>
        </div>
      </div>
    </div>
  );

  return (
    <>
      {/* Desktop Persistent Sidebar */}
      <aside className="hidden lg:flex w-64 xl:w-72 flex-col fixed inset-y-0 left-0 z-40 border-r border-[#EAE7F0] bg-white">
        {sidebarBody}
      </aside>

      {/* Mobile Slide-out Drawer */}
      {mobileOpen && (
        <div className="lg:hidden fixed inset-0 z-50 flex">
          {/* Backdrop overlay */}
          <div
            className="fixed inset-0 bg-black/40 backdrop-blur-sm transition-opacity"
            onClick={onCloseMobile}
          />
          {/* Drawer content */}
          <div className="relative w-72 max-w-[85vw] h-full shadow-2xl z-10 animate-in slide-in-from-left duration-200">
            {sidebarBody}
          </div>
        </div>
      )}
    </>
  );
};
