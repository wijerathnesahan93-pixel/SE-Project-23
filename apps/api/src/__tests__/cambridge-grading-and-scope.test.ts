import test from 'node:test';
import assert from 'node:assert/strict';
import request from 'supertest';
import {
  ACCEPTED_CAMBRIDGE_STAGE_INPUTS,
  ATTENDANCE_STATUSES,
  CANONICAL_CAMBRIDGE_STAGES,
  DEFAULT_INTERNAL_EXAM_BOUNDARIES,
  DEFAULT_INTERNAL_REPORT_BOUNDARIES,
  checkTeacherSuitability,
  computeAttendanceSummary,
  evaluateCambridgeQualificationResult,
  evaluateCheckpoint50Score,
  evaluateInternalGrade,
  evaluateTermSubjectComposite,
  isCarryForwardWithinWindow,
  normalizeCambridgeStage,
  resolveKeyStageFromStage,
  type SeriesThresholdRow,
} from '@lpf/shared';

process.env.NODE_ENV = 'test';
import app from '../server';
import { BadRequestError, ConflictError, ForbiddenError } from '../core/AppError';
import { AcademicsCambridgeService } from '../modules/academics/academics.cambridge.service';
import type { AcademicsCambridgeRepository } from '../modules/academics/academics.cambridge.repository';
import type { DomainNotificationPort } from '../core/ports';
import { TeacherMarksService } from '../modules/teacher-marks/teacherMarks.service';
import type { TeacherMarksRepository } from '../modules/teacher-marks/teacherMarks.repository';

test('SD-01: Cambridge stages normalize UPPER_SECONDARY/IGCSE/O_LEVEL cleanly and resolve Key Stages', () => {
  assert.deepEqual([...CANONICAL_CAMBRIDGE_STAGES], [
    'EARLY_YEARS',
    'PRIMARY',
    'LOWER_SECONDARY',
    'UPPER_SECONDARY',
    'ADVANCED',
  ]);
  assert.ok(ACCEPTED_CAMBRIDGE_STAGE_INPUTS.includes('IGCSE'));
  assert.ok(ACCEPTED_CAMBRIDGE_STAGE_INPUTS.includes('O_LEVEL'));
  assert.ok(ACCEPTED_CAMBRIDGE_STAGE_INPUTS.includes('AS_LEVEL'));
  assert.ok(ACCEPTED_CAMBRIDGE_STAGE_INPUTS.includes('A_LEVEL'));

  assert.equal(normalizeCambridgeStage('IGCSE'), 'UPPER_SECONDARY');
  assert.equal(normalizeCambridgeStage('O_LEVEL'), 'UPPER_SECONDARY');
  assert.equal(normalizeCambridgeStage('UPPER_SECONDARY'), 'UPPER_SECONDARY');
  assert.equal(normalizeCambridgeStage('AS_LEVEL'), 'ADVANCED');
  assert.equal(normalizeCambridgeStage('A_LEVEL'), 'ADVANCED');
  assert.equal(normalizeCambridgeStage('PRIMARY'), 'PRIMARY');
  assert.equal(normalizeCambridgeStage('LOWER_SECONDARY'), 'LOWER_SECONDARY');

  assert.equal(resolveKeyStageFromStage('PRIMARY'), 'KS1_KS2');
  assert.equal(resolveKeyStageFromStage('LOWER_SECONDARY'), 'KS3');
  assert.equal(resolveKeyStageFromStage('UPPER_SECONDARY'), 'KS4');
  assert.equal(resolveKeyStageFromStage('IGCSE'), 'KS4');
  assert.equal(resolveKeyStageFromStage('O_LEVEL'), 'KS4');
  assert.equal(resolveKeyStageFromStage('AS_LEVEL'), 'KS5');
  assert.equal(resolveKeyStageFromStage('A_LEVEL'), 'KS5');
});

