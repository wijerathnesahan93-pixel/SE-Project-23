import test from 'node:test';
import assert from 'node:assert/strict';
import { NotificationsService } from '../modules/notifications/notifications.service';
import type { NotificationsRepository } from '../modules/notifications/notifications.repository';
import { AttendanceService } from '../modules/attendance/attendance.service';
import type { AttendanceRepository } from '../modules/attendance/attendance.repository';
import { BadRequestError } from '../core/AppError';
import type { DomainNotificationPort } from '../core/ports';

test('NotificationsService.getMyNotifications maps fields and counts unread notifications', async () => {
  const repo = {
    findUserNotifications: async (userId: string) => {
      assert.equal(userId, 'usr_student_01');
      return [
        {
          id: 'ntf_1',
          title: 'Report Ready',
          message: 'Term 1 report released',
          type: 'REPORT',
          link_url: '',
          is_read: false,
          created_at: '2026-12-20T09:00:00Z',
        },
        {
          id: 'ntf_2',
          title: 'Attendance Update',
          message: 'Marked PRESENT',
          type: 'ATTENDANCE',
          link_url: '/student/attendance',
          is_read: true,
          created_at: '2026-12-19T08:00:00Z',
        },
      ];
    },
  } as unknown as NotificationsRepository;

  const service = new NotificationsService(repo);
  const result = await service.getMyNotifications('usr_student_01');

  assert.equal(result.unreadCount, 1);
  assert.equal(result.notifications.length, 2);
  assert.equal(result.notifications[0].linkUrl, null);
  assert.equal(result.notifications[0].isRead, false);
  assert.equal(result.notifications[1].linkUrl, '/student/attendance');
  assert.equal(result.notifications[1].isRead, true);
});

test('NotificationsService.broadcastAnnouncement validates input and normalizes type and audience', async () => {
  let capturedAudience: string | undefined;
  let capturedCreate: Record<string, unknown> | undefined;

  const repo = {
    resolveAudienceUserIds: async (audience: string) => {
      capturedAudience = audience;
      return ['usr_1', 'usr_2'];
    },
    createNotificationWithRecipients: async (params: Record<string, unknown>) => {
      capturedCreate = params;
      return 'ntf_broadcast_1';
    },
  } as unknown as NotificationsRepository;

  const service = new NotificationsService(repo);

  await assert.rejects(
    () => service.broadcastAnnouncement('usr_admin_01', { title: '   ', message: 'Hello' }),
    (err: unknown) => err instanceof BadRequestError && err.code === 'VALIDATION_ERROR'
  );

  const res = await service.broadcastAnnouncement('usr_admin_01', {
    title: '  Exam Schedule  ',
    message: '  Starts Monday  ',
    type: 'INVALID_TYPE' as never,
    audience: 'INVALID_AUDIENCE' as never,
  });

  assert.equal(capturedAudience, 'ALL');
  assert.equal(capturedCreate?.type, 'ANNOUNCEMENT');
  assert.equal(capturedCreate?.title, 'Exam Schedule');
  assert.equal(capturedCreate?.message, 'Starts Monday');
  assert.equal(res.recipientsCount, 2);
  assert.equal(res.id, 'ntf_broadcast_1');
});

test('NotificationsService domain event helpers deduplicate recipients and fail non-blockingly', async () => {
  const createdCalls: Array<Record<string, unknown>> = [];

  const repo = {
    findStudentsAndParentsBatch: async () => ['usr_s1', 'usr_p1', 'usr_s1'],
    findAssignmentTeacherId: async () => null,
    findStudentAndParents: async () => {
      throw new Error('Transient DB error');
    },
    createNotificationWithRecipients: async (params: Record<string, unknown>) => {
      createdCalls.push(params);
      return 'ntf_event_1';
    },
  } as unknown as NotificationsRepository;

  const service = new NotificationsService(repo);

  await service.notifyTermReportsReleased({
    adminId: 'usr_admin_01',
    studentIds: ['usr_s1'],
    termId: 'term_1',
  });
  assert.equal(createdCalls.length, 1);
  assert.deepEqual(createdCalls[0].recipientIds, ['usr_s1', 'usr_p1']);

  await service.notifySubmissionReceived({
    studentId: 'usr_s1',
    assignmentId: 'asg_missing_teacher',
    assignmentTitle: 'Physics Quiz',
    submissionType: 'MCQ',
  });
  assert.equal(createdCalls.length, 1);

  await service.notifyAttendanceRecorded({
    actorId: 'usr_admin_01',
    studentId: 'usr_s1',
    status: 'PRESENT',
    date: '2026-12-28',
  });
  assert.equal(createdCalls.length, 1);
});

test('AttendanceService.markAttendance handles QR resolution, duplicate check-ins, and notifier dispatch', async () => {
  const notified: Array<Record<string, unknown>> = [];
  const notifier = {
    notifyAttendanceRecorded: async (params: Record<string, unknown>) => {
      notified.push(params);
    },
  } as unknown as DomainNotificationPort;

  let existingPresent = false;
  const repo = {
    resolveStudentIdByCode: async (code: string) => (code === 'QR-SAHAN-01' ? 'usr_student_01' : null),
    findStudentBasic: async () => ({ first_name: 'Sahan', last_name: 'Navoda' }),
    findExistingAttendance: async () =>
      existingPresent ? { status: 'PRESENT', recorded_at: '2026-12-28T07:45:00Z' } : null,
    upsertAttendanceWithAudit: async () => ({ id: 'att_01', date: '2026-12-28' }),
  } as unknown as AttendanceRepository;

  const service = new AttendanceService(repo, notifier);

  await assert.rejects(
    () => service.markAttendance({ qrCode: 'UNKNOWN-QR', actorUserId: 'usr_admin_01' }),
    (err: unknown) => err instanceof BadRequestError
  );

  const firstMark = await service.markAttendance({
    qrCode: 'QR-SAHAN-01',
    actorUserId: 'usr_admin_01',
  });
  assert.equal(firstMark.alreadyMarked, false);
  assert.equal(firstMark.data.studentId, 'usr_student_01');
  assert.equal(notified.length, 1);

  existingPresent = true;
  const duplicateMark = await service.markAttendance({
    qrCode: 'QR-SAHAN-01',
    actorUserId: 'usr_admin_01',
  });
  assert.equal(duplicateMark.alreadyMarked, true);
  assert.equal(notified.length, 1);
});
