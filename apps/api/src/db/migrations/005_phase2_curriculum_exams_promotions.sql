-- ==============================================================================
-- Migration 005: Phase 2 Normalized Curriculum, Multi-Exam Support & Promotions
-- Additive, non-destructive & idempotent.
--   1. Creates class_subjects to separate class curriculum from teacher staffing.
--      Adds class_subject_id and academic_term_id to teacher_assignments.
--   2. Creates examinations master table so one term can hold multiple exams
--      (Monthly Test, Mid-Term, End-Term, Mock, Practical). Backfills existing
--      physical_exam_marks rows into a default "End-of-Term Examination".
--   3. Creates student_promotions audit table for batch year-end promotion.
-- ==============================================================================

-- ------------------------------------------------------------------------------
-- 1. Class Subjects (Separates Curriculum Offering from Teacher Assignment)
-- ------------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS class_subjects (
    id VARCHAR(36) PRIMARY KEY,
    academic_group_id VARCHAR(36) NOT NULL REFERENCES academic_groups(id) ON DELETE RESTRICT,
    subject_id VARCHAR(36) NOT NULL REFERENCES subjects(id) ON DELETE RESTRICT,
    is_elective BOOLEAN NOT NULL DEFAULT FALSE,
    is_active BOOLEAN NOT NULL DEFAULT TRUE,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT uq_class_subject UNIQUE (academic_group_id, subject_id)
);

CREATE INDEX IF NOT EXISTS idx_class_subjects_group ON class_subjects(academic_group_id, is_active);
CREATE INDEX IF NOT EXISTS idx_class_subjects_subject ON class_subjects(subject_id);

-- Backfill class_subjects from existing teacher_assignments
INSERT INTO class_subjects (id, academic_group_id, subject_id, is_elective, is_active)
SELECT
    'cs_' || SUBSTRING(MD5(ta.academic_group_id || ':' || ta.subject_id), 1, 16),
    ta.academic_group_id,
    ta.subject_id,
    FALSE,
    TRUE
FROM (
    SELECT DISTINCT academic_group_id, subject_id
    FROM teacher_assignments
) ta
ON CONFLICT (academic_group_id, subject_id) DO NOTHING;

-- Link teacher_assignments to class_subjects and optional academic_term_id
ALTER TABLE teacher_assignments
    ADD COLUMN IF NOT EXISTS class_subject_id VARCHAR(36) REFERENCES class_subjects(id) ON DELETE SET NULL,
    ADD COLUMN IF NOT EXISTS academic_term_id VARCHAR(36) REFERENCES academic_terms(id) ON DELETE SET NULL;

UPDATE teacher_assignments ta
SET class_subject_id = cs.id
FROM class_subjects cs
WHERE cs.academic_group_id = ta.academic_group_id
  AND cs.subject_id = ta.subject_id
  AND ta.class_subject_id IS NULL;

CREATE INDEX IF NOT EXISTS idx_teacher_assignments_class_subj ON teacher_assignments(class_subject_id);
CREATE INDEX IF NOT EXISTS idx_teacher_assignments_term ON teacher_assignments(academic_term_id);

-- ------------------------------------------------------------------------------
-- 2. Examinations Master Table (Supports Multiple Exams per Term)
-- ------------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS examinations (
    id VARCHAR(36) PRIMARY KEY,
    academic_year_id VARCHAR(36) NOT NULL REFERENCES academic_years(id) ON DELETE RESTRICT,
    academic_term_id VARCHAR(36) NOT NULL REFERENCES academic_terms(id) ON DELETE RESTRICT,
    academic_group_id VARCHAR(36) NOT NULL REFERENCES academic_groups(id) ON DELETE RESTRICT,
    title VARCHAR(150) NOT NULL,
    exam_type VARCHAR(30) NOT NULL DEFAULT 'END_TERM' CHECK (
        exam_type IN ('MONTHLY_TEST', 'MID_TERM', 'END_TERM', 'MOCK_EXAM', 'PRACTICAL', 'OTHER')
    ),
    max_mark NUMERIC(5, 2) NOT NULL DEFAULT 100.00 CHECK (max_mark > 0),
    exam_date DATE,
    created_by VARCHAR(36) REFERENCES users(id) ON DELETE SET NULL,
    is_locked BOOLEAN NOT NULL DEFAULT FALSE,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT uq_term_group_exam_title UNIQUE (academic_term_id, academic_group_id, title)
);