test('Teacher discipline suitability rejects cross-domain mismatches while matching exact/compatible specialists', () => {
  const mathTeacher = {
    id: 'tch_math',
    name: 'Math Specialist',
    email: 'math@lpf.lk',
    specialization_subject_id: 'sub_math_9709',
    spec_name: 'Cambridge AS & A Level Mathematics',
    spec_code: '9709',
  };

  const physicsSubject = { id: 'sub_phys_0625', name: 'Physics', code: '0625', key_stage: 'KS4' };
  const igcseMathSubject = { id: 'sub_math_0580', name: 'Mathematics', code: '0580', key_stage: 'KS4' };

  assert.equal(checkTeacherSuitability(mathTeacher, physicsSubject).isSuitable, false);
  const mathCheck = checkTeacherSuitability(mathTeacher, igcseMathSubject);
  assert.equal(mathCheck.isSuitable, true);
});

test('SD-02: Attendance handles PRESENT, LATE, EXCUSED, ABSENT and No Data accurately', () => {
  assert.deepEqual([...ATTENDANCE_STATUSES], ['PRESENT', 'ABSENT', 'EXCUSED', 'LATE']);

  const empty = computeAttendanceSummary({ presentDays: 0, absentDays: 0, excusedDays: 0, lateDays: 0 });
  assert.equal(empty.percentage, null);
  assert.equal(empty.displayRate, 'No Data');
  assert.equal(empty.eligibilityStatus, 'NO_DATA');
  assert.equal(empty.isEligible, true);

  // Only EXCUSED sessions means eligible denominator = 0 => No Data
  const excusedOnly = computeAttendanceSummary({ presentDays: 0, absentDays: 0, excusedDays: 4, lateDays: 0 });
  assert.equal(excusedOnly.eligibleDays, 0);
  assert.equal(excusedOnly.percentage, null);
  assert.equal(excusedOnly.displayRate, 'No Data');
  assert.equal(excusedOnly.eligibilityStatus, 'NO_DATA');

  // LATE counts as present; EXCUSED excluded from denominator => (7 + 2) / (7 + 2 + 1) = 90%
  const mixed = computeAttendanceSummary({ presentDays: 7, lateDays: 2, absentDays: 1, excusedDays: 3 });
  assert.equal(mixed.effectivePresentDays, 9);
  assert.equal(mixed.eligibleDays, 10);
  assert.equal(mixed.percentage, 90);
  assert.equal(mixed.displayRate, '90%');
  assert.equal(mixed.eligibilityStatus, 'ELIGIBLE');
  assert.equal(mixed.isEligible, true);

  // Below 80% triggers AT_RISK
  const atRisk = computeAttendanceSummary({ presentDays: 3, lateDays: 0, absentDays: 2, excusedDays: 1 });
  assert.equal(atRisk.percentage, 60);
  assert.equal(atRisk.eligibilityStatus, 'AT_RISK');
  assert.equal(atRisk.isEligible, false);
});

