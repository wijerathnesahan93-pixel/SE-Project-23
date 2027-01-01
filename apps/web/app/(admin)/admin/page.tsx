'use client';

import React, { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import type { AdminDashboardOverviewDto } from '@lpf/shared';
import {
  useAdminLayout,
  KpiStatsGrid,
  AttendanceTable,
  DEFAULT_KPI_STATS,
  DEFAULT_ATTENDANCE_GROUPS,
  KpiStat,
  AttendanceGroupRow,
} from '../../../components/admin';
import { fetchAPI, getCachedApiResponse, setCachedApiResponse } from '../../../lib/api';

function parseOverviewData(d: AdminDashboardOverviewDto) {
  const currentYear = String(new Date().getFullYear());
  let period = `${currentYear} - Term 1`;
  let badge = `LPF Academy - Academic Year ${currentYear} Active`;
  if (d.activePeriod) {
    const yearLabel = d.activePeriod.yearName || currentYear;
    period = `${yearLabel} - ${d.activePeriod.termName || 'Term 1'}`;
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
        badgeText: d.stats.students?.statusBadge || (studentCount > 0 ? 'Active' : '0 Active'),
        badgeType: studentCount > 0 ? 'success' : 'brand',
        iconType: 'students',
      },
      {
        id: 'kpi-teachers',
        label: 'Teachers',
        value: teacherCount,
        badgeText: d.stats.teachers?.statusBadge || (teacherCount > 0 ? 'Allocated' : '0 Allocated'),
        badgeType: teacherCount > 0 ? 'success' : 'warning',
        iconType: 'teachers',
      },
      {
        id: 'kpi-parents',
        label: 'Parents',
        value: parentCount,
        badgeText: d.stats.parents?.statusBadge || (parentCount > 0 ? 'Linked' : '0% Linked'),
        badgeType: parentCount > 0 ? 'success' : 'brand',
        iconType: 'parents',
      },
      {
        id: 'kpi-groups',
        label: 'Academic Levels and Groups',
        value: `${groupsCount} Groups`,
        badgeText: d.stats.groups?.statusBadge || (groupsCount > 0 ? 'Configured' : 'Not Configured'),
        badgeType: 'brand',
        iconType: 'groups',
      },
    ];
  }

  let groups: AttendanceGroupRow[] = DEFAULT_ATTENDANCE_GROUPS;
  if (d.academicGroups && Array.isArray(d.academicGroups)) {
    groups = d.academicGroups.map((g) => {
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
  const { setAcademicPeriodText } = useAdminLayout();
  // Real data states initialized with standard defaults for SSR parity, then hydrated in useEffect
  const [kpiStats, setKpiStats] = useState<KpiStat[]>(DEFAULT_KPI_STATS);
  const [attendanceGroups, setAttendanceGroups] = useState<AttendanceGroupRow[]>(DEFAULT_ATTENDANCE_GROUPS);
  const [totalGroupsCount, setTotalGroupsCount] = useState<number>(0);
  const [hasData, setHasData] = useState<boolean>(false);
  const [isLoading, setIsLoading] = useState<boolean>(false);

  // Fast-load cache + background revalidation (route protection handled by AdminLayout)
  useEffect(() => {
    let isMounted = true;

    // Step 1: Immediately read client memory cache for 0ms instantaneous render
    const cached = getCachedApiResponse<AdminDashboardOverviewDto>('/admin/dashboard-overview');
    if (cached && cached.data) {
      const parsedData = parseOverviewData(cached.data);
      setAcademicPeriodText(parsedData.period);
      setKpiStats(parsedData.stats);
      setAttendanceGroups(parsedData.groups);
      setTotalGroupsCount(parsedData.groupsCount);
      setHasData(true);
      setIsLoading(false);
    }

    // Step 2: Concurrently fetch fresh live metrics from backend (Stale-While-Revalidate)
    async function loadRealMetrics() {
      try {
        const res = await fetchAPI<AdminDashboardOverviewDto>('/admin/dashboard-overview');
        if (!isMounted) return;

        if (res.success && res.data) {
          const parsedData = parseOverviewData(res.data);
          setAcademicPeriodText(parsedData.period);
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
  }, [setAcademicPeriodText]);

  return (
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
            onViewDetails={() => {
              router.push('/admin/classes');
            }}
            onManageGroups={() => {
              router.push('/admin/classes');
            }}
          />
        </main>
  );
}
