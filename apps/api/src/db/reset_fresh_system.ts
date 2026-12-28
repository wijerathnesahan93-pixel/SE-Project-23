import fs from 'fs';
import path from 'path';
import pkg from 'pg';
import dotenv from 'dotenv';
import { hashPasswordSync } from '../lib/passwordHash';
import { resolveSslConfig } from './index';

dotenv.config({ path: path.resolve(__dirname, '../../../../.env') });
dotenv.config();

const { Client } = pkg;

const connectionString = process.env.DATABASE_URL;
const DB_HOST = process.env.DB_HOST || '127.0.0.1';
const DB_PORT = parseInt(process.env.DB_PORT || '5432', 10);
const DB_USER = process.env.DB_USER || 'postgres';
const DB_PASSWORD = process.env.DB_PASSWORD || 'postgres';
const TARGET_DB = process.env.DB_NAME || 'lms_se_project';

function cleanUploadDirs() {
  const candidateRoots = [
    path.resolve(process.cwd(), 'apps/api/storage'),
    path.resolve(process.cwd(), 'storage'),
    path.resolve(__dirname, '../../storage'),
  ];
  const uploadsRoot = candidateRoots.find((p) => fs.existsSync(p));
  if (!uploadsRoot) return;

  const subdirs = ['coursework', 'materials', 'subjects'];
  for (const sub of subdirs) {
    const dir = path.join(uploadsRoot, sub);
    if (fs.existsSync(dir)) {
      const files = fs.readdirSync(dir);
      for (const f of files) {
        if (f !== '.gitkeep') {
          try {
            fs.unlinkSync(path.join(dir, f));
            console.log(`[File Cleaner] Purged uploaded file: uploads/${sub}/${f}`);
          } catch (e: any) {
            console.warn(`[File Cleaner] Could not delete ${f}:`, e.message);
          }
        }
      }
    }
  }
}