test('SD-03: Internal Physical Exam (A-F) and Term Report (A*-U) grading remain separated from topic diagnostics', () => {
  assert.equal(evaluateInternalGrade(88, DEFAULT_INTERNAL_EXAM_BOUNDARIES).grade, 'A');
  assert.equal(evaluateInternalGrade(40, DEFAULT_INTERNAL_EXAM_BOUNDARIES).grade, 'S');
  assert.equal(evaluateInternalGrade(25, DEFAULT_INTERNAL_EXAM_BOUNDARIES).grade, 'F');

  assert.equal(evaluateInternalGrade(92, DEFAULT_INTERNAL_REPORT_BOUNDARIES).grade, 'A*');
  assert.equal(evaluateInternalGrade(18, DEFAULT_INTERNAL_REPORT_BOUNDARIES).grade, 'U');

  const combined = evaluateTermSubjectComposite({
    courseworkMark: 80,
    examMark: 90,
    boundaries: DEFAULT_INTERNAL_REPORT_BOUNDARIES,
  });
  assert.equal(combined.mode, 'COMBINED');
  assert.equal(combined.compositeTotal, 86);

  const combinedStar = evaluateTermSubjectComposite({
    courseworkMark: 90,
    examMark: 95,
    boundaries: DEFAULT_INTERNAL_REPORT_BOUNDARIES,
  });
  assert.equal(combinedStar.compositeTotal, 93);
  assert.equal(combinedStar.grade, 'A*');

  const provisional = evaluateTermSubjectComposite({
    courseworkMark: 65,
    examMark: null,
    boundaries: DEFAULT_INTERNAL_REPORT_BOUNDARIES,
  });
  assert.equal(provisional.mode, 'PROVISIONAL_COURSEWORK');
  assert.equal(provisional.grade, 'C');

  const pending = evaluateTermSubjectComposite({
    courseworkMark: null,
    examMark: null,
    boundaries: DEFAULT_INTERNAL_REPORT_BOUNDARIES,
  });
  assert.equal(pending.mode, 'PENDING');
  assert.equal(pending.grade, 'PENDING');
});

