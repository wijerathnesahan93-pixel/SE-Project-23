/**
 * Port interface for asynchronous domain notification events emitted across modules.
 * Decouples feature services (attendance, assignments, analytics) from the concrete
 * Notifications module implementation.
 */
export interface DomainNotificationPort {
  notifyAssignmentPublished(params: {
    teacherId: string;
    subjectId: string;
    academicGroupId: string;
    title: string;
  }): Promise<void>;

  notifySubmissionReceived(params: {
    studentId: string;
    assignmentId: string;
    assignmentTitle: string;
    submissionType: 'MCQ' | 'ESSAY';
  }): Promise<void>;

  notifyResultAvailable(params: {
    actorId: string;
    studentId: string;
    title: string;
    percentage: number;
  }): Promise<void>;

  notifyAttendanceRecorded(params: {
    actorId: string;
    studentId: string;
    status: string;
    date: string;
  }): Promise<void>;

  notifyTermReportsReleased(params: {
    adminId: string;
    studentIds: string[];
    termId: string;
  }): Promise<void>;

  notifyRemedialAssigned?(params: {
    teacherId: string;
    subjectId: string;
    academicGroupId: string;
    studentIds?: string[];
    title: string;
  }): Promise<void>;
}

/**
 * Port interface for generating official student term academic report PDFs.
 * Decouples the Parent module from Student Analytics concrete implementation.
 */
export interface StudentReportGeneratorPort {
  generateReportPdf(
    studentId: string,
    termId?: string
  ): Promise<{ buffer: Buffer; fileName: string }>;
}

export type StorageBucketName = 'coursework' | 'materials' | 'subjects';

export interface StoredObjectResult {
  fileName: string;
  publicUrl: string;
  storageKey: string;
  sizeBytes: number;
}

export interface UploadedMultipartFile {
  fieldName: string;
  fileName: string;
  mimeType: string;
  buffer: Buffer;
  sizeBytes: number;
}

/**
 * Port interface for pluggable object/file storage backends (local disk, S3/Supabase Storage).
 */
export interface ObjectStorageAdapter {
  readonly providerName: string;
  getRootDir(): string | null;
  putObject(params: {
    bucket: StorageBucketName;
    fileName: string;
    data: Buffer;
    contentType?: string;
  }): Promise<StoredObjectResult>;
  getObjectStream(params: {
    bucket: StorageBucketName;
    fileName: string;
  }): Promise<NodeJS.ReadableStream | null>;
  exists(params: { bucket: StorageBucketName; fileName: string }): Promise<boolean>;
  deleteObject?(params: { bucket: StorageBucketName; fileName: string }): Promise<void>;
}

/**
 * Port interface for distributed-ready key/value caches (in-memory L1 or Redis/REST).
 */
export interface CacheStorePort {
  readonly providerName: string;
  get<T>(key: string): T | null;
  set<T>(key: string, value: T, ttlMs: number): void;
  del(key: string): void;
  invalidatePrefix(prefix: string): void;
  clear(): void;
  getAsync?<T>(key: string): Promise<T | null>;
  setAsync?<T>(key: string, value: T, ttlMs: number): Promise<void>;
  delAsync?(key: string): Promise<void>;
}

export interface RateLimitDecision {
  allowed: boolean;
  count: number;
  retryAfterSeconds: number;
}

/**
 * Port interface for sliding/fixed-window rate-limit counters (in-memory or distributed store).
 */
export interface RateLimitStorePort {
  readonly providerName: string;
  consume(key: string, maxRequests: number, windowMs: number): Promise<RateLimitDecision>;
  reset(key: string): Promise<void>;
}
