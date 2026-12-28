import test from 'node:test';
import assert from 'node:assert/strict';
import request from 'supertest';
import { getLocalDateString } from '@lpf/shared';
import app from '../server';
import { generateTermAcademicReportPdf } from '../services/pdfReport.service';
import { computeBlendedTermScore } from '../modules/student-analytics/studentAnalytics.performance.helper';

test('BUG-003: getLocalDateString uses Asia/Colombo (+05:30) to prevent midnight UTC drift', () => {
  // 2026-12-27 20:00:00 UTC is 2026-12-28 01:30:00 Asia/Colombo
  const utcEvening = new Date('2026-12-27T20:00:00.000Z');
  assert.equal(getLocalDateString(utcEvening, 'Asia/Colombo'), '2026-12-28');

  // 2026-12-27 18:29:59 UTC is 2026-12-27 23:59:59 Asia/Colombo
  const justBeforeLocalMidnight = new Date('2026-12-27T18:29:59.000Z');
  assert.equal(getLocalDateString(justBeforeLocalMidnight, 'Asia/Colombo'), '2026-12-27');
});

test('BUG-004: generateTermAcademicReportPdf paginates >14 subjects without truncation and notes non-ASCII text', () => {
  const subjects = Array.from({ length: 20 }, (_, i) => ({
    name: `Subject Item ${i + 1}`,
    code: `SUB-${String(i + 1).padStart(2, '0')}`,
    courseworkMark: 70 + (i % 20),
    examMark: 75 + (i % 15),
    compositeTotal: 73 + (i % 15),
    grade: 'B',
  }));

  const pdf = generateTermAcademicReportPdf({
    institute: { name: 'LPF Academy' },
    student: {
      fullName: 'සහන් නවෝද',
      studentCode: 'LPF-ST-0001',
      academicLevel: 'IGCSE Foundation Cohort',
      academicGroup: 'Cambridge IGCSE Alpha',
    },
    term: {
      academicYearName: 'Academic Year 2026',
      termName: 'Term 1',
      issueDate: '28 December 2026',
      serialNumber: 'LPF-TR-2026-0099',
    },
    subjects,
    overallAverage: 80,
    overallGrade: 'A',
    standing: 'Good Standing',
    attendance: {
      presentDays: 36,
      absentDays: 4,
      excusedDays: 0,
      totalDays: 40,
      percentage: 90,
    },
  }).toString('utf-8');

  assert.ok(pdf.startsWith('%PDF-1.4'));
  assert.ok(pdf.endsWith('%%EOF'));
  assert.match(pdf, /\/Count 2/);
  assert.ok(pdf.includes('Subject Item 1'));
  assert.ok(pdf.includes('Subject Item 20'));
  assert.ok(pdf.includes('Non-ASCII characters were replaced'));
});

test('BUG-005: computeBlendedTermScore avoids double rounding on fractional averages', () => {
  // rawAsg = 50.4 (rounds to 50), rawExam = 49.4 (rounds to 49)
  // Exact blended = 49.4 * 0.6 + 50.4 * 0.4 = 49.8 -> rounds to 50 (Good)
  // Double-rounded would have given round(49 * 0.6 + 50 * 0.4) = round(49.4) = 49 (Weak)
  const result = computeBlendedTermScore(
    [{ subject_id: 's1', academic_term_id: 't1', created_at: null, final_percentage: 50.4 }],
    [{ subject_id: 's1', academic_term_id: 't1', awarded_mark: 49.4, max_mark: 100 }]
  );
  assert.equal(result.asg, 50);
  assert.equal(result.exam, 49);
  assert.equal(result.blendedScore, 50);
});

test('BUG-008: API returns JSON 404 for unknown routes and 403 for disallowed CORS origins', async () => {
  const notFoundRes = await request(app).get('/api/v1/does-not-exist-phase1-check');
  assert.equal(notFoundRes.status, 404);
  assert.equal(notFoundRes.body?.success, false);
  assert.equal(notFoundRes.body?.error?.code, 'ROUTE_NOT_FOUND');

  const corsRes = await request(app)
    .get('/api/v1/')
    .set('Origin', 'https://evil-untrusted-origin.example');
  assert.equal(corsRes.status, 403);
  assert.equal(corsRes.body?.success, false);
  assert.equal(corsRes.body?.error?.code, 'CORS_BLOCKED');
});
