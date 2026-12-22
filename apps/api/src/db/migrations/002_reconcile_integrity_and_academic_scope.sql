-- ==============================================================================
-- Migration 002: Integrity Reconciliation, Academic Stage Normalization & Attendance Scope
-- Non-destructive & idempotent against both live and freshly created schemas.
-- ==============================================================================

-- 1. Academic Levels: add qualification_track, backfill category_id, enforce normalized uniqueness
ALTER TABLE academic_levels
  ADD COLUMN IF NOT EXISTS qualification_track VARCHAR(50);

UPDATE academic_levels
SET category_id = 'cat_cam_primary'
WHERE category_id IS NULL
  AND (custom_name ILIKE '%Primary%' OR id IN ('lvl_caie_ks1', 'lvl_caie_ks2'));

UPDATE academic_levels
SET category_id = 'cat_cam_lower_sec'
WHERE category_id IS NULL
  AND (custom_name ILIKE '%Lower Secondary%' OR id = 'lvl_caie_ks3');

UPDATE academic_levels
SET category_id = 'cat_cam_olevel'
WHERE category_id IS NULL
  AND custom_name ILIKE '%O Level%';

UPDATE academic_levels
SET category_id = 'cat_cam_igcse'
WHERE category_id IS NULL
  AND (custom_name ILIKE '%Upper Secondary%' OR custom_name ILIKE '%IGCSE%' OR id = 'lvl_caie_ks4');

UPDATE academic_levels
SET category_id = 'cat_cam_advanced'
WHERE category_id IS NULL
  AND (
    custom_name ILIKE '%Advanced%'
    OR custom_name ILIKE '%Sixth Form%'
    OR custom_name ILIKE '%A Level%'
    OR custom_name ILIKE '%AS Level%'
    OR id IN ('lvl_caie_as', 'lvl_caie_al')
  );

CREATE UNIQUE INDEX IF NOT EXISTS uq_academic_levels_norm_name
  ON academic_levels (LOWER(TRIM(custom_name)));

-- 2. Academic Groups: canonicalize legacy IGCSE stage -> UPPER_SECONDARY & link default category
ALTER TABLE academic_groups
  ADD COLUMN IF NOT EXISTS default_category_id VARCHAR(36) REFERENCES academic_categories(id) ON DELETE SET NULL;

UPDATE academic_groups
SET cambridge_stage = 'UPPER_SECONDARY'
WHERE UPPER(TRIM(COALESCE(cambridge_stage, ''))) IN ('IGCSE', 'O_LEVEL', 'KS4');

UPDATE academic_groups
SET cambridge_stage = 'PRIMARY'
WHERE UPPER(TRIM(COALESCE(cambridge_stage, ''))) IN ('KS1_KS2', 'KS1', 'KS2');

UPDATE academic_groups
SET cambridge_stage = 'LOWER_SECONDARY'
WHERE UPPER(TRIM(COALESCE(cambridge_stage, ''))) = 'KS3';

UPDATE academic_groups
SET cambridge_stage = 'ADVANCED'
WHERE UPPER(TRIM(COALESCE(cambridge_stage, ''))) IN ('KS5', 'AS_LEVEL', 'A_LEVEL');

UPDATE academic_groups g
SET default_category_id = l.category_id
FROM academic_levels l
WHERE g.academic_level_id = l.id
  AND g.default_category_id IS NULL
  AND l.category_id IS NOT NULL;

-- 3. Teacher Assignments: reconcile multi-teacher unique constraint safely (fixes 42P10)
ALTER TABLE teacher_assignments
  ALTER COLUMN teacher_id DROP NOT NULL;

ALTER TABLE teacher_assignments
  DROP CONSTRAINT IF EXISTS uq_class_subject_year;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'uq_class_subject_teacher_year'
  ) THEN
    ALTER TABLE teacher_assignments
      ADD CONSTRAINT uq_class_subject_teacher_year
      UNIQUE (academic_group_id, subject_id, academic_year_id, teacher_id);
  END IF;
END $$;

CREATE UNIQUE INDEX IF NOT EXISTS uq_class_subject_unassigned
  ON teacher_assignments(academic_group_id, subject_id, academic_year_id)
  WHERE teacher_id IS NULL;

-- 4. Attendance Records: support PRESENT, ABSENT, EXCUSED, LATE (preserving existing rows)
ALTER TABLE attendance_records
  DROP CONSTRAINT IF EXISTS attendance_records_status_check;

ALTER TABLE attendance_records
  ADD CONSTRAINT attendance_records_status_check
  CHECK (status IN ('PRESENT', 'ABSENT', 'EXCUSED', 'LATE'));

-- 5. Term Reports & Physical Exam Marks: repair missing columns and add snapshot/lock support
ALTER TABLE term_reports
  ADD COLUMN IF NOT EXISTS academic_group_id VARCHAR(36) REFERENCES academic_groups(id) ON DELETE SET NULL;

ALTER TABLE physical_exam_marks
  ADD COLUMN IF NOT EXISTS grading_scheme_id VARCHAR(36),
  ADD COLUMN IF NOT EXISTS awarded_grade_snapshot VARCHAR(16),
  ADD COLUMN IF NOT EXISTS is_locked BOOLEAN NOT NULL DEFAULT FALSE;

-- 6. Seed core Cambridge O Level subjects cleanly if not already registered
INSERT INTO subjects (id, name, code, description, exam_board, key_stage, pathway, assessment_model, grading_scale, credit_hours)
VALUES
  ('sbj_caie_1123', 'Cambridge O Level English Language', '1123', 'Comprehension, summary writing, and directed/continuous composition.', 'CAIE', 'KS4', 'O Level - Languages', 'LINEAR', 'A*_TO_E', 5),
  ('sbj_caie_4024', 'Cambridge O Level Mathematics (Syllabus D)', '4024', 'Number, algebra, geometry, mensuration, trigonometry, and statistics.', 'CAIE', 'KS4', 'O Level - Mathematics', 'LINEAR', 'A*_TO_E', 5),
  ('sbj_caie_5054', 'Cambridge O Level Physics', '5054', 'Mechanics, thermal physics, waves, electricity, and atomic physics.', 'CAIE', 'KS4', 'O Level - Sciences', 'LINEAR', 'A*_TO_E', 4),
  ('sbj_caie_5070', 'Cambridge O Level Chemistry', '5070', 'Stoichiometry, electrochemistry, energetics, periodicity, and organic chemistry.', 'CAIE', 'KS4', 'O Level - Sciences', 'LINEAR', 'A*_TO_E', 4),
  ('sbj_caie_5090', 'Cambridge O Level Biology', '5090', 'Cell processes, plant and human physiology, genetics, and ecology.', 'CAIE', 'KS4', 'O Level - Sciences', 'LINEAR', 'A*_TO_E', 4),
  ('sbj_caie_2210', 'Cambridge O Level Computer Science', '2210', 'Data representation, algorithms, programming, and computer systems.', 'CAIE', 'KS4', 'O Level - Computing', 'LINEAR', 'A*_TO_E', 4),
  ('sbj_caie_2281', 'Cambridge O Level Economics', '2281', 'Resource allocation, microeconomic decision-makers, government macroeconomic policy.', 'CAIE', 'KS4', 'O Level - Humanities', 'LINEAR', 'A*_TO_E', 4),
  ('sbj_caie_7115', 'Cambridge O Level Business Studies', '7115', 'Business organization, marketing, operations, and financial accounting principles.', 'CAIE', 'KS4', 'O Level - Humanities', 'LINEAR', 'A*_TO_E', 4)
ON CONFLICT (code) DO NOTHING;
