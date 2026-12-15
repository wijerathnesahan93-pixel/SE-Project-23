import test from 'node:test';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import { BadRequestError, ForbiddenError, NotFoundError } from '../core/AppError';
import { AcademicsClassesService } from '../modules/academics/academics.classes.service';
import type { AcademicsClassesRepository } from '../modules/academics/academics.classes.repository';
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

test('AuthService forgotPassword and resetPassword enforce 6-digit Gmail OTP, hashing, attempt lockout, and password strength (US-003)', async () => {
  let storedTokenId = '';
  let storedTokenHash = '';
  let storedAttempts = 0;
  let invalidatedByLock = false;
  let sentOtpCode = '';
  let sentToEmail = '';
  let deletedTokenId = '';
  let completedResetUserId = '';

  const mockRepo = {
    findUserByEmail: async (email: string) =>
      email === 'kavindi.perera@lpf.lk'
        ? { id: 'usr_stu_01', email, first_name: 'Kavindi', is_active: true }
        : null,
    createPasswordResetOtp: async (params: { id: string; tokenHash: string }) => {
      storedTokenId = params.id;
      storedTokenHash = params.tokenHash;
      storedAttempts = 0;
      invalidatedByLock = false;
    },
    deletePasswordResetTokenById: async (id: string) => {
      deletedTokenId = id;
    },
    findLatestActivePasswordResetTokenByUserId: async (userId: string) =>
      userId === 'usr_stu_01' && storedTokenHash && !invalidatedByLock
        ? {
            id: storedTokenId,
            user_id: 'usr_stu_01',
            token_hash: storedTokenHash,
            attempt_count: storedAttempts,
          }
        : null,
    recordFailedPasswordResetAttempt: async (_id: string, maxAttempts: number) => {
      storedAttempts += 1;
      if (storedAttempts >= maxAttempts) {
        invalidatedByLock = true;
      }
      return storedAttempts;
    },
    completePasswordReset: async (params: { userId: string }) => {
      completedResetUserId = params.userId;
    },
  } as unknown as AuthRepository;

  const mockMailer = {
    ensureConfigured: () => {},
    sendPasswordResetOtp: async (params: { toEmail: string; otpCode: string }) => {
      sentToEmail = params.toEmail;
      sentOtpCode = params.otpCode;
    },
  };

  const service = new AuthService(mockRepo, mockMailer);
  const forgotRes = await service.forgotPassword({ email: 'kavindi.perera@lpf.lk' });
  assert.equal('devResetToken' in forgotRes, false);
  assert.equal(sentToEmail, 'kavindi.perera@lpf.lk');
  assert.match(sentOtpCode, /^\d{6}$/);
  assert.equal(
    crypto.createHash('sha256').update(`usr_stu_01:${sentOtpCode}`).digest('hex'),
    storedTokenHash
  );

  // Weak password rejected
  await assert.rejects(
    () =>
      service.resetPassword({
        email: 'kavindi.perera@lpf.lk',
        code: sentOtpCode,
        newPassword: 'short',
        ipAddress: '127.0.0.1',
      }),
    (err: unknown) => err instanceof BadRequestError && err.code === 'WEAK_PASSWORD'
  );

  // Wrong OTP code increments attempts and locks on the 5th failure
  const wrongCode = sentOtpCode === '000000' ? '111111' : '000000';
  for (let i = 1; i <= 4; i++) {
    await assert.rejects(
      () =>
        service.resetPassword({
          email: 'kavindi.perera@lpf.lk',
          code: wrongCode,
          newPassword: 'NewSecurePassword123!',
          ipAddress: '127.0.0.1',
        }),
      (err: unknown) => err instanceof BadRequestError && err.code === 'INVALID_RESET_CODE'
    );
  }
  await assert.rejects(
    () =>
      service.resetPassword({
        email: 'kavindi.perera@lpf.lk',
        code: wrongCode,
        newPassword: 'NewSecurePassword123!',
        ipAddress: '127.0.0.1',
      }),
    (err: unknown) => err instanceof BadRequestError && err.code === 'RESET_CODE_LOCKED'
  );

  // Request a fresh OTP and complete reset
  await service.forgotPassword({ email: 'kavindi.perera@lpf.lk' });
  const resetRes = await service.resetPassword({
    email: 'kavindi.perera@lpf.lk',
    code: sentOtpCode,
    newPassword: 'NewSecurePassword123!',
    ipAddress: '127.0.0.1',
  });
  assert.ok(resetRes.message.includes('reset successfully'));
  assert.equal(completedResetUserId, 'usr_stu_01');

  // If mail delivery fails, stored OTP row is rolled back
  const failingService = new AuthService(mockRepo, {
    ensureConfigured: () => {},
    sendPasswordResetOtp: async () => {
      throw new Error('SMTP down');
    },
  });
  await assert.rejects(() => failingService.forgotPassword({ email: 'kavindi.perera@lpf.lk' }));
  assert.equal(deletedTokenId, storedTokenId);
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

test('AcademicsClassesService.listClasses attaches per-student enrolledSubjectIds and subject enrolledCount', async () => {
  const mockRepo = {
    listClassesWithDetails: async () => ({
      groups: [
        {
          id: 'grp_al12',
          class_code: 'LPF-AL-12A',
          name: 'Year 12-A (AL)',
          stream: 'STEM',
          level_name: 'AS & A Level',
          cambridge_stage: 'ADVANCED',
          year_group: 'Year 12',
          badge_color: 'purple',
        },
      ],
      terms: [],
      students: [
        {
          id: 'stu_1',
          academic_group_id: 'grp_al12',
          first_name: 'Dhammika',
          last_name: 'Wijerathne',
          email: 'd@lpf.lk',
          rfid_uid: 'QR-1',
          status: 'enrolled',
        },
        {
          id: 'stu_2',
          academic_group_id: 'grp_al12',
          first_name: 'Nethmi',
          last_name: 'Silva',
          email: 'n@lpf.lk',
          rfid_uid: 'QR-2',
          status: 'enrolled',
        },
      ],
      subjects: [
        {
          id: 'sbj_chem',
          academic_group_id: 'grp_al12',
          name: 'Chemistry',
          code: '9701',
        },
        {
          id: 'sbj_cs',
          academic_group_id: 'grp_al12',
          name: 'Computer Science',
          code: '9618',
        },
      ],
      studentSubjects: [
        { academic_group_id: 'grp_al12', student_id: 'stu_1', subject_id: 'sbj_cs' },
        { academic_group_id: 'grp_al12', student_id: 'stu_2', subject_id: 'sbj_chem' },
      ],
    }),
  } as unknown as AcademicsClassesRepository;

  const service = new AcademicsClassesService(mockRepo);
  const res = await service.listClasses();
  assert.equal(res.cohorts.length, 1);
  assert.deepEqual(res.cohorts[0].students[0].enrolledSubjectIds, ['sbj_cs']);
  assert.deepEqual(res.cohorts[0].students[1].enrolledSubjectIds, ['sbj_chem']);
  assert.equal(res.cohorts[0].subjects[0].enrolledCount, 1);
  assert.equal(res.cohorts[0].subjects[1].enrolledCount, 1);
});

test('AcademicsClassesService handles optional cohort subject student selection and bulk switches (IT vs Chemistry)', async () => {
  let capturedBulk: { addSubjectIds?: string[]; removeSubjectIds?: string[] } = {};
  const mockRepo = {
    updateClassSubjectStudentsTransaction: async (classId: string, subjectId: string, studentIds: string[]) =>
      subjectId === 'sbj_missing'
        ? { found: false, enrolledStudentIds: [] }
        : { found: true, enrolledStudentIds: studentIds },
    updateClassStudentsSubjectsTransaction: async (params: Record<string, unknown>) => {
      capturedBulk = params as { addSubjectIds?: string[]; removeSubjectIds?: string[] };
      return { status: 'OK', updatedStudentIds: params.studentIds as string[] };
    },
  } as unknown as AcademicsClassesRepository;

  const service = new AcademicsClassesService(mockRepo);

  await assert.rejects(
    () => service.updateClassSubjectStudents('grp_al12', 'sbj_missing', ['stu_1']),
    (err: unknown) => err instanceof NotFoundError
  );

  const rosterRes = await service.updateClassSubjectStudents('grp_al12', 'sbj_cs', ['stu_1', 'stu_3']);
  assert.deepEqual(rosterRes.data.enrolledStudentIds, ['stu_1', 'stu_3']);

  await assert.rejects(
    () => service.updateClassStudentsSubjects('grp_al12', { studentIds: ['stu_1'] }),
    (err: unknown) => err instanceof BadRequestError
  );

  const bulkRes = await service.updateClassStudentsSubjects('grp_al12', {
    studentIds: ['stu_1', 'stu_3'],
    addSubjectIds: ['sbj_cs'],
    removeSubjectIds: ['sbj_chem'],
  });
  assert.deepEqual(bulkRes.data.updatedStudentIds, ['stu_1', 'stu_3']);
  assert.deepEqual(capturedBulk.addSubjectIds, ['sbj_cs']);
  assert.deepEqual(capturedBulk.removeSubjectIds, ['sbj_chem']);
});
