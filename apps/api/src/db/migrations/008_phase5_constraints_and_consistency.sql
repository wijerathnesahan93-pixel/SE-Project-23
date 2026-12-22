-- ==============================================================================
-- Migration 008: Phase 5 Domain Constraints, Date/Mark Bounds & Composite FKs
-- Additive, idempotent, and non-destructive.
--   1. Single active academic year partial unique index.
--   2. Date range validity CHECK constraints on years, terms, and weeks.
--   3. Case-insensitive unique email index (replacing non-unique idx_users_lower_email).
--   4. Parent-student self-link guard (parent_id <> student_id).
--   5. Numeric bounds CHECK constraints on assignments, mcq_questions, submissions,
--      submission_versions, and physical_exam_marks.
--   6. Composite FKs locking academic_year_id <-> academic_term_id consistency on
--      examinations and term_reports.
--   7. Enforces NOT NULL on academic_groups.academic_year_id when no NULLs exist.
-- ==============================================================================

-- 1. Single active academic year (N-02)
CREATE UNIQUE INDEX IF NOT EXISTS uq_single_active_academic_year
  ON academic_years ((TRUE))
  WHERE is_active = TRUE;

-- 2. Calendar date range checks (N-02)
DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'chk_academic_years_dates') THEN
    ALTER TABLE academic_years
      ADD CONSTRAINT chk_academic_years_dates
      CHECK (end_date IS NULL OR start_date IS NULL OR end_date >= start_date);
  END IF;

  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'chk_academic_terms_dates') THEN
    ALTER TABLE academic_terms
      ADD CONSTRAINT chk_academic_terms_dates
      CHECK (end_date >= start_date);
  END IF;

  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'chk_academic_weeks_dates') THEN
    ALTER TABLE academic_weeks
      ADD CONSTRAINT chk_academic_weeks_dates
      CHECK (end_date >= start_date);
  END IF;
END $$;

-- 3. Case-insensitive unique email (N-06) - replace non-unique index to avoid duplicate
CREATE UNIQUE INDEX IF NOT EXISTS uq_users_lower_email
  ON users (LOWER(email));
DROP INDEX IF EXISTS idx_users_lower_email;

-- 4. Parent self-link guard (N-07)
DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'chk_parent_not_self') THEN
    ALTER TABLE parent_student_links
      ADD CONSTRAINT chk_parent_not_self
      CHECK (parent_id <> student_id);
  END IF;
END $$;

-- 5. Numeric domain bounds (N-01, N-04)
DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'chk_assignments_max_mark_pos') THEN
    ALTER TABLE assignments
      ADD CONSTRAINT chk_assignments_max_mark_pos
      CHECK (max_mark > 0);
  END IF;

  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'chk_mcq_allocated_marks_pos') THEN
    ALTER TABLE mcq_questions
      ADD CONSTRAINT chk_mcq_allocated_marks_pos
      CHECK (allocated_marks IS NULL OR allocated_marks > 0);
  END IF;

  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'chk_submissions_scores_bounds') THEN
    ALTER TABLE submissions
      ADD CONSTRAINT chk_submissions_scores_bounds
      CHECK (
        (final_score IS NULL OR final_score >= 0)
        AND (final_percentage IS NULL OR (final_percentage >= 0 AND final_percentage <= 100))
      );
  END IF;

  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'chk_submission_versions_bounds') THEN
    ALTER TABLE submission_versions
      ADD CONSTRAINT chk_submission_versions_bounds
      CHECK (
        (awarded_mark IS NULL OR awarded_mark >= 0)
        AND (percentage IS NULL OR (percentage >= 0 AND percentage <= 100))
      );
  END IF;

  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'chk_physical_marks_bounds') THEN
    ALTER TABLE physical_exam_marks
      ADD CONSTRAINT chk_physical_marks_bounds
      CHECK (max_mark > 0 AND awarded_mark >= 0 AND awarded_mark <= max_mark);
  END IF;
END $$;

-- 6. Composite FKs locking (academic_year_id, academic_term_id) consistency (N-01, N-03)
DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'uq_academic_terms_year_id') THEN
    ALTER TABLE academic_terms
      ADD CONSTRAINT uq_academic_terms_year_id UNIQUE (academic_year_id, id);
  END IF;

  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'fk_examinations_year_term') THEN
    ALTER TABLE examinations
      ADD CONSTRAINT fk_examinations_year_term
      FOREIGN KEY (academic_year_id, academic_term_id)
      REFERENCES academic_terms(academic_year_id, id);
  END IF;

  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'fk_term_reports_year_term') THEN
    ALTER TABLE term_reports
      ADD CONSTRAINT fk_term_reports_year_term
      FOREIGN KEY (academic_year_id, academic_term_id)
      REFERENCES academic_terms(academic_year_id, id);
  END IF;
END $$;

-- 7. Enforce NOT NULL on academic_groups.academic_year_id safely (N-05)
DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM academic_groups WHERE academic_year_id IS NULL) THEN
    ALTER TABLE academic_groups
      ALTER COLUMN academic_year_id SET NOT NULL;
  END IF;
END $$;
