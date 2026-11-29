import pkg from 'pg';
import dotenv from 'dotenv';
import path from 'path';

dotenv.config({ path: path.resolve(__dirname, '../../../../.env') });
dotenv.config({ path: path.resolve(__dirname, '../../.env') });
dotenv.config();

const { Pool } = pkg;

const connectionString =
  process.env.DATABASE_URL || 'postgresql://postgres:postgres@127.0.0.1:5432/lms_se_project';
const isCloud =
  !connectionString.includes('localhost') && !connectionString.includes('127.0.0.1');

const pool = new Pool({
  connectionString,
  ssl: isCloud ? { rejectUnauthorized: false } : false,
});

async function runIntegrityRepairMigration() {
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    console.log('--- STARTING LPF INTELLILEARN SAFE SCHEMA INTEGRITY MIGRATION ---');

    // 1. Academic Categories (Official Cambridge Education Stages)
    await client.query(`
      CREATE TABLE IF NOT EXISTS academic_categories (
        id VARCHAR(36) PRIMARY KEY,
        name VARCHAR(150) NOT NULL UNIQUE,
        cambridge_stage VARCHAR(50) NOT NULL CHECK (
          cambridge_stage IN ('EARLY_YEARS', 'PRIMARY', 'LOWER_SECONDARY', 'UPPER_SECONDARY', 'ADVANCED')
        ),
        qualification VARCHAR(100) NOT NULL,
        age_range VARCHAR(50),
        description TEXT,
        sort_order INT NOT NULL DEFAULT 1,
        is_active BOOLEAN NOT NULL DEFAULT TRUE,
        created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
        updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
      );
    `);

    const officialCategories = [
      {
        id: 'cat_cam_early_years',
        name: 'Cambridge Early Years',
        cambridge_stage: 'EARLY_YEARS',
        qualification: 'Cambridge Early Years Programme',
        age_range: 'Ages 3–6',
        description: 'Holistic, play-based curriculum building foundational social, emotional, and cognitive skills.',
        sort_order: 1,
      },
      {
        id: 'cat_cam_primary',
        name: 'Cambridge Primary',
        cambridge_stage: 'PRIMARY',
        qualification: 'Cambridge Primary Programme',
        age_range: 'Ages 5–11 (Key Stage 1 & 2)',
        description: 'Core learner skills and understanding in English, Mathematics, Science, and Global Perspectives.',
        sort_order: 2,
      },
      {
        id: 'cat_cam_lower_sec',
        name: 'Cambridge Lower Secondary',
        cambridge_stage: 'LOWER_SECONDARY',
        qualification: 'Cambridge Lower Secondary Programme',
        age_range: 'Ages 11–14 (Key Stage 3)',
        description: 'Smooth transition from primary to upper secondary, with Lower Secondary Checkpoint.',
        sort_order: 3,
      },
      {
        id: 'cat_cam_igcse',
        name: 'Cambridge Upper Secondary – IGCSE',
        cambridge_stage: 'UPPER_SECONDARY',
        qualification: 'Cambridge IGCSE',
        age_range: 'Ages 14–16 (Key Stage 4 / Years 10–11)',
        description: 'International General Certificate of Secondary Education offering over 70 subjects.',
        sort_order: 4,
      },
      {
        id: 'cat_cam_olevel',
        name: 'Cambridge Upper Secondary – O Level',
        cambridge_stage: 'UPPER_SECONDARY',
        qualification: 'Cambridge O Level',
        age_range: 'Ages 14–16 (Key Stage 4)',
        description: 'Internationally recognized traditional qualification building foundational subject expertise.',
        sort_order: 5,
      },
      {
        id: 'cat_cam_advanced',
        name: 'Cambridge Advanced – AS & A Level',
        cambridge_stage: 'ADVANCED',
        qualification: 'Cambridge International AS & A Level',
        age_range: 'Ages 16–19 (Key Stage 5 / Sixth Form)',
        description: 'Pre-university qualifications accepted by top universities worldwide.',
        sort_order: 6,
      },
    ];

    for (const cat of officialCategories) {
      await client.query(
        `
        INSERT INTO academic_categories (id, name, cambridge_stage, qualification, age_range, description, sort_order, is_active)
        VALUES ($1, $2, $3, $4, $5, $6, $7, true)
        ON CONFLICT (id) DO NOTHING;
        `,
        [cat.id, cat.name, cat.cambridge_stage, cat.qualification, cat.age_range, cat.description, cat.sort_order]
      );
    }

    // 2. Users: teacher specialization subject
    await client.query(`
      ALTER TABLE users
        ADD COLUMN IF NOT EXISTS specialization_subject_id VARCHAR(36) REFERENCES subjects(id) ON DELETE SET NULL;
    `);

    // 3. Institute Settings: extended branding & active year
    await client.query(`
      ALTER TABLE institute_settings
        ADD COLUMN IF NOT EXISTS primary_color VARCHAR(30) DEFAULT '#7655C9',
        ADD COLUMN IF NOT EXISTS motto TEXT,
        ADD COLUMN IF NOT EXISTS hotline VARCHAR(50),
        ADD COLUMN IF NOT EXISTS website VARCHAR(255),
        ADD COLUMN IF NOT EXISTS registration_number VARCHAR(100),
        ADD COLUMN IF NOT EXISTS signatory_name VARCHAR(150),
        ADD COLUMN IF NOT EXISTS signatory_title VARCHAR(150),
        ADD COLUMN IF NOT EXISTS active_academic_year_id VARCHAR(36);
    `);

    // 4. Academic Years: start_date, end_date
    await client.query(`
      ALTER TABLE academic_years
        ADD COLUMN IF NOT EXISTS start_date DATE,
        ADD COLUMN IF NOT EXISTS end_date DATE;
    `);
    await client.query(`
      UPDATE academic_years
      SET start_date = COALESCE(start_date, '2026-01-05'),
          end_date = COALESCE(end_date, '2026-12-18')
      WHERE start_date IS NULL OR end_date IS NULL;
    `);

    // 5. Academic Levels
    await client.query(`
      ALTER TABLE academic_levels
        ADD COLUMN IF NOT EXISTS category_id VARCHAR(36) REFERENCES academic_categories(id) ON DELETE SET NULL,
        ADD COLUMN IF NOT EXISTS display_name VARCHAR(150),
        ADD COLUMN IF NOT EXISTS description TEXT,
        ADD COLUMN IF NOT EXISTS is_active BOOLEAN NOT NULL DEFAULT TRUE;
    `);

    // 6. Academic Groups
    await client.query(`
      ALTER TABLE academic_groups
        ADD COLUMN IF NOT EXISTS class_code VARCHAR(50),
        ADD COLUMN IF NOT EXISTS stream VARCHAR(100),
        ADD COLUMN IF NOT EXISTS badge_color VARCHAR(30),
        ADD COLUMN IF NOT EXISTS cambridge_stage VARCHAR(50) DEFAULT 'ADVANCED',
        ADD COLUMN IF NOT EXISTS year_group VARCHAR(100) DEFAULT 'Year 12',
        ADD COLUMN IF NOT EXISTS description TEXT,
        ADD COLUMN IF NOT EXISTS is_active BOOLEAN NOT NULL DEFAULT TRUE;
    `);

    // 7. Academic Terms: group-scoped columns + safe uniqueness for both global and per-group terms
    await client.query(`
      ALTER TABLE academic_terms
        ADD COLUMN IF NOT EXISTS academic_group_id VARCHAR(36) REFERENCES academic_groups(id) ON DELETE CASCADE,
        ADD COLUMN IF NOT EXISTS status VARCHAR(30) DEFAULT 'in-progress',
        ADD COLUMN IF NOT EXISTS cycle_code VARCHAR(100),
        ADD COLUMN IF NOT EXISTS date_note VARCHAR(150),
        ADD COLUMN IF NOT EXISTS is_current_session BOOLEAN DEFAULT FALSE;
    `);
    await client.query(`ALTER TABLE academic_terms DROP CONSTRAINT IF EXISTS uq_year_term;`);
    await client.query(`
      CREATE UNIQUE INDEX IF NOT EXISTS uq_year_global_term
        ON academic_terms(academic_year_id, name)
        WHERE academic_group_id IS NULL;
    `);
    await client.query(`
      CREATE UNIQUE INDEX IF NOT EXISTS uq_year_group_term
        ON academic_terms(academic_year_id, academic_group_id, name)
        WHERE academic_group_id IS NOT NULL;
    `);

    // 7b. Academic Weeks & Topics week metadata
    await client.query(`
      CREATE TABLE IF NOT EXISTS academic_weeks (
        id VARCHAR(36) PRIMARY KEY,
        academic_term_id VARCHAR(36) NOT NULL REFERENCES academic_terms(id) ON DELETE CASCADE,
        week_number INT NOT NULL,
        title VARCHAR(100) NOT NULL,
        start_date DATE NOT NULL,
        end_date DATE NOT NULL,
        created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
        CONSTRAINT uq_term_week UNIQUE (academic_term_id, week_number)
      );
    `);
    await client.query(`
      ALTER TABLE topics
        ADD COLUMN IF NOT EXISTS academic_week_id VARCHAR(36) REFERENCES academic_weeks(id) ON DELETE SET NULL,
        ADD COLUMN IF NOT EXISTS week_number INT;
    `);

    // 8. Subjects
    await client.query(`
      ALTER TABLE subjects
        ADD COLUMN IF NOT EXISTS exam_board VARCHAR(50) DEFAULT 'CAIE',
        ADD COLUMN IF NOT EXISTS key_stage VARCHAR(50),
        ADD COLUMN IF NOT EXISTS pathway VARCHAR(100),
        ADD COLUMN IF NOT EXISTS assessment_model VARCHAR(50) DEFAULT 'LINEAR',
        ADD COLUMN IF NOT EXISTS grading_scale VARCHAR(50) DEFAULT 'A*_TO_G',
        ADD COLUMN IF NOT EXISTS is_active BOOLEAN NOT NULL DEFAULT TRUE,
        ADD COLUMN IF NOT EXISTS cover_image_url TEXT,
        ADD COLUMN IF NOT EXISTS credit_hours INT DEFAULT 4;
    `);

    // 9. Subject Enrollments
    await client.query(`
      ALTER TABLE subject_enrollments
        ADD COLUMN IF NOT EXISTS status VARCHAR(20) NOT NULL DEFAULT 'ACTIVE',
        ADD COLUMN IF NOT EXISTS withdrawn_at TIMESTAMP WITH TIME ZONE;
    `);
    await client.query(`
      DO $$
      BEGIN
        IF NOT EXISTS (
          SELECT 1 FROM pg_constraint WHERE conname = 'subject_enrollments_status_check'
        ) THEN
          ALTER TABLE subject_enrollments
            ADD CONSTRAINT subject_enrollments_status_check CHECK (status IN ('ACTIVE', 'WITHDRAWN'));
        END IF;
      END $$;
    `);

    // 10. Teacher Assignments: allow unassigned subjects (teacher_id NULL) & multi-teacher support
    await client.query(`
      ALTER TABLE teacher_assignments
        ALTER COLUMN teacher_id DROP NOT NULL;
    `);
    await client.query(`ALTER TABLE teacher_assignments DROP CONSTRAINT IF EXISTS uq_class_subject_year;`);
    await client.query(`ALTER TABLE teacher_assignments DROP CONSTRAINT IF EXISTS uq_teacher_subject_group;`);
    await client.query(`
      DO $$
      BEGIN
        IF NOT EXISTS (
          SELECT 1 FROM pg_constraint WHERE conname = 'uq_class_subject_teacher_year'
        ) THEN
          ALTER TABLE teacher_assignments
            ADD CONSTRAINT uq_class_subject_teacher_year
            UNIQUE (academic_group_id, subject_id, academic_year_id, teacher_id);
        END IF;
      END $$;
    `);
    await client.query(`
      CREATE UNIQUE INDEX IF NOT EXISTS uq_class_subject_unassigned
        ON teacher_assignments(academic_group_id, subject_id, academic_year_id)
        WHERE teacher_id IS NULL;
    `);

    // 11. Learning Materials, Assignments, MCQ Questions, Submission Versions
    await client.query(`
      ALTER TABLE learning_materials
        ADD COLUMN IF NOT EXISTS academic_group_id VARCHAR(36) REFERENCES academic_groups(id) ON DELETE CASCADE;
    `);
    await client.query(`
      ALTER TABLE assignments
        ADD COLUMN IF NOT EXISTS question_paper_name VARCHAR(255),
        ADD COLUMN IF NOT EXISTS question_paper_url TEXT,
        ADD COLUMN IF NOT EXISTS question_paper_size BIGINT;
    `);
    await client.query(`
      ALTER TABLE mcq_questions
        ADD COLUMN IF NOT EXISTS title VARCHAR(255),
        ADD COLUMN IF NOT EXISTS allocated_marks INT DEFAULT 1,
        ADD COLUMN IF NOT EXISTS image_url TEXT,
        ADD COLUMN IF NOT EXISTS solution_rationale TEXT,
        ADD COLUMN IF NOT EXISTS explanation TEXT;
    `);
    await client.query(`
      ALTER TABLE submission_versions
        ADD COLUMN IF NOT EXISTS note_text TEXT;
    `);

    // 12. Attendance status check: allow EXCUSED / UNEXCUSED alongside PRESENT / ABSENT
    await client.query(`ALTER TABLE attendance_records DROP CONSTRAINT IF EXISTS attendance_records_status_check;`);
    await client.query(`
      ALTER TABLE attendance_records
        ADD CONSTRAINT attendance_records_status_check
        CHECK (status IN ('PRESENT', 'ABSENT', 'EXCUSED', 'UNEXCUSED'));
    `);

    await client.query('COMMIT');
    console.log('--- SAFE SCHEMA INTEGRITY MIGRATION COMPLETED SUCCESSFULLY ---');
  } catch (err) {
    await client.query('ROLLBACK');
    console.error('Migration failed and rolled back:', err);
    throw err;
  } finally {
    client.release();
    await pool.end();
  }
}

runIntegrityRepairMigration().catch((e) => {
  console.error(e);
  process.exit(1);
});
