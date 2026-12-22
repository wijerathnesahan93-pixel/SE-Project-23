import { KpiStat, AttendanceGroupRow, NavMenuItem, AdminUserProfile } from './types';

export const INITIAL_KPI_STATS: KpiStat[] = [
  {
    id: 'kpi-students',
    label: 'Students',
    value: 0,
    badgeText: '100% Active',
    badgeType: 'success',
    iconType: 'students',
  },
  {
    id: 'kpi-teachers',
    label: 'Teachers',
    value: 0,
    badgeText: '100% Allocated',
    badgeType: 'success',
    iconType: 'teachers',
  },
  {
    id: 'kpi-parents',
    label: 'Parents',
    value: 0,
    badgeText: '100% Linked',
    badgeType: 'success',
    iconType: 'parents',
  },
  {
    id: 'kpi-groups',
    label: 'Academic Levels and Groups',
    value: '0 Groups',
    badgeText: 'Configured',
    badgeType: 'brand',
    iconType: 'groups',
  },
];

export const DEFAULT_KPI_STATS = INITIAL_KPI_STATS;

// Empty attendance groups list ready for real system records
export const DEFAULT_ATTENDANCE_GROUPS: AttendanceGroupRow[] = [];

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
    id: 'classes-enrolments',
    label: 'Classes & Enrolments',
    href: '/admin/classes',
    iconName: 'GraduationCap',
  },
  {
    id: 'academic-calendar',
    label: 'Academic Calendar & Promotions',
    href: '/admin/academic-calendar',
    iconName: 'Calendar',
  },
  {
    id: 'parent-student-linking',
    label: 'Parent-Student Linking',
    href: '/admin/parent-student',
    iconName: 'Link',
  },
  {
    id: 'class-attendance',
    label: 'Class Attendance',
    href: '/admin/attendance',
    iconName: 'CheckSquare',
  },
  {
    id: 'institute-profile',
    label: 'Institute Profile',
    href: '/admin/institute-profile',
    iconName: 'Building2',
  },
];

export const DEFAULT_ADMIN_USER: AdminUserProfile = {
  initials: 'SA',
  fullName: 'System Administrator',
  roleTitle: 'System Administrator',
  portalRole: 'Admin',
};
