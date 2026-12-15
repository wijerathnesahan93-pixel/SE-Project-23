import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {
  attendanceService,
  parentService,
  studentAnalyticsService,
  studentAssignmentsService,
  teacherAssignmentsService,
} from '../core/composition';
import {
  buildMcqAttemptSummaries,
  buildQuestionAnalytics,
} from '../modules/teacher-assignments/teacherAssignments.analytics.helper';
import {
  buildTeacherDashboardPayload,
  formatCurriculumTreeResponse,
  resolveCurriculumSelection,
} from '../modules/teacher-materials/teacherMaterials.curriculum.helper';

const MODULES_ROOT = path.resolve(__dirname, '../modules');

function collectTsFiles(dir: string): string[] {
  const out: string[] = [];
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const p = path.join(dir, entry.name);
    if (entry.isDirectory()) out.push(...collectTsFiles(p));
    else if (entry.name.endsWith('.ts')) out.push(p);
  }
  return out;
}

test('Modules contain zero direct cross-module imports and route singletons compose via core/composition (ARCH-07)', () => {
  const files = collectTsFiles(MODULES_ROOT);

  for (const file of files) {
    const ownModule = path.relative(MODULES_ROOT, file).split(path.sep)[0];
    const src = fs.readFileSync(file, 'utf8');

    for (const match of src.matchAll(/from\s+['"]([^'"]+)['"]/g)) {
      const imp = match[1];
      if (!imp.startsWith('..')) continue;
      const resolved = path.normalize(path.join(path.dirname(file), imp));
      const relFromModules = path.relative(MODULES_ROOT, resolved);
      if (!relFromModules.startsWith('..')) {
        const targetModule = relFromModules.split(path.sep)[0];
        assert.equal(
          targetModule,
          ownModule,
          `Cross-module import forbidden (${path.relative(MODULES_ROOT, file)} -> ${relFromModules})`
        );
      }
    }
  }

  assert.ok(attendanceService);
  assert.ok(parentService);
  assert.ok(studentAnalyticsService);
  assert.ok(studentAssignmentsService);
  assert.ok(teacherAssignmentsService);
});

test('All module repositories use withTransaction() instead of raw pool.connect() (ARCH-08)', () => {
  const files = collectTsFiles(MODULES_ROOT);
  for (const file of files) {
    const src = fs.readFileSync(file, 'utf8');
    const rel = path.relative(MODULES_ROOT, file);
    assert.doesNotMatch(
      src,
      /\bpool\.connect\s*\(/,
      `Manual pool.connect() transaction found in ${rel}; use withTransaction() instead.`
    );
  }
});

test('Extracted teacher assignment analytics helpers compute identical tiers and distractors (ARCH-11)', () => {
  const attempts = buildMcqAttemptSummaries(
    [
      {
        submission_id: 'sub_1',
        student_id: 'usr_st_abcd',
        first_name: 'Nethmi',
        last_name: 'Perera',
        final_score: '4',
        final_percentage: null,
        created_at: '2026-05-01T10:00:00Z',
        updated_at: '2026-05-01T10:12:00Z',
      },
    ],
    5
  );

  assert.equal(attempts.length, 1);
  assert.equal(attempts[0].percentage, 80);
  assert.equal(attempts[0].score, '4 / 5');
  assert.equal(attempts[0].durationMinutes, 12);
  assert.equal(attempts[0].student.studentCode, '[LPF-ST-ABCD]');
  assert.ok(attempts[0].diagnosticTier);

  const qStats = buildQuestionAnalytics(
    [
      { id: 'q1', sort_order: 1, title: 'Binary Carry' },
      { id: 'q2', sort_order: 2, question_text: 'Explain two complement overflow rule clearly' },
    ],
    [
      { mcq_question_id: 'q1', is_correct: true, selected_option: 'A' },
      { mcq_question_id: 'q1', is_correct: false, selected_option: 'C' },
      { mcq_question_id: 'q1', is_correct: false, selected_option: 'C' },
    ]
  );

  assert.equal(qStats[0].questionNumber, 'Q01');
  assert.equal(qStats[0].barColor, 'red');
  assert.match(qStats[0].statusComment, /Option C/);
  assert.equal(qStats[1].questionNumber, 'Q02');
  assert.equal(qStats[1].statusComment, 'No attempts recorded yet');
});

test('Extracted teacher curriculum helpers format dashboard and curriculum tree identically (ARCH-11)', () => {
  const dashboard = buildTeacherDashboardPayload(
    'usr_t1',
    {
      teacher: {
        id: 'usr_t1',
        first_name: 'Amal',
        last_name: 'Silva',
        email: 'amal@lpf.lk',
      },
      assignments: [
        {
          subject_id: 'sub_cs',
          subject_name: 'Computer Science',
          subject_code: 'CS9618',
          subject_pathway: 'Advanced Level',
          group_id: 'grp_1',
          group_name: 'Year 12 A',
        },
        {
          subject_id: 'sub_math',
          subject_name: 'Mathematics',
          subject_code: 'MA9709',
          subject_pathway: 'Advanced Level',
          group_id: 'grp_2',
          group_name: 'Year 12 B',
        },
      ],
      groupStudentCounts: [
        { academic_group_id: 'grp_1', student_count: 18 },
        { academic_group_id: 'grp_2', student_count: 25 },
      ],
      activeAssignmentsCount: 3,
    },
    { sort: 'students' }
  );

  assert.equal(dashboard.kpis.totalStudents, 43);
  assert.equal(dashboard.subjects[0].code, 'MA9709');

  const selection = resolveCurriculumSelection(
    [
      { id: 'sub_cs', name: 'Computer Science', code: 'CS9618', description: 'CS' },
    ],
    [{ id: 'grp_1', name: 'Year 12 A', subject_id: 'sub_cs' }],
    { subjectCode: 'CS9618', classGroup: 'Year 12 A' }
  );
  assert.equal(selection.activeSubject?.id, 'sub_cs');
  assert.equal(selection.activeGroupId, 'grp_1');

  const formatted = formatCurriculumTreeResponse({
    subjectsList: selection.subjectsList,
    availableGroups: selection.availableGroups,
    allGroups: selection.availableGroups,
    activeSubject: selection.activeSubject,
    tree: {
      topics: [{ id: 'top_1', name: 'Binary Representation', week_number: 1 }],
      subtopics: [{ id: 'st_1', topic_id: 'top_1', name: 'Two Complement' }],
      materials: [{ id: 'mat_1', subtopic_id: 'st_1', title: 'Lecture Notes', description: '', created_at: '2026-01-01' }],
      files: [{ id: 'f_1', material_id: 'mat_1', file_name: 'notes.pdf', file_url: '/uploads/notes.pdf', file_size_bytes: '2097152', mime_type: 'application/pdf' }],
    },
    filters: { classGroup: 'Year 12 A', search: 'Binary' },
  });

  assert.equal(formatted.selectedGroup, 'Year 12 A');
  assert.equal(formatted.topics.length, 1);
  assert.equal(formatted.topics[0].filesCount, 1);
  assert.equal(formatted.topics[0].subtopics[0].materials[0].files[0].fileSizeFormatted, '2.0 MB');
});
