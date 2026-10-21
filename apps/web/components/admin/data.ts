import { KpiStat, AttendanceGroupRow, NavMenuItem, AdminUserProfile } from './types';

export const DEFAULT_KPI_STATS: KpiStat[] = [
  {
    id: 'kpi-students',
    label: 'Students',
    value: 428,
    badgeText: '100% Active',
    badgeType: 'success',
    subtext: 'Across custom academic groups',
    iconType: 'students',
  },
  {
    id: 'kpi-teachers',
    label: 'Teachers',
    value: 24,
    badgeText: 'All Allocated',
    badgeType: 'warning',
    subtext: 'Teacher to Subject to Group mapping',
    iconType: 'teachers',
  },
  {
    id: 'kpi-parents',
    label: 'Parents',
    value: 382,
    badgeText: '96.5% Linked',
    badgeType: 'success',
    subtext: 'Parent-student relationships active',
    iconType: 'parents',
  },
  {
    id: 'kpi-groups',
    label: 'Academic Groups',
    value: '12 Groups',
    badgeText: 'Configured',
    badgeType: 'brand',
    subtext: 'Custom academy naming scheme',
    iconType: 'groups',
  },
];

export const DEFAULT_ATTENDANCE_GROUPS: AttendanceGroupRow[] = [
  {
    id: 'grp-al-comb',
    groupName: '2026 A/L Combined Stream',
    facultySubtitle: 'Senior Secondary Faculty Stream',
    studentCount: 124,
    turnoutText: '94.2%',
    turnoutPercentage: 94.2,
    termAverageText: '91.4% (Eligible)',
    termAverageStatus: 'eligible',
  },
  {
    id: 'grp-al-phy',
    groupName: '2026 A/L Physical Science Stream',
    facultySubtitle: 'Mathematics & Physics Faculty Stream',
    studentCount: 108,
    turnoutText: '88.6%',
    turnoutPercentage: 88.6,
    termAverageText: '86.2% (2 At-Risk)',
    termAverageStatus: 'at-risk',
  },
  {
    id: 'grp-al-bio',
    groupName: '2026 A/L Biological Science Stream',
    facultySubtitle: 'Biology & Chemistry Faculty Stream',
    studentCount: 112,
    turnoutText: '92.0%',
    turnoutPercentage: 92.0,
    termAverageText: '89.5% (Eligible)',
    termAverageStatus: 'eligible',
  },
  {
    id: 'grp-al-found',
    groupName: '2027 A/L Foundation Stream',
    facultySubtitle: 'Core Foundation Faculty Stream',
    studentCount: 84,
    turnoutText: '96.1%',
    turnoutPercentage: 96.1,
    termAverageText: '94.8% (Eligible)',
    termAverageStatus: 'eligible',
  },
];

export const ADMIN_NAV_ITEMS: NavMenuItem[] = [
  {
    id: 'admin-dashboard',
    label: 'Admin Dashboard',
    href: '/admin',
    iconName: 'LayoutDashboard',
    isActive: true,
  },
  {
    id: 'user-management',
    label: 'User Management',
    href: '/admin/users',
    iconName: 'Users',
  },
  {
    id: 'parent-student-linking',
    label: 'Parent-Student Linking',
    href: '/admin/parent-student',
    iconName: 'Link',
  },
  {
    id: 'academic-levels-groups',
    label: 'Academic Levels and Groups',
    href: '/admin/levels-groups',
    iconName: 'Layers',
  },
  {
    id: 'subjects-assignments',
    label: 'Subjects and Assignments',
    href: '/admin/subjects-assignments',
    iconName: 'BookOpen',
  },
  {
    id: 'classes-terms',
    label: 'Classes and Terms',
    href: '/admin/classes-terms',
    iconName: 'Calendar',
  },
  {
    id: 'institute-profile',
    label: 'Institute Profile',
    href: '/admin/institute-profile',
    iconName: 'Building2',
  },
  {
    id: 'attendance-reports',
    label: 'Attendance, Reports and Notifications',
    href: '/admin/reports',
    iconName: 'Bell',
  },
];

export const DEFAULT_ADMIN_USER: AdminUserProfile = {
  initials: 'AD',
  fullName: 'A. Dharmasiri',
  roleTitle: 'System Administrator',
  portalRole: 'Admin',
};