test('Cambridge grading evaluates Checkpoint 0-50, IGCSE A*-G/9-1 Core caps, O Level, AS a-e, A Level fallback & U/Pending states', () => {
  // Primary / Lower Secondary 0-50 band
  const checkpointHigh = evaluateCheckpoint50Score(46);
  assert.equal(checkpointHigh.scaledScore, 46);
  assert.equal(checkpointHigh.band, 'Outstanding');

  const primaryEval = evaluateCambridgeQualificationResult({
    qualificationType: 'PRIMARY',
    scaleCode: 'CAIE_CHECKPOINT_50',
    components: [
      { componentId: 'c1', componentCode: '01', maxRawMark: 50, weightFactor: 0.5, rawMark: 44 },
      { componentId: 'c2', componentCode: '02', maxRawMark: 50, weightFactor: 0.5, rawMark: 48 },
    ],
    overallThresholds: [],
  });
  assert.equal(primaryEval.status, 'GRADED');
  assert.equal(primaryEval.totalWeightedMark, 46);
  assert.equal(primaryEval.awardedGrade, 'Outstanding (46/50)');

  // IGCSE Extended (A*-G) with weighted components & PUM
  const igcseThresholds: SeriesThresholdRow[] = [
    { gradeLabel: 'A*', minMark: 165, pumMin: 90, pumMax: 100 },
    { gradeLabel: 'A', minMark: 145, pumMin: 80, pumMax: 89 },
    { gradeLabel: 'B', minMark: 120, pumMin: 70, pumMax: 79 },
    { gradeLabel: 'C', minMark: 95, pumMin: 60, pumMax: 69 },
    { gradeLabel: 'D', minMark: 75, pumMin: 50, pumMax: 59 },
    { gradeLabel: 'E', minMark: 60, pumMin: 40, pumMax: 49 },
    { gradeLabel: 'F', minMark: 45, pumMin: 30, pumMax: 39 },
    { gradeLabel: 'G', minMark: 30, pumMin: 20, pumMax: 29 },
  ];

  const extendedRes = evaluateCambridgeQualificationResult({
    qualificationType: 'IGCSE',
    scaleCode: 'CAIE_IGCSE_AG',
    components: [
      { componentId: 'p2', componentCode: '22', maxRawMark: 40, weightFactor: 1.5, rawMark: 36 },
      { componentId: 'p4', componentCode: '42', maxRawMark: 80, weightFactor: 1.25, rawMark: 72 },
      { componentId: 'p6', componentCode: '62', maxRawMark: 40, weightFactor: 1.0, rawMark: 34 },
    ],
    overallThresholds: igcseThresholds,
    pumEligible: true,
  });
  // Weighted sum: 36*1.5 (54) + 72*1.25 (90) + 34*1.0 (34) = 178 >= 165 => A*
  assert.equal(extendedRes.status, 'GRADED');
  assert.equal(extendedRes.totalWeightedMark, 178);
  assert.equal(extendedRes.awardedGrade, 'A*');
  assert.ok(extendedRes.pumScore !== null && extendedRes.pumScore >= 90);

  // IGCSE Core cap ('C' on A*-G, '5' on 9-1)
  const coreCappedAg = evaluateCambridgeQualificationResult({
    qualificationType: 'IGCSE',
    scaleCode: 'CAIE_IGCSE_AG',
    components: [
      { componentId: 'p1', componentCode: '12', maxRawMark: 40, weightFactor: 1.5, rawMark: 38 },
      { componentId: 'p3', componentCode: '32', maxRawMark: 80, weightFactor: 1.25, rawMark: 78 },
    ],
    overallThresholds: igcseThresholds,
    maxGradeCap: 'C',
    pumEligible: true,
  });
  assert.equal(coreCappedAg.awardedGrade, 'C');
  assert.ok((coreCappedAg.pumScore ?? 0) <= 69);

  const igcse91Thresholds: SeriesThresholdRow[] = [
    { gradeLabel: '9', minMark: 90, pumMin: 95, pumMax: 100 },
    { gradeLabel: '6', minMark: 65, pumMin: 70, pumMax: 79 },
    { gradeLabel: '5', minMark: 55, pumMin: 60, pumMax: 69 },
    { gradeLabel: '4', minMark: 45, pumMin: 50, pumMax: 59 },
  ];
  const coreCapped91 = evaluateCambridgeQualificationResult({
    qualificationType: 'IGCSE',
    scaleCode: 'CAIE_IGCSE_9_1',
    components: [{ componentId: 'p1', componentCode: '11', maxRawMark: 100, weightFactor: 1, rawMark: 92 }],
    overallThresholds: igcse91Thresholds,
    maxGradeCap: '5',
    pumEligible: true,
  });
  assert.equal(coreCapped91.awardedGrade, '5');

  // O Level (A*-E, pumEligible: false => pumScore: null)
  const oLevelRes = evaluateCambridgeQualificationResult({
    qualificationType: 'O_LEVEL',
    scaleCode: 'CAIE_O_LEVEL_AE',
    components: [{ componentId: 'p1', componentCode: '12', maxRawMark: 100, weightFactor: 1, rawMark: 78 }],
    overallThresholds: [
      { gradeLabel: 'A*', minMark: 85 },
      { gradeLabel: 'A', minMark: 72 },
      { gradeLabel: 'B', minMark: 60 },
      { gradeLabel: 'C', minMark: 50 },
      { gradeLabel: 'D', minMark: 40 },
      { gradeLabel: 'E', minMark: 30 },
    ],
    pumEligible: false,
  });
  assert.equal(oLevelRes.awardedGrade, 'A');
  assert.equal(oLevelRes.pumScore, null);

  // AS Level (lowercase a-e + PUM)
  const asLevelRes = evaluateCambridgeQualificationResult({
    qualificationType: 'AS_LEVEL',
    scaleCode: 'CAIE_AS_AE',
    components: [{ componentId: 'p1', componentCode: '12', maxRawMark: 100, weightFactor: 1, rawMark: 84 }],
    overallThresholds: [
      { gradeLabel: 'a', minMark: 80, pumMin: 80, pumMax: 100 },
      { gradeLabel: 'b', minMark: 70, pumMin: 70, pumMax: 79 },
      { gradeLabel: 'e', minMark: 40, pumMin: 40, pumMax: 49 },
    ],
    pumEligible: true,
  });
  assert.equal(asLevelRes.awardedGrade, 'a');
  assert.ok(asLevelRes.pumScore !== null && asLevelRes.pumScore >= 80);

  // A Level with AS fallback and 13-month carry-forward expiry check
  const aLevelFallback = evaluateCambridgeQualificationResult({
    qualificationType: 'A_LEVEL',
    scaleCode: 'CAIE_A_LEVEL_AE',
    components: [
      { componentId: 'p1', componentCode: '12', maxRawMark: 75, weightFactor: 1, rawMark: 65 },
      { componentId: 'p4', componentCode: '42', maxRawMark: 75, weightFactor: 1, rawMark: 10 },
    ],
    overallThresholds: [
      { gradeLabel: 'A*', minMark: 130 },
      { gradeLabel: 'E', minMark: 80 },
    ],
    asFallbackThresholds: [{ gradeLabel: 'e', minMark: 60 }],
    carryForwardSeriesDate: '2025-11-15',
    currentSeriesDate: '2026-06-15',
  });
  assert.equal(aLevelFallback.carryForwardValid, true);
  assert.equal(aLevelFallback.totalWeightedMark, 75);
  assert.equal(aLevelFallback.fallbackAsAwarded, true);
  assert.equal(aLevelFallback.awardedGrade, 'e');

  // Expired carry-forward (> 13 months)
  const expiredCf = isCarryForwardWithinWindow('2024-06-15', '2026-06-15');
  assert.equal(expiredCf.valid, false);

  // Missing thresholds must never invent boundaries
  const pendingThresh = evaluateCambridgeQualificationResult({
    qualificationType: 'IGCSE',
    scaleCode: 'CAIE_IGCSE_AG',
    components: [{ componentId: 'p1', componentCode: '22', maxRawMark: 100, weightFactor: 1, rawMark: 80 }],
    overallThresholds: [],
  });
  assert.equal(pendingThresh.status, 'PENDING_THRESHOLDS');
  assert.equal(pendingThresh.awardedGrade, 'PENDING');

  // Missing compulsory component mark => PENDING_COMPONENTS
  const missingComp = evaluateCambridgeQualificationResult({
    qualificationType: 'IGCSE',
    scaleCode: 'CAIE_IGCSE_AG',
    components: [
      { componentId: 'p2', componentCode: '22', maxRawMark: 40, weightFactor: 1, rawMark: 30 },
      { componentId: 'p4', componentCode: '42', maxRawMark: 80, weightFactor: 1, rawMark: null },
    ],
    overallThresholds: igcseThresholds,
  });
  assert.equal(missingComp.status, 'PENDING_COMPONENTS');

  // Absent compulsory component => U
  const absentComp = evaluateCambridgeQualificationResult({
    qualificationType: 'IGCSE',
    scaleCode: 'CAIE_IGCSE_AG',
    components: [
      { componentId: 'p2', componentCode: '22', maxRawMark: 40, weightFactor: 1, rawMark: 30 },
      { componentId: 'p4', componentCode: '42', maxRawMark: 80, weightFactor: 1, rawMark: null, isAbsent: true },
    ],
    overallThresholds: igcseThresholds,
  });
  assert.equal(absentComp.status, 'ABSENT_OR_INCOMPLETE');
  assert.equal(absentComp.awardedGrade, 'U');
  assert.equal(absentComp.isUngraded, true);

  // Below lowest threshold => Ungraded
  const ungraded = evaluateCambridgeQualificationResult({
    qualificationType: 'IGCSE',
    scaleCode: 'CAIE_IGCSE_AG',
    components: [{ componentId: 'p1', componentCode: '22', maxRawMark: 100, weightFactor: 1, rawMark: 15 }],
    overallThresholds: igcseThresholds,
  });
  assert.equal(ungraded.status, 'UNGRADED');
  assert.equal(ungraded.awardedGrade, 'U');
  assert.equal(ungraded.isUngraded, true);
});

