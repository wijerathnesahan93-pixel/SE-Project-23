-- ==============================================================================
-- LPF IntelliLearn - Master Database Schema
-- Database Name: LMS_SE_PROJECT (lms_se_project)
-- Generated for PostgreSQL 16+
-- Total Tables: 47 Normalized Tables
-- Strictly Aligned with User Stories (US-001 to US-108) + Cambridge Grading Engine
-- ==============================================================================

-- ------------------------------------------------------------------------------
-- 1. Identity, Authentication & Security
-- ------------------------------------------------------------------------------

-- Users (US-001, US-002, US-004, US-008, US-009, US-010, US-011)
CREATE TABLE IF NOT EXISTS users (
    id VARCHAR(36) PRIMARY KEY,
    email VARCHAR(255) NOT NULL UNIQUE,
    password_hash VARCHAR(255) NOT NULL,
    first_name VARCHAR(100) NOT NULL,
    last_name VARCHAR(100) NOT NULL,
    role VARCHAR(20) NOT NULL CHECK (role IN ('ADMIN', 'TEACHER', 'STUDENT', 'PARENT')),
    is_active BOOLEAN NOT NULL DEFAULT TRUE,
    specialization_subject_id VARCHAR(36),
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

-- User Sessions (US-002, US-004: Token revocation & session tracking on logout)
CREATE TABLE IF NOT EXISTS user_sessions (
    id VARCHAR(64) PRIMARY KEY,
    user_id VARCHAR(36) NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    token_hash VARCHAR(255) NOT NULL,
    ip_address VARCHAR(45),
    user_agent TEXT,
    is_revoked BOOLEAN NOT NULL DEFAULT FALSE,
    expires_at TIMESTAMP WITH TIME ZONE NOT NULL,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

-- Password Reset Tokens (US-003: Forgotten password 6-digit OTP recovery)
CREATE TABLE IF NOT EXISTS password_reset_tokens (
    id VARCHAR(36) PRIMARY KEY,
    user_id VARCHAR(36) NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    token_hash VARCHAR(255) NOT NULL,
    expires_at TIMESTAMP WITH TIME ZONE NOT NULL,
    used_at TIMESTAMP WITH TIME ZONE,
    attempt_count INTEGER NOT NULL DEFAULT 0,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

-- Security Audit Logs (US-095: Audit logs of security and administrative activities)
CREATE TABLE IF NOT EXISTS audit_logs (
    id VARCHAR(36) PRIMARY KEY,
    user_id VARCHAR(36) REFERENCES users(id) ON DELETE SET NULL,
    action VARCHAR(100) NOT NULL,
    entity VARCHAR(100) NOT NULL,
    entity_id VARCHAR(64),
    ip_address VARCHAR(45),
    details JSONB,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

-- ------------------------------------------------------------------------------
-- 2. Institute & Parent-Student Relationships
-- ------------------------------------------------------------------------------

-- Parent-Student Links (US-012, US-013, US-079, US-085)
CREATE TABLE IF NOT EXISTS parent_student_links (
    id VARCHAR(36) PRIMARY KEY,
    parent_id VARCHAR(36) NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    student_id VARCHAR(36) NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT uq_parent_student UNIQUE (parent_id, student_id),
    CONSTRAINT chk_parent_not_self CHECK (parent_id <> student_id)
);

-- Institute Settings & Branding (US-021, US-087)
CREATE TABLE IF NOT EXISTS institute_settings (
    id VARCHAR(36) PRIMARY KEY,
    name VARCHAR(255) NOT NULL,
    logo_url TEXT,
    address TEXT,
    telephone VARCHAR(50),
    email VARCHAR(255),
    hotline VARCHAR(50) DEFAULT '+94 77 123 4567',
    registration_number VARCHAR(100) DEFAULT 'W/GA/2021/489',
    signatory_name VARCHAR(150) DEFAULT 'Dr. K. Liyanage',
    signatory_title VARCHAR(150) DEFAULT 'Director of Academic Affairs & Examinations',
    website VARCHAR(255) DEFAULT 'https://lpf.lk',
    motto TEXT DEFAULT 'Inspiring Academic Excellence, Fostering Global Competence',
    active_academic_year_id VARCHAR(36),
    primary_color VARCHAR(30) DEFAULT '#7655C9',
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

-- ------------------------------------------------------------------------------
-- 3. Academic Structure & Enrollments
-- ------------------------------------------------------------------------------

-- Academic Years (US-019, US-060, US-086)
CREATE TABLE IF NOT EXISTS academic_years (
    id VARCHAR(36) PRIMARY KEY,
    year_name VARCHAR(50) NOT NULL UNIQUE,
    start_date DATE,
    end_date DATE,
    is_active BOOLEAN NOT NULL DEFAULT FALSE,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT chk_academic_years_dates CHECK (end_date IS NULL OR start_date IS NULL OR end_date >= start_date)
);

-- Academic Terms (US-020, US-060, US-086)
CREATE TABLE IF NOT EXISTS academic_terms (
    id VARCHAR(36) PRIMARY KEY,
    academic_year_id VARCHAR(36) NOT NULL REFERENCES academic_years(id) ON DELETE CASCADE,
    academic_group_id VARCHAR(36),
    name VARCHAR(100) NOT NULL,
    start_date DATE NOT NULL,
    end_date DATE NOT NULL,
    status VARCHAR(50) DEFAULT 'in-progress',
    cycle_code VARCHAR(50),
    date_note VARCHAR(255),
    is_current_session BOOLEAN DEFAULT FALSE,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT uq_year_group_term UNIQUE (academic_year_id, academic_group_id, name),
    CONSTRAINT uq_academic_terms_year_id UNIQUE (academic_year_id, id),
    CONSTRAINT chk_academic_terms_dates CHECK (end_date >= start_date)
);

-- Academic Weeks (US-020: Weekly Topic Management)
CREATE TABLE IF NOT EXISTS academic_weeks (
    id VARCHAR(36) PRIMARY KEY,
    academic_term_id VARCHAR(36) NOT NULL REFERENCES academic_terms(id) ON DELETE CASCADE,
    week_number INT NOT NULL,
    title VARCHAR(100) NOT NULL,
    start_date DATE NOT NULL,
    end_date DATE NOT NULL,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT uq_term_week UNIQUE (academic_term_id, week_number),
    CONSTRAINT chk_academic_weeks_dates CHECK (end_date >= start_date)
);

-- Academic Categories (Official Cambridge Education Stages & Programmes)
CREATE TABLE IF NOT EXISTS academic_categories (
    id VARCHAR(36) PRIMARY KEY,
    name VARCHAR(150) NOT NULL UNIQUE,
    cambridge_stage VARCHAR(50) NOT NULL CHECK (cambridge_stage IN ('EARLY_YEARS', 'PRIMARY', 'LOWER_SECONDARY', 'UPPER_SECONDARY', 'ADVANCED')),
    qualification VARCHAR(100) NOT NULL,
    age_range VARCHAR(50),
    description TEXT,
    sort_order INT NOT NULL DEFAULT 1,
    is_active BOOLEAN NOT NULL DEFAULT TRUE,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

-- Academic Levels (Custom academy level names, e.g. "Grade 10", "A/L Section", linked to Cambridge Category)
CREATE TABLE IF NOT EXISTS academic_levels (
    id VARCHAR(36) PRIMARY KEY,
    category_id VARCHAR(36) REFERENCES academic_categories(id) ON DELETE SET NULL,
    custom_name VARCHAR(100) NOT NULL UNIQUE,
    display_name VARCHAR(150),
    qualification_track VARCHAR(50),
    description TEXT,
    is_active BOOLEAN NOT NULL DEFAULT TRUE,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

-- Academic Groups (Custom academy group/cohort names, e.g. "Year 10-A", "Bio-1")
CREATE TABLE IF NOT EXISTS academic_groups (
    id VARCHAR(36) PRIMARY KEY,
    academic_year_id VARCHAR(36) NOT NULL REFERENCES academic_years(id) ON DELETE RESTRICT,
    academic_level_id VARCHAR(36) NOT NULL REFERENCES academic_levels(id) ON DELETE RESTRICT,
    custom_name VARCHAR(100) NOT NULL,
    class_code VARCHAR(50),
    stream VARCHAR(100),
    badge_color VARCHAR(30),
    cambridge_stage VARCHAR(50),
    year_group VARCHAR(100),
    default_category_id VARCHAR(36) REFERENCES academic_categories(id) ON DELETE SET NULL,
    description TEXT,
    is_active BOOLEAN NOT NULL DEFAULT TRUE,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT uq_year_level_group UNIQUE (academic_year_id, academic_level_id, custom_name)
);

-- Student Group Assignments (US-015, US-023: Preserves class transfer & promotion history)
CREATE TABLE IF NOT EXISTS student_group_assignments (
    id VARCHAR(36) PRIMARY KEY,
    student_id VARCHAR(36) NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    academic_group_id VARCHAR(36) NOT NULL REFERENCES academic_groups(id) ON DELETE CASCADE,
    academic_year_id VARCHAR(36) NOT NULL REFERENCES academic_years(id) ON DELETE CASCADE,
    is_active BOOLEAN NOT NULL DEFAULT TRUE,
    status VARCHAR(20) NOT NULL DEFAULT 'ACTIVE' CHECK (status IN ('ACTIVE', 'TRANSFERRED', 'PROMOTED', 'COMPLETED')),
    enrolled_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    left_at TIMESTAMP WITH TIME ZONE,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

-- Subjects (US-016: Reusable Cambridge Syllabus & Academy Subjects)
CREATE TABLE IF NOT EXISTS subjects (
    id VARCHAR(36) PRIMARY KEY,
    name VARCHAR(100) NOT NULL,
    code VARCHAR(50) NOT NULL UNIQUE,
    description TEXT,
    exam_board VARCHAR(50) DEFAULT 'CAIE',
    key_stage VARCHAR(50),
    pathway VARCHAR(100),
    assessment_model VARCHAR(50) DEFAULT 'LINEAR',
    grading_scale VARCHAR(50) DEFAULT 'A*_TO_G',
    credit_hours INT DEFAULT 4,
    cover_image_url TEXT,
    is_active BOOLEAN NOT NULL DEFAULT TRUE,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

-- Student Subject Enrollments (US-017, US-024, US-080: Supports withdrawal with historical record preservation)
CREATE TABLE IF NOT EXISTS subject_enrollments (
    id VARCHAR(36) PRIMARY KEY,
    student_id VARCHAR(36) NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    subject_id VARCHAR(36) NOT NULL REFERENCES subjects(id) ON DELETE CASCADE,
    academic_year_id VARCHAR(36) NOT NULL REFERENCES academic_years(id) ON DELETE CASCADE,
    class_enrollment_id VARCHAR(36) REFERENCES student_group_assignments(id) ON DELETE SET NULL,
    academic_group_id VARCHAR(36) REFERENCES academic_groups(id) ON DELETE SET NULL,
    status VARCHAR(20) NOT NULL DEFAULT 'ACTIVE' CHECK (status IN ('ACTIVE', 'WITHDRAWN')),
    withdrawn_at TIMESTAMP WITH TIME ZONE,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT uq_student_subject_year UNIQUE (student_id, subject_id, academic_year_id)
);

-- Class Subjects (Separates Class Curriculum Offering from Teacher Staffing)
CREATE TABLE IF NOT EXISTS class_subjects (
    id VARCHAR(36) PRIMARY KEY,
    academic_group_id VARCHAR(36) NOT NULL REFERENCES academic_groups(id) ON DELETE RESTRICT,
    subject_id VARCHAR(36) NOT NULL REFERENCES subjects(id) ON DELETE RESTRICT,
    is_elective BOOLEAN NOT NULL DEFAULT FALSE,
    is_active BOOLEAN NOT NULL DEFAULT TRUE,
    coursework_weight NUMERIC(5, 2) NOT NULL DEFAULT 40.00,
    exam_weight NUMERIC(5, 2) NOT NULL DEFAULT 60.00,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT uq_class_subject UNIQUE (academic_group_id, subject_id),
    CONSTRAINT chk_class_subjects_weights_sum CHECK (coursework_weight >= 0 AND exam_weight >= 0 AND (coursework_weight + exam_weight) = 100)
);

-- Teacher Assignments (US-018, US-027: Multi-teacher & term-aware support per subject & group)
CREATE TABLE IF NOT EXISTS teacher_assignments (
    id VARCHAR(36) PRIMARY KEY,
    teacher_id VARCHAR(36) REFERENCES users(id) ON DELETE CASCADE,
    subject_id VARCHAR(36) NOT NULL REFERENCES subjects(id) ON DELETE CASCADE,
    academic_group_id VARCHAR(36) NOT NULL REFERENCES academic_groups(id) ON DELETE CASCADE,
    academic_year_id VARCHAR(36) NOT NULL REFERENCES academic_years(id) ON DELETE CASCADE,
    class_subject_id VARCHAR(36) REFERENCES class_subjects(id) ON DELETE SET NULL,
    academic_term_id VARCHAR(36) REFERENCES academic_terms(id) ON DELETE SET NULL,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT uq_class_subject_teacher_year UNIQUE (academic_group_id, subject_id, academic_year_id, teacher_id)
);

-- ------------------------------------------------------------------------------
-- 4. Learning Materials Library (Subject -> Topic -> Subtopic -> Files)
-- ------------------------------------------------------------------------------

-- Topics (US-025, US-028, US-030: Auto-created by text input)
CREATE TABLE IF NOT EXISTS topics (
    id VARCHAR(36) PRIMARY KEY,
    subject_id VARCHAR(36) NOT NULL REFERENCES subjects(id) ON DELETE CASCADE,
    name VARCHAR(200) NOT NULL,
    academic_week_id VARCHAR(36) REFERENCES academic_weeks(id) ON DELETE SET NULL,
    week_number INT,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT uq_subject_topic UNIQUE (subject_id, name)
);

-- Subtopics (US-025, US-028, US-030: Auto-created by text input)
CREATE TABLE IF NOT EXISTS subtopics (
    id VARCHAR(36) PRIMARY KEY,
    topic_id VARCHAR(36) NOT NULL REFERENCES topics(id) ON DELETE CASCADE,
    name VARCHAR(200) NOT NULL,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT uq_topic_subtopic UNIQUE (topic_id, name)
);

-- Learning Materials Containers (US-028, US-031)
CREATE TABLE IF NOT EXISTS learning_materials (
    id VARCHAR(36) PRIMARY KEY,
    subtopic_id VARCHAR(36) NOT NULL REFERENCES subtopics(id) ON DELETE CASCADE,
    title VARCHAR(255) NOT NULL,
    description TEXT,
    created_by VARCHAR(36) NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    academic_group_id VARCHAR(36) REFERENCES academic_groups(id) ON DELETE CASCADE,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

-- Learning Material Files (US-029: Max 50MB/file, up to 20 files per batch, US-032, US-033)
CREATE TABLE IF NOT EXISTS learning_material_files (
    id VARCHAR(36) PRIMARY KEY,
    material_id VARCHAR(36) NOT NULL REFERENCES learning_materials(id) ON DELETE CASCADE,
    file_name VARCHAR(255) NOT NULL,
    file_url TEXT NOT NULL,
    file_size_bytes BIGINT NOT NULL CHECK (file_size_bytes <= 52428800), -- 50MB Limit
    mime_type VARCHAR(100) NOT NULL,
    storage_key VARCHAR(255),
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

-- ------------------------------------------------------------------------------
-- 5. Assignments, Questions, Submissions & Marking (One Unified Module)
-- ------------------------------------------------------------------------------

-- Assignments (US-034: One module for MCQ & Essay, US-035, US-036, US-045)
CREATE TABLE IF NOT EXISTS assignments (
    id VARCHAR(36) PRIMARY KEY,
    subject_id VARCHAR(36) NOT NULL REFERENCES subjects(id) ON DELETE CASCADE,
    academic_group_id VARCHAR(36) NOT NULL REFERENCES academic_groups(id) ON DELETE CASCADE,
    academic_term_id VARCHAR(36) NOT NULL REFERENCES academic_terms(id) ON DELETE RESTRICT,
    topic_id VARCHAR(36) NOT NULL REFERENCES topics(id) ON DELETE CASCADE,
    title VARCHAR(255) NOT NULL,
    instructions TEXT NOT NULL,
    assignment_type VARCHAR(20) NOT NULL CHECK (assignment_type IN ('MCQ', 'ESSAY')),
    deadline TIMESTAMP WITH TIME ZONE NOT NULL,
    max_mark NUMERIC(5, 2) NOT NULL DEFAULT 100.00 CHECK (max_mark > 0),
    is_published BOOLEAN NOT NULL DEFAULT FALSE,
    published_at TIMESTAMP WITH TIME ZONE,
    question_paper_name VARCHAR(255),
    question_paper_url TEXT,
    question_paper_size BIGINT,
    created_by VARCHAR(36) REFERENCES users(id) ON DELETE SET NULL,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

-- MCQ Questions (US-037, US-038: 4 Options, 1 Answer, Topic tag, lives inside assignment)
CREATE TABLE IF NOT EXISTS mcq_questions (
    id VARCHAR(36) PRIMARY KEY,
    assignment_id VARCHAR(36) NOT NULL REFERENCES assignments(id) ON DELETE CASCADE,
    topic_id VARCHAR(36) NOT NULL REFERENCES topics(id) ON DELETE CASCADE,
    question_text TEXT NOT NULL,
    option_a TEXT NOT NULL,
    option_b TEXT NOT NULL,
    option_c TEXT NOT NULL,
    option_d TEXT NOT NULL,
    correct_option CHAR(1) NOT NULL CHECK (correct_option IN ('A', 'B', 'C', 'D')),
    sort_order INT NOT NULL DEFAULT 1,
    solution_rationale TEXT,
    title VARCHAR(255),
    allocated_marks NUMERIC(5, 2) DEFAULT 1.00 CHECK (allocated_marks IS NULL OR allocated_marks > 0),
    image_url TEXT,
    explanation TEXT,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

-- Submissions Root (US-040, US-046, US-047, US-051)
CREATE TABLE IF NOT EXISTS submissions (
    id VARCHAR(36) PRIMARY KEY,
    assignment_id VARCHAR(36) NOT NULL REFERENCES assignments(id) ON DELETE CASCADE,
    student_id VARCHAR(36) NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
    status VARCHAR(20) NOT NULL CHECK (status IN ('IN_PROGRESS', 'SUBMITTED', 'GRADED')),
    current_attempt_number INT NOT NULL DEFAULT 1,
    final_score NUMERIC(5, 2),
    final_percentage NUMERIC(5, 2),
    final_feedback TEXT,
    graded_by VARCHAR(36) REFERENCES users(id) ON DELETE SET NULL,
    graded_at TIMESTAMP WITH TIME ZONE,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT uq_assignment_student UNIQUE (assignment_id, student_id),
    CONSTRAINT chk_submissions_scores_bounds CHECK (
        (final_score IS NULL OR final_score >= 0)
        AND (final_percentage IS NULL OR (final_percentage >= 0 AND final_percentage <= 100))
    )
);

-- Submission Versions / Attempts (US-046, US-050: Attempt history & resubmissions)
CREATE TABLE IF NOT EXISTS submission_versions (
    id VARCHAR(36) PRIMARY KEY,
    submission_id VARCHAR(36) NOT NULL REFERENCES submissions(id) ON DELETE CASCADE,
    attempt_number INT NOT NULL,
    submitted_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    awarded_mark NUMERIC(5, 2),
    percentage NUMERIC(5, 2),
    teacher_feedback TEXT,
    graded_by VARCHAR(36) REFERENCES users(id) ON DELETE SET NULL,
    graded_at TIMESTAMP WITH TIME ZONE,
    note_text TEXT,
    CONSTRAINT uq_submission_attempt UNIQUE (submission_id, attempt_number),
    CONSTRAINT chk_submission_versions_bounds CHECK (
        (awarded_mark IS NULL OR awarded_mark >= 0)
        AND (percentage IS NULL OR (percentage >= 0 AND percentage <= 100))
    )
);

-- Submission Uploaded Files (US-046, US-048: Multi-file support for Essay submissions)
CREATE TABLE IF NOT EXISTS submission_files (
    id VARCHAR(36) PRIMARY KEY,
    submission_version_id VARCHAR(36) NOT NULL REFERENCES submission_versions(id) ON DELETE CASCADE,
    file_name VARCHAR(255) NOT NULL,
    file_url TEXT NOT NULL,
    file_size_bytes BIGINT NOT NULL,
    mime_type VARCHAR(100) NOT NULL,
    storage_key VARCHAR(255),
    uploaded_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

-- MCQ Submission Answers (US-040, US-041: Auto-marking evaluation)
CREATE TABLE IF NOT EXISTS mcq_submission_answers (
    id VARCHAR(36) PRIMARY KEY,
    submission_id VARCHAR(36) NOT NULL REFERENCES submissions(id) ON DELETE CASCADE,
    question_id VARCHAR(36) NOT NULL REFERENCES mcq_questions(id) ON DELETE CASCADE,
    selected_option CHAR(1) NOT NULL CHECK (selected_option IN ('A', 'B', 'C', 'D')),
    is_correct BOOLEAN NOT NULL,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT uq_submission_question UNIQUE (submission_id, question_id)
);

-- ------------------------------------------------------------------------------
-- 6. Physical Examinations & Term Academic Reports
-- ------------------------------------------------------------------------------

-- Internal Examinations Master (Supports multiple exams per term: Monthly, Mid-Term, End-Term, etc.)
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
    CONSTRAINT uq_term_group_exam_title UNIQUE (academic_term_id, academic_group_id, title),
    CONSTRAINT fk_examinations_year_term FOREIGN KEY (academic_year_id, academic_term_id) REFERENCES academic_terms(academic_year_id, id)
);

-- Physical Term Examination Marks (US-060, US-061: External pen-and-paper exam marks)
CREATE TABLE IF NOT EXISTS physical_exam_marks (
    id VARCHAR(36) PRIMARY KEY,
    academic_year_id VARCHAR(36) NOT NULL REFERENCES academic_years(id) ON DELETE CASCADE,
    academic_term_id VARCHAR(36) NOT NULL REFERENCES academic_terms(id) ON DELETE RESTRICT,
    academic_group_id VARCHAR(36) NOT NULL REFERENCES academic_groups(id) ON DELETE CASCADE,
    examination_id VARCHAR(36) REFERENCES examinations(id) ON DELETE RESTRICT,
    subject_id VARCHAR(36) NOT NULL REFERENCES subjects(id) ON DELETE CASCADE,
    student_id VARCHAR(36) NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
    awarded_mark NUMERIC(5, 2) NOT NULL,
    max_mark NUMERIC(5, 2) NOT NULL DEFAULT 100.00 CHECK (max_mark > 0),
    grading_scheme_id VARCHAR(36),
    awarded_grade_snapshot VARCHAR(16),
    is_locked BOOLEAN NOT NULL DEFAULT FALSE,
    recorded_by VARCHAR(36) REFERENCES users(id) ON DELETE SET NULL,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT chk_physical_marks_bounds CHECK (max_mark > 0 AND awarded_mark >= 0 AND awarded_mark <= max_mark)
);

-- Student Promotions Audit Log (Year-end batch student promotion history)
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

-- Term Academic Reports (US-086, US-087, US-088, US-089, US-090)
CREATE TABLE IF NOT EXISTS term_reports (
    id VARCHAR(36) PRIMARY KEY,
    academic_year_id VARCHAR(36) NOT NULL REFERENCES academic_years(id) ON DELETE CASCADE,
    academic_term_id VARCHAR(36) NOT NULL REFERENCES academic_terms(id) ON DELETE RESTRICT,
    academic_group_id VARCHAR(36) REFERENCES academic_groups(id) ON DELETE SET NULL,
    student_id VARCHAR(36) NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
    status VARCHAR(20) NOT NULL DEFAULT 'GENERATED' CHECK (status IN ('GENERATED', 'RELEASED')),
    pdf_file_url TEXT,
    report_data_json JSONB NOT NULL,
    generated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    released_at TIMESTAMP WITH TIME ZONE,
    CONSTRAINT uq_student_term_report UNIQUE (student_id, academic_term_id),
    CONSTRAINT fk_term_reports_year_term FOREIGN KEY (academic_year_id, academic_term_id) REFERENCES academic_terms(academic_year_id, id)
);

-- ------------------------------------------------------------------------------
-- 7. Attendance & Digital QR Code Tracking (US-075: replaces legacy RFID)
-- ------------------------------------------------------------------------------

-- Attendance Student Mappings (US-075: Maps Student Digital ID QR token to LPF Student ID)
CREATE TABLE IF NOT EXISTS attendance_student_mappings (
    id VARCHAR(36) PRIMARY KEY,
    student_id VARCHAR(36) NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    provider VARCHAR(100) NOT NULL DEFAULT 'DIGITAL_QR',
    external_student_id VARCHAR(100),
    rfid_card_uid VARCHAR(100) NOT NULL UNIQUE,
    is_active BOOLEAN NOT NULL DEFAULT TRUE,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

-- Attendance Records (US-075, US-076, US-077, US-078)
CREATE TABLE IF NOT EXISTS attendance_records (
    id VARCHAR(64) PRIMARY KEY,
    student_id VARCHAR(36) NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    academic_year_id VARCHAR(36) REFERENCES academic_years(id) ON DELETE SET NULL,
    academic_group_id VARCHAR(36) REFERENCES academic_groups(id) ON DELETE SET NULL,
    date DATE NOT NULL,
    status VARCHAR(10) NOT NULL CHECK (status IN ('PRESENT', 'ABSENT', 'EXCUSED', 'LATE')),
    source VARCHAR(50) NOT NULL DEFAULT 'DIGITAL_QR',
    remarks TEXT,
    external_event_id VARCHAR(100) UNIQUE, -- Idempotency key preventing duplicate scan/import inserts
    raw_payload JSONB,
    recorded_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT uq_student_date UNIQUE (student_id, date)
);

-- Attendance Integration Logs (US-075: Attendance event audit & failure logging)
CREATE TABLE IF NOT EXISTS attendance_integration_logs (
    id VARCHAR(36) PRIMARY KEY,
    provider VARCHAR(100) NOT NULL,
    event_type VARCHAR(100),
    status VARCHAR(20) NOT NULL CHECK (status IN ('SUCCESS', 'FAILED', 'DUPLICATE')),
    error_message TEXT,
    payload JSONB,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

-- ------------------------------------------------------------------------------
-- 8. Student AI Learning Assistant (Scoped Strictly to Student)
-- ------------------------------------------------------------------------------

-- AI Chat Conversations / Threads (US-068: Preserves conversation history per thread)
CREATE TABLE IF NOT EXISTS ai_chat_conversations (
    id VARCHAR(36) PRIMARY KEY,
    student_id VARCHAR(36) NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    subject_id VARCHAR(36) REFERENCES subjects(id) ON DELETE SET NULL,
    title VARCHAR(255) NOT NULL DEFAULT 'New Study Session',
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

-- AI Chat Messages (US-062, US-063, US-066, US-068, US-069)
CREATE TABLE IF NOT EXISTS ai_chat_messages (
    id VARCHAR(36) PRIMARY KEY,
    conversation_id VARCHAR(36) NOT NULL REFERENCES ai_chat_conversations(id) ON DELETE CASCADE,
    sender VARCHAR(20) NOT NULL CHECK (sender IN ('student', 'assistant')),
    content TEXT NOT NULL,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

-- ------------------------------------------------------------------------------
-- 9. Notifications (Bell & Dropdown Popover)
-- ------------------------------------------------------------------------------

-- Notifications Master (US-091, US-092, US-093, US-094)
CREATE TABLE IF NOT EXISTS notifications (
    id VARCHAR(36) PRIMARY KEY,
    title VARCHAR(255) NOT NULL,
    message TEXT NOT NULL,
    type VARCHAR(30) NOT NULL CHECK (type IN ('ASSIGNMENT', 'RESULT', 'ATTENDANCE', 'REPORT', 'ANNOUNCEMENT')),
    link_url TEXT,
    created_by VARCHAR(36) REFERENCES users(id) ON DELETE SET NULL,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

-- Notification Recipients (Per-user delivery & read status tracking)
CREATE TABLE IF NOT EXISTS notification_recipients (
    id VARCHAR(36) PRIMARY KEY,
    notification_id VARCHAR(36) NOT NULL REFERENCES notifications(id) ON DELETE CASCADE,
    user_id VARCHAR(36) NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    is_read BOOLEAN NOT NULL DEFAULT FALSE,
    read_at TIMESTAMP WITH TIME ZONE,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT uq_notification_user UNIQUE (notification_id, user_id)
);

-- ------------------------------------------------------------------------------
-- 10. Performance Indexes for Speed & Scalability
-- ------------------------------------------------------------------------------

CREATE INDEX IF NOT EXISTS idx_users_role_active ON users(role, is_active);
CREATE INDEX IF NOT EXISTS idx_parent_student_student ON parent_student_links(student_id);
CREATE INDEX IF NOT EXISTS idx_assignments_subject_group ON assignments(subject_id, academic_group_id);
CREATE INDEX IF NOT EXISTS idx_mcq_questions_assignment ON mcq_questions(assignment_id);
CREATE INDEX IF NOT EXISTS idx_attendance_status_date ON attendance_records(status, date);
CREATE INDEX IF NOT EXISTS idx_academic_groups_stage ON academic_groups(cambridge_stage);
CREATE INDEX IF NOT EXISTS idx_academic_groups_created ON academic_groups(created_at DESC);
CREATE INDEX IF NOT EXISTS idx_teacher_assignments_teacher ON teacher_assignments(teacher_id);
CREATE INDEX IF NOT EXISTS idx_subjects_key_stage ON subjects(key_stage);
CREATE INDEX IF NOT EXISTS idx_ai_messages_conv_created ON ai_chat_messages(conversation_id, created_at);
CREATE INDEX IF NOT EXISTS idx_ai_conversations_student_updated ON ai_chat_conversations(student_id, updated_at DESC);
CREATE INDEX IF NOT EXISTS idx_notif_recipients_user ON notification_recipients(user_id, is_read);
CREATE INDEX IF NOT EXISTS idx_notifications_created_at ON notifications(created_at DESC);
CREATE INDEX IF NOT EXISTS idx_user_sessions_token_hash ON user_sessions(token_hash);
CREATE INDEX IF NOT EXISTS idx_user_sessions_user_id ON user_sessions(user_id);
CREATE UNIQUE INDEX IF NOT EXISTS uq_single_active_academic_year ON academic_years((TRUE)) WHERE is_active = TRUE;
CREATE UNIQUE INDEX IF NOT EXISTS uq_users_lower_email ON users(LOWER(email));
CREATE INDEX IF NOT EXISTS idx_users_created_at ON users(created_at DESC);
CREATE INDEX IF NOT EXISTS idx_academic_levels_category ON academic_levels(category_id);
CREATE INDEX IF NOT EXISTS idx_student_group_assignments_group_active ON student_group_assignments(academic_group_id, is_active);
CREATE INDEX IF NOT EXISTS idx_student_group_assignments_student ON student_group_assignments(student_id);
CREATE INDEX IF NOT EXISTS idx_subject_enrollments_subject_status ON subject_enrollments(subject_id, status);
CREATE INDEX IF NOT EXISTS idx_subject_enrollments_student_status ON subject_enrollments(student_id, status);
CREATE INDEX IF NOT EXISTS idx_teacher_assignments_subject ON teacher_assignments(subject_id);
CREATE INDEX IF NOT EXISTS idx_learning_materials_subtopic ON learning_materials(subtopic_id);
CREATE INDEX IF NOT EXISTS idx_learning_materials_created ON learning_materials(created_at DESC);
CREATE INDEX IF NOT EXISTS idx_learning_material_files_material ON learning_material_files(material_id);
CREATE INDEX IF NOT EXISTS idx_assignments_created_by ON assignments(created_by);
CREATE INDEX IF NOT EXISTS idx_assignments_topic ON assignments(topic_id);
CREATE INDEX IF NOT EXISTS idx_assignments_term ON assignments(academic_term_id);
CREATE INDEX IF NOT EXISTS idx_assignments_academic_group ON assignments(academic_group_id);
CREATE INDEX IF NOT EXISTS idx_assignments_published_group_deadline ON assignments(is_published, academic_group_id, deadline);
CREATE INDEX IF NOT EXISTS idx_mcq_questions_topic ON mcq_questions(topic_id);
CREATE INDEX IF NOT EXISTS idx_mcq_answers_question ON mcq_submission_answers(question_id);
CREATE INDEX IF NOT EXISTS idx_submissions_student_status ON submissions(student_id, status);
CREATE INDEX IF NOT EXISTS idx_submission_files_version ON submission_files(submission_version_id);
CREATE INDEX IF NOT EXISTS idx_physical_marks_student ON physical_exam_marks(student_id);
CREATE INDEX IF NOT EXISTS idx_physical_marks_subject ON physical_exam_marks(subject_id);
CREATE INDEX IF NOT EXISTS idx_physical_marks_year ON physical_exam_marks(academic_year_id);
CREATE INDEX IF NOT EXISTS idx_physical_marks_recorded_by ON physical_exam_marks(recorded_by);
CREATE INDEX IF NOT EXISTS idx_physical_marks_group_term_subject ON physical_exam_marks(academic_group_id, academic_term_id, subject_id);
CREATE INDEX IF NOT EXISTS idx_attendance_records_date ON attendance_records(date);
CREATE INDEX IF NOT EXISTS idx_attendance_records_group ON attendance_records(academic_group_id);
CREATE INDEX IF NOT EXISTS idx_attendance_records_recorded_at ON attendance_records(recorded_at DESC);
CREATE INDEX IF NOT EXISTS idx_attendance_mappings_student_active ON attendance_student_mappings(student_id, is_active);
CREATE INDEX IF NOT EXISTS idx_attendance_mappings_upper_rfid ON attendance_student_mappings(UPPER(rfid_card_uid));
CREATE INDEX IF NOT EXISTS idx_audit_logs_created_at ON audit_logs(created_at DESC);
CREATE INDEX IF NOT EXISTS idx_audit_logs_user_id ON audit_logs(user_id);
CREATE INDEX IF NOT EXISTS idx_term_reports_group ON term_reports(academic_group_id);
CREATE INDEX IF NOT EXISTS idx_term_reports_term ON term_reports(academic_term_id);
CREATE INDEX IF NOT EXISTS idx_term_reports_year ON term_reports(academic_year_id);
CREATE INDEX IF NOT EXISTS idx_student_group_active ON student_group_assignments(student_id, is_active) INCLUDE (academic_group_id);
CREATE UNIQUE INDEX IF NOT EXISTS uq_student_year_active_group ON student_group_assignments(student_id, academic_year_id) WHERE status = 'ACTIVE' AND is_active = TRUE;
CREATE UNIQUE INDEX IF NOT EXISTS uq_year_institutional_term ON academic_terms(academic_year_id, LOWER(TRIM(name))) WHERE academic_group_id IS NULL;
CREATE INDEX IF NOT EXISTS idx_academic_groups_year ON academic_groups(academic_year_id);
CREATE INDEX IF NOT EXISTS idx_academic_groups_level ON academic_groups(academic_level_id);
CREATE INDEX IF NOT EXISTS idx_academic_groups_default_category ON academic_groups(default_category_id);
CREATE INDEX IF NOT EXISTS idx_subject_enrollments_group ON subject_enrollments(academic_group_id, status);
CREATE INDEX IF NOT EXISTS idx_subject_enrollments_class_enr ON subject_enrollments(class_enrollment_id);
CREATE INDEX IF NOT EXISTS idx_class_subjects_group ON class_subjects(academic_group_id, is_active);
CREATE UNIQUE INDEX IF NOT EXISTS uq_exam_subject_student_mark ON physical_exam_marks(examination_id, subject_id, student_id) WHERE examination_id IS NOT NULL;
CREATE UNIQUE INDEX IF NOT EXISTS uq_legacy_term_subject_student_mark ON physical_exam_marks(academic_term_id, subject_id, student_id) WHERE examination_id IS NULL;
CREATE INDEX IF NOT EXISTS idx_student_promotions_years ON student_promotions(from_academic_year_id, to_academic_year_id);
CREATE INDEX IF NOT EXISTS idx_attendance_year_group_date ON attendance_records(academic_year_id, academic_group_id, date);
CREATE INDEX IF NOT EXISTS idx_teacher_assignments_teacher_covering ON teacher_assignments(teacher_id) INCLUDE (subject_id, academic_group_id);
CREATE INDEX IF NOT EXISTS idx_academic_terms_year_created ON academic_terms(academic_year_id, created_at);
CREATE INDEX IF NOT EXISTS idx_examinations_year_term ON examinations(academic_year_id, academic_term_id);
CREATE INDEX IF NOT EXISTS idx_term_reports_year_term ON term_reports(academic_year_id, academic_term_id);

-- ------------------------------------------------------------------------------
-- 11. Configurable Grading Schemes & Official Cambridge Qualification Assessment
-- ------------------------------------------------------------------------------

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

CREATE INDEX IF NOT EXISTS idx_syllabus_options_subject ON syllabus_options(subject_id, is_active);

-- ------------------------------------------------------------------------------
-- 12. Deferred & Cross-Module Foreign Key Constraints
-- Added after all tables exist so schema.sql executes cleanly on a fresh DB.
-- ------------------------------------------------------------------------------
DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM pg_constraint WHERE conname = 'fk_users_specialization_subject'
    ) THEN
        ALTER TABLE users
            ADD CONSTRAINT fk_users_specialization_subject
            FOREIGN KEY (specialization_subject_id) REFERENCES subjects(id) ON DELETE SET NULL;
    END IF;

    IF NOT EXISTS (
        SELECT 1 FROM pg_constraint WHERE conname = 'fk_physical_exam_marks_grading_scheme'
    ) THEN
        ALTER TABLE physical_exam_marks
            ADD CONSTRAINT fk_physical_exam_marks_grading_scheme
            FOREIGN KEY (grading_scheme_id) REFERENCES grading_schemes(id) ON DELETE SET NULL;
    END IF;

    IF NOT EXISTS (
        SELECT 1 FROM pg_constraint WHERE conname = 'fk_institute_settings_active_academic_year'
    ) THEN
        ALTER TABLE institute_settings
            ADD CONSTRAINT fk_institute_settings_active_academic_year
            FOREIGN KEY (active_academic_year_id) REFERENCES academic_years(id) ON DELETE SET NULL;
    END IF;

    IF NOT EXISTS (
        SELECT 1 FROM pg_constraint WHERE conname = 'fk_academic_terms_academic_group'
    ) THEN
        ALTER TABLE academic_terms
            ADD CONSTRAINT fk_academic_terms_academic_group
            FOREIGN KEY (academic_group_id) REFERENCES academic_groups(id) ON DELETE CASCADE;
    END IF;
END $$;
CREATE INDEX IF NOT EXISTS idx_student_comp_results_component ON student_component_results(component_id);
CREATE INDEX IF NOT EXISTS idx_student_exam_entries_series ON student_exam_entries(examination_series_id);
CREATE INDEX IF NOT EXISTS idx_student_exam_entries_option ON student_exam_entries(syllabus_option_id);
CREATE INDEX IF NOT EXISTS idx_student_qual_results_status ON student_qualification_results(status);
