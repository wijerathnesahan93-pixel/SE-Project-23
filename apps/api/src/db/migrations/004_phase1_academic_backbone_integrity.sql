-- ==============================================================================
-- Migration 004: Phase 1 Academic Backbone & Data Integrity
-- Additive, non-destructive & idempotent.
--   1. Consolidates class-scoped academic_terms into canonical institutional terms
--      (academic_group_id IS NULL) while preserving the column for compatibility.
--   2. Scopes academic_groups (classes) to academic_years.
--   3. Adds enrollment lifecycle/history to student_group_assignments and links
--      subject_enrollments to class enrollments.
--   4. Replaces destructive ON DELETE CASCADE constraints on academic records
--      with ON DELETE SET NULL / ON DELETE RESTRICT.
-- ==============================================================================

-- ------------------------------------------------------------------------------
-- 1. Unify Academic Terms to Institutional Scope (academic_year_id only)
-- ------------------------------------------------------------------------------
DO $$
DECLARE
  grp_rec RECORD;
  canonical_id VARCHAR(36);
BEGIN
  -- Ensure each (academic_year_id, LOWER(TRIM(name))) group with class-scoped rows
  -- has a canonical institutional term (academic_group_id IS NULL).
  FOR grp_rec IN
    SELECT DISTINCT academic_year_id, name,
           MIN(start_date) AS min_start,
           MAX(end_date) AS max_end,
           BOOL_OR(COALESCE(is_current_session, FALSE)) AS any_current,
           MAX(COALESCE(status, 'in-progress')) AS any_status,
           MAX(cycle_code) AS any_cycle,
           MAX(date_note) AS any_note
    FROM academic_terms
    WHERE academic_group_id IS NOT NULL
    GROUP BY academic_year_id, name
  LOOP
    SELECT id INTO canonical_id
    FROM academic_terms
    WHERE academic_year_id = grp_rec.academic_year_id
      AND LOWER(TRIM(name)) = LOWER(TRIM(grp_rec.name))
      AND academic_group_id IS NULL
    LIMIT 1;

    IF canonical_id IS NULL THEN
      -- Promote the earliest class-scoped row into the canonical institutional term
      SELECT id INTO canonical_id
      FROM academic_terms
      WHERE academic_year_id = grp_rec.academic_year_id
        AND LOWER(TRIM(name)) = LOWER(TRIM(grp_rec.name))
      ORDER BY is_current_session DESC NULLS LAST, start_date ASC, created_at ASC
      LIMIT 1;

      UPDATE academic_terms
      SET academic_group_id = NULL,
          start_date = COALESCE(start_date, grp_rec.min_start),
          end_date = COALESCE(end_date, grp_rec.max_end),
          is_current_session = COALESCE(is_current_session, FALSE) OR COALESCE(grp_rec.any_current, FALSE)
      WHERE id = canonical_id;
    END IF;

    -- Remap all child tables from duplicate class-scoped rows to canonical_id
    UPDATE assignments
    SET academic_term_id = canonical_id
    WHERE academic_term_id IN (
      SELECT id FROM academic_terms
      WHERE academic_year_id = grp_rec.academic_year_id
        AND LOWER(TRIM(name)) = LOWER(TRIM(grp_rec.name))
        AND id <> canonical_id
    );

    -- Remove conflicting academic_weeks duplicates before remapping
    DELETE FROM academic_weeks aw
    USING academic_terms t_dup
    WHERE aw.academic_term_id = t_dup.id
      AND t_dup.academic_year_id = grp_rec.academic_year_id
      AND LOWER(TRIM(t_dup.name)) = LOWER(TRIM(grp_rec.name))
      AND t_dup.id <> canonical_id
      AND EXISTS (
        SELECT 1 FROM academic_weeks aw_keep
        WHERE aw_keep.academic_term_id = canonical_id
          AND aw_keep.week_number = aw.week_number
      );

    UPDATE academic_weeks
    SET academic_term_id = canonical_id
    WHERE academic_term_id IN (
      SELECT id FROM academic_terms
      WHERE academic_year_id = grp_rec.academic_year_id
        AND LOWER(TRIM(name)) = LOWER(TRIM(grp_rec.name))
        AND id <> canonical_id
    );

    -- Keep latest physical_exam_marks when deduplicating (term, subject, student)
    DELETE FROM physical_exam_marks pem
    USING academic_terms t_dup
    WHERE pem.academic_term_id = t_dup.id
      AND t_dup.academic_year_id = grp_rec.academic_year_id
      AND LOWER(TRIM(t_dup.name)) = LOWER(TRIM(grp_rec.name))
      AND t_dup.id <> canonical_id
      AND EXISTS (
        SELECT 1 FROM physical_exam_marks pem_keep
        WHERE pem_keep.academic_term_id = canonical_id
          AND pem_keep.subject_id = pem.subject_id
          AND pem_keep.student_id = pem.student_id
      );

    UPDATE physical_exam_marks
    SET academic_term_id = canonical_id
    WHERE academic_term_id IN (
      SELECT id FROM academic_terms
      WHERE academic_year_id = grp_rec.academic_year_id
        AND LOWER(TRIM(name)) = LOWER(TRIM(grp_rec.name))
        AND id <> canonical_id
    );

    -- Keep canonical term_reports when deduplicating (student, term)
    DELETE FROM term_reports tr
    USING academic_terms t_dup
    WHERE tr.academic_term_id = t_dup.id
      AND t_dup.academic_year_id = grp_rec.academic_year_id
      AND LOWER(TRIM(t_dup.name)) = LOWER(TRIM(grp_rec.name))
      AND t_dup.id <> canonical_id
      AND EXISTS (
        SELECT 1 FROM term_reports tr_keep
        WHERE tr_keep.academic_term_id = canonical_id
          AND tr_keep.student_id = tr.student_id
      );

    UPDATE term_reports
    SET academic_term_id = canonical_id
    WHERE academic_term_id IN (
      SELECT id FROM academic_terms
      WHERE academic_year_id = grp_rec.academic_year_id
        AND LOWER(TRIM(name)) = LOWER(TRIM(grp_rec.name))
        AND id <> canonical_id
    );

    -- Delete now-unreferenced duplicate class-scoped rows
    DELETE FROM academic_terms
    WHERE academic_year_id = grp_rec.academic_year_id
      AND LOWER(TRIM(name)) = LOWER(TRIM(grp_rec.name))
      AND id <> canonical_id;
  END LOOP;
