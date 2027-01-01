import fs from 'fs';
import path from 'path';
import pkg from 'pg';
import dotenv from 'dotenv';
import { hashPasswordSync } from '../lib/passwordHash';
import { resolveSslConfig } from './index';
import { runPendingMigrations } from './migrationRunner';

dotenv.config({ path: path.resolve(__dirname, '../../../../.env') });
dotenv.config();

const { Client } = pkg;

const connectionString = process.env.DATABASE_URL;
const isCloudDb = !!(connectionString && !connectionString.includes('localhost') && !connectionString.includes('127.0.0.1'));

const DB_HOST = process.env.DB_HOST || '127.0.0.1';
const DB_PORT = parseInt(process.env.DB_PORT || '5432', 10);
const DB_USER = process.env.DB_USER || 'postgres';
const DB_PASSWORD = process.env.DB_PASSWORD || 'postgres';
const TARGET_DB = process.env.DB_NAME || 'lms_se_project';

async function runMigration() {
  let dbClient: InstanceType<typeof Client>;

  if (connectionString && isCloudDb) {
    console.log('================================================================');
    console.log('[Database Migration] Connecting to Cloud Database (Supabase/Neon)...');
    console.log('================================================================');

    dbClient = new Client({
      connectionString,
      ssl: resolveSslConfig(connectionString),
    });

    try {
      await dbClient.connect();
      console.log('[1/3] Connected to Cloud Database successfully.');
    } catch (err: any) {
      console.error('[Cloud DB Connection Error]:', err.message);
      process.exit(1);
    }
  } else {
    console.log('================================================================');
    console.log(`[Database Migration] Connecting to Local PostgreSQL on ${DB_HOST}:${DB_PORT}...`);
    console.log(`[Target Database] ${TARGET_DB}`);
    console.log('================================================================');

    // Step 1: Connect to default 'postgres' database to verify/create target database
    const rootClient = new Client({
      host: DB_HOST,
      port: DB_PORT,
      user: DB_USER,
      password: DB_PASSWORD,
      database: 'postgres',
    });

    try {
      await rootClient.connect();
      console.log('[1/4] Connected to PostgreSQL root server successfully.');

      const checkDbRes = await rootClient.query(
        "SELECT 1 FROM pg_database WHERE datname = $1",
        [TARGET_DB]
      );

      if (checkDbRes.rowCount === 0) {
        console.log(`[1/4] Database "${TARGET_DB}" does not exist. Creating...`);
        await rootClient.query(`CREATE DATABASE "${TARGET_DB}"`);
        console.log(`[1/4] Database "${TARGET_DB}" created successfully.`);
      } else {
        console.log(`[1/4] Database "${TARGET_DB}" already exists.`);
      }
    } catch (err: any) {
      console.error('[Error in Root Connection]:', err.message);
      process.exit(1);
    } finally {
      await rootClient.end();
    }

    dbClient = new Client({
      host: DB_HOST,
      port: DB_PORT,
      user: DB_USER,
      password: DB_PASSWORD,
      database: TARGET_DB,
    });

    try {
      await dbClient.connect();
      console.log(`[2/4] Connected to database "${TARGET_DB}".`);
    } catch (err: any) {
      console.error('[Target DB Connection Error]:', err.message);
      process.exit(1);
    }
  }

  try {
    // Step: Read and execute schema.sql
    const schemaPath = path.resolve(__dirname, 'schema.sql');
    const schemaSql = fs.readFileSync(schemaPath, 'utf8');

    console.log('[2/3] Executing Master Schema DDL...');
    await dbClient.query(schemaSql);
    const migrationResult = await runPendingMigrations(dbClient);
    console.log(
      `[2/3] Master Schema executed. Migrations applied: ${migrationResult.applied.length}, skipped: ${migrationResult.skipped.length}.`
    );

    // Step: Seed initial data
    console.log('[3/3] Seeding initial academic structure, institute settings, and demo users...');

    // 4.1 Institute Settings
    await dbClient.query(`
      INSERT INTO institute_settings (id, name, logo_url, address, telephone, email)
      VALUES (
        'inst_lpf_01',
        'LPF Academy Dehiwala',
        '/logo.jpg',
        'No. 42, Galle Road, Dehiwala, Sri Lanka',
        '+94 11 273 4567',
        'info@lpf.lk'
      )
      ON CONFLICT (id) DO UPDATE SET
        name = EXCLUDED.name,
        logo_url = CASE
          WHEN institute_settings.logo_url = 'https://lpf.lk/logo.png' THEN EXCLUDED.logo_url
          ELSE institute_settings.logo_url
        END,
        updated_at = CURRENT_TIMESTAMP;
    `);

    // 4.2 Academic Year 2026 (Active)
    await dbClient.query(`
      INSERT INTO academic_years (id, year_name, is_active)
      VALUES ('ay_2026', 'Academic Year 2026', TRUE)
      ON CONFLICT (year_name) DO UPDATE SET is_active = TRUE;
    `);

    // 4.3 Academic Terms (Ensure exactly one term starts as active current session)
    await dbClient.query(`
      INSERT INTO academic_terms (id, academic_year_id, name, start_date, end_date, status, is_current_session)
      VALUES 
        ('term_1_2026', 'ay_2026', 'Term 1', '2026-01-05', '2026-04-10', 'in-progress', TRUE),
        ('term_2_2026', 'ay_2026', 'Term 2', '2026-04-27', '2026-08-07', 'scheduled', FALSE),
        ('term_3_2026', 'ay_2026', 'Term 3', '2026-08-31', '2026-12-04', 'scheduled', FALSE)
      ON CONFLICT (id) DO NOTHING;
    `);

    // 4.4 Academic Levels & Groups (Custom Academy Cohort Names)
    await dbClient.query(`
      INSERT INTO academic_levels (id, custom_name)
      VALUES 
        ('lvl_g10', 'IGCSE Foundation Cohort'),
        ('lvl_g11', 'IGCSE Examination Cohort')
      ON CONFLICT (custom_name) DO NOTHING;
    `);

    await dbClient.query(`
      INSERT INTO academic_groups (id, academic_year_id, academic_level_id, custom_name)
      VALUES 
        ('grp_10a', 'ay_2026', 'lvl_g10', 'Cambridge IGCSE Alpha'),
        ('grp_10b', 'ay_2026', 'lvl_g10', 'Cambridge IGCSE Beta')
      ON CONFLICT (academic_year_id, academic_level_id, custom_name) DO NOTHING;
    `);

    // 4.5 Seed Core Demo Users with Argon2id Hashes (NEVER overwrite existing passwords!)
    const passwordAdmin = hashPasswordSync(process.env.SEED_ADMIN_PASSWORD || 'Admin@123');
    const passwordTeacher = hashPasswordSync(process.env.SEED_TEACHER_PASSWORD || 'Teacher@123');
    const passwordStudent = hashPasswordSync(process.env.SEED_STUDENT_PASSWORD || 'Student@123');
    const passwordParent = hashPasswordSync(process.env.SEED_PARENT_PASSWORD || 'Parent@123');

    await dbClient.query(`
      INSERT INTO users (id, email, password_hash, first_name, last_name, role, is_active)
      VALUES 
        ('usr_admin_01', 'admin@lpf.lk', $1, 'System', 'Administrator', 'ADMIN', TRUE),
        ('usr_teacher_01', 'teacher@lpf.lk', $2, 'Kamal', 'Perera', 'TEACHER', TRUE),
        ('usr_student_01', 'student@lpf.lk', $3, 'Sahan', 'Navoda', 'STUDENT', TRUE),
        ('usr_parent_01', 'parent@lpf.lk', $4, 'Sunil', 'Navoda', 'PARENT', TRUE)
      ON CONFLICT (email) DO NOTHING;
    `, [passwordAdmin, passwordTeacher, passwordStudent, passwordParent]);

    // 4.6 Link Parent to Student
    await dbClient.query(`
      INSERT INTO parent_student_links (id, parent_id, student_id)
      VALUES ('link_sunil_sahan', 'usr_parent_01', 'usr_student_01')
      ON CONFLICT (parent_id, student_id) DO NOTHING;
    `);

    // 4.7 Assign Student to Group 10-A
    await dbClient.query(`
      INSERT INTO student_group_assignments (id, student_id, academic_group_id, academic_year_id, is_active, status)
      VALUES ('sga_sahan_10a', 'usr_student_01', 'grp_10a', 'ay_2026', TRUE, 'ACTIVE')
      ON CONFLICT (student_id, academic_year_id) WHERE status = 'ACTIVE' AND is_active = TRUE DO NOTHING;
    `);

    // 4.8 Subjects
    await dbClient.query(`
      INSERT INTO subjects (id, name, code, description)
      VALUES 
        ('sbj_phy_10', 'Physics', 'PHY-10', 'IGCSE Foundation General Physics'),
        ('sbj_che_10', 'Chemistry', 'CHE-10', 'IGCSE Foundation Chemistry'),
        ('sbj_mat_10', 'Mathematics', 'MAT-10', 'IGCSE Foundation Pure & Applied Mathematics')
      ON CONFLICT (code) DO NOTHING;
    `);

    // 4.9 Student Subject Enrollments
    await dbClient.query(`
      INSERT INTO subject_enrollments (id, student_id, subject_id, academic_year_id)
      VALUES 
        ('enr_sahan_phy', 'usr_student_01', 'sbj_phy_10', 'ay_2026'),
        ('enr_sahan_che', 'usr_student_01', 'sbj_che_10', 'ay_2026'),
        ('enr_sahan_mat', 'usr_student_01', 'sbj_mat_10', 'ay_2026')
      ON CONFLICT (student_id, subject_id, academic_year_id) DO NOTHING;
    `);

    // 4.10 Teacher Assignment (Kamal teaches Physics to 10-A)
    await dbClient.query(`
      INSERT INTO teacher_assignments (id, teacher_id, subject_id, academic_group_id, academic_year_id)
      VALUES ('ta_kamal_phy_10a', 'usr_teacher_01', 'sbj_phy_10', 'grp_10a', 'ay_2026')
      ON CONFLICT (academic_group_id, subject_id, academic_year_id, teacher_id) DO NOTHING;
    `);

    // 4.11 Topics & Subtopics
    await dbClient.query(`
      INSERT INTO topics (id, subject_id, name)
      VALUES ('top_newton_laws', 'sbj_phy_10', 'Newton Laws of Motion')
      ON CONFLICT (subject_id, name) DO NOTHING;
    `);

    await dbClient.query(`
      INSERT INTO subtopics (id, topic_id, name)
      VALUES ('sub_first_law', 'top_newton_laws', 'First Law and Inertia')
      ON CONFLICT (topic_id, name) DO NOTHING;
    `);

    console.log('[3/3] Seed data inserted successfully.');

    // Count created tables
    const tableCountRes = await dbClient.query(`
      SELECT table_name 
      FROM information_schema.tables 
      WHERE table_schema = 'public' 
      ORDER BY table_name;
    `);

    console.log('================================================================');
    console.log(`[SUCCESS] PostgreSQL Database is fully operational!`);
    console.log(`Total Tables Created: ${tableCountRes.rowCount}`);
    console.log('================================================================');
    tableCountRes.rows.forEach((r, idx) => {
      console.log(`  ${String(idx + 1).padStart(2, '0')}. ${r.table_name}`);
    });

  } catch (err: any) {
    console.error('[Migration Error]:', err.message);
    process.exit(1);
  } finally {
    await dbClient.end();
  }
}

if (require.main === module) {
  runMigration();
}

export { runMigration };
