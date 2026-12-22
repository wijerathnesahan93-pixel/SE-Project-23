-- ==============================================================================
-- Migration 009: Phase 6 Covering Indexes & Composite FK Supporting Indexes
-- Additive, idempotent, and non-destructive.
--   1. Syncs covering (INCLUDE) and sort indexes declared in schema.sql into
--      live databases so Index Only Scans are available on hot dashboard paths.
--   2. Adds supporting B-tree indexes for the composite (academic_year_id,
--      academic_term_id) foreign keys added in Migration 008.
-- ==============================================================================

-- 1. Covering & sort indexes from canonical schema.sql
CREATE INDEX IF NOT EXISTS idx_student_group_active
  ON student_group_assignments(student_id, is_active)
  INCLUDE (academic_group_id);

CREATE INDEX IF NOT EXISTS idx_teacher_assignments_teacher_covering
  ON teacher_assignments(teacher_id)
  INCLUDE (subject_id, academic_group_id);

CREATE INDEX IF NOT EXISTS idx_academic_terms_year_created
  ON academic_terms(academic_year_id, created_at);

-- 2. Supporting indexes for composite FKs (Migration 008)
CREATE INDEX IF NOT EXISTS idx_examinations_year_term
  ON examinations(academic_year_id, academic_term_id);

CREATE INDEX IF NOT EXISTS idx_term_reports_year_term
  ON term_reports(academic_year_id, academic_term_id);
