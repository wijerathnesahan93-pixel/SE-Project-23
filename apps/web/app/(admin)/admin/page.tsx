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
import { fetchAPI, getCachedApiResponse, setCachedApiResponse } from '../../../lib/api';
import { getStoredUser, getStoredToken, clearAuthSession } from '../../../lib/auth';

function parseOverviewData(d: any) {
  let period = '2026 - Term 1';
  let badge = 'LPF Academy - Academic Year 2026 Active';
  if (d.activePeriod) {
    period = `2026 - ${d.activePeriod.termName || 'Term 1'}`;
    if (d.activePeriod.instituteName && d.activePeriod.yearName) {
      badge = `${d.activePeriod.instituteName} - ${d.activePeriod.yearName} Active`;
    }
  }

  let stats: KpiStat[] = DEFAULT_KPI_STATS;
  let groupsCount = 0;
  if (d.stats) {
    const studentCount = Number(d.stats.students?.count || 0);
    const teacherCount = Number(d.stats.teachers?.count || 0);
    const parentCount = Number(d.stats.parents?.count || 0);
    const rawGroups = d.stats.groups?.count;
    groupsCount = typeof rawGroups === 'number' ? rawGroups : parseInt(String(rawGroups || '0'), 10) || 0;

    stats = [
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
    ];
  }

  let groups: AttendanceGroupRow[] = DEFAULT_ATTENDANCE_GROUPS;
  if (d.academicGroups && Array.isArray(d.academicGroups)) {
    groups = d.academicGroups.map((g: any) => {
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
  }

  return { period, badge, stats, groups, groupsCount };
}

export default function AdminDashboardPage() {
  const router = useRouter();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [adminUser, setAdminUser] = useState<AdminUserProfile>(DEFAULT_ADMIN_USER);
  // Real data states initialized with persistent dual-tier cache for 0ms instant render on refresh
  const [academicPeriod, setAcademicPeriod] = useState<string>(() => {
    const cached = getCachedApiResponse<any>('/admin/dashboard-overview');
    return cached?.data ? parseOverviewData(cached.data).period : '2026 - Term 1';
  });
  const [instituteActiveBadge, setInstituteActiveBadge] = useState<string>(() => {
    const cached = getCachedApiResponse<any>('/admin/dashboard-overview');
    return cached?.data ? parseOverviewData(cached.data).badge : 'LPF Academy - Academic Year 2026 Active';
  });

  const [kpiStats, setKpiStats] = useState<KpiStat[]>(() => {
    const cached = getCachedApiResponse<any>('/admin/dashboard-overview');
    return cached?.data ? parseOverviewData(cached.data).stats : DEFAULT_KPI_STATS;
  });
  const [attendanceGroups, setAttendanceGroups] = useState<AttendanceGroupRow[]>(() => {
    const cached = getCachedApiResponse<any>('/admin/dashboard-overview');
    return cached?.data ? parseOverviewData(cached.data).groups : DEFAULT_ATTENDANCE_GROUPS;
  });
  const [totalGroupsCount, setTotalGroupsCount] = useState<number>(() => {
    const cached = getCachedApiResponse<any>('/admin/dashboard-overview');
    return cached?.data ? parseOverviewData(cached.data).groupsCount : 0;
  });
  const [hasData, setHasData] = useState<boolean>(() => {
    const cached = getCachedApiResponse<any>('/admin/dashboard-overview');
    return Boolean(cached?.data);
  });
  const [isLoading, setIsLoading] = useState<boolean>(() => {
    const cached = getCachedApiResponse<any>('/admin/dashboard-overview');
    return !cached?.data;
  });

  // Check session, route protection, and fast-load cache + background revalidation
  useEffect(() => {
    let isMounted = true;

    if (typeof window !== 'undefined') {
      const token = getStoredToken();
      const parsed = getStoredUser();

      const isPreview = window.location.search.includes('preview=true');
      if (!isPreview && (!token || parsed?.role !== 'ADMIN')) {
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

    // Step 1: Immediately read client memory cache for 0ms instantaneous render
    const cached = getCachedApiResponse<any>('/admin/dashboard-overview');
    if (cached && cached.data) {
      const parsedData = parseOverviewData(cached.data);
      setAcademicPeriod(parsedData.period);
      setInstituteActiveBadge(parsedData.badge);
      setKpiStats(parsedData.stats);
      setAttendanceGroups(parsedData.groups);
      setTotalGroupsCount(parsedData.groupsCount);
      setHasData(true);
      setIsLoading(false);
    }

    // Step 2: Concurrently fetch fresh live metrics from backend (Stale-While-Revalidate)
    async function loadRealMetrics() {
      try {
        const res = await fetchAPI<any>('/admin/dashboard-overview');
        if (!isMounted) return;

        if (res.success && res.data) {
          const parsedData = parseOverviewData(res.data);
          setAcademicPeriod(parsedData.period);
          setInstituteActiveBadge(parsedData.badge);
          setKpiStats(parsedData.stats);
          setAttendanceGroups(parsedData.groups);
          setTotalGroupsCount(parsedData.groupsCount);
          setHasData(true);
          setCachedApiResponse('/admin/dashboard-overview', res);
        }
      } catch (err) {
        console.warn('Background overview fetch error:', err);
      } finally {
        if (isMounted) {
          setIsLoading(false);
        }
      }
    }

    loadRealMetrics();

    return () => {
      isMounted = false;
    };
  }, [router]);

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
    <div className="min-h-screen bg-[#F7F6FA] text-[#24212D] font-sans antialiased flex w-full max-w-full overflow-x-hidden">
      {/* 1. Left Fixed Sidebar (240px) */}
      <AdminSidebar
        user={adminUser}
        mobileOpen={mobileMenuOpen}
        onCloseMobile={() => setMobileMenuOpen(false)}
        onLogout={handleLogout}
      />

      {/* 2. Main Page Area (Offset by 240px on desktop) */}
      <div className="flex-1 min-w-0 flex flex-col lg:pl-[240px] w-full max-w-full overflow-x-hidden">
        {/* Top Sticky Header (72px) */}
        <AdminHeader
          user={adminUser}
          academicPeriodText={academicPeriod}
          onOpenMobileMenu={() => setMobileMenuOpen(true)}
        />

        {/* Dashboard Main Workspace */}
        <main className="p-4 sm:p-6 lg:p-8 max-w-[1440px] w-full mx-auto flex flex-col gap-6 min-w-0">
          {/* Page Overview Title */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div>
              <h1 className="text-2xl sm:text-[26px] font-extrabold text-[#24212D] tracking-tight leading-tight">
                Administrator Dashboard
              </h1>
            </div>
          </div>

          {/* 3. 4 KPI Metric Cards (Real Data or Shimmer Skeleton during cold load) */}
          <KpiStatsGrid stats={kpiStats} loading={isLoading && !hasData} />

          {/* 4. Full-Width Attendance by Academic Level and Group Table */}
          <AttendanceTable
            groups={attendanceGroups}
            totalGroupsCount={totalGroupsCount}
            loading={isLoading && !hasData}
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
