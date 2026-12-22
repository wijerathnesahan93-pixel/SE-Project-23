-- ==============================================================================
-- Migration 006: Phase 3 Attendance Year/Group Scoping & Configurable Weights
-- Additive, non-destructive & idempotent.
--   1. Adds academic_year_id and academic_group_id to attendance_records and
--      backfills from active student_group_assignments so attendance stats
--      do not bleed across academic years.
--   2. Adds configurable coursework_weight and exam_weight to class_subjects
--      (default 40% coursework / 60% exam, summing to 100%).
-- ==============================================================================

-- 1. Attendance Year / Group Scoping
ALTER TABLE attendance_records
    ADD COLUMN IF NOT EXISTS academic_year_id VARCHAR(36) REFERENCES academic_years(id) ON DELETE SET NULL,
    ADD COLUMN IF NOT EXISTS academic_group_id VARCHAR(36) REFERENCES academic_groups(id) ON DELETE SET NULL;

UPDATE attendance_records ar
SET academic_year_id = sga.academic_year_id,
    academic_group_id = sga.academic_group_id
FROM student_group_assignments sga
WHERE ar.student_id = sga.student_id
  AND sga.is_active = TRUE
  AND (ar.academic_year_id IS NULL OR ar.academic_group_id IS NULL);

CREATE INDEX IF NOT EXISTS idx_attendance_year_group_date
    ON attendance_records (academic_year_id, academic_group_id, date);

-- 2. Configurable Coursework / Exam Weighting on class_subjects
ALTER TABLE class_subjects
    ADD COLUMN IF NOT EXISTS coursework_weight NUMERIC(5, 2) NOT NULL DEFAULT 40.00,
    ADD COLUMN IF NOT EXISTS exam_weight NUMERIC(5, 2) NOT NULL DEFAULT 60.00;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'chk_class_subjects_weights_sum'
  ) THEN
    ALTER TABLE class_subjects
      ADD CONSTRAINT chk_class_subjects_weights_sum
      CHECK (coursework_weight >= 0 AND exam_weight >= 0 AND (coursework_weight + exam_weight) = 100);
  END IF;
END $$;