test('AcademicsCambridgeService protects CAIE series cutoffs from global overwrite, enforces carry-forward & threshold gates, and leaves RELEASED snapshots immutable', async () => {
  let releasedTxCalled = false;
  const mockRepo = {
    findGradingSchemeById: async (id: string) =>
      id === 'sch_caie'
        ? { id: 'sch_caie', code: 'CAIE_IGCSE_AG', scope: 'CAMBRIDGE', version: 1 }
        : { id: 'sch_int', code: 'INTERNAL_STANDARD', scope: 'INTERNAL', version: 1 },
    updateGradingSchemeBoundaries: async (id: string) => ({ id, version: 2 }),
    findSeriesAndOptionMeta: async () => ({
      series: { id: 'ser_mj26', name: 'May/June 2026', series_code: 'M/J 2026', series_date: '2026-06-15' },
      option: {
        id: 'opt_1',
        subject_id: 'sub_phys',
        subject_name: 'Physics',
        subject_code: '0625',
        qualification_type: 'IGCSE',
        option_code: 'EY',
        scheme_code: 'CAIE_IGCSE_AG',
        scheme_version: 1,
        max_grade_cap: null,
        pum_eligible: true,
      },
      components: [
        { id: 'cmp_1', component_code: '22', max_raw_mark: 40, weight_factor: 1.5, is_optional: false },
      ],
    }),
    findCarryForwardSeriesDate: async () => ({
      id: 'cf_old',
      student_id: 'stu_1',
      series_date: '2024-06-01',
    }),
    listThresholds: async () => [],
    listEntriesForSeriesOption: async () => [
      { id: 'ent_released', student_id: 'stu_locked', first_name: 'Amaya', last_name: 'S', entry_status: 'ENTERED', result_status: 'RELEASED' },
    ],
    releaseQualificationResultsTransaction: async () => {
      releasedTxCalled = true;
    },
  } as unknown as AcademicsCambridgeRepository;

  const service = new AcademicsCambridgeService(mockRepo);

  // Rejects updating CAMBRIDGE scheme directly
  await assert.rejects(
    () => service.updateGradingSchemeBoundaries('sch_caie', [{ gradeLabel: 'A*', minPercentage: 90, isPassing: true }]),
    (err: unknown) => err instanceof BadRequestError && err.code === 'CAMBRIDGE_THRESHOLD_SCOPE_REQUIRED'
  );

  // Rejects expired AS carry-forward (> 13 months)
  await assert.rejects(
    () =>
      service.createOrUpdateEntry({
        studentId: 'stu_1',
        examinationSeriesId: 'ser_mj26',
        syllabusOptionId: 'opt_1',
        carriedForwardEntryId: 'cf_old',
      }),
    (err: unknown) => err instanceof BadRequestError && err.code === 'CARRY_FORWARD_EXPIRED'
  );

  // Rejects releasing when series thresholds are not configured
  await assert.rejects(
    () =>
      service.releaseCambridgeResults('usr_admin_01', {
        examinationSeriesId: 'ser_mj26',
        syllabusOptionId: 'opt_1',
      }),
    (err: unknown) => err instanceof BadRequestError && err.code === 'THRESHOLDS_NOT_CONFIGURED'
  );

  // Once thresholds exist, already RELEASED candidate entries are skipped and never re-mutated
  (mockRepo as unknown as Record<string, unknown>).listThresholds = async () => [
    { scopeKey: 'OVERALL', thresholdVersion: 1, gradeLabel: 'A*', minMark: 50, pumMin: 90, pumMax: 100 },
  ];
  const releaseRes = await service.releaseCambridgeResults('usr_admin_01', {
    examinationSeriesId: 'ser_mj26',
    syllabusOptionId: 'opt_1',
  });
  assert.equal(releaseRes.releasedCount, 0);
  assert.equal(releasedTxCalled, false);
});

