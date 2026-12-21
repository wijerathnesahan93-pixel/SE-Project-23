'use client';

import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { usePathname } from 'next/navigation';
import { AdminSidebar } from '@/components/admin/AdminSidebar';
import { AdminHeader } from '@/components/admin/AdminHeader';
import { DEFAULT_ADMIN_USER } from '@/components/admin/data';
import { AdminUserProfile } from '@/components/admin/types';
import {
  AdminHeaderConfig,
  AdminLayoutContext,
} from '@/components/admin/AdminLayoutContext';
import { AcademicTermProvider } from '@/context/AcademicTermContext';
import { fetchAPI } from '@/lib/api';
import { useAuthSession } from '@/hooks/useAuthSession';

const ROUTE_BREADCRUMBS: Record<string, string> = {
  '/admin': 'Admin Dashboard',
  '/admin/users': 'User Management',
  '/admin/classes': 'Classes & Enrolments',
  '/admin/academic-calendar': 'Academic Calendar & Promotions',
  '/admin/parent-student': 'Parent-Student Linking',
  '/admin/attendance': 'Class Attendance',
  '/admin/institute-profile': 'Institute Profile',
};

export default function AdminLayout({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [academicPeriodText, setAcademicPeriodText] = useState<string>('2026 - Term 1');
  const [headerConfig, setHeaderConfig] = useState<AdminHeaderConfig>({});
  const { user, logout } = useAuthSession(['ADMIN'], pathname);

  const adminUser = useMemo<AdminUserProfile>(() => {
    if (!user) return DEFAULT_ADMIN_USER;
    const firstName = user.firstName || 'System';
    const lastName = user.lastName || 'Administrator';
    const initials = `${firstName[0] || 'S'}${lastName[0] || 'A'}`.toUpperCase();
    return {
      initials,
      fullName: `${firstName} ${lastName}`.trim(),
      roleTitle: 'System Administrator',
      portalRole: 'Admin',
    };
  }, [user]);

  useEffect(() => {
    setMobileMenuOpen(false);
    setHeaderConfig({});
  }, [pathname]);

  const handleLogout = useCallback(async () => {
    try {
      await fetchAPI('/auth/logout', { method: 'POST' });
    } catch (err) {
      console.warn('[AdminLayout] Remote logout failed:', err);
    }
    logout(true);
  }, [logout]);

  const defaultBreadcrumb = ROUTE_BREADCRUMBS[pathname] || 'Admin Dashboard';

  const layoutContextValue = useMemo(
    () => ({
      adminUser,
      academicPeriodText,
      setAcademicPeriodText,
      setHeaderConfig,
    }),
    [adminUser, academicPeriodText]
  );

  return (
    <AcademicTermProvider>
      <AdminLayoutContext.Provider value={layoutContextValue}>
        <div className="min-h-screen bg-[#F7F6FA] text-[#24212D] font-sans antialiased flex w-full max-w-full overflow-x-clip">
          <AdminSidebar
            user={adminUser}
            activeRoute={pathname}
            mobileOpen={mobileMenuOpen}
            onCloseMobile={() => setMobileMenuOpen(false)}
            onLogout={handleLogout}
          />

          <div className="flex-1 min-w-0 flex flex-col lg:pl-[240px] w-full max-w-full">
            <AdminHeader
              key="admin-header"
              user={adminUser}
              breadcrumbCurrent={headerConfig.breadcrumbCurrent ?? defaultBreadcrumb}
              academicPeriodText={academicPeriodText}
              searchPlaceholder={headerConfig.searchPlaceholder}
              onOpenMobileMenu={() => setMobileMenuOpen(true)}
              onSearchChange={headerConfig.onSearchChange}
            />

            <div key="admin-content" className="contents">
              {children}
            </div>
          </div>
        </div>
      </AdminLayoutContext.Provider>
    </AcademicTermProvider>
  );
}