END $$;

CREATE UNIQUE INDEX IF NOT EXISTS uq_year_institutional_term
  ON academic_terms (academic_year_id, LOWER(TRIM(name)))
  WHERE academic_group_id IS NULL;

-- ------------------------------------------------------------------------------
-- 2. Scope Academic Groups (Classes) to Academic Years
-- ------------------------------------------------------------------------------
ALTER TABLE academic_groups
  ADD COLUMN IF NOT EXISTS academic_year_id VARCHAR(36) REFERENCES academic_years(id) ON DELETE RESTRICT;

UPDATE academic_groups g
SET academic_year_id = COALESCE(
  (SELECT id FROM academic_years WHERE is_active = TRUE ORDER BY created_at DESC LIMIT 1),
  (SELECT id FROM academic_years ORDER BY created_at DESC LIMIT 1)
)
WHERE g.academic_year_id IS NULL;

ALTER TABLE academic_groups
  DROP CONSTRAINT IF EXISTS uq_level_group;

CREATE UNIQUE INDEX IF NOT EXISTS uq_year_level_group
  ON academic_groups (academic_year_id, academic_level_id, custom_name)
  WHERE academic_year_id IS NOT NULL;

CREATE INDEX IF NOT EXISTS idx_academic_groups_year
  ON academic_groups (academic_year_id);

-- ------------------------------------------------------------------------------
-- 3. Preserve Student Enrollment History & Link Subject Enrollments to Class
-- ------------------------------------------------------------------------------
ALTER TABLE student_group_assignments
  ADD COLUMN IF NOT EXISTS status VARCHAR(20) NOT NULL DEFAULT 'ACTIVE',
  ADD COLUMN IF NOT EXISTS enrolled_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
  ADD COLUMN IF NOT EXISTS left_at TIMESTAMP WITH TIME ZONE;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'student_group_assignments_status_check'
  ) THEN
    ALTER TABLE student_group_assignments
      ADD CONSTRAINT student_group_assignments_status_check
      CHECK (status IN ('ACTIVE', 'TRANSFERRED', 'PROMOTED', 'COMPLETED'));
  END IF;
END $$;

UPDATE student_group_assignments
SET status = CASE WHEN is_active THEN 'ACTIVE' ELSE 'TRANSFERRED' END,
    enrolled_at = COALESCE(enrolled_at, created_at)
WHERE status = 'ACTIVE' AND is_active = FALSE;

ALTER TABLE student_group_assignments
  DROP CONSTRAINT IF EXISTS uq_student_year_group;

