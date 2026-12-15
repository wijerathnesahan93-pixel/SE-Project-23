import {
  DashboardRepository,
  dashboardRepository,
} from './dashboard.repository';

export interface AdminDashboardOverview {
  stats: {
    students: { count: number; statusBadge: string; subtext: string };
    teachers: { count: number; statusBadge: string; subtext: string };
    parents: { count: number; statusBadge: string; subtext: string };
    groups: { count: string; statusBadge: string; subtext: string };
  };
  activePeriod: {
    yearName: string;
    termName: string;
    instituteName: string;
  };
  academicGroups: Array<{
    id: string;
    displayName: string;
    levelName: string;
    groupName: string;
    studentCount: number;
    presentCount: number;
    turnoutDisplay: string;
    statusDisplay: string;
  }>;
  recentActivities: Array<{
    id: string;
    title: string;
    subtitle: string;
    type: string;
    created_at: string;
  }>;
}

/**
 * Business Logic Layer for Admin Dashboard metrics and formatting.
 * Preserves 100% API contract parity with legacy admin dashboard endpoints.
 */
export class DashboardService {
  constructor(private readonly repository: DashboardRepository) {}

  async getAdminOverview(): Promise<AdminDashboardOverview> {
    const { metrics, groups, auditLogs } = await this.repository.fetchAdminOverviewData();

    const rawCounts = metrics.user_counts || {};
    const countsMap: Record<string, number> = {
      STUDENT: rawCounts.STUDENT || 0,
      TEACHER: rawCounts.TEACHER || 0,
      PARENT: rawCounts.PARENT || 0,
      ADMIN: rawCounts.ADMIN || 0,
    };

    const totalGroups = metrics.total_groups || 0;
    const activeYearName = metrics.active_period?.year_name || 'Academic Year 2026';
    const activeTermName = metrics.active_period?.term_name || 'Term 1';
    const institute = metrics.institute || { name: 'LPF Academy Dehiwala' };

    const totalParents = metrics.total_parents || 0;
    const linkedParents = metrics.linked_parents || 0;
    const parentLinkedPct = totalParents > 0 ? Math.round((linkedParents / totalParents) * 1000) / 10 : 0;

    const totalTeachers = metrics.total_teachers || 0;
    const allocatedTeachers = metrics.allocated_teachers || 0;
    const teacherAllocPct = totalTeachers > 0 ? Math.round((allocatedTeachers / totalTeachers) * 1000) / 10 : 0;

    let recentActivities = auditLogs.map((a) => ({
      id: a.id,
      title: a.action.replace(/_/g, ' '),
      subtitle: a.details ? JSON.stringify(a.details) : `${a.entity} action by ${a.first_name || 'Admin'}`,
      type: a.action,
      created_at: a.created_at,
    }));

    if (recentActivities.length === 0) {
      const recentUsers = await this.repository.fetchRecentRegisteredUsers(4);
      recentActivities = recentUsers.map((u) => ({
        id: u.id,
        title: 'User Account Registered',
        subtitle: `${u.first_name} ${u.last_name} (${u.email}) - ${u.role}`,
        type: u.role,
        created_at: u.created_at,
      }));
    }

    return {
      stats: {
        students: {
          count: countsMap.STUDENT,
          statusBadge: '100% Active',
          subtext: `Across ${totalGroups} custom academic group${totalGroups === 1 ? '' : 's'}`,
        },
        teachers: {
          count: countsMap.TEACHER,
          statusBadge: `${teacherAllocPct}% Allocated`,
          subtext: 'Teacher to Subject to Group mapping',
        },
        parents: {
          count: countsMap.PARENT,
          statusBadge: `${parentLinkedPct}% Linked`,
          subtext: 'Parent-student relationships active',
        },
        groups: {
          count: `${totalGroups} Groups`,
          statusBadge: 'Configured',
          subtext: 'Custom academy naming scheme',
        },
      },
      activePeriod: {
        yearName: activeYearName,
        termName: activeTermName,
        instituteName: institute.name,
      },
      academicGroups: groups.map((g) => {
        const sCount = g.student_count;
        const pCount = g.present_count;
        const turnoutPct = sCount > 0 ? Math.round((pCount / sCount) * 1000) / 10 : 0;
        return {
          id: g.id,
          displayName: `${g.level_name} - ${g.group_name}`,
          levelName: g.level_name,
          groupName: g.group_name,
          studentCount: sCount,
          presentCount: pCount,
          turnoutDisplay: sCount > 0 ? `${pCount} (${turnoutPct}%)` : '0 (0.0%)',
          statusDisplay: sCount > 0 ? (pCount > 0 ? 'Active Turnout' : 'Check-in Pending') : 'No Students Enrolled',
        };
      }),
      recentActivities,
    };
  }
}

export const dashboardService = new DashboardService(dashboardRepository);
