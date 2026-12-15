import fs from 'fs';
import path from 'path';
import pkg from 'pg';
import dotenv from 'dotenv';
import { hashPasswordSync } from '../lib/passwordHash';

dotenv.config({ path: path.resolve(__dirname, '../../../../.env') });
dotenv.config();

const { Client } = pkg;

const connectionString = process.env.DATABASE_URL;

if (!connectionString) {
  console.error('[Error] DATABASE_URL is not set in .env');
  process.exit(1);
}

function cleanUploadDirs() {
  const candidateRoots = [
    path.resolve(process.cwd(), 'apps/web/public/uploads'),
    path.resolve(process.cwd(), '../web/public/uploads'),
    path.resolve(__dirname, '../../../../apps/web/public/uploads'),
  ];
  const uploadsRoot = candidateRoots.find(p => fs.existsSync(p));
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

  const client = new Client({
    connectionString,
    ssl: (!connectionString || connectionString.includes('localhost') || connectionString.includes('127.0.0.1')) ? false : { rejectUnauthorized: false },
  });

  try {
    await client.connect();
    console.log('[1/5] Connected to PostgreSQL successfully.');

    // Step 1: Ensure all schema columns and constraints exist
    console.log('[2/5] Synchronizing and verifying database schemas, tables, and constraints...');

    // 1.1 users
    await client.query(`
      ALTER TABLE users 
      ADD COLUMN IF NOT EXISTS specialization_subject_id VARCHAR(36) REFERENCES subjects(id) ON DELETE SET NULL;
    `);

    // 1.1b password_reset_tokens
    await client.query(`
      ALTER TABLE password_reset_tokens
      ADD COLUMN IF NOT EXISTS attempt_count INTEGER NOT NULL DEFAULT 0;
    `);

    // 1.2 institute_settings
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

    // 1.3 academic_groups
    await client.query(`
      ALTER TABLE academic_groups 
      ADD COLUMN IF NOT EXISTS class_code VARCHAR(50),
      ADD COLUMN IF NOT EXISTS stream VARCHAR(100),
      ADD COLUMN IF NOT EXISTS badge_color VARCHAR(30),
      ADD COLUMN IF NOT EXISTS cambridge_stage VARCHAR(50) DEFAULT 'ADVANCED',
      ADD COLUMN IF NOT EXISTS year_group VARCHAR(50) DEFAULT 'Year 12';
    `);

    // 1.4 academic_terms
    await client.query(`
      ALTER TABLE academic_terms 
      ADD COLUMN IF NOT EXISTS academic_group_id VARCHAR(36) REFERENCES academic_groups(id) ON DELETE CASCADE,
      ADD COLUMN IF NOT EXISTS status VARCHAR(30) DEFAULT 'in-progress',
      ADD COLUMN IF NOT EXISTS cycle_code VARCHAR(100),
      ADD COLUMN IF NOT EXISTS date_note VARCHAR(150),
      ADD COLUMN IF NOT EXISTS is_current_session BOOLEAN DEFAULT FALSE;
    `);

    // 1.5 assignments
    await client.query(`
      ALTER TABLE assignments 
      ADD COLUMN IF NOT EXISTS question_paper_name VARCHAR(255),
      ADD COLUMN IF NOT EXISTS question_paper_url TEXT,
      ADD COLUMN IF NOT EXISTS question_paper_size BIGINT;
    `);

    // 1.6 mcq_questions
    await client.query(`
      ALTER TABLE mcq_questions 
      ADD COLUMN IF NOT EXISTS title VARCHAR(255),
      ADD COLUMN IF NOT EXISTS allocated_marks INT DEFAULT 1,
      ADD COLUMN IF NOT EXISTS image_url TEXT,
      ADD COLUMN IF NOT EXISTS solution_rationale TEXT,
      ADD COLUMN IF NOT EXISTS explanation TEXT;
    `);

    // 1.7 submission_versions
    await client.query(`
      ALTER TABLE submission_versions 
      ADD COLUMN IF NOT EXISTS note_text TEXT;
    `);

    // 1.8 subjects
    await client.query(`
      ALTER TABLE subjects 
      ADD COLUMN IF NOT EXISTS exam_board VARCHAR(50) DEFAULT 'CAIE',
      ADD COLUMN IF NOT EXISTS key_stage VARCHAR(20) DEFAULT 'KS4',
      ADD COLUMN IF NOT EXISTS pathway VARCHAR(100),
      ADD COLUMN IF NOT EXISTS assessment_model VARCHAR(50) DEFAULT 'LINEAR',
      ADD COLUMN IF NOT EXISTS grading_scale VARCHAR(50) DEFAULT 'A*_TO_G',
      ADD COLUMN IF NOT EXISTS credit_hours INT DEFAULT 4;
    `);

    // 1.9 teacher_assignments & student_group_assignments constraints
    await client.query(`
      ALTER TABLE teacher_assignments ALTER COLUMN teacher_id DROP NOT NULL;
      ALTER TABLE teacher_assignments DROP CONSTRAINT IF EXISTS uq_teacher_subject_group;
      ALTER TABLE teacher_assignments DROP CONSTRAINT IF EXISTS uq_class_subject_year;
      ALTER TABLE teacher_assignments ADD CONSTRAINT uq_class_subject_year UNIQUE (academic_group_id, subject_id, academic_year_id);

      ALTER TABLE student_group_assignments DROP CONSTRAINT IF EXISTS uq_student_group_year;
      ALTER TABLE student_group_assignments DROP CONSTRAINT IF EXISTS uq_student_year_group;
      ALTER TABLE student_group_assignments ADD CONSTRAINT uq_student_year_group UNIQUE (student_id, academic_year_id);
    `);

    // 1.10 academic_weeks table & topics columns (TC-WTM-02, TC-WTM-03, TC-WTM-04)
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
      ALTER TABLE topics 
      ADD COLUMN IF NOT EXISTS academic_week_id VARCHAR(36) REFERENCES academic_weeks(id) ON DELETE SET NULL,
      ADD COLUMN IF NOT EXISTS week_number INT;
      
      DO $$
      BEGIN
        IF NOT EXISTS (
          SELECT 1 FROM pg_constraint WHERE conname = 'uq_subject_topic_name'
        ) THEN
          ALTER TABLE topics ADD CONSTRAINT uq_subject_topic_name UNIQUE (subject_id, name);
        END IF;
      END $$;
    `);

    console.log('[2/5] All tables & constraints verified 100%.');

    // Step 2: Clean out ALL mock / test / dummy data
    console.log('[3/5] Purging all dummy test data (classes, enrollments, topics, assignments, submissions)...');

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
        physical_exam_marks, 
        term_reports, 
        attendance_records, 
        attendance_student_mappings, 
        attendance_integration_logs, 
        notifications,
        notification_recipients,
        teacher_assignments, 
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
    console.log('[3/5] All dummy records and non-admin users purged cleanly.');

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
      INSERT INTO academic_years (id, year_name, is_active)
      VALUES ('ay_2026', 'Academic Year 2026', TRUE)
      ON CONFLICT (year_name) DO UPDATE SET is_active = TRUE;
    `);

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

    // Step 7: Academic Terms for 2026 (Term 1 & Term 2)
    console.log('[4/5] Initializing Academic Terms & Syllabus Weeks for Academic Year 2026...');
    await client.query(`
      INSERT INTO academic_terms (id, academic_year_id, academic_group_id, name, cycle_code, start_date, end_date, is_current_session, status, date_note)
      VALUES
        ('term_global_t1', 'ay_2026', NULL, 'TERM 1', '2026 T1', '2026-01-10', '2026-04-10', true, 'in-progress', 'Term Opening to Mid-Year'),
        ('term_global_t2', 'ay_2026', NULL, 'TERM 2', '2026 T2', '2026-05-05', '2026-08-15', false, 'scheduled', 'Second Term Session')
      ON CONFLICT (id) DO UPDATE SET
        is_current_session = EXCLUDED.is_current_session,
        status = EXCLUDED.status;
    `);

    // Seed Standard Academic Weeks (Weeks 1 to 12) for Term 1
    const termStart = new Date('2026-01-10');
    for (let w = 1; w <= 12; w++) {
      const weekId = `wk_global_t1_${w}`;
      const wStart = new Date(termStart.getTime() + (w - 1) * 7 * 86400000);
      const wEnd = new Date(wStart.getTime() + 6 * 86400000);
      await client.query(`
        INSERT INTO academic_weeks (id, academic_term_id, week_number, title, start_date, end_date, created_at)
        VALUES ($1, 'term_global_t1', $2, $3, $4, $5, NOW())
        ON CONFLICT (academic_term_id, week_number) DO UPDATE SET
          title = EXCLUDED.title,
          start_date = EXCLUDED.start_date,
          end_date = EXCLUDED.end_date;
      `, [weekId, w, `Week ${w}: Syllabus Progression`, wStart.toISOString().split('T')[0], wEnd.toISOString().split('T')[0]]);
    }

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
