'use client';

import React, { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import {
  AdminSidebar,
  AdminHeader,
  KpiStatsGrid,
  AttendanceTable,
  DEFAULT_KPI_STATS,
  DEFAULT_ATTENDANCE_GROUPS,
  DEFAULT_ADMIN_USER,
  AdminUserProfile,
} from '../../../components/admin';

export default function AdminDashboardPage() {
  const router = useRouter();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [adminUser, setAdminUser] = useState<AdminUserProfile>(DEFAULT_ADMIN_USER);

  // Check localStorage for logged-in user info (if any)
  useEffect(() => {
    if (typeof window !== 'undefined') {
      const stored = localStorage.getItem('lpf_auth_user');
      if (stored) {
        try {
          const parsed = JSON.parse(stored);
          const firstName = parsed.firstName || 'A.';
          const lastName = parsed.lastName || 'Dharmasiri';
          const initials = `${firstName[0] || 'A'}${lastName[0] || 'D'}`.toUpperCase();
          const fullName = `${firstName} ${lastName}`.trim();
          
          setAdminUser({
            initials,
            fullName,
            roleTitle: 'System Administrator',
            portalRole: 'Admin',
          });
        } catch {
          // Keep default design user
        }
      }
    }
  }, []);

  const handleLogout = () => {
    if (typeof window !== 'undefined') {
      localStorage.removeItem('lpf_auth_token');
      localStorage.removeItem('lpf_auth_user');
    }
    router.push('/login');
  };

  return (
    <div className="min-h-screen bg-[#F7F6FA] text-[#24212D] font-sans antialiased flex">
      {/* 1. Left Fixed Sidebar (240px) */}
      <AdminSidebar
        user={adminUser}
        mobileOpen={mobileMenuOpen}
        onCloseMobile={() => setMobileMenuOpen(false)}
        onLogout={handleLogout}
      />

      {/* 2. Main Page Area (Offset by 240px on desktop) */}
      <div className="flex-1 min-w-0 flex flex-col lg:pl-[240px]">
        {/* Top Sticky Header (72px) */}
        <AdminHeader
          user={adminUser}
          academicPeriodText="2026 - Term 2"
          onOpenMobileMenu={() => setMobileMenuOpen(true)}
        />

        {/* Dashboard Main Workspace */}
        <main className="p-4 sm:p-6 lg:p-8 max-w-[1440px] w-full mx-auto flex flex-col gap-6">
          {/* Page Overview Title & Academic Year Active Badge */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div>
              <h1 className="text-2xl sm:text-[26px] font-extrabold text-[#24212D] tracking-tight leading-tight">
                Academy Administration Overview
              </h1>
              <p className="text-xs sm:text-sm text-[#777386] mt-1 leading-normal">
                Institutional summary of enrolled students, faculty allocations, RFID turnstile check-ins, and academic streams.
              </p>
            </div>

            {/* Academic Year Active Pill */}
            <div className="self-start sm:self-auto shrink-0 inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-[#F0EBFA] text-[#7655C9] font-semibold text-xs border border-[#7655C9]/15 shadow-2xs">
              <span className="w-2 h-2 rounded-full bg-[#25855A] shrink-0" />
              <span>LPF Academy - Academic Year 2026 Active</span>
            </div>
          </div>

          {/* 3. 4 KPI Metric Cards */}
          <KpiStatsGrid stats={DEFAULT_KPI_STATS} />

          {/* 4. Full-Width Attendance by Academic Level and Group Table */}
          <AttendanceTable
            groups={DEFAULT_ATTENDANCE_GROUPS}
            totalGroupsCount={12}
            onViewDetails={(group) => {
              console.log('Viewing details for:', group.groupName);
            }}
            onManageGroups={() => {
              console.log('Navigating to Module 04');
            }}
          />
        </main>
      </div>
    </div>
  );
}
