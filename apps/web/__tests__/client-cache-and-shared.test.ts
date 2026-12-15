import test from 'node:test';
import assert from 'node:assert/strict';
import {
  formatStudentCode,
  formatUserCode,
  formatFileSize,
  escapeCsvCell,
  buildCsvContent,
  evaluateInternalGrade,
  DEFAULT_INTERNAL_EXAM_BOUNDARIES,
} from '@lpf/shared';
import {
  getCachedApiResponse,
  invalidateApiCache,
  setCachedApiResponse,
} from '../lib/api';

test('invalidateApiCache matches structured path prefixes without false substring invalidations', () => {
  invalidateApiCache();

  setCachedApiResponse('/student/subjects', { success: true, data: { scope: 'student-root' } });
  setCachedApiResponse('/student/subjects/sub_1?term=1', { success: true, data: { scope: 'student-detail' } });
  setCachedApiResponse('/admin/subjects', { success: true, data: { scope: 'admin-subjects' } });
  setCachedApiResponse('/teacher/subjects', { success: true, data: { scope: 'teacher-subjects' } });

  invalidateApiCache('/student/subjects');

  assert.equal(getCachedApiResponse('/student/subjects'), null);
  assert.equal(getCachedApiResponse('/student/subjects/sub_1?term=1'), null);
  assert.deepEqual(getCachedApiResponse<{ scope: string }>('/admin/subjects')?.data, {
    scope: 'admin-subjects',
  });
  assert.deepEqual(getCachedApiResponse<{ scope: string }>('/teacher/subjects')?.data, {
    scope: 'teacher-subjects',
  });

  invalidateApiCache();
});

test('@lpf/shared formatters and grade helpers format IDs, CSV formulas, sizes, and grades deterministically', () => {
  assert.equal(formatStudentCode('usr_stu_ab12'), 'LPF-ST-AB12');
  assert.equal(formatUserCode('TEACHER', 'usr_tch_9f0e'), 'LPF-T-9F0E');
  assert.equal(formatFileSize(512), '512 B');
  assert.equal(formatFileSize(2048), '2 KB');
  assert.equal(formatFileSize(3 * 1024 * 1024), '3.0 MB');

  assert.equal(escapeCsvCell('=SUM(A1:A5)'), `"'=SUM(A1:A5)"`);
  assert.equal(escapeCsvCell('Hello "World"'), '"Hello ""World"""');
  assert.equal(
    buildCsvContent(['Name', 'Note'], [['Amal', '+123']]),
    '"Name","Note"\r\n"Amal","\'+123"'
  );

  assert.equal(evaluateInternalGrade(92, DEFAULT_INTERNAL_EXAM_BOUNDARIES).grade, 'A');
  assert.equal(evaluateInternalGrade(68, DEFAULT_INTERNAL_EXAM_BOUNDARIES).grade, 'B');
  assert.equal(evaluateInternalGrade(30, DEFAULT_INTERNAL_EXAM_BOUNDARIES).grade, 'F');
});
