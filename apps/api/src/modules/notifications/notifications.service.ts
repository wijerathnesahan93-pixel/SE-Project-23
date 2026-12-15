import { BadRequestError } from '../../core/AppError';
import {
  NotificationsRepository,
  notificationsRepository,
  NotificationType,
} from './notifications.repository';

interface NotificationRow {
  id: string;
  title: string;
  message: string;
  type: string;
  link_url: string | null;
  is_read: boolean;
  created_at: Date | string;
}

export class NotificationsService {
  constructor(private readonly repository: NotificationsRepository) {}

  async getMyNotifications(userId: string) {
    const rows = (await this.repository.findUserNotifications(userId)) as NotificationRow[];
    const notifications = rows.map((row) => ({
      id: row.id,
      title: row.title,
      message: row.message,
      type: row.type,
      linkUrl: row.link_url || null,
      isRead: Boolean(row.is_read),
      createdAt: row.created_at,
    }));
    const unreadCount = notifications.filter((n) => !n.isRead).length;
    return { unreadCount, notifications };
  }

  async markRead(userId: string, body: { notificationId?: string; markAll?: boolean }) {
    await this.repository.markRead(userId, body.notificationId, Boolean(body.markAll));
    return { message: 'Notifications updated.' };
  }

  async broadcastAnnouncement(
    adminId: string,
    body: {
      title?: string;
      message?: string;
      type?: NotificationType;
      audience?: 'ALL' | 'STUDENTS' | 'TEACHERS' | 'PARENTS';
      academicGroupId?: string;
    }
  ) {
    const title = String(body.title || '').trim();
    const message = String(body.message || '').trim();
    if (!title || !message) {
      throw new BadRequestError('Notification title and message are required.', 'VALIDATION_ERROR');
    }

    const allowedTypes = new Set(['ASSIGNMENT', 'RESULT', 'ATTENDANCE', 'REPORT', 'ANNOUNCEMENT']);
    const type: NotificationType = allowedTypes.has(String(body.type))
      ? (body.type as NotificationType)
      : 'ANNOUNCEMENT';
    const audience =
      body.audience && ['ALL', 'STUDENTS', 'TEACHERS', 'PARENTS'].includes(body.audience)
        ? body.audience
        : 'ALL';

    const recipientIds = await this.repository.resolveAudienceUserIds(
      audience,
      body.academicGroupId
    );
    const id = await this.repository.createNotificationWithRecipients({
      title,
      message,
      type,
      createdBy: adminId,
      recipientIds,
    });

    return {
      id,
      recipientsCount: recipientIds.length,
      message: `Notification sent to ${recipientIds.length} recipient(s).`,
    };
  }

  async listBroadcasts() {
    return this.repository.listRecentBroadcasts();
  }

  // Non-blocking domain event producers (US-091, US-092, US-093)
  async notifyAssignmentPublished(params: {
    teacherId: string;
    subjectId: string;
    academicGroupId: string;
    title: string;
  }) {
    try {
      const recipientIds = await this.repository.findStudentsAndParentsForGroupSubject(
        params.academicGroupId,
        params.subjectId
      );
      await this.repository.createNotificationWithRecipients({
        title: `New Assignment Published: ${params.title}`,
        message: `A new coursework assessment "${params.title}" is now available.`,
        type: 'ASSIGNMENT',
        linkUrl: '/student/assignments',
        createdBy: params.teacherId,
        recipientIds,
      });
    } catch (err) {
      console.error('[NotificationsService] notifyAssignmentPublished error:', err);
    }
  }

