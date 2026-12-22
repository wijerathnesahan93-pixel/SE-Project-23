-- ==============================================================================
-- Migration 007: Phase 4 Index Hygiene, FK Integrity & Schema Reconciliation
-- Additive/idempotent and non-destructive to table data.
--   1. Drops exact duplicate indexes (keeping canonical UNIQUE constraint indexes).
--   2. Drops prefix-redundant indexes covered by wider composite/UNIQUE indexes.
--   3. Adds leading indexes for high-impact unindexed foreign keys.
--   4. Adds guarded FK constraints on users.specialization_subject_id and
--      physical_exam_marks.grading_scheme_id.
-- ==============================================================================

-- 1. Drop exact duplicate indexes (canonical UNIQUE constraints retained)
DROP INDEX IF EXISTS idx_attendance_records_student_date;
DROP INDEX IF EXISTS idx_attendance_student_date;
DROP INDEX IF EXISTS idx_submissions_assignment_student;
ALTER TABLE topics DROP CONSTRAINT IF EXISTS uq_subject_topic_name;

-- 2. Drop prefix-redundant indexes (covered by wider composite/UNIQUE indexes)
DROP INDEX IF EXISTS idx_ai_messages_conversation;
DROP INDEX IF EXISTS idx_assessment_components_option;
DROP INDEX IF EXISTS idx_examinations_term_group;
DROP INDEX IF EXISTS idx_grade_thresholds_lookup;
DROP INDEX IF EXISTS idx_mcq_answers_submission;
DROP INDEX IF EXISTS idx_parent_student_parent;
DROP INDEX IF EXISTS idx_student_comp_results_entry;
DROP INDEX IF EXISTS idx_student_exam_entries_student;
DROP INDEX IF EXISTS idx_student_promotions_student;
DROP INDEX IF EXISTS idx_subtopics_topic;
DROP INDEX IF EXISTS idx_teacher_assignments_group_subj;
DROP INDEX IF EXISTS idx_topics_subject;
DROP INDEX IF EXISTS idx_users_role;

-- 3. Add non-partial leading indexes for high-impact unindexed foreign keys
CREATE INDEX IF NOT EXISTS idx_student_group_assignments_student ON student_group_assignments(student_id);
CREATE INDEX IF NOT EXISTS idx_assignments_academic_group ON assignments(academic_group_id);
CREATE INDEX IF NOT EXISTS idx_attendance_records_group ON attendance_records(academic_group_id);
CREATE INDEX IF NOT EXISTS idx_term_reports_group ON term_reports(academic_group_id);
CREATE INDEX IF NOT EXISTS idx_term_reports_term ON term_reports(academic_term_id);
CREATE INDEX IF NOT EXISTS idx_term_reports_year ON term_reports(academic_year_id);
CREATE INDEX IF NOT EXISTS idx_physical_marks_subject ON physical_exam_marks(subject_id);
CREATE INDEX IF NOT EXISTS idx_physical_marks_year ON physical_exam_marks(academic_year_id);
CREATE INDEX IF NOT EXISTS idx_physical_marks_recorded_by ON physical_exam_marks(recorded_by);
CREATE INDEX IF NOT EXISTS idx_mcq_answers_question ON mcq_submission_answers(question_id);
CREATE INDEX IF NOT EXISTS idx_student_comp_results_component ON student_component_results(component_id);
CREATE INDEX IF NOT EXISTS idx_student_exam_entries_series ON student_exam_entries(examination_series_id);
CREATE INDEX IF NOT EXISTS idx_student_exam_entries_option ON student_exam_entries(syllabus_option_id);
CREATE INDEX IF NOT EXISTS idx_academic_groups_level ON academic_groups(academic_level_id);
CREATE INDEX IF NOT EXISTS idx_academic_groups_default_category ON academic_groups(default_category_id);
CREATE INDEX IF NOT EXISTS idx_audit_logs_user_id ON audit_logs(user_id);

-- 4. Guarded FK constraints for previously unconstrained logical FK columns
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'users_specialization_subject_id_fkey'
  ) THEN
    ALTER TABLE users
      ADD CONSTRAINT users_specialization_subject_id_fkey
      FOREIGN KEY (specialization_subject_id) REFERENCES subjects(id) ON DELETE SET NULL;
  END IF;
END $$;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'physical_exam_marks_grading_scheme_id_fkey'
  ) THEN
    ALTER TABLE physical_exam_marks
      ADD CONSTRAINT physical_exam_marks_grading_scheme_id_fkey
      FOREIGN KEY (grading_scheme_id) REFERENCES grading_schemes(id) ON DELETE SET NULL;
  END IF;
END $$;
