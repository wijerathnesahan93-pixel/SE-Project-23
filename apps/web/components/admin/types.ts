export interface KpiStat {
  id: string;
  label: string;
  value: string | number;
  badgeText: string;
  badgeType: 'success' | 'warning' | 'brand';
  subtext?: string;
  iconType: 'students' | 'teachers' | 'parents' | 'groups';
}

export type KpiStatItem = KpiStat;

export interface AttendanceGroupRow {
  id: string;
  groupName: string;
  facultySubtitle: string;
  studentCount: number;
  turnoutText: string;
  turnoutPercentage: number;
  termAverageText: string;
  termAverageStatus: 'eligible' | 'at-risk';
}

export interface AdminUserProfile {
  initials: string;
  fullName: string;
  roleTitle: string;
  portalRole: string;
}

export interface NavMenuItem {
  id: string;
  label: string;
  href: string;
  iconName: string;
  isActive?: boolean;
}
