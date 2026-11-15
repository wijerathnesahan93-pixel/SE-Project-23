'use client';

import React, { useEffect } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { getCachedApiResponse, setCachedApiResponse, fetchAPI } from '@/lib/api';
import {
  LayoutDashboard,
  Users,
  Link as LinkIcon,
  Layers,
  BookOpen,
  Calendar,
  Building2,
  Bell,
  GraduationCap,
  LogOut,
  X,
  CheckSquare,
} from 'lucide-react';
import { AdminUserProfile, NavMenuItem } from './types';
import { ADMIN_NAV_ITEMS, DEFAULT_ADMIN_USER } from './data';
import { useInstitute } from '@/context/InstituteContext';

interface AdminSidebarProps {
  user?: AdminUserProfile;
  navItems?: NavMenuItem[];
  activeRoute?: string;
  mobileOpen?: boolean;
  onCloseMobile?: () => void;
  onLogout?: () => void;
}

export const AdminSidebar: React.FC<AdminSidebarProps> = ({
  user = DEFAULT_ADMIN_USER,
  navItems = ADMIN_NAV_ITEMS,
  activeRoute,
  mobileOpen = false,
  onCloseMobile,
  onLogout,
}) => {
  const { institute } = useInstitute();
  const router = useRouter();

  // Background router pre-warming & idle API cache warmer:
  // Pre-compiles Next.js routes and pre-fetches API data in the background so the first click is instant!
  useEffect(() => {
    if (typeof window === 'undefined') return;

    const prefetchTimer = setTimeout(() => {
      navItems.forEach((item) => {
        try {
          router.prefetch(item.href);
        } catch {}
      });
    }, 400);

    const idleApiTimer = setTimeout(() => {
      const neededApis = ['/admin/users', '/admin/classes', '/admin/subjects'];
      neededApis.forEach((endpoint) => {
        if (!getCachedApiResponse(endpoint)) {
          fetchAPI(endpoint)
            .then((res) => {
              if (res && res.success && res.data) {
                setCachedApiResponse(endpoint, res);
              }
            })
            .catch(() => {});
        }
      });
    }, 1200);

    return () => {
      clearTimeout(prefetchTimer);
      clearTimeout(idleApiTimer);
    };
  }, [navItems, router]);
  const getNavIcon = (iconName: string, isActive?: boolean) => {
    const iconProps = {
      size: 18,
      className: `shrink-0 stroke-[1.8] ${isActive ? 'text-[var(--brand-primary,#7655C9)]' : 'text-[#777386]'}`,
    };
    switch (iconName) {
      case 'LayoutDashboard':
        return <LayoutDashboard {...iconProps} />;
      case 'Users':
        return <Users {...iconProps} />;
      case 'Link':
        return <LinkIcon {...iconProps} />;
      case 'Layers':
        return <Layers {...iconProps} />;
      case 'BookOpen':
        return <BookOpen {...iconProps} />;
      case 'Calendar':
        return <Calendar {...iconProps} />;
      case 'ClassesEnrolments':
      case 'GraduationCap':
        return <GraduationCap {...iconProps} />;
      case 'Building2':
        return <Building2 {...iconProps} />;
      case 'CheckSquare':
      case 'Attendance':
        return <CheckSquare {...iconProps} />;
      case 'Bell':
        return <Bell {...iconProps} />;
      default:
        return <LayoutDashboard {...iconProps} />;
    }
  };

  const sidebarContent = (
    <div className="flex flex-col h-full bg-white justify-between select-none">
      {/* Top Brand & Menu Section */}
      <div className="flex flex-col">
        {/* Brand Lockup */}
        <div className="h-[72px] flex items-center justify-between px-4 sm:px-5 border-b border-[#EAE7F0]">
          <div className="flex items-center gap-3 min-w-0" suppressHydrationWarning>
            {institute.logoUrl ? (
              <div className="h-12 w-12 max-h-[48px] max-w-[48px] flex items-center justify-center shrink-0">
                <img
                  src={institute.logoUrl}
                  alt={institute.name || 'Logo'}
                  className="w-full h-full object-contain"
                  style={{
                    maxHeight: '48px',
                    maxWidth: '48px',
                    filter: 'drop-shadow(0 2px 4px rgba(0,0,0,0.06))',
                  }}
                  onError={(e) => {
                    (e.currentTarget as HTMLImageElement).style.display = 'none';
                  }}
                />
              </div>
            ) : (
              <div
                style={{ width: '44px', height: '44px' }}
                className="rounded-xl bg-[var(--brand-primary,#7655C9)] text-white flex items-center justify-center font-extrabold text-base shadow-sm shrink-0"
              >
                <span>{institute.name ? institute.name.trim().slice(0, 3).toUpperCase() : 'LPF'}</span>
              </div>
            )}
            <div className="flex flex-col leading-tight min-w-0">
              <span className="font-bold text-sm text-[#24212D] tracking-tight truncate max-w-[145px]" title={institute.name || 'LPF IntelliLearn'}>
                {institute.name || 'LPF IntelliLearn'}
              </span>
              <span className="text-[11px] text-[#777386]">
                Administrator Portal
              </span>
            </div>
          </div>

          {/* Close button for mobile drawer */}
          {onCloseMobile && (
            <button
              onClick={onCloseMobile}
              className="lg:hidden p-1.5 rounded-lg text-[#777386] hover:bg-[#F7F6FA] hover:text-[#24212D] transition-colors"
              aria-label="Close menu"
            >
              <X size={18} />
            </button>
          )}
        </div>

        {/* Section Label */}
        <div className="px-5 pt-5 pb-2">
          <span className="text-[10px] font-bold tracking-wider text-[#777386] uppercase">
            Administrator Menu
          </span>
        </div>

        {/* Navigation Items */}
        <nav className="flex flex-col gap-1 px-3">
          {navItems.map((item) => {
            const isActive = activeRoute ? item.href === activeRoute : item.isActive;
            return (
              <Link
                key={item.id}
                href={item.href}
                prefetch={true}
                onMouseEnter={() => {
                  try {
                    router.prefetch(item.href);
                  } catch {}
                }}
                onClick={onCloseMobile}
                className={`relative flex items-center gap-3 px-3 py-2.5 rounded-xl text-[12.5px] font-medium leading-snug transition-colors ${
                  isActive
                    ? 'bg-[var(--brand-soft,#F0EBFA)] text-[var(--brand-primary,#7655C9)] font-semibold'
                    : 'text-[#24212D] hover:bg-[#F7F6FA] hover:text-[var(--brand-primary,#7655C9)]'
                }`}
              >
                {/* Active Indicator Bar on Left */}
                {isActive && (
                  <span className="absolute left-0 top-1/2 -translate-y-1/2 w-1 h-5 rounded-r bg-[var(--brand-primary,#7655C9)]" />
                )}

                {getNavIcon(item.iconName, isActive)}
                <span className="leading-snug">{item.label}</span>
              </Link>
            );
          })}
        </nav>
      </div>

      {/* Bottom User Profile Section */}
      <div className="p-4 border-t border-[#EAE7F0]">
        <div className="flex items-center justify-between gap-2 p-2 rounded-2xl border border-[#EAE7F0] bg-white shadow-2xs">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-8 h-8 rounded-full border-2 border-[var(--brand-primary,#7655C9)] text-[var(--brand-primary,#7655C9)] flex items-center justify-center font-bold text-xs shrink-0">
              {user.initials}
            </div>
            <div className="flex flex-col min-w-0">
              <span className="text-xs font-bold text-[#24212D] truncate">
                {user.fullName}
              </span>
              <span className="text-[10.5px] text-[#777386] truncate">
                {user.roleTitle}
              </span>
            </div>
          </div>

          <button
            onClick={onLogout}
            title="Log out"
            className="w-8 h-8 flex items-center justify-center border border-[#EAE7F0] text-[#777386] hover:text-[var(--brand-primary,#7655C9)] hover:bg-[var(--brand-soft,#F0EBFA)] rounded-lg transition-colors shrink-0"
            aria-label="Log out"
          >
            <LogOut size={15} />
          </button>
        </div>
      </div>
    </div>
  );

  return (
    <>
      {/* Desktop Fixed Sidebar (240px) */}
      <aside className="hidden lg:block fixed top-0 left-0 bottom-0 w-[240px] border-r border-[#EAE7F0] z-40 bg-white">
        {sidebarContent}
      </aside>

      {/* Mobile Backdrop & Drawer */}
      {mobileOpen && (
        <div className="lg:hidden fixed inset-0 z-50 flex">
          <div
            className="fixed inset-0 bg-[#24212D]/40 backdrop-blur-sm transition-opacity"
            onClick={onCloseMobile}
          />
          <div className="relative w-[260px] max-w-[85vw] h-full shadow-2xl z-50">
            {sidebarContent}
          </div>
        </div>
      )}
    </>
  );
};

export default AdminSidebar;