  async notifySubmissionReceived(params: {
    studentId: string;
    assignmentId: string;
    assignmentTitle: string;
    submissionType: 'MCQ' | 'ESSAY';
  }) {
    try {
      const teacherId = await this.repository.findAssignmentTeacherId(params.assignmentId);
      if (!teacherId) return;
      await this.repository.createNotificationWithRecipients({
        title: `${params.submissionType} Submission Completed`,
        message: `A student submitted "${params.assignmentTitle}".`,
        type: 'ASSIGNMENT',
        linkUrl: '/teacher/assignments',
        createdBy: params.studentId,
        recipientIds: [teacherId],
      });
    } catch (err) {
      console.error('[NotificationsService] notifySubmissionReceived error:', err);
    }
  }

  async notifyResultAvailable(params: {
    actorId: string;
    studentId: string;
    title: string;
    percentage: number;
  }) {
    try {
      const recipientIds = await this.repository.findStudentAndParents(params.studentId);
      await this.repository.createNotificationWithRecipients({
        title: `Academic Result Released: ${params.title}`,
        message: `Evaluation recorded for "${params.title}" (${Math.round(params.percentage)}%).`,
        type: 'RESULT',
        linkUrl: '/student/performance',
        createdBy: params.actorId,
        recipientIds,
      });
    } catch (err) {
      console.error('[NotificationsService] notifyResultAvailable error:', err);
    }
  }

  async notifyAttendanceRecorded(params: {
    actorId: string;
    studentId: string;
    status: string;
    date: string;
  }) {
    try {
      const recipientIds = await this.repository.findStudentAndParents(params.studentId);
      await this.repository.createNotificationWithRecipients({
        title: `Attendance Update (${params.status})`,
        message: `Attendance recorded as ${params.status} for ${params.date}.`,
        type: 'ATTENDANCE',
        linkUrl: '/student/attendance',
        createdBy: params.actorId,
        recipientIds,
      });
    } catch (err) {
      console.error('[NotificationsService] notifyAttendanceRecorded error:', err);
    }
  }

  async notifyTermReportsReleased(params: {
    adminId: string;
    studentIds: string[];
    termId: string;
  }) {
    try {
      const allRecipients =
        typeof this.repository.findStudentsAndParentsBatch === 'function'
          ? await this.repository.findStudentsAndParentsBatch(params.studentIds)
          : (
              await Promise.all(
                params.studentIds.map((sid) => this.repository.findStudentAndParents(sid))
              )
            ).flat();
      await this.repository.createNotificationWithRecipients({
        title: 'Official Term Academic Report Released',
        message: 'Your certified Term Academic Report is now ready to view and download.',
        type: 'REPORT',
        linkUrl: '/student/reports',
        createdBy: params.adminId,
        recipientIds: Array.from(new Set(allRecipients)),
      });
    } catch (err) {
      console.error('[NotificationsService] notifyTermReportsReleased error:', err);
    }
  }

  async notifyRemedialAssigned(params: {
    teacherId: string;
    subjectId: string;
    academicGroupId: string;
    studentIds?: string[];
    title: string;
  }) {
    try {
      let recipientIds: string[] = [];
      if (Array.isArray(params.studentIds) && params.studentIds.length > 0) {
        recipientIds =
          typeof this.repository.findStudentsAndParentsBatch === 'function'
            ? await this.repository.findStudentsAndParentsBatch(params.studentIds)
            : Array.from(
                new Set(
                  (
                    await Promise.all(
                      params.studentIds.map((sid) => this.repository.findStudentAndParents(sid))
                    )
                  ).flat()
                )
              );
      } else {
        recipientIds = await this.repository.findStudentsAndParentsForGroupSubject(
          params.academicGroupId,
          params.subjectId
        );
      }

      await this.repository.createNotificationWithRecipients({
        title: `Remedial Practice Assigned: ${params.title}`,
        message: `Targeted topic reinforcement "${params.title}" has been assigned.`,
        type: 'ASSIGNMENT',
        linkUrl: '/student/assignments',
        createdBy: params.teacherId,
        recipientIds,
      });
    } catch (err) {
      console.error('[NotificationsService] notifyRemedialAssigned error:', err);
    }
  }
}

export const notificationsService = new NotificationsService(notificationsRepository);
