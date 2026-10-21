import { KpiStat, AttendanceGroupRow, NavMenuItem, AdminUserProfile } from './types';

export const DEFAULT_KPI_STATS: KpiStat[] = [
  {
    id: 'kpi-students',
    label: 'Students',
    value: 428,
    badgeText: '100% Active',
    badgeType: 'success',
    iconType: 'students',
  },
  {
    id: 'kpi-teachers',
    label: 'Teachers',
    value: 24,
    badgeText: 'All Allocated',
    badgeType: 'warning',
    iconType: 'teachers',
  },
  {
    id: 'kpi-parents',
    label: 'Parents',
    value: 382,
    badgeText: '96.5% Linked',
    badgeType: 'success',
    iconType: 'parents',
  },
  {
    id: 'kpi-groups',
    label: 'Academic Levels and Groups',
    value: '12 Groups',
    badgeText: 'Configured',
    badgeType: 'brand',
    iconType: 'groups',
  },
];

export const DEFAULT_ATTENDANCE_GROUPS: AttendanceGroupRow[] = [
  {
    id: 'grp-1',
    groupName: '2026 A/L Combined Stream',
    facultySubtitle: 'Physical Science Faculty',
    studentCount: 42,
    turnoutText: '39 (92.8%)',
    turnoutPercentage: 92.8,
    termAverageText: '91.4% (Eligible)',
    termAverageStatus: 'eligible',
  },
  {
    id: 'grp-2',
    groupName: '2026 A/L Revision Batch',
    facultySubtitle: 'Combined Maths Revision',
    studentCount: 58,
    turnoutText: '55 (94.8%)',
    turnoutPercentage: 94.8,
    termAverageText: '86.2% (2 At-Risk)',
    termAverageStatus: 'at-risk',
  },
  {
    id: 'grp-3',
    groupName: '2027 A/L Physical Science Stream',
    facultySubtitle: 'Junior Intake Stream',
    studentCount: 48,
    turnoutText: '46 (95.8%)',
    turnoutPercentage: 95.8,
    termAverageText: '93.0% (Eligible)',
    termAverageStatus: 'eligible',
  },
  {
    id: 'grp-4',
    groupName: '2027 A/L Bio Science Stream',
    facultySubtitle: 'Biology and Chemistry Stream',
    studentCount: 45,
    turnoutText: '42 (93.3%)',
    turnoutPercentage: 93.3,
    termAverageText: '89.8% (Eligible)',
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
