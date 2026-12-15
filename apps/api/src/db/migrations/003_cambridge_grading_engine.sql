-- ==============================================================================
-- Migration 003: Configurable Internal & Official Cambridge Qualification Grading Engine
-- Additive & idempotent. Preserves all existing 35 tables & learning analytics.
-- ==============================================================================

-- 1. Configurable Grading Schemes (Separated Internal Schemes vs Cambridge Scales)
CREATE TABLE IF NOT EXISTS grading_schemes (
  id VARCHAR(36) PRIMARY KEY,
  code VARCHAR(64) NOT NULL UNIQUE,
  name VARCHAR(150) NOT NULL,
  scope VARCHAR(20) NOT NULL CHECK (scope IN ('INTERNAL', 'CAMBRIDGE')),
  scale_type VARCHAR(40) NOT NULL,
  version INT NOT NULL DEFAULT 1,
  description TEXT,
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

-- 2. Internal Boundaries & Cambridge PUM Reference Definitions (NO fabricated CAIE raw cutoffs)
CREATE TABLE IF NOT EXISTS grading_scheme_boundaries (
  id VARCHAR(36) PRIMARY KEY,
  scheme_id VARCHAR(36) NOT NULL REFERENCES grading_schemes(id) ON DELETE CASCADE,
  grade_label VARCHAR(16) NOT NULL,
  min_percentage NUMERIC(5, 2),
  max_percentage NUMERIC(5, 2),
  pum_min INT,
  pum_max INT,
  grade_points NUMERIC(3, 2) DEFAULT 0.00,
  is_passing BOOLEAN NOT NULL DEFAULT TRUE,
  descriptor VARCHAR(150),
  sort_order INT NOT NULL DEFAULT 1,
  CONSTRAINT uq_scheme_grade UNIQUE (scheme_id, grade_label)
);

-- 3. Syllabus Options (Allows IGCSE Core/Extended, 9-1 vs A*-G, O Level, AS vs Linear A Level per Subject)
CREATE TABLE IF NOT EXISTS syllabus_options (
  id VARCHAR(36) PRIMARY KEY,
  subject_id VARCHAR(36) NOT NULL REFERENCES subjects(id) ON DELETE CASCADE,
  qualification_type VARCHAR(30) NOT NULL CHECK (
    qualification_type IN ('PRIMARY', 'LOWER_SECONDARY', 'IGCSE', 'O_LEVEL', 'AS_LEVEL', 'A_LEVEL')
  ),
  option_code VARCHAR(32) NOT NULL,
  title VARCHAR(150) NOT NULL,
  assessment_route VARCHAR(30) NOT NULL CHECK (
    assessment_route IN ('LINEAR', 'STAGED', 'CORE', 'EXTENDED', 'CHECKPOINT')
  ),
  grading_scheme_id VARCHAR(36) NOT NULL REFERENCES grading_schemes(id) ON DELETE RESTRICT,
  max_grade_cap VARCHAR(16),
  pum_eligible BOOLEAN NOT NULL DEFAULT TRUE,
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT uq_subject_option_qual UNIQUE (subject_id, option_code, qualification_type)
);

-- 4. Examination Series (Series-specific lifecycle: e.g., May/June 2026, Oct/Nov 2026)
CREATE TABLE IF NOT EXISTS examination_series (
  id VARCHAR(36) PRIMARY KEY,
  academic_year_id VARCHAR(36) NOT NULL REFERENCES academic_years(id) ON DELETE CASCADE,
  name VARCHAR(120) NOT NULL,
  series_code VARCHAR(40) NOT NULL UNIQUE,
  exam_board VARCHAR(40) NOT NULL DEFAULT 'CAIE',
  series_date DATE NOT NULL,
  status VARCHAR(20) NOT NULL DEFAULT 'OPEN' CHECK (status IN ('DRAFT', 'OPEN', 'LOCKED', 'PUBLISHED')),
  created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

-- 5. Assessment Components & Weight Factors per Syllabus Option
CREATE TABLE IF NOT EXISTS assessment_components (
  id VARCHAR(36) PRIMARY KEY,
  syllabus_option_id VARCHAR(36) NOT NULL REFERENCES syllabus_options(id) ON DELETE CASCADE,
  component_code VARCHAR(32) NOT NULL,
  title VARCHAR(150) NOT NULL,
  max_raw_mark NUMERIC(6, 2) NOT NULL CHECK (max_raw_mark > 0),
  weight_factor NUMERIC(6, 4) NOT NULL DEFAULT 1.0000 CHECK (weight_factor > 0),
  weighted_max_mark NUMERIC(6, 2) NOT NULL,
  component_type VARCHAR(30) NOT NULL DEFAULT 'WRITTEN' CHECK (
    component_type IN ('WRITTEN', 'PRACTICAL', 'COURSEWORK', 'ORAL')
  ),
  is_optional BOOLEAN NOT NULL DEFAULT FALSE,
  is_staged_as_component BOOLEAN NOT NULL DEFAULT FALSE,
  sort_order INT NOT NULL DEFAULT 1,
  CONSTRAINT uq_option_component UNIQUE (syllabus_option_id, component_code)
);

-- 6. Versioned Series-Specific Grade Thresholds (per Overall Option OR per Component)
CREATE TABLE IF NOT EXISTS grade_thresholds (
  id VARCHAR(36) PRIMARY KEY,
  examination_series_id VARCHAR(36) NOT NULL REFERENCES examination_series(id) ON DELETE CASCADE,
  syllabus_option_id VARCHAR(36) NOT NULL REFERENCES syllabus_options(id) ON DELETE CASCADE,
  component_id VARCHAR(36) REFERENCES assessment_components(id) ON DELETE CASCADE,
  scope_key VARCHAR(40) NOT NULL DEFAULT 'OVERALL',
  grade_label VARCHAR(16) NOT NULL,
  min_mark NUMERIC(6, 2) NOT NULL CHECK (min_mark >= 0),
  pum_min INT,
  pum_max INT,
  threshold_version INT NOT NULL DEFAULT 1,
  is_official BOOLEAN NOT NULL DEFAULT FALSE,
  notes TEXT,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT uq_series_option_scope_grade_ver UNIQUE (
    examination_series_id,
    syllabus_option_id,
    scope_key,
    grade_label,
    threshold_version
  )
);

-- 7. Student Examination Entries (With Staged AS -> A2 Carry-Forward Linkage)
CREATE TABLE IF NOT EXISTS student_exam_entries (
  id VARCHAR(36) PRIMARY KEY,
  student_id VARCHAR(36) NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  academic_group_id VARCHAR(36) REFERENCES academic_groups(id) ON DELETE SET NULL,
  examination_series_id VARCHAR(36) NOT NULL REFERENCES examination_series(id) ON DELETE CASCADE,
  syllabus_option_id VARCHAR(36) NOT NULL REFERENCES syllabus_options(id) ON DELETE CASCADE,
  carried_forward_entry_id VARCHAR(36) REFERENCES student_exam_entries(id) ON DELETE SET NULL,
  entry_status VARCHAR(20) NOT NULL DEFAULT 'REGISTERED' CHECK (
    entry_status IN ('REGISTERED', 'WITHDRAWN', 'COMPLETED')
  ),
  created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT uq_student_series_option UNIQUE (student_id, examination_series_id, syllabus_option_id)
);

-- 8. Student Component Marks (Raw Marks, Server-Computed Weighted Marks, Snapshot Caps)
CREATE TABLE IF NOT EXISTS student_component_results (
  id VARCHAR(36) PRIMARY KEY,
  student_exam_entry_id VARCHAR(36) NOT NULL REFERENCES student_exam_entries(id) ON DELETE CASCADE,
  component_id VARCHAR(36) NOT NULL REFERENCES assessment_components(id) ON DELETE CASCADE,
  raw_mark NUMERIC(6, 2),
  max_raw_mark_snapshot NUMERIC(6, 2) NOT NULL,
  weighted_mark NUMERIC(6, 2),
  weight_factor_snapshot NUMERIC(6, 4) NOT NULL,
  component_grade VARCHAR(16),
  is_absent BOOLEAN NOT NULL DEFAULT FALSE,
  recorded_by VARCHAR(36) REFERENCES users(id) ON DELETE SET NULL,
  is_locked BOOLEAN NOT NULL DEFAULT FALSE,
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT uq_entry_component UNIQUE (student_exam_entry_id, component_id)
);

-- 9. Immutable Student Qualification Results (Snapshots protect historical grades from future config updates)
CREATE TABLE IF NOT EXISTS student_qualification_results (
  id VARCHAR(36) PRIMARY KEY,
  student_exam_entry_id VARCHAR(36) NOT NULL UNIQUE REFERENCES student_exam_entries(id) ON DELETE CASCADE,
  total_weighted_mark NUMERIC(6, 2),
  awarded_grade VARCHAR(32) NOT NULL DEFAULT 'PENDING',
  pum_score INT,
  is_ungraded BOOLEAN NOT NULL DEFAULT FALSE,
  fallback_as_awarded BOOLEAN NOT NULL DEFAULT FALSE,
  threshold_version_used INT,
  grading_scheme_version_used INT,
  result_snapshot_json JSONB,
  status VARCHAR(20) NOT NULL DEFAULT 'DRAFT' CHECK (status IN ('DRAFT', 'VERIFIED', 'RELEASED')),
  released_by VARCHAR(36) REFERENCES users(id) ON DELETE SET NULL,
  released_at TIMESTAMP WITH TIME ZONE,
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

-- Seed Canonical Internal & Official Cambridge Reference Schemes (Zero fabricated Cambridge raw cutoffs)
INSERT INTO grading_schemes (id, code, name, scope, scale_type, version, description, is_active)
VALUES
  ('gs_internal_exam', 'INTERNAL_STANDARD', 'Academy Physical Examination Scale (A-F)', 'INTERNAL', 'PERCENTAGE_LETTER', 1, 'Configurable internal physical term examination classification (A/B/C/S/F).', TRUE),
  ('gs_internal_report', 'INTERNAL_TERM_REPORT', 'Academy Term Report Scale (A*-U)', 'INTERNAL', 'PERCENTAGE_LETTER', 1, 'Configurable internal term composite scale (A* through G & U).', TRUE),
  ('gs_caie_checkpoint', 'CAIE_CHECKPOINT_50', 'Cambridge Primary & Lower Secondary (0-50 Scale)', 'CAMBRIDGE', 'CHECKPOINT_50', 1, 'Cambridge 0 to 50 Rasch scale across 6 official performance bands.', TRUE),
  ('gs_caie_igcse_ag', 'CAIE_IGCSE_AG', 'Cambridge IGCSE (A* to G Scale)', 'CAMBRIDGE', 'SERIES_THRESHOLD_AG', 1, 'Official IGCSE A*-G + U grades using series-specific thresholds and PUM.', TRUE),
  ('gs_caie_igcse_91', 'CAIE_IGCSE_9_1', 'Cambridge IGCSE (9 to 1 Scale)', 'CAMBRIDGE', 'SERIES_THRESHOLD_9_1', 1, 'Official IGCSE 9-1 + U scale (zone-specific, no PUM).', TRUE),
  ('gs_caie_olevel', 'CAIE_O_LEVEL_AE', 'Cambridge O Level (A* to E Scale)', 'CAMBRIDGE', 'SERIES_THRESHOLD_AE', 1, 'Official O Level A*-E + U scale using series thresholds and PUM.', TRUE),
  ('gs_caie_as', 'CAIE_AS_AE', 'Cambridge International AS Level (a to e Scale)', 'CAMBRIDGE', 'SERIES_THRESHOLD_AS', 1, 'Official AS Level lowercase a-e + U scale with PUM (a: 80-100).', TRUE),
  ('gs_caie_alevel', 'CAIE_A_LEVEL_AE', 'Cambridge International A Level (A* to E Scale)', 'CAMBRIDGE', 'SERIES_THRESHOLD_AE', 1, 'Official A Level A*-E + U scale (plus AS a-e fallback) and PUM.', TRUE)
ON CONFLICT (code) DO NOTHING;

-- Seed Internal Scheme Configurable Boundaries
INSERT INTO grading_scheme_boundaries (id, scheme_id, grade_label, min_percentage, max_percentage, pum_min, pum_max, grade_points, is_passing, descriptor, sort_order)
VALUES
  -- Internal Physical Exam Default (A/B/C/S/F)
  ('gsb_ie_a', 'gs_internal_exam', 'A', 75, 100, NULL, NULL, 4.00, TRUE, 'Distinction', 1),
  ('gsb_ie_b', 'gs_internal_exam', 'B', 65, 74.99, NULL, NULL, 3.00, TRUE, 'Merit', 2),
  ('gsb_ie_c', 'gs_internal_exam', 'C', 55, 64.99, NULL, NULL, 2.00, TRUE, 'Credit Pass', 3),
  ('gsb_ie_s', 'gs_internal_exam', 'S', 40, 54.99, NULL, NULL, 1.00, TRUE, 'Ordinary Pass', 4),
  ('gsb_ie_f', 'gs_internal_exam', 'F', 0, 39.99, NULL, NULL, 0.00, FALSE, 'Needs Improvement', 5),
  -- Internal Term Report Scale (A*-G, U)
  ('gsb_ir_as', 'gs_internal_report', 'A*', 90, 100, 90, 100, 4.00, TRUE, 'Outstanding Mastery', 1),
  ('gsb_ir_a',  'gs_internal_report', 'A', 80, 89.99, 80, 89, 4.00, TRUE, 'Excellent Standing', 2),
  ('gsb_ir_b',  'gs_internal_report', 'B', 70, 79.99, 70, 79, 3.00, TRUE, 'Very Good Competence', 3),
  ('gsb_ir_c',  'gs_internal_report', 'C', 60, 69.99, 60, 69, 2.00, TRUE, 'Satisfactory Pass', 4),
  ('gsb_ir_d',  'gs_internal_report', 'D', 50, 59.99, 50, 59, 1.50, TRUE, 'Standard Pass', 5),
  ('gsb_ir_e',  'gs_internal_report', 'E', 40, 49.99, 40, 49, 1.00, TRUE, 'Minimum Pass', 6),
  ('gsb_ir_f',  'gs_internal_report', 'F', 30, 39.99, 30, 39, 0.50, FALSE, 'Below Pass Standard', 7),
  ('gsb_ir_g',  'gs_internal_report', 'G', 20, 29.99, 20, 29, 0.20, FALSE, 'Foundational Support Required', 8),
  ('gsb_ir_u',  'gs_internal_report', 'U', 0,  19.99, NULL, NULL, 0.00, FALSE, 'Ungraded', 9),
  -- Official CAIE Grade Label & PUM Reference Definitions (min_percentage = NULL so thresholds MUST come from grade_thresholds per series)
  ('gsb_ig_as', 'gs_caie_igcse_ag', 'A*', NULL, NULL, 90, 100, 4.00, TRUE, 'IGCSE Distinction Equivalent', 1),
  ('gsb_ig_a',  'gs_caie_igcse_ag', 'A',  NULL, NULL, 80, 89,  4.00, TRUE, 'IGCSE Grade A', 2),
  ('gsb_ig_b',  'gs_caie_igcse_ag', 'B',  NULL, NULL, 70, 79,  3.00, TRUE, 'IGCSE Grade B', 3),
  ('gsb_ig_c',  'gs_caie_igcse_ag', 'C',  NULL, NULL, 60, 69,  2.00, TRUE, 'IGCSE Grade C', 4),
  ('gsb_ig_d',  'gs_caie_igcse_ag', 'D',  NULL, NULL, 50, 59,  1.50, TRUE, 'IGCSE Grade D', 5),
  ('gsb_ig_e',  'gs_caie_igcse_ag', 'E',  NULL, NULL, 40, 49,  1.00, TRUE, 'IGCSE Grade E', 6),
  ('gsb_ig_f',  'gs_caie_igcse_ag', 'F',  NULL, NULL, 30, 39,  0.50, TRUE, 'IGCSE Grade F', 7),
  ('gsb_ig_g',  'gs_caie_igcse_ag', 'G',  NULL, NULL, 20, 29,  0.20, TRUE, 'IGCSE Minimum Grade G', 8),
  ('gsb_ig_u',  'gs_caie_igcse_ag', 'U',  NULL, NULL, NULL, NULL, 0.00, FALSE, 'Ungraded', 9),
  -- IGCSE 9-1
  ('gsb_91_9', 'gs_caie_igcse_91', '9', NULL, NULL, NULL, NULL, 4.00, TRUE, 'IGCSE Grade 9', 1),
  ('gsb_91_8', 'gs_caie_igcse_91', '8', NULL, NULL, NULL, NULL, 4.00, TRUE, 'IGCSE Grade 8', 2),
  ('gsb_91_7', 'gs_caie_igcse_91', '7', NULL, NULL, NULL, NULL, 3.50, TRUE, 'IGCSE Grade 7 (Aligned to A)', 3),
  ('gsb_91_6', 'gs_caie_igcse_91', '6', NULL, NULL, NULL, NULL, 3.00, TRUE, 'IGCSE Grade 6', 4),
  ('gsb_91_5', 'gs_caie_igcse_91', '5', NULL, NULL, NULL, NULL, 2.50, TRUE, 'IGCSE Grade 5', 5),
  ('gsb_91_4', 'gs_caie_igcse_91', '4', NULL, NULL, NULL, NULL, 2.00, TRUE, 'IGCSE Grade 4 (Aligned to C)', 6),
  ('gsb_91_3', 'gs_caie_igcse_91', '3', NULL, NULL, NULL, NULL, 1.50, TRUE, 'IGCSE Grade 3', 7),
  ('gsb_91_2', 'gs_caie_igcse_91', '2', NULL, NULL, NULL, NULL, 1.00, TRUE, 'IGCSE Grade 2', 8),
  ('gsb_91_1', 'gs_caie_igcse_91', '1', NULL, NULL, NULL, NULL, 0.50, TRUE, 'IGCSE Grade 1 (Aligned to G)', 9),
  ('gsb_91_u', 'gs_caie_igcse_91', 'U', NULL, NULL, NULL, NULL, 0.00, FALSE, 'Ungraded', 10),
  -- O Level A*-E
  ('gsb_ol_as', 'gs_caie_olevel', 'A*', NULL, NULL, 90, 100, 4.00, TRUE, 'O Level Grade A*', 1),
  ('gsb_ol_a',  'gs_caie_olevel', 'A',  NULL, NULL, 80, 89,  4.00, TRUE, 'O Level Grade A', 2),
  ('gsb_ol_b',  'gs_caie_olevel', 'B',  NULL, NULL, 70, 79,  3.00, TRUE, 'O Level Grade B', 3),
  ('gsb_ol_c',  'gs_caie_olevel', 'C',  NULL, NULL, 60, 69,  2.00, TRUE, 'O Level Grade C', 4),
  ('gsb_ol_d',  'gs_caie_olevel', 'D',  NULL, NULL, 50, 59,  1.50, TRUE, 'O Level Grade D', 5),
  ('gsb_ol_e',  'gs_caie_olevel', 'E',  NULL, NULL, 40, 49,  1.00, TRUE, 'O Level Grade E', 6),
  ('gsb_ol_u',  'gs_caie_olevel', 'U',  NULL, NULL, NULL, NULL, 0.00, FALSE, 'Ungraded', 7),
  -- AS Level a-e (lowercase, PUM a = 80-100)
  ('gsb_as_a', 'gs_caie_as', 'a', NULL, NULL, 80, 100, 4.00, TRUE, 'AS Level Grade a', 1),
  ('gsb_as_b', 'gs_caie_as', 'b', NULL, NULL, 70, 79,  3.00, TRUE, 'AS Level Grade b', 2),
  ('gsb_as_c', 'gs_caie_as', 'c', NULL, NULL, 60, 69,  2.00, TRUE, 'AS Level Grade c', 3),
  ('gsb_as_d', 'gs_caie_as', 'd', NULL, NULL, 50, 59,  1.50, TRUE, 'AS Level Grade d', 4),
  ('gsb_as_e', 'gs_caie_as', 'e', NULL, NULL, 40, 49,  1.00, TRUE, 'AS Level Grade e', 5),
  ('gsb_as_u', 'gs_caie_as', 'U', NULL, NULL, NULL, NULL, 0.00, FALSE, 'Ungraded', 6),
  -- A Level A*-E
  ('gsb_al_as', 'gs_caie_alevel', 'A*', NULL, NULL, 90, 100, 4.00, TRUE, 'A Level Grade A*', 1),
  ('gsb_al_a',  'gs_caie_alevel', 'A',  NULL, NULL, 80, 89,  4.00, TRUE, 'A Level Grade A', 2),
  ('gsb_al_b',  'gs_caie_alevel', 'B',  NULL, NULL, 70, 79,  3.00, TRUE, 'A Level Grade B', 3),
  ('gsb_al_c',  'gs_caie_alevel', 'C',  NULL, NULL, 60, 69,  2.00, TRUE, 'A Level Grade C', 4),
  ('gsb_al_d',  'gs_caie_alevel', 'D',  NULL, NULL, 50, 59,  1.50, TRUE, 'A Level Grade D', 5),
  ('gsb_al_e',  'gs_caie_alevel', 'E',  NULL, NULL, 40, 49,  1.00, TRUE, 'A Level Grade E', 6),
  ('gsb_al_u',  'gs_caie_alevel', 'U',  NULL, NULL, NULL, NULL, 0.00, FALSE, 'Ungraded', 7)
ON CONFLICT (scheme_id, grade_label) DO NOTHING;

-- Populate baseline configurable Syllabus Options from seeded subjects without overriding custom additions
INSERT INTO syllabus_options (id, subject_id, qualification_type, option_code, title, assessment_route, grading_scheme_id, max_grade_cap, pum_eligible)
SELECT
  'opt_' || SUBSTRING(MD5(s.id || '_DEFAULT'), 1, 16),
  s.id,
  CASE
    WHEN s.key_stage = 'KS1_KS2' THEN 'PRIMARY'
    WHEN s.key_stage = 'KS3' THEN 'LOWER_SECONDARY'
    WHEN s.key_stage = 'KS4' AND s.grading_scale = 'A*_TO_E' THEN 'O_LEVEL'
    WHEN s.key_stage = 'KS4' THEN 'IGCSE'
    ELSE 'A_LEVEL'
  END,
  CASE
    WHEN s.key_stage IN ('KS1_KS2', 'KS3') THEN 'CP'
    WHEN s.key_stage = 'KS4' AND s.grading_scale = 'A*_TO_E' THEN 'STD'
    WHEN s.key_stage = 'KS4' THEN 'EXTENDED'
    ELSE 'AY'
  END,
  s.name || CASE
    WHEN s.key_stage = 'KS1_KS2' THEN ' (Primary Progression/Checkpoint)'
    WHEN s.key_stage = 'KS3' THEN ' (Lower Secondary Checkpoint)'
    WHEN s.key_stage = 'KS4' AND s.grading_scale = 'A*_TO_E' THEN ' (O Level A*-E)'
    WHEN s.key_stage = 'KS4' THEN ' (IGCSE Extended A*-G)'
    ELSE ' (Full A Level Route)'
  END,
  CASE
    WHEN s.key_stage IN ('KS1_KS2', 'KS3') THEN 'CHECKPOINT'
    WHEN s.key_stage = 'KS4' AND s.grading_scale = 'A*_TO_E' THEN 'LINEAR'
    WHEN s.key_stage = 'KS4' THEN 'EXTENDED'
    ELSE 'STAGED'
  END,
  CASE
    WHEN s.key_stage IN ('KS1_KS2', 'KS3') THEN 'gs_caie_checkpoint'
    WHEN s.key_stage = 'KS4' AND s.grading_scale = 'A*_TO_E' THEN 'gs_caie_olevel'
    WHEN s.key_stage = 'KS4' THEN 'gs_caie_igcse_ag'
    ELSE 'gs_caie_alevel'
  END,
  NULL,
  CASE WHEN s.key_stage IN ('KS1_KS2', 'KS3') THEN FALSE ELSE TRUE END
FROM subjects s
WHERE s.exam_board = 'CAIE'
ON CONFLICT (subject_id, option_code, qualification_type) DO NOTHING;

-- Also add standalone AS Level options (a-e scale) for KS5 subjects so academies running AS cohorts can select it directly
INSERT INTO syllabus_options (id, subject_id, qualification_type, option_code, title, assessment_route, grading_scheme_id, max_grade_cap, pum_eligible)
SELECT
  'opt_' || SUBSTRING(MD5(s.id || '_AS_ONLY'), 1, 16),
  s.id,
  'AS_LEVEL',
  'SX',
  s.name || ' (AS Level a-e)',
  'STAGED',
  'gs_caie_as',
  NULL,
  TRUE
FROM subjects s
WHERE s.exam_board = 'CAIE' AND s.key_stage = 'KS5'
ON CONFLICT (subject_id, option_code, qualification_type) DO NOTHING;

-- Performance indexes for Cambridge assessment queries
CREATE INDEX IF NOT EXISTS idx_syllabus_options_subject ON syllabus_options(subject_id, is_active);
CREATE INDEX IF NOT EXISTS idx_assessment_components_option ON assessment_components(syllabus_option_id);
CREATE INDEX IF NOT EXISTS idx_grade_thresholds_lookup ON grade_thresholds(examination_series_id, syllabus_option_id, scope_key);
CREATE INDEX IF NOT EXISTS idx_student_exam_entries_student ON student_exam_entries(student_id, examination_series_id);
CREATE INDEX IF NOT EXISTS idx_student_comp_results_entry ON student_component_results(student_exam_entry_id);
CREATE INDEX IF NOT EXISTS idx_student_qual_results_status ON student_qualification_results(status);
