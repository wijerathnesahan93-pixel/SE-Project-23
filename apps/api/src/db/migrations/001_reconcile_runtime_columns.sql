-- ==============================================================================
-- Migration 001: Reconcile Runtime & Legacy Columns with Canonical schema.sql
-- Safe & idempotent upgrade for pre-versioned LPF IntelliLearn databases.
-- ==============================================================================

ALTER TABLE users
  ADD COLUMN IF NOT EXISTS specialization_subject_id VARCHAR(36);

ALTER TABLE password_reset_tokens
  ADD COLUMN IF NOT EXISTS attempt_count INTEGER NOT NULL DEFAULT 0;

ALTER TABLE institute_settings
  ADD COLUMN IF NOT EXISTS hotline VARCHAR(50) DEFAULT '+94 77 123 4567',
  ADD COLUMN IF NOT EXISTS registration_number VARCHAR(100) DEFAULT 'W/GA/2021/489',
  ADD COLUMN IF NOT EXISTS signatory_name VARCHAR(150) DEFAULT 'Dr. K. Liyanage',
  ADD COLUMN IF NOT EXISTS signatory_title VARCHAR(150) DEFAULT 'Director of Academic Affairs & Examinations',
  ADD COLUMN IF NOT EXISTS website VARCHAR(255) DEFAULT 'https://lpf.lk',
  ADD COLUMN IF NOT EXISTS motto TEXT DEFAULT 'Inspiring Academic Excellence, Fostering Global Competence',
  ADD COLUMN IF NOT EXISTS active_academic_year_id VARCHAR(36),
  ADD COLUMN IF NOT EXISTS primary_color VARCHAR(30) DEFAULT '#7655C9';

ALTER TABLE academic_terms
  ADD COLUMN IF NOT EXISTS academic_group_id VARCHAR(36),
  ADD COLUMN IF NOT EXISTS status VARCHAR(50) DEFAULT 'in-progress',
  ADD COLUMN IF NOT EXISTS cycle_code VARCHAR(50),
  ADD COLUMN IF NOT EXISTS date_note VARCHAR(255),
  ADD COLUMN IF NOT EXISTS is_current_session BOOLEAN DEFAULT FALSE;

ALTER TABLE subjects
  ADD COLUMN IF NOT EXISTS assessment_model VARCHAR(50) DEFAULT 'LINEAR',
  ADD COLUMN IF NOT EXISTS grading_scale VARCHAR(50) DEFAULT 'A*_TO_G',
  ADD COLUMN IF NOT EXISTS credit_hours INT DEFAULT 4,
  ADD COLUMN IF NOT EXISTS cover_image_url TEXT;

ALTER TABLE assignments
  ADD COLUMN IF NOT EXISTS question_paper_name VARCHAR(255),
  ADD COLUMN IF NOT EXISTS question_paper_url TEXT,
  ADD COLUMN IF NOT EXISTS question_paper_size BIGINT;

ALTER TABLE mcq_questions
  ADD COLUMN IF NOT EXISTS solution_rationale TEXT,
  ADD COLUMN IF NOT EXISTS title VARCHAR(255),
  ADD COLUMN IF NOT EXISTS allocated_marks NUMERIC(5, 2) DEFAULT 1.00,
  ADD COLUMN IF NOT EXISTS image_url TEXT,
  ADD COLUMN IF NOT EXISTS explanation TEXT;

ALTER TABLE submission_versions
  ADD COLUMN IF NOT EXISTS note_text TEXT;