test('TeacherMarksService enforces RBAC/IDOR, locks released marks, validates maxMark, creates remedial tasks & exports valid PDF', async () => {
  let savedPhysical: Array<{ rawMark: number; gradeSnapshot: string }> = [];
  let remedialCreated = false;
  let remedialNotified = false;

  const mockRepo = {
    isTeacherAssignedTo: async (teacherId: string) => teacherId === 'tch_1',
    findLockedPhysicalMarkStudents: async (_termId: string, _subjId: string, studentIds: string[]) =>
      studentIds.includes('stu_locked') ? ['stu_locked'] : [],
    getActiveInternalExamScheme: async () => ({
      id: 'sch_int',
      code: 'INTERNAL_STANDARD',
      version: 1,
      boundaries: DEFAULT_INTERNAL_EXAM_BOUNDARIES,
    }),
    batchUpsertPhysicalMarks: async (params: { entries: Array<{ rawMark: number; gradeSnapshot: string }> }) => {
      savedPhysical = params.entries;
    },
    createRemedialAssignmentTransaction: async () => {
      remedialCreated = true;
      return { id: 'asg_rem_1', assignedCount: 2 };
    },
    getDiagnosticPdfContext: async () => ({
      instituteName: 'LPF Academy Dehiwala',
      teacherName: 'Dr. Perera',
    }),
    fetchTeacherAttendanceData: async () => ({
      groups: [{ id: 'grp_1', name: 'IGCSE Batch' }],
      terms: [],
      selectedGroup: { id: 'grp_1', name: 'IGCSE Batch' },
      selectedTerm: { id: 'term_1', name: 'Term 1' },
      roster: [
        { student_id: 'stu_new', first_name: 'Nethmi', last_name: 'S', email: 'n@lpf.lk', present_days: 0, absent_days: 0, excused_days: 0, late_days: 0 },
        { student_id: 'stu_late', first_name: 'Kasun', last_name: 'P', email: 'k@lpf.lk', present_days: 4, late_days: 1, absent_days: 0, excused_days: 2 },
      ],
    }),
  } as unknown as TeacherMarksRepository;

  const notifier: DomainNotificationPort = {
    notifyAssignmentPublished: async () => {},
    notifySubmissionReceived: async () => {},
    notifyResultAvailable: async () => {},
    notifyAttendanceRecorded: async () => {},
    notifyTermReportsReleased: async () => {},
    notifyRemedialAssigned: async () => {
      remedialNotified = true;
    },
  };

  const service = new TeacherMarksService(mockRepo, notifier);

  // Unassigned teacher blocked on physical marks & remedial assignment
  await assert.rejects(
    () =>
      service.savePhysicalMarks('tch_other', 'TEACHER', {
        academicYearId: 'yr_1',
        academicTermId: 'term_1',
        academicGroupId: 'grp_1',
        subjectId: 'sub_1',
        marks: [{ studentId: 'stu_1', mark: 40 }],
      }),
    (err: unknown) => err instanceof ForbiddenError
  );

  // Released term marks locked against modification
  await assert.rejects(
    () =>
      service.savePhysicalMarks('tch_1', 'TEACHER', {
        academicYearId: 'yr_1',
        academicTermId: 'term_1',
        academicGroupId: 'grp_1',
        subjectId: 'sub_1',
        maxMark: 50,
        marks: [{ studentId: 'stu_locked', mark: 40 }],
      }),
    (err: unknown) => err instanceof ConflictError
  );

  // Exceeding configured maxMark rejected
  await assert.rejects(
    () =>
      service.savePhysicalMarks('tch_1', 'TEACHER', {
        academicYearId: 'yr_1',
        academicTermId: 'term_1',
        academicGroupId: 'grp_1',
        subjectId: 'sub_1',
        maxMark: 50,
        marks: [{ studentId: 'stu_1', mark: 55 }],
      }),
    (err: unknown) => err instanceof BadRequestError
  );

  // Valid physical mark out of 50 (45/50 = 90% => A)
  const saveRes = await service.savePhysicalMarks('tch_1', 'TEACHER', {
    academicYearId: 'yr_1',
    academicTermId: 'term_1',
    academicGroupId: 'grp_1',
    subjectId: 'sub_1',
    maxMark: 50,
    marks: [{ studentId: 'stu_1', mark: 45 }],
  });
  assert.equal(saveRes.savedCount, 1);
  assert.equal(savedPhysical[0].gradeSnapshot, 'A');

  // Teacher attendance returns No Data for new student + LATE counted as present
  const att = await service.getAttendance('tch_1', 'TEACHER', { groupId: 'grp_1' });
  const newStu = att.students.find((s) => s.studentId === 'stu_new');
  const lateStu = att.students.find((s) => s.studentId === 'stu_late');
  assert.equal(newStu?.attendancePercentage, null);
  assert.equal(newStu?.displayRate, 'No Data');
  assert.equal(att.summary.noDataCount, 1);
  assert.equal(lateStu?.attendancePercentage, 100);
  assert.equal(lateStu?.lateDays, 1);

  // Remedial assignment IDOR & notification dispatch
  await assert.rejects(
    () =>
      service.assignRemedialPractice('tch_other', 'TEACHER', {
        title: 'Practice',
        subjectId: 'sub_1',
        academicGroupId: 'grp_1',
        topicId: 'top_1',
      }),
    (err: unknown) => err instanceof ForbiddenError
  );

  await service.assignRemedialPractice('tch_1', 'TEACHER', {
    title: 'Quadratic Equations Practice',
    subjectId: 'sub_1',
    academicGroupId: 'grp_1',
    topicId: 'top_1',
    studentIds: ['stu_new'],
  });
  assert.equal(remedialCreated, true);
  assert.equal(remedialNotified, true);

  // Export Diagnostic Summary PDF generates real %PDF- binary
  (service as unknown as { getPerformanceDiagnostics: () => Promise<unknown> }).getPerformanceDiagnostics =
    async () => ({
      selectedFilters: { subjectName: 'Mathematics', academicGroupName: 'IGCSE Batch' },
      kpis: { weakTopicsCount: 1, strugglingStudentsCount: 1, topicsAnalysedCount: 1 },
      topics: [
        {
          name: 'Algebra',
          masteryPercentage: 42,
          diagnosticTier: 'Weak',
          studentsBelow50Count: 1,
          totalStudentsAssessed: 2,
          strugglingStudents: [{ name: 'Nethmi S' }],
        },
      ],
    });

  const pdfOut = await service.exportDiagnosticSummaryPdf('tch_1', 'TEACHER', {
    subjectId: 'sub_1',
    academicGroupId: 'grp_1',
  });
  assert.equal(pdfOut.fileName, 'Mathematics_Diagnostic_Summary.pdf');
  assert.equal(pdfOut.buffer.toString('utf8', 0, 5), '%PDF-');
});