CREATE INDEX IF NOT EXISTS idx_examinations_term_group ON examinations(academic_term_id, academic_group_id);
CREATE INDEX IF NOT EXISTS idx_examinations_year ON examinations(academic_year_id);

-- Backfill one default End-of-Term Examination for each existing (term, group) with marks
INSERT INTO examinations (
    id, academic_year_id, academic_term_id, academic_group_id,
    title, exam_type, max_mark, is_locked
)
SELECT
    'exm_' || SUBSTRING(MD5(pem.academic_term_id || ':' || pem.academic_group_id || ':END_TERM'), 1, 16),
    pem.academic_year_id,
    pem.academic_term_id,
    pem.academic_group_id,
    'End-of-Term Examination',
    'END_TERM',
    MAX(pem.max_mark),
    BOOL_OR(pem.is_locked)
FROM physical_exam_marks pem
GROUP BY pem.academic_year_id, pem.academic_term_id, pem.academic_group_id
ON CONFLICT (academic_term_id, academic_group_id, title) DO NOTHING;

-- Link physical_exam_marks to examinations
ALTER TABLE physical_exam_marks
    ADD COLUMN IF NOT EXISTS examination_id VARCHAR(36) REFERENCES examinations(id) ON DELETE RESTRICT;

UPDATE physical_exam_marks pem
SET examination_id = e.id
FROM examinations e
WHERE e.academic_term_id = pem.academic_term_id
  AND e.academic_group_id = pem.academic_group_id
  AND e.exam_type = 'END_TERM'
  AND pem.examination_id IS NULL;

ALTER TABLE physical_exam_marks
    DROP CONSTRAINT IF EXISTS uq_term_subject_student_exam;

CREATE UNIQUE INDEX IF NOT EXISTS uq_exam_subject_student_mark
    ON physical_exam_marks (examination_id, subject_id, student_id)
    WHERE examination_id IS NOT NULL;

CREATE UNIQUE INDEX IF NOT EXISTS uq_legacy_term_subject_student_mark
    ON physical_exam_marks (academic_term_id, subject_id, student_id)
    WHERE examination_id IS NULL;

CREATE INDEX IF NOT EXISTS idx_physical_marks_examination
    ON physical_exam_marks (examination_id);

-- ------------------------------------------------------------------------------
-- 3. Student Promotions Audit Table
-- ------------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS student_promotions (
    id VARCHAR(36) PRIMARY KEY,
    student_id VARCHAR(36) NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
    from_academic_year_id VARCHAR(36) NOT NULL REFERENCES academic_years(id) ON DELETE RESTRICT,
    to_academic_year_id VARCHAR(36) NOT NULL REFERENCES academic_years(id) ON DELETE RESTRICT,
    from_group_id VARCHAR(36) NOT NULL REFERENCES academic_groups(id) ON DELETE RESTRICT,
    to_group_id VARCHAR(36) REFERENCES academic_groups(id) ON DELETE RESTRICT,
    outcome VARCHAR(20) NOT NULL CHECK (outcome IN ('PROMOTED', 'RETAINED', 'GRADUATED', 'TRANSFERRED')),
    notes TEXT,
    promoted_by VARCHAR(36) REFERENCES users(id) ON DELETE SET NULL,
    promoted_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT uq_student_promotion_years UNIQUE (student_id, from_academic_year_id, to_academic_year_id)
);

CREATE INDEX IF NOT EXISTS idx_student_promotions_years
    ON student_promotions (from_academic_year_id, to_academic_year_id);
CREATE INDEX IF NOT EXISTS idx_student_promotions_student
    ON student_promotions (student_id);
