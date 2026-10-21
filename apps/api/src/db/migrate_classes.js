const { Pool } = require('pg');

const pool = new Pool({
  connectionString: process.env.DATABASE_URL || 'postgresql://postgres:postgres@localhost:5432/lms_se_project',
});

async function run() {
  try {
    console.log('Running class tables migration...');

    // 1. Alter academic_groups
    await pool.query(`
      ALTER TABLE academic_groups 
      ADD COLUMN IF NOT EXISTS class_code VARCHAR(50),
      ADD COLUMN IF NOT EXISTS stream VARCHAR(100),
      ADD COLUMN IF NOT EXISTS badge_color VARCHAR(30);
    `);
    console.log('✓ academic_groups columns added');

    // 2. Alter academic_terms
    await pool.query(`
      ALTER TABLE academic_terms 
      ADD COLUMN IF NOT EXISTS academic_group_id VARCHAR(36) REFERENCES academic_groups(id) ON DELETE CASCADE,
      ADD COLUMN IF NOT EXISTS status VARCHAR(30) DEFAULT 'in-progress',
      ADD COLUMN IF NOT EXISTS cycle_code VARCHAR(100),
      ADD COLUMN IF NOT EXISTS date_note VARCHAR(150),
      ADD COLUMN IF NOT EXISTS is_current_session BOOLEAN DEFAULT FALSE;
    `);
    console.log('✓ academic_terms columns added');

    // 3. Update student_group_assignments constraint
    await pool.query(`
      ALTER TABLE student_group_assignments 
      DROP CONSTRAINT IF EXISTS uq_student_year_group;
    `);
    try {
      await pool.query(`
        ALTER TABLE student_group_assignments 
        ADD CONSTRAINT uq_student_group_year UNIQUE (student_id, academic_group_id, academic_year_id);
      `);
    } catch (cErr) {
      console.log('Constraint note:', cErr.message);
    }
    console.log('✓ student_group_assignments constraint updated');

    console.log('Migration completed successfully!');
    process.exit(0);
  } catch (err) {
    console.error('Migration failed:', err);
    process.exit(1);
  } finally {
    await pool.end();
  }
}

run();
