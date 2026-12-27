-- ==============================================================================
-- Migration 010: Phase 7 Foreign Key Integrity & Deferred Constraints
-- Additive, idempotent, and non-destructive.
--   1. Ensures forward-referenced FKs (users.specialization_subject_id -> subjects,
--      physical_exam_marks.grading_scheme_id -> grading_schemes) are named and
--      present without breaking fresh schema.sql execution.
--   2. Adds missing FKs for institute_settings.active_academic_year_id and
--      academic_terms.academic_group_id using NOT VALID first if legacy orphan
--      rows exist, avoiding hard failures on pre-existing databases.
-- ==============================================================================

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conrelid = 'users'::regclass
      AND conname = 'fk_users_specialization_subject'
  ) THEN
    -- Only add if no existing FK already covers specialization_subject_id
    IF NOT EXISTS (
      SELECT 1
      FROM pg_constraint c
      JOIN pg_attribute a ON a.attrelid = c.conrelid AND a.attnum = ANY (c.conkey)
      WHERE c.conrelid = 'users'::regclass
        AND c.contype = 'f'
        AND a.attname = 'specialization_subject_id'
    ) THEN
      ALTER TABLE users
        ADD CONSTRAINT fk_users_specialization_subject
        FOREIGN KEY (specialization_subject_id) REFERENCES subjects(id) ON DELETE SET NULL;
    END IF;
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conrelid = 'physical_exam_marks'::regclass
      AND conname = 'fk_physical_exam_marks_grading_scheme'
  ) THEN
    IF NOT EXISTS (
      SELECT 1
      FROM pg_constraint c
      JOIN pg_attribute a ON a.attrelid = c.conrelid AND a.attnum = ANY (c.conkey)
      WHERE c.conrelid = 'physical_exam_marks'::regclass
        AND c.contype = 'f'
        AND a.attname = 'grading_scheme_id'
    ) THEN
      ALTER TABLE physical_exam_marks
        ADD CONSTRAINT fk_physical_exam_marks_grading_scheme
        FOREIGN KEY (grading_scheme_id) REFERENCES grading_schemes(id) ON DELETE SET NULL;
    END IF;
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conrelid = 'institute_settings'::regclass
      AND conname = 'fk_institute_settings_active_academic_year'
  ) THEN
    IF NOT EXISTS (
      SELECT 1
      FROM pg_constraint c
      JOIN pg_attribute a ON a.attrelid = c.conrelid AND a.attnum = ANY (c.conkey)
      WHERE c.conrelid = 'institute_settings'::regclass
        AND c.contype = 'f'
        AND a.attname = 'active_academic_year_id'
    ) THEN
      ALTER TABLE institute_settings
        ADD CONSTRAINT fk_institute_settings_active_academic_year
        FOREIGN KEY (active_academic_year_id) REFERENCES academic_years(id) ON DELETE SET NULL
        NOT VALID;
    END IF;
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conrelid = 'academic_terms'::regclass
      AND conname = 'fk_academic_terms_academic_group'
  ) THEN
    IF NOT EXISTS (
      SELECT 1
      FROM pg_constraint c
      JOIN pg_attribute a ON a.attrelid = c.conrelid AND a.attnum = ANY (c.conkey)
      WHERE c.conrelid = 'academic_terms'::regclass
        AND c.contype = 'f'
        AND a.attname = 'academic_group_id'
    ) THEN
      ALTER TABLE academic_terms
        ADD CONSTRAINT fk_academic_terms_academic_group
        FOREIGN KEY (academic_group_id) REFERENCES academic_groups(id) ON DELETE CASCADE
        NOT VALID;
    END IF;
  END IF;
END $$;
