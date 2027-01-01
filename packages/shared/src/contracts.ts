import { NotificationType, UserRole } from './constants';

export type BroadcastAudience = 'ALL' | 'STUDENTS' | 'TEACHERS' | 'PARENTS';

export interface NotificationSummaryDto {
  id: string;
  title: string;
  message: string;
  type: NotificationType;
  linkUrl?: string | null;
  isRead: boolean;
  createdAt: string;
}

export interface BroadcastNotificationRequest {
  title: string;
  message: string;
  type?: NotificationType;
  audience?: BroadcastAudience;
  academicGroupId?: string | null;
  linkUrl?: string | null;
}

export interface CambridgeQualificationResultDto {
  id: string;
  seriesId: string;
  seriesName: string;
  seriesCode: string;
  optionId: string;
  optionCode: string;
  optionTitle: string;
  qualificationType: string;
  tier?: string | null;
  maxGradeCap?: string | null;
  subjectId: string;
  subjectName: string;
  syllabusCode: string;
  awardedGrade: string;
  totalWeightedMark: number | null;
  pumScore: number | null;
  isUngraded: boolean;
  fallbackAsAwarded: boolean;
  releasedAt?: string | null;
}

export interface PortalUserSummary {
  id: string;
  email: string;
  firstName: string;
  lastName: string;
  role: UserRole;
  classCode?: string;
}

export interface AcademicPeriodDto {
  termName?: string;
  yearName?: string;
  instituteName?: string;
}

export interface InstituteBrandingDto {
  id?: string;
  name: string;
  logoUrl?: string | null;
  primaryColor?: string | null;
  motto?: string | null;
  activeAcademicYearId?: string | null;
  activeYearName?: string | null;
}

export interface AdminDashboardStatsDto {
  students?: { count: number; statusBadge?: string };
  teachers?: { count: number; statusBadge?: string };
  parents?: { count: number; statusBadge?: string };
  groups?: { count: number | string; statusBadge?: string };
  subjects?: { count: number; statusBadge?: string };
}

export interface AdminAttendanceGroupOverviewDto {
  id: string;
  groupName?: string;
  levelName?: string;
  studentCount?: number;
  presentCount?: number;
}

export interface AdminDashboardOverviewDto {
  activePeriod?: AcademicPeriodDto;
  stats?: AdminDashboardStatsDto;
  academicGroups?: AdminAttendanceGroupOverviewDto[];
}

export interface PaginatedListMeta {
  total: number;
  page: number;
  limit: number;
}
