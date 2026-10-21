import { KpiStat, AttendanceGroupRow, NavMenuItem, AdminUserProfile } from './types';

// Fresh initial state with ZERO demo data
export const DEFAULT_KPI_STATS: KpiStat[] = [
  {
    id: 'kpi-students',
    label: 'Students',
    value: 0,
    badgeText: '0 Active',
    badgeType: 'brand',
    iconType: 'students',
  },
  {
    id: 'kpi-teachers',
    label: 'Teachers',
    value: 0,
    badgeText: '0 Allocated',
    badgeType: 'warning',
    iconType: 'teachers',
  },
  {
    id: 'kpi-parents',
    label: 'Parents',
    value: 0,
    badgeText: '0% Linked',
    badgeType: 'brand',
    iconType: 'parents',
  },
  {
    id: 'kpi-groups',
    label: 'Academic Levels and Groups',
    value: '0 Groups',
    badgeText: 'Not Configured',
    badgeType: 'brand',
    iconType: 'groups',
  },
];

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