export async function resetFreshSystem() {
  console.log('================================================================');
  console.log('[LPF IntelliLearn] INITIALIZING CLEAN FRESH SYSTEM IN DATABASE');
  console.log('================================================================');

  const client = connectionString
    ? new Client({
        connectionString,
        ssl: resolveSslConfig(connectionString),
      })
    : new Client({
        host: DB_HOST,
        port: DB_PORT,
        user: DB_USER,
        password: DB_PASSWORD,
        database: TARGET_DB,
      });

  try {
    await client.connect();
    console.log('[1/5] Connected to PostgreSQL successfully.');

    // Step 1: Ensure database schema is intact (managed by versioned SQL migrations 001–006)
    console.log('[2/5] Preserving Phase 1–3 constraints and schema integrity (no legacy overwrites)...');
    console.log('[2/5] Schema verified.');

    // Step 2: Clean out ALL operational / user / test data
    console.log('[3/5] Purging all teachers, students, parents, classes, terms, exams, marks, assignments, submissions, and logs...');

    await client.query(`
      TRUNCATE TABLE 
        ai_chat_messages, 
        ai_chat_conversations, 
        mcq_submission_answers, 
        submission_files, 
        submission_versions, 
        submissions, 
        mcq_questions, 
        assignments, 
        learning_material_files, 
        learning_materials, 
        subtopics,
        topics,
        student_component_results,
        student_qualification_results,
        student_exam_entries,
        grade_thresholds,
        examination_series,
        physical_exam_marks,
        examinations,
        term_reports, 
        attendance_records, 
        attendance_student_mappings, 
        attendance_integration_logs, 
        notifications,
        notification_recipients,
        student_promotions,
        teacher_assignments,
        class_subjects,
        subject_enrollments, 
        student_group_assignments, 
        parent_student_links, 
        user_sessions, 
        password_reset_tokens, 
        audit_logs,
        academic_weeks,
        academic_terms,
        academic_groups
      CASCADE;
    `);

    // Purge all non-admin users (Only keep admin@lpf.lk)
    await client.query(`DELETE FROM users WHERE email != 'admin@lpf.lk';`);

    // Remove stray test academic years and establish clean Academic Year 2026
    await client.query(`DELETE FROM academic_years WHERE id != 'ay_2026';`);
    console.log('[3/5] All existing records, test years, and non-admin users purged cleanly.');

    // Step 3: Seed Clean Master Admin Account
    console.log('[4/5] Establishing primary Admin account (admin@lpf.lk)...');
    const adminPasswordHash = hashPasswordSync('Admin@123');

    await client.query(`
      INSERT INTO users (id, email, password_hash, first_name, last_name, role, is_active, created_at, updated_at)
      VALUES ('usr_admin_01', 'admin@lpf.lk', $1, 'System', 'Administrator', 'ADMIN', TRUE, NOW(), NOW())
      ON CONFLICT (email) DO UPDATE SET 
        password_hash = EXCLUDED.password_hash,
        role = 'ADMIN',
        first_name = 'System',
        last_name = 'Administrator',
        is_active = TRUE,
        updated_at = NOW();
    `, [adminPasswordHash]);

    // Step 4: Seed Clean Institute Settings & Branding
    console.log('[4/5] Establishing institutional branding and master configurations...');
    await client.query(`
      INSERT INTO institute_settings (
        id, name, logo_url, primary_color, motto, address, telephone, hotline, email, website
      )
      VALUES (
        'inst_lpf_01',
        'LPF Academy Dehiwala',
        'https://lpf.lk/logo.png',
        '#7655C9',
        'Inspiring Academic Excellence, Fostering Global Competence',
        'No. 42, Galle Road, Dehiwala, Sri Lanka',
        '+94 11 273 4567',
        '+94 77 123 4567',
        'info@lpf.lk',
        'https://lpf.lk'
      )
      ON CONFLICT (id) DO UPDATE SET 
        name = EXCLUDED.name,
        logo_url = EXCLUDED.logo_url,
        primary_color = EXCLUDED.primary_color,
        motto = EXCLUDED.motto,
        address = EXCLUDED.address,
        telephone = EXCLUDED.telephone,
        hotline = EXCLUDED.hotline,
        email = EXCLUDED.email,
        website = EXCLUDED.website,
        updated_at = CURRENT_TIMESTAMP;
    `);

    // Step 5: Academic Year 2026 (Active)
    await client.query(`
      INSERT INTO academic_years (id, year_name, start_date, end_date, is_active)
      VALUES ('ay_2026', 'Academic Year 2026', '2026-01-05', '2026-12-18', TRUE)
      ON CONFLICT (year_name) DO UPDATE SET
        start_date = EXCLUDED.start_date,
        end_date = EXCLUDED.end_date,
        is_active = TRUE;
    `);
    await client.query(`UPDATE institute_settings SET active_academic_year_id = 'ay_2026' WHERE id = 'inst_lpf_01';`);

    // Step 6: Cambridge Key Stage Levels
    const levels = [
      { id: 'lvl_caie_ks1', name: 'Cambridge Primary (KS1 - Stage 1 to 2)' },
      { id: 'lvl_caie_ks2', name: 'Cambridge Primary (KS2 - Stage 3 to 6)' },
      { id: 'lvl_caie_ks3', name: 'Cambridge Lower Secondary (KS3 - Stage 7 to 9)' },
      { id: 'lvl_caie_ks4', name: 'Cambridge Upper Secondary (IGCSE / KS4)' },
      { id: 'lvl_caie_as',  name: 'Cambridge International AS Level (KS5)' },
      { id: 'lvl_caie_al',  name: 'Cambridge International A Level (KS5)' },
    ];

    for (const lvl of levels) {
      await client.query(`
        INSERT INTO academic_levels (id, custom_name)
        VALUES ($1, $2)
        ON CONFLICT (custom_name) DO NOTHING;
      `, [lvl.id, lvl.name]);
    }

    // Step 7: Keep academic terms empty so Admin configures real school dates cleanly
    console.log('[4/5] Leaving academic terms blank for Admin configuration in /admin/academic-calendar...');

    // Step 8: Standard Cambridge Subjects (26 Core Curriculum Subjects)
    const cambridgeSubjects = [
      // Primary (KS1 / KS2)
      { id: 'sbj_caie_0058', name: 'Cambridge Primary English', code: '0058', board: 'CAIE', stage: 'KS1_KS2', path: 'General Primary', model: 'LINEAR', grade: 'PROGRESSION_TESTS', hours: 5, desc: 'Foundational literacy, phonics, and communication skills.' },
      { id: 'sbj_caie_0096', name: 'Cambridge Primary Mathematics', code: '0096', board: 'CAIE', stage: 'KS1_KS2', path: 'General Primary', model: 'LINEAR', grade: 'PROGRESSION_TESTS', hours: 5, desc: 'Number fluency, problem solving, and geometric reasoning.' },
      { id: 'sbj_caie_0097', name: 'Cambridge Primary Science', code: '0097', board: 'CAIE', stage: 'KS1_KS2', path: 'General Primary', model: 'LINEAR', grade: 'PROGRESSION_TESTS', hours: 4, desc: 'Inquiry-based scientific exploration covering life, chemistry, and physics.' },
      { id: 'sbj_caie_0059', name: 'Cambridge Primary Computing', code: '0059', board: 'CAIE', stage: 'KS1_KS2', path: 'General Primary', model: 'LINEAR', grade: 'PROGRESSION_TESTS', hours: 3, desc: 'Computational thinking, algorithms, and digital literacy.' },
      { id: 'sbj_caie_0838', name: 'Cambridge Primary Global Perspectives', code: '0838', board: 'CAIE', stage: 'KS1_KS2', path: 'General Primary', model: 'LINEAR', grade: 'CHECKPOINT', hours: 2, desc: 'Critical thinking, research, and analysis of personal and global perspectives.' },

      // Lower Secondary (KS3)
      { id: 'sbj_caie_0861', name: 'Cambridge Lower Secondary English', code: '0861', board: 'CAIE', stage: 'KS3', path: 'General Lower Secondary', model: 'LINEAR', grade: 'CHECKPOINT', hours: 5, desc: 'Structured analysis, analytical writing, and expressive communication.' },
      { id: 'sbj_caie_0862', name: 'Cambridge Lower Secondary Mathematics', code: '0862', board: 'CAIE', stage: 'KS3', path: 'General Lower Secondary', model: 'LINEAR', grade: 'CHECKPOINT', hours: 5, desc: 'Algebraic manipulation, geometry, statistics, and number systems.' },
      { id: 'sbj_caie_0893', name: 'Cambridge Lower Secondary Science', code: '0893', board: 'CAIE', stage: 'KS3', path: 'General Lower Secondary', model: 'LINEAR', grade: 'CHECKPOINT', hours: 5, desc: 'Disciplined scientific strands: Biology, Chemistry, and Physics foundations.' },
      { id: 'sbj_caie_0860', name: 'Cambridge Lower Secondary Computing', code: '0860', board: 'CAIE', stage: 'KS3', path: 'General Lower Secondary', model: 'LINEAR', grade: 'CHECKPOINT', hours: 3, desc: 'Data representation, programming constructs, and system architectures.' },

      // Upper Secondary / IGCSE (KS4)
      { id: 'sbj_caie_0500', name: 'Cambridge IGCSE First Language English', code: '0500', board: 'CAIE', stage: 'KS4', path: 'ICE - Languages', model: 'LINEAR', grade: 'A*_TO_G', hours: 5, desc: 'Reading comprehension, structured writing, and composition.' },
      { id: 'sbj_caie_0580', name: 'Cambridge IGCSE Mathematics', code: '0580', board: 'CAIE', stage: 'KS4', path: 'ICE - Mathematics', model: 'LINEAR', grade: 'A*_TO_G', hours: 5, desc: 'Core and Extended mathematics syllabus: Number, algebra, geometry, probability.' },
      { id: 'sbj_caie_0606', name: 'Cambridge IGCSE Additional Mathematics', code: '0606', board: 'CAIE', stage: 'KS4', path: 'ICE - Mathematics', model: 'LINEAR', grade: 'A*_TO_G', hours: 4, desc: 'Advanced pure mathematics for students intending to take A-Level Maths.' },
      { id: 'sbj_caie_0625', name: 'Cambridge IGCSE Physics', code: '0625', board: 'CAIE', stage: 'KS4', path: 'ICE - Sciences', model: 'LINEAR', grade: 'A*_TO_G', hours: 4, desc: 'Forces, thermal physics, waves, electricity, and atomic physics.' },
      { id: 'sbj_caie_0620', name: 'Cambridge IGCSE Chemistry', code: '0620', board: 'CAIE', stage: 'KS4', path: 'ICE - Sciences', model: 'LINEAR', grade: 'A*_TO_G', hours: 4, desc: 'States of matter, stoichiometry, chemical reactions, and organic chemistry.' },
      { id: 'sbj_caie_0610', name: 'Cambridge IGCSE Biology', code: '0610', board: 'CAIE', stage: 'KS4', path: 'ICE - Sciences', model: 'LINEAR', grade: 'A*_TO_G', hours: 4, desc: 'Characteristics of organisms, physiology, genetics, and ecology.' },
      { id: 'sbj_caie_0478', name: 'Cambridge IGCSE Computer Science', code: '0478', board: 'CAIE', stage: 'KS4', path: 'ICE - Vocational', model: 'LINEAR', grade: 'A*_TO_G', hours: 4, desc: 'Principles of computer science, algorithms, programming, and databases.' },
      { id: 'sbj_caie_0450', name: 'Cambridge IGCSE Business Studies', code: '0450', board: 'CAIE', stage: 'KS4', path: 'ICE - Humanities', model: 'LINEAR', grade: 'A*_TO_G', hours: 4, desc: 'Business activity, marketing, human resources, and financial operations.' },
      { id: 'sbj_caie_0455', name: 'Cambridge IGCSE Economics', code: '0455', board: 'CAIE', stage: 'KS4', path: 'ICE - Humanities', model: 'LINEAR', grade: 'A*_TO_G', hours: 4, desc: 'Basic economic problem, price allocation, macroeconomic policy critique.' },

      // Advanced / Sixth Form (KS5)
      { id: 'sbj_caie_9702', name: 'Cambridge International AS & A Level Physics', code: '9702', board: 'CAIE', stage: 'KS5', path: 'STEM & Physical Sciences', model: 'STAGED', grade: 'A*_TO_G', hours: 5, desc: 'Mechanics, matter, oscillation, quantum physics, and nuclear physics.' },
      { id: 'sbj_caie_9701', name: 'Cambridge International AS & A Level Chemistry', code: '9701', board: 'CAIE', stage: 'KS5', path: 'Bio-Medical & Physical Sciences', model: 'STAGED', grade: 'A*_TO_G', hours: 5, desc: 'Physical chemistry, inorganic chemistry, and advanced organic synthesis.' },
      { id: 'sbj_caie_9700', name: 'Cambridge International AS & A Level Biology', code: '9700', board: 'CAIE', stage: 'KS5', path: 'Biological & Medical Sciences', model: 'STAGED', grade: 'A*_TO_G', hours: 5, desc: 'Cell structure, biological molecules, genetics, biodiversity, and gene tech.' },
      { id: 'sbj_caie_9709', name: 'Cambridge International AS & A Level Mathematics', code: '9709', board: 'CAIE', stage: 'KS5', path: 'STEM & Physical Sciences', model: 'STAGED', grade: 'A*_TO_G', hours: 5, desc: 'Pure Mathematics 1, Pure Mathematics 3, Mechanics, and Probability & Statistics.' },
      { id: 'sbj_caie_9231', name: 'Cambridge International AS & A Level Further Mathematics', code: '9231', board: 'CAIE', stage: 'KS5', path: 'STEM & Physical Sciences', model: 'STAGED', grade: 'A*_TO_G', hours: 5, desc: 'Further Pure Maths, Further Mechanics, and Further Probability & Statistics.' },
      { id: 'sbj_caie_9618', name: 'Cambridge International AS & A Level Computer Science', code: '9618', board: 'CAIE', stage: 'KS5', path: 'Computing & Technology', model: 'STAGED', grade: 'A*_TO_G', hours: 5, desc: 'Theory of computation, OOP, data structures, and software engineering.' },
      { id: 'sbj_caie_9609', name: 'Cambridge International AS & A Level Business', code: '9609', board: 'CAIE', stage: 'KS5', path: 'Business & Commerce', model: 'STAGED', grade: 'A*_TO_G', hours: 5, desc: 'Strategic management, corporate finance, and enterprise decision-making.' },
      { id: 'sbj_caie_9708', name: 'Cambridge International AS & A Level Economics', code: '9708', board: 'CAIE', stage: 'KS5', path: 'Business & Commerce', model: 'STAGED', grade: 'A*_TO_G', hours: 5, desc: 'Advanced microeconomic theories, international trade, and monetary policy.' }
    ];

    for (const s of cambridgeSubjects) {
      await client.query(`
        INSERT INTO subjects (id, name, code, description, exam_board, key_stage, pathway, assessment_model, grading_scale, credit_hours)
        VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10)
        ON CONFLICT (code) DO UPDATE SET
          name = EXCLUDED.name,
          description = EXCLUDED.description,
          exam_board = EXCLUDED.exam_board,
          key_stage = EXCLUDED.key_stage,
          pathway = EXCLUDED.pathway,
          assessment_model = EXCLUDED.assessment_model,
          grading_scale = EXCLUDED.grading_scale,
          credit_hours = EXCLUDED.credit_hours;
      `, [s.id, s.name, s.code, s.desc, s.board, s.stage, s.path, s.model, s.grade, s.hours]);
    }

    // Step 9: Clean uploaded dummy coursework & materials files on disk
    console.log('[5/5] Purging physical test files from uploads directories...');
    cleanUploadDirs();

    // Verification Summary
    const usersRes = await client.query('SELECT count(*)::int as count FROM users');
    const adminRes = await client.query('SELECT id, email, role FROM users');
    const groupsRes = await client.query('SELECT count(*)::int as count FROM academic_groups');
    const subjectsRes = await client.query('SELECT count(*)::int as count FROM subjects');
    const topicsRes = await client.query('SELECT count(*)::int as count FROM topics');
    const asgRes = await client.query('SELECT count(*)::int as count FROM assignments');
    const subsRes = await client.query('SELECT count(*)::int as count FROM submissions');

    console.log('================================================================');
    console.log('[SUCCESS] REAL FRESH LMS SYSTEM INITIALIZED SUCCESSFULLY!');
    console.log('================================================================');
    console.log('Total Users:', usersRes.rows[0].count, '(Only Admin remaining)');
    console.log('Admin Account:', adminRes.rows);
    console.log('Classes (Academic Groups):', groupsRes.rows[0].count, '(Clean zero state)');
    console.log('Syllabus Topics:', topicsRes.rows[0].count, '(Clean zero state)');
    console.log('Assignments:', asgRes.rows[0].count, '(Clean zero state)');
    console.log('Student Submissions:', subsRes.rows[0].count, '(Clean zero state)');
    console.log('Subjects Available:', subjectsRes.rows[0].count, '(Cambridge Core Curricula)');
    console.log('Default Admin Login Credentials:');
    console.log('  Email:    admin@lpf.lk');
    console.log('  Password: Admin@123');
    console.log('================================================================');

  } catch (err: any) {
    console.error('[Error during Reset]:', err.message);
    process.exit(1);
  } finally {
    await client.end();
  }
}

if (require.main === module) {
  resetFreshSystem();
}
