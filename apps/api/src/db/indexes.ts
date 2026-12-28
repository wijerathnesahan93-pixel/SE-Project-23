import type pkg from 'pg';

const PERFORMANCE_INDEX_DDLS: string[] = [
  // Auth & Session lookups
  'CREATE INDEX IF NOT EXISTS idx_password_reset_tokens_user_active ON password_reset_tokens(user_id, used_at, created_at DESC);',
  'CREATE INDEX IF NOT EXISTS idx_user_sessions_token_hash ON user_sessions(token_hash);',
  'CREATE INDEX IF NOT EXISTS idx_user_sessions_user_id ON user_sessions(user_id);',
  'CREATE UNIQUE INDEX IF NOT EXISTS uq_users_lower_email ON users(LOWER(email));',
  'CREATE INDEX IF NOT EXISTS idx_users_created_at ON users(created_at DESC);',
  'CREATE INDEX IF NOT EXISTS idx_users_spec_subject ON users(specialization_subject_id);',

  // Academic structure & enrollments
  'CREATE INDEX IF NOT EXISTS idx_academic_levels_category ON academic_levels(category_id);',
  'CREATE INDEX IF NOT EXISTS idx_academic_terms_group_session ON academic_terms(academic_group_id, is_current_session, status);',
  'CREATE INDEX IF NOT EXISTS idx_student_group_assignments_group_active ON student_group_assignments(academic_group_id, is_active);',
  'CREATE INDEX IF NOT EXISTS idx_student_group_assignments_student ON student_group_assignments(student_id);',
  'CREATE INDEX IF NOT EXISTS idx_subject_enrollments_subject_status ON subject_enrollments(subject_id, status);',
  'CREATE INDEX IF NOT EXISTS idx_subject_enrollments_student_status ON subject_enrollments(student_id, status);',
  'CREATE INDEX IF NOT EXISTS idx_teacher_assignments_subject ON teacher_assignments(subject_id);',

  // Learning materials & topics
  'CREATE INDEX IF NOT EXISTS idx_learning_materials_subtopic ON learning_materials(subtopic_id);',
  'CREATE INDEX IF NOT EXISTS idx_learning_materials_group ON learning_materials(academic_group_id);',
  'CREATE INDEX IF NOT EXISTS idx_learning_materials_created ON learning_materials(created_at DESC);',
  'CREATE INDEX IF NOT EXISTS idx_learning_material_files_material ON learning_material_files(material_id);',

  // Assignments, questions, submissions
  'CREATE INDEX IF NOT EXISTS idx_assignments_created_by ON assignments(created_by);',
  'CREATE INDEX IF NOT EXISTS idx_assignments_topic ON assignments(topic_id);',
  'CREATE INDEX IF NOT EXISTS idx_assignments_term ON assignments(academic_term_id);',
  'CREATE INDEX IF NOT EXISTS idx_assignments_academic_group ON assignments(academic_group_id);',
  'CREATE INDEX IF NOT EXISTS idx_assignments_published_group_deadline ON assignments(is_published, academic_group_id, deadline);',
  'CREATE INDEX IF NOT EXISTS idx_mcq_questions_topic ON mcq_questions(topic_id);',
  'CREATE INDEX IF NOT EXISTS idx_mcq_answers_question ON mcq_submission_answers(question_id);',
  'CREATE INDEX IF NOT EXISTS idx_submissions_student_status ON submissions(student_id, status);',
  'CREATE INDEX IF NOT EXISTS idx_submission_files_version ON submission_files(submission_version_id);',

  // Physical exams, attendance, AI & audit logs
  'CREATE INDEX IF NOT EXISTS idx_physical_marks_student ON physical_exam_marks(student_id);',
  'CREATE INDEX IF NOT EXISTS idx_physical_marks_group_term_subject ON physical_exam_marks(academic_group_id, academic_term_id, subject_id);',
  'CREATE INDEX IF NOT EXISTS idx_attendance_records_date ON attendance_records(date);',
  'CREATE INDEX IF NOT EXISTS idx_attendance_records_recorded_at ON attendance_records(recorded_at DESC);',
  'CREATE INDEX IF NOT EXISTS idx_attendance_mappings_student_active ON attendance_student_mappings(student_id, is_active);',
  'CREATE INDEX IF NOT EXISTS idx_attendance_mappings_upper_rfid ON attendance_student_mappings(UPPER(rfid_card_uid));',
  'CREATE INDEX IF NOT EXISTS idx_ai_conversations_student_updated ON ai_chat_conversations(student_id, updated_at DESC);',
  'CREATE INDEX IF NOT EXISTS idx_ai_messages_conv_created ON ai_chat_messages(conversation_id, created_at);',
  'CREATE INDEX IF NOT EXISTS idx_audit_logs_created_at ON audit_logs(created_at DESC);',
  'CREATE INDEX IF NOT EXISTS idx_notifications_created_at ON notifications(created_at DESC);',
];

let indexesEnsured = false;

/**
 * Idempotently creates missing B-tree/functional indexes for hot query paths.
 */
export async function ensurePerformanceIndexes(pool: pkg.Pool): Promise<void> {
  if (indexesEnsured) return;
  indexesEnsured = true;

  for (const ddl of PERFORMANCE_INDEX_DDLS) {
    try {
      await pool.query(ddl);
    } catch (err: any) {
      // Non-fatal: skip if an optional migrated column is absent in an older schema
      console.warn('[DB Indexes]: Skipped index DDL:', err?.message || ddl);
    }
  }
}
