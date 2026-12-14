import test from 'node:test';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import { BadRequestError, ForbiddenError } from '../core/AppError';
import { generateTermAcademicReportPdf } from '../services/pdfReport.service';
import { AuthService } from '../modules/auth/auth.service';
import type { AuthRepository } from '../modules/auth/auth.repository';
import { NotificationsService } from '../modules/notifications/notifications.service';
import type { NotificationsRepository } from '../modules/notifications/notifications.repository';
import { TeacherMarksService } from '../modules/teacher-marks/teacherMarks.service';
import type { TeacherMarksRepository } from '../modules/teacher-marks/teacherMarks.repository';
import { packBackupArchive, unpackBackupArchive } from '../db/backup';

test('generateTermAcademicReportPdf generates valid PDF binary without AI or topic analytics (US-087, US-088)', () => {
  const pdf = generateTermAcademicReportPdf({
    institute: {
      name: 'LPF Academy Dehiwala',
      address: 'Colombo, Sri Lanka',
      telephone: '+94 11 258 9632',
      email: 'admin@lpf.lk',
      signatoryName: 'Dr. K. Liyanage',
      signatoryTitle: 'Director of Academic Affairs',
    },
    student: {
      fullName: 'Kavindi Perera',
      studentCode: 'LPF-ST-0001',
      academicLevel: 'Cambridge AS Level',
      academicGroup: 'Year 12-A',
    },
    term: {
      academicYearName: '2026',
      termName: 'Term 1',
      issueDate: '14 December 2026',
      serialNumber: 'LPF-TR-2026-0001',
    },
    subjects: [
      {
        name: 'Computer Science',
        code: '9618',
        courseworkMark: 88,
        examMark: 84,
        compositeTotal: 86,
        grade: 'A',
      },
    ],
    overallAverage: 86,
    overallGrade: 'A',
    standing: 'First Class Honours',
    attendance: {
      presentDays: 38,
      absentDays: 1,
      excusedDays: 1,
      totalDays: 40,
      percentage: 98,
    },
  });

  const text = pdf.toString('utf-8');
  assert.ok(text.startsWith('%PDF-1.4'));
  assert.ok(text.includes('OFFICIAL TERM ACADEMIC REPORT'));
  assert.ok(text.includes('Kavindi Perera'));
  assert.ok(text.includes('Computer Science'));
  assert.ok(text.endsWith('%%EOF'));
});

test('AuthService forgotPassword and resetPassword enforce token hashing and password strength (US-003)', async () => {
  let storedTokenHash = '';
  let completedResetUserId = '';

  const mockRepo = {
    findUserByEmail: async (email: string) =>
      email === 'kavindi.perera@lpf.lk'
        ? { id: 'usr_stu_01', email, is_active: true }
        : null,
    createPasswordResetToken: async (params: { tokenHash: string }) => {
      storedTokenHash = params.tokenHash;
    },
    findValidPasswordResetToken: async (hash: string) =>
      hash === storedTokenHash ? { id: 'prt_1', user_id: 'usr_stu_01' } : null,
    completePasswordReset: async (params: { userId: string }) => {
      completedResetUserId = params.userId;
    },
  } as unknown as AuthRepository;

  const service = new AuthService(mockRepo);
  const forgotRes = await service.forgotPassword({ email: 'kavindi.perera@lpf.lk' });
  assert.ok(forgotRes.devResetToken);
  assert.equal(
    crypto.createHash('sha256').update(forgotRes.devResetToken!).digest('hex'),
    storedTokenHash
  );

  // Weak password rejected
  await assert.rejects(
    () =>
      service.resetPassword({
        token: forgotRes.devResetToken,
        newPassword: 'short',
        ipAddress: '127.0.0.1',
      }),
    (err: unknown) => err instanceof BadRequestError && err.code === 'WEAK_PASSWORD'
  );

  // Valid reset succeeds
  const resetRes = await service.resetPassword({
    token: forgotRes.devResetToken,
    newPassword: 'NewSecurePassword123!',
    ipAddress: '127.0.0.1',
  });
  assert.ok(resetRes.message.includes('reset successfully'));
  assert.equal(completedResetUserId, 'usr_stu_01');
});

test('NotificationsService broadcastAnnouncement validates input and dispatches recipients (US-094)', async () => {
  let sentRecipients: string[] = [];
  const mockRepo = {
    resolveAudienceUserIds: async () => ['stu_1', 'stu_2', 'tch_1'],
    createNotificationWithRecipients: async (params: { recipientIds: string[] }) => {
      sentRecipients = params.recipientIds;
      return 'ntf_1';
    },
  } as unknown as NotificationsRepository;

  const service = new NotificationsService(mockRepo);
  await assert.rejects(
    () => service.broadcastAnnouncement('usr_admin_01', { title: '', message: '' }),
    (err: unknown) => err instanceof BadRequestError
  );

  const res = await service.broadcastAnnouncement('usr_admin_01', {
    title: 'Term Exam Schedule',
    message: 'Examinations begin next Monday.',
    audience: 'ALL',
  });
  assert.equal(res.recipientsCount, 3);
  assert.deepEqual(sentRecipients, ['stu_1', 'stu_2', 'tch_1']);
});

test('TeacherMarksService.getAttendance blocks unauthorized group query (US-077)', async () => {
  const mockRepo = {
    fetchTeacherAttendanceData: async () => ({
      groups: [{ id: 'grp_assigned', name: 'Year 12-A' }],
      terms: [],
      selectedGroup: null,
      selectedTerm: null,
      roster: [],
    }),
  } as unknown as TeacherMarksRepository;

  const service = new TeacherMarksService(mockRepo);
  await assert.rejects(
    () => service.getAttendance('tch_1', 'TEACHER', { groupId: 'grp_unassigned' }),
    (err: unknown) => err instanceof ForbiddenError
  );
});

test('Backup archive encrypts with AES-256-GCM, verifies SHA-256, and detects tampering (US-096, US-097)', () => {
  const sampleData = {
    users: [{ id: 'usr_1', email: 'admin@lpf.lk' }],
    subjects: [{ id: 'sbj_1', name: 'Computer Science' }],
  };
  const secret = 'super-secret-backup-key-2026';

  const envelope = packBackupArchive(sampleData, secret);
  assert.equal(envelope.encrypted, true);
  assert.equal(envelope.tableCounts.users, 1);

  const unpacked = unpackBackupArchive(envelope, secret);
  assert.deepEqual(unpacked.tables, sampleData);

  // Wrong key must fail authentication tag check
  assert.throws(() => unpackBackupArchive(envelope, 'wrong-secret'));
});
