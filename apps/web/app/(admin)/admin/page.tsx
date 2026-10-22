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
  KpiStat,
  AttendanceGroupRow,
} from '../../../components/admin';
import { fetchAPI } from '../../../lib/api';
import { getStoredUser, getStoredToken, clearAuthSession } from '../../../lib/auth';

export default function AdminDashboardPage() {
  const router = useRouter();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [adminUser, setAdminUser] = useState<AdminUserProfile>(DEFAULT_ADMIN_USER);
  const [academicPeriod, setAcademicPeriod] = useState<string>('2026 - Term 1');
  const [instituteActiveBadge, setInstituteActiveBadge] = useState<string>('LPF Academy - Academic Year 2026 Active');

  // Real data states initialized with clean zero/empty values
  const [kpiStats, setKpiStats] = useState<KpiStat[]>(DEFAULT_KPI_STATS);
  const [attendanceGroups, setAttendanceGroups] = useState<AttendanceGroupRow[]>(DEFAULT_ATTENDANCE_GROUPS);
  const [totalGroupsCount, setTotalGroupsCount] = useState<number>(0);

  // Check session and route protection for logged-in admin
  useEffect(() => {
    if (typeof window !== 'undefined') {
      const token = getStoredToken();
      const parsed = getStoredUser();

      if (!token || parsed?.role !== 'ADMIN') {
        clearAuthSession();
        router.replace('/login');
        return;
      }

      if (parsed) {
        const firstName = parsed.firstName || 'System';
        const lastName = parsed.lastName || 'Administrator';
        const initials = `${firstName[0] || 'A'}${lastName[0] || 'D'}`.toUpperCase();
        const fullName = `${firstName} ${lastName}`.trim();

        setAdminUser({
          initials,
          fullName,
          roleTitle: 'System Administrator',
          portalRole: 'Admin',
        });
      }
    }

    // Try fetching fresh live metrics from backend if running
    async function loadRealMetrics() {
      try {
        const res = await fetchAPI<any>('/admin/dashboard-overview');
        if (res.success && res.data) {
          const d = res.data;

          // 1. Update Active Period
          if (d.activePeriod) {
            setAcademicPeriod(`2026 - ${d.activePeriod.termName || 'Term 1'}`);
            if (d.activePeriod.instituteName && d.activePeriod.yearName) {
              setInstituteActiveBadge(`${d.activePeriod.instituteName} - ${d.activePeriod.yearName} Active`);
            }
          }

          // 2. Map Real KPI Counts
          if (d.stats) {
            const studentCount = Number(d.stats.students?.count || 0);
            const teacherCount = Number(d.stats.teachers?.count || 0);
            const parentCount = Number(d.stats.parents?.count || 0);
            const rawGroups = d.stats.groups?.count;
            const groupsCount = typeof rawGroups === 'number' ? rawGroups : parseInt(String(rawGroups || '0'), 10) || 0;

            setKpiStats([
              {
                id: 'kpi-students',
                label: 'Students',
                value: studentCount,
                badgeText: studentCount > 0 ? '100% Active' : '0 Active',
                badgeType: studentCount > 0 ? 'success' : 'brand',
                iconType: 'students',
              },
              {
                id: 'kpi-teachers',
                label: 'Teachers',
                value: teacherCount,
                badgeText: teacherCount > 0 ? 'All Allocated' : '0 Allocated',
                badgeType: teacherCount > 0 ? 'warning' : 'warning',
                iconType: 'teachers',
              },
              {
                id: 'kpi-parents',
                label: 'Parents',
                value: parentCount,
                badgeText: parentCount > 0 ? '100% Linked' : '0% Linked',
                badgeType: parentCount > 0 ? 'success' : 'brand',
                iconType: 'parents',
              },
              {
                id: 'kpi-groups',
                label: 'Academic Levels and Groups',
                value: `${groupsCount} Groups`,
                badgeText: groupsCount > 0 ? 'Configured' : 'Not Configured',
                badgeType: 'brand',
                iconType: 'groups',
              },
            ]);

            setTotalGroupsCount(groupsCount);
          }

          // 3. Map Real Attendance Groups
          if (d.academicGroups && Array.isArray(d.academicGroups)) {
            const mappedRows: AttendanceGroupRow[] = d.academicGroups.map((g: any) => {
              const students = Number(g.studentCount || 0);
              const present = Number(g.presentCount || 0);
              const pct = students > 0 ? Math.round((present / students) * 1000) / 10 : 0;
              const isEligible = pct >= 80;

              return {
                id: g.id,
                groupName: `${g.groupName || 'Academic Group'}`,
                facultySubtitle: `${g.levelName || 'Faculty Stream'}`,
                studentCount: students,
                turnoutText: `${present} (${pct}%)`,
                turnoutPercentage: pct,
                termAverageText: `${pct}% (${isEligible ? 'Eligible' : 'At-Risk'})`,
                termAverageStatus: isEligible ? 'eligible' : 'at-risk',
              };
            });
            setAttendanceGroups(mappedRows);
          }
        }
      } catch {
        // Keep clean zero/empty state
      }
    }

    loadRealMetrics();
  }, []);

  const handleLogout = async () => {
    try {
      await fetchAPI('/auth/logout', { method: 'POST' });
    } catch {
      // Ignore network errors on signout
    }
    clearAuthSession();
    router.replace('/login');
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
          academicPeriodText={academicPeriod}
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
              <span>{instituteActiveBadge}</span>
            </div>
          </div>

          {/* 3. 4 KPI Metric Cards (Real/Clean Data: 0 initially) */}
          <KpiStatsGrid stats={kpiStats} />

          {/* 4. Full-Width Attendance by Academic Level and Group Table */}
          <AttendanceTable
            groups={attendanceGroups}
            totalGroupsCount={totalGroupsCount}
            onViewDetails={(group) => {
              console.log('Viewing details for:', group.groupName);
            }}
            onManageGroups={() => {
              router.push('/admin/classes');
            }}
          />
        </main>
      </div>
    </div>
  );
}
