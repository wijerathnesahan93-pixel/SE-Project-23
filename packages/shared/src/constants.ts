export const USER_ROLES = {
  ADMIN: 'ADMIN',
  TEACHER: 'TEACHER',
  STUDENT: 'STUDENT',
  PARENT: 'PARENT',
} as const;

export type UserRole = (typeof USER_ROLES)[keyof typeof USER_ROLES];

export const ASSIGNMENT_TYPES = {
  MCQ: 'MCQ',
  ESSAY: 'ESSAY',
} as const;

export type AssignmentType = (typeof ASSIGNMENT_TYPES)[keyof typeof ASSIGNMENT_TYPES];

export const MCQ_OPTIONS = ['A', 'B', 'C', 'D'] as const;
export type MCQOptionKey = (typeof MCQ_OPTIONS)[number];

export const TOPIC_PERFORMANCE_CATEGORIES = {
  WEAK: 'Weak',
  GOOD: 'Good',
  VERY_GOOD: 'Very Good',
} as const;

export const NOTIFICATION_TYPES = [
  'ASSIGNMENT',
  'RESULT',
  'ATTENDANCE',
  'REPORT',
  'ANNOUNCEMENT',
] as const;

export type NotificationType = (typeof NOTIFICATION_TYPES)[number];

export type TopicPerformanceCategory =
  (typeof TOPIC_PERFORMANCE_CATEGORIES)[keyof typeof TOPIC_PERFORMANCE_CATEGORIES];

/**
 * Half-open Topic Performance Thresholds (US-056):
 * - Weak:      percentage < 50.0
 * - Good:      50.0 <= percentage < 75.0
 * - Very Good: percentage >= 75.0
 */
export const PERFORMANCE_THRESHOLDS = {
  WEAK_UPPER_EXCLUSIVE: 50.0,
  GOOD_MIN: 50.0,
  GOOD_UPPER_EXCLUSIVE: 75.0,
  VERY_GOOD_MIN: 75.0,
} as const;

export const FILE_UPLOAD_LIMITS = {
  MAX_FILE_SIZE_BYTES: 50 * 1024 * 1024, // 50 MB (US-029)
  MAX_BATCH_COUNT: 20, // 20 files per batch (US-029)
} as const;

export const BRAND_COLORS = {
  PRIMARY: '#7655C9',
  PRIMARY_STRONG: '#6543B5',
  PRIMARY_SOFT: '#F0EBFA',
  PAGE_BG: '#F7F6FA',
} as const;