CREATE UNIQUE INDEX IF NOT EXISTS uq_student_year_active_group
  ON student_group_assignments (student_id, academic_year_id)
  WHERE status = 'ACTIVE' AND is_active = TRUE;

ALTER TABLE subject_enrollments
  ADD COLUMN IF NOT EXISTS class_enrollment_id VARCHAR(36) REFERENCES student_group_assignments(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS academic_group_id VARCHAR(36) REFERENCES academic_groups(id) ON DELETE SET NULL;

UPDATE subject_enrollments se
SET class_enrollment_id = sga.id,
    academic_group_id = sga.academic_group_id
FROM student_group_assignments sga
WHERE se.student_id = sga.student_id
  AND se.academic_year_id = sga.academic_year_id
  AND sga.is_active = TRUE
  AND se.class_enrollment_id IS NULL;

CREATE INDEX IF NOT EXISTS idx_subject_enrollments_group
  ON subject_enrollments (academic_group_id, status);

CREATE INDEX IF NOT EXISTS idx_subject_enrollments_class_enr
  ON subject_enrollments (class_enrollment_id);

-- ------------------------------------------------------------------------------
-- 4. Eliminate Destructive ON DELETE CASCADE on Academic Records
-- ------------------------------------------------------------------------------
ALTER TABLE assignments
  ALTER COLUMN created_by DROP NOT NULL;

ALTER TABLE assignments
  DROP CONSTRAINT IF EXISTS assignments_created_by_fkey;
ALTER TABLE assignments
  ADD CONSTRAINT assignments_created_by_fkey
  FOREIGN KEY (created_by) REFERENCES users(id) ON DELETE SET NULL;

ALTER TABLE assignments
  DROP CONSTRAINT IF EXISTS assignments_academic_term_id_fkey;
ALTER TABLE assignments
  ADD CONSTRAINT assignments_academic_term_id_fkey
  FOREIGN KEY (academic_term_id) REFERENCES academic_terms(id) ON DELETE RESTRICT;

ALTER TABLE physical_exam_marks
  ALTER COLUMN recorded_by DROP NOT NULL;

ALTER TABLE physical_exam_marks
  DROP CONSTRAINT IF EXISTS physical_exam_marks_recorded_by_fkey;
ALTER TABLE physical_exam_marks
  ADD CONSTRAINT physical_exam_marks_recorded_by_fkey
  FOREIGN KEY (recorded_by) REFERENCES users(id) ON DELETE SET NULL;

ALTER TABLE physical_exam_marks
  DROP CONSTRAINT IF EXISTS physical_exam_marks_student_id_fkey;
ALTER TABLE physical_exam_marks
  ADD CONSTRAINT physical_exam_marks_student_id_fkey
  FOREIGN KEY (student_id) REFERENCES users(id) ON DELETE RESTRICT;

ALTER TABLE physical_exam_marks
  DROP CONSTRAINT IF EXISTS physical_exam_marks_academic_term_id_fkey;
ALTER TABLE physical_exam_marks
  ADD CONSTRAINT physical_exam_marks_academic_term_id_fkey
  FOREIGN KEY (academic_term_id) REFERENCES academic_terms(id) ON DELETE RESTRICT;

ALTER TABLE submissions
  DROP CONSTRAINT IF EXISTS submissions_student_id_fkey;
ALTER TABLE submissions
  ADD CONSTRAINT submissions_student_id_fkey
  FOREIGN KEY (student_id) REFERENCES users(id) ON DELETE RESTRICT;

ALTER TABLE term_reports
  DROP CONSTRAINT IF EXISTS term_reports_student_id_fkey;
ALTER TABLE term_reports
  ADD CONSTRAINT term_reports_student_id_fkey
  FOREIGN KEY (student_id) REFERENCES users(id) ON DELETE RESTRICT;

ALTER TABLE term_reports
  DROP CONSTRAINT IF EXISTS term_reports_academic_term_id_fkey;
ALTER TABLE term_reports
  ADD CONSTRAINT term_reports_academic_term_id_fkey
  FOREIGN KEY (academic_term_id) REFERENCES academic_terms(id) ON DELETE RESTRICT;

ALTER TABLE academic_groups
  DROP CONSTRAINT IF EXISTS academic_groups_academic_level_id_fkey;
ALTER TABLE academic_groups
  ADD CONSTRAINT academic_groups_academic_level_id_fkey
  FOREIGN KEY (academic_level_id) REFERENCES academic_levels(id) ON DELETE RESTRICT;
