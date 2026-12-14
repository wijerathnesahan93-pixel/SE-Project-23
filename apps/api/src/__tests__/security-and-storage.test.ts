import test from 'node:test';
import assert from 'node:assert/strict';
import { ForbiddenError } from '../core/AppError';
import { ParentService } from '../modules/parent/parent.service';
import type { ParentRepository } from '../modules/parent/parent.repository';
import { storageService } from '../services/storage.service';

test('ParentService blocks unlinked parent access (BOLA / IDOR protection)', async () => {
  const mockRepo = {
    isParentLinkedToStudent: async () => false,
  } as unknown as ParentRepository;

  const service = new ParentService(mockRepo);

  await assert.rejects(
    () => service.getChildDashboard('parent_1', 'other_student_99'),
    (err: unknown) => {
      assert.ok(err instanceof ForbiddenError);
      assert.equal(err.statusCode, 403);
      return true;
    }
  );
});

test('ParentService enforces 80% CAIE attendance eligibility threshold', async () => {
  const mockRepo = {
    isParentLinkedToStudent: async () => true,
    fetchChildAttendanceData: async () => ({
      stats: { total_held: 10, present_count: 7, excused_count: 0, unexcused_count: 3 },
      logs: [],
    }),
  } as unknown as ParentRepository;

  const service = new ParentService(mockRepo);
  const result = await service.getChildAttendance('parent_1', 'student_1');

  assert.equal(result.summary.attendancePercentage, 70);
  assert.equal(result.summary.isEligible, false);
  assert.equal(result.summary.eligibilityStatus, 'UNQUALIFIED (< 80%)');
});

test('StorageService sanitizes filenames against path traversal and XSS, and generates valid PDF buffer', () => {
  assert.equal(storageService.sanitizeFileName('../../evil<script>.pdf'), 'evil_script_.pdf');

  const pdf = storageService.generateCourseworkFallbackPdf({
    studentName: 'Kavindu Perera',
    assignmentTitle: 'Logic Gates',
    fileName: 'submission.pdf',
  });
  assert.ok(Buffer.isBuffer(pdf));
  assert.ok(pdf.toString('utf-8').startsWith('%PDF-1.4'));
});