test('HTTP security boundary: all Cambridge, Performance Assign/Export, and Auth term endpoints fail closed (401) when unauthenticated', async () => {
  const routes: Array<{ method: 'get' | 'post' | 'put'; path: string; body?: Record<string, unknown> }> = [
    { method: 'get', path: '/api/v1/admin/cambridge/grading-schemes' },
    { method: 'post', path: '/api/v1/admin/cambridge/series', body: {} },
    { method: 'post', path: '/api/v1/admin/cambridge/results/release', body: {} },
    { method: 'post', path: '/api/v1/teacher/performance/assign', body: {} },
    { method: 'get', path: '/api/v1/teacher/performance/export-pdf' },
    { method: 'get', path: '/api/v1/teacher/marks/cambridge/meta' },
    { method: 'get', path: '/api/v1/teacher/marks/cambridge' },
    { method: 'post', path: '/api/v1/teacher/marks/cambridge', body: {} },
    { method: 'get', path: '/api/v1/auth/current-term' },
  ];

  for (const r of routes) {
    const req = request(app)[r.method](r.path);
    const res = r.body ? await req.send(r.body) : await req;
    assert.equal(res.status, 401, `Expected 401 on ${r.method.toUpperCase()} ${r.path}, got ${res.status}`);
    assert.equal(res.body.success, false);
    assert.equal(res.body.error.code, 'UNAUTHORIZED');
  }
});
