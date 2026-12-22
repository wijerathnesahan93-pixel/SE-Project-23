import { Pool } from 'pg';
import dotenv from 'dotenv';
dotenv.config();

const pool = new Pool({
  connectionString: process.env.DATABASE_URL || 'postgresql://postgres:postgres@127.0.0.1:5432/lms_se_project',
});

async function runMigration() {
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    console.log('--- STARTING CAMBRIDGE ACADEMIC STRUCTURE MIGRATION ---');

    // 1. Create academic_categories table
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
    console.log('✓ Table academic_categories ready.');

    // 2. Extend academic_levels
    await client.query(`
      ALTER TABLE academic_levels
        ADD COLUMN IF NOT EXISTS category_id VARCHAR(36) REFERENCES academic_categories(id) ON DELETE SET NULL,
        ADD COLUMN IF NOT EXISTS display_name VARCHAR(150),
        ADD COLUMN IF NOT EXISTS description TEXT,
        ADD COLUMN IF NOT EXISTS is_active BOOLEAN NOT NULL DEFAULT TRUE;
    `);
    console.log('✓ Table academic_levels extended.');

    // 3. Extend academic_groups
    await client.query(`
      ALTER TABLE academic_groups
        ADD COLUMN IF NOT EXISTS is_active BOOLEAN NOT NULL DEFAULT TRUE,
        ADD COLUMN IF NOT EXISTS description TEXT;
    `);
    console.log('✓ Table academic_groups extended.');

    // 4. Extend subjects with is_active
    await client.query(`
      ALTER TABLE subjects
        ADD COLUMN IF NOT EXISTS is_active BOOLEAN NOT NULL DEFAULT TRUE;
    `);
    console.log('✓ Table subjects extended with is_active.');

    // 5. Extend subject_enrollments with status & withdrawn_at (Historical record preservation)
    await client.query(`
      ALTER TABLE subject_enrollments
        ADD COLUMN IF NOT EXISTS status VARCHAR(20) NOT NULL DEFAULT 'ACTIVE' CHECK (status IN ('ACTIVE', 'WITHDRAWN')),
        ADD COLUMN IF NOT EXISTS withdrawn_at TIMESTAMP WITH TIME ZONE;
    `);
    console.log('✓ Table subject_enrollments extended for withdrawal & history preservation.');

    // 6. Extend academic_years with start_date & end_date
    await client.query(`
      ALTER TABLE academic_years
        ADD COLUMN IF NOT EXISTS start_date DATE,
        ADD COLUMN IF NOT EXISTS end_date DATE;
    `);
    // Backfill 2026 dates if null
    await client.query(`
      UPDATE academic_years
      SET start_date = '2026-01-05', end_date = '2026-12-18'
      WHERE start_date IS NULL;
    `);
    console.log('✓ Table academic_years extended with calendar dates.');

    // 7. Update teacher_assignments constraint to support multiple teachers per subject in a group
    await client.query(`
      ALTER TABLE teacher_assignments DROP CONSTRAINT IF EXISTS uq_class_subject_year;
    `);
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
    console.log('✓ Table teacher_assignments updated to allow multiple assigned teachers.');

    // 8. Seed Official Cambridge Academic Categories (Strictly following cambridgeinternational.org)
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
        description: 'Core learner skills and understanding in English, Mathematics, Science, and Global Perspectives with Primary Checkpoint.',
        sort_order: 2,
      },
      {
        id: 'cat_cam_lower_sec',
        name: 'Cambridge Lower Secondary',
        cambridge_stage: 'LOWER_SECONDARY',
        qualification: 'Cambridge Lower Secondary Programme',
        age_range: 'Ages 11–14 (Key Stage 3)',
        description: 'Smooth transition from primary to upper secondary, with Lower Secondary Checkpoint benchmarking.',
        sort_order: 3,
      },
      {
        id: 'cat_cam_igcse',
        name: 'Cambridge Upper Secondary – IGCSE',
        cambridge_stage: 'UPPER_SECONDARY',
        qualification: 'Cambridge IGCSE',
        age_range: 'Ages 14–16 (Key Stage 4 / Years 10–11)',
        description: 'World-renowned International General Certificate of Secondary Education offering over 70 subjects and Cambridge ICE group award.',
        sort_order: 4,
      },
      {
        id: 'cat_cam_olevel',
        name: 'Cambridge Upper Secondary – O Level',
        cambridge_stage: 'UPPER_SECONDARY',
        qualification: 'Cambridge O Level',
        age_range: 'Ages 14–16 (Key Stage 4)',
        description: 'Internationally recognized traditional qualification building foundational subject expertise for further study.',
        sort_order: 5,
      },
      {
        id: 'cat_cam_advanced',
        name: 'Cambridge Advanced – AS & A Level',
        cambridge_stage: 'ADVANCED',
        qualification: 'Cambridge International AS & A Level',
        age_range: 'Ages 16–19 (Key Stage 5 / Sixth Form)',
        description: 'Gold standard pre-university qualifications accepted by top universities worldwide and Cambridge AICE Diploma.',
        sort_order: 6,
      },
    ];

    for (const cat of officialCategories) {
      await client.query(`
        INSERT INTO academic_categories (id, name, cambridge_stage, qualification, age_range, description, sort_order, is_active)
        VALUES ($1, $2, $3, $4, $5, $6, $7, true)
        ON CONFLICT (id) DO UPDATE SET
          name = EXCLUDED.name,
          cambridge_stage = EXCLUDED.cambridge_stage,
          qualification = EXCLUDED.qualification,
          age_range = EXCLUDED.age_range,
          description = EXCLUDED.description,
          sort_order = EXCLUDED.sort_order;
      `, [cat.id, cat.name, cat.cambridge_stage, cat.qualification, cat.age_range, cat.description, cat.sort_order]);
    }
    console.log('✓ Official Cambridge Categories seeded.');

    // 9. Associate existing academic_levels with the appropriate categories
    await client.query(`
      UPDATE academic_levels SET category_id = 'cat_cam_primary'
      WHERE custom_name ILIKE '%Primary%' OR id IN ('lvl_caie_ks1', 'lvl_caie_ks2');

      UPDATE academic_levels SET category_id = 'cat_cam_lower_sec'
      WHERE custom_name ILIKE '%Lower Secondary%' OR id = 'lvl_caie_ks3';

      UPDATE academic_levels SET category_id = 'cat_cam_igcse'
      WHERE custom_name ILIKE '%IGCSE%' OR custom_name ILIKE '%Upper Secondary%' OR id = 'lvl_caie_ks4';

      UPDATE academic_levels SET category_id = 'cat_cam_advanced'
      WHERE custom_name ILIKE '%Advanced%' OR custom_name ILIKE '%A Level%' OR custom_name ILIKE '%AS Level%' OR id IN ('lvl_caie_as', 'lvl_caie_al');
    `);
    console.log('✓ Academic levels mapped to Cambridge categories.');

    await client.query('COMMIT');
    console.log('--- CAMBRIDGE ACADEMIC STRUCTURE MIGRATION COMPLETED SUCCESSFULLY ---');
  } catch (err) {
    await client.query('ROLLBACK');
    console.error('Migration failed:', err);
    throw err;
  } finally {
    client.release();
    await pool.end();
  }
}

runMigration().catch((e) => {
  console.error(e);
  process.exit(1);
});
