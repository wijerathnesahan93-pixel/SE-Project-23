import { query } from './index';

async function seedCambridgeSubjects() {
  console.log('[Seed] Ensuring subjects table schema has Cambridge attributes...');
  await query(`
    ALTER TABLE subjects 
    ADD COLUMN IF NOT EXISTS exam_board VARCHAR(50) DEFAULT 'CAIE',
    ADD COLUMN IF NOT EXISTS key_stage VARCHAR(20) DEFAULT 'KS4',
    ADD COLUMN IF NOT EXISTS pathway VARCHAR(100),
    ADD COLUMN IF NOT EXISTS assessment_model VARCHAR(50) DEFAULT 'LINEAR',
    ADD COLUMN IF NOT EXISTS grading_scale VARCHAR(50) DEFAULT 'A*_TO_G',
    ADD COLUMN IF NOT EXISTS credit_hours INT DEFAULT 4;
  `);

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

    // Cambridge O Level (KS4)
    { id: 'sbj_caie_1123', name: 'Cambridge O Level English Language', code: '1123', board: 'CAIE', stage: 'KS4', path: 'O Level - Languages', model: 'LINEAR', grade: 'A*_TO_E', hours: 5, desc: 'Comprehension, summary writing, and directed/continuous composition.' },
    { id: 'sbj_caie_4024', name: 'Cambridge O Level Mathematics (Syllabus D)', code: '4024', board: 'CAIE', stage: 'KS4', path: 'O Level - Mathematics', model: 'LINEAR', grade: 'A*_TO_E', hours: 5, desc: 'Number, algebra, geometry, mensuration, trigonometry, and statistics.' },
    { id: 'sbj_caie_5054', name: 'Cambridge O Level Physics', code: '5054', board: 'CAIE', stage: 'KS4', path: 'O Level - Sciences', model: 'LINEAR', grade: 'A*_TO_E', hours: 4, desc: 'Mechanics, thermal physics, waves, electricity, and atomic physics.' },
    { id: 'sbj_caie_5070', name: 'Cambridge O Level Chemistry', code: '5070', board: 'CAIE', stage: 'KS4', path: 'O Level - Sciences', model: 'LINEAR', grade: 'A*_TO_E', hours: 4, desc: 'Stoichiometry, electrochemistry, energetics, periodicity, and organic chemistry.' },
    { id: 'sbj_caie_5090', name: 'Cambridge O Level Biology', code: '5090', board: 'CAIE', stage: 'KS4', path: 'O Level - Sciences', model: 'LINEAR', grade: 'A*_TO_E', hours: 4, desc: 'Cell processes, plant and human physiology, genetics, and ecology.' },
    { id: 'sbj_caie_2210', name: 'Cambridge O Level Computer Science', code: '2210', board: 'CAIE', stage: 'KS4', path: 'O Level - Computing', model: 'LINEAR', grade: 'A*_TO_E', hours: 4, desc: 'Data representation, algorithms, programming, and computer systems.' },
    { id: 'sbj_caie_2281', name: 'Cambridge O Level Economics', code: '2281', board: 'CAIE', stage: 'KS4', path: 'O Level - Humanities', model: 'LINEAR', grade: 'A*_TO_E', hours: 4, desc: 'Resource allocation, microeconomic decision-makers, government macroeconomic policy.' },
    { id: 'sbj_caie_7115', name: 'Cambridge O Level Business Studies', code: '7115', board: 'CAIE', stage: 'KS4', path: 'O Level - Humanities', model: 'LINEAR', grade: 'A*_TO_E', hours: 4, desc: 'Business organization, marketing, operations, and financial accounting principles.' },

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

  console.log(`[Seed] Inserting/updating ${cambridgeSubjects.length} Cambridge subjects...`);
  for (const s of cambridgeSubjects) {
    await query(`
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

  // Ensure Cambridge Academic Levels exist
  const cambridgeLevels = [
    { id: 'lvl_cam_primary', name: 'Cambridge Primary (Years 1–6)' },
    { id: 'lvl_cam_lower_sec', name: 'Cambridge Lower Secondary (Years 7–9)' },
    { id: 'lvl_cam_igcse', name: 'Cambridge Upper Secondary / IGCSE (Years 10–11)' },
    { id: 'lvl_cam_advanced', name: 'Cambridge Advanced / Sixth Form (Years 12–13)' },
  ];

  for (const l of cambridgeLevels) {
    await query(`
      INSERT INTO academic_levels (id, custom_name)
      VALUES ($1, $2)
      ON CONFLICT (custom_name) DO NOTHING;
    `, [l.id, l.name]);
  }

  const subjCount = await query('SELECT count(*) FROM subjects');
  const levelCount = await query('SELECT count(*) FROM academic_levels');
  console.log(`[Seed Complete] Total subjects: ${subjCount.rows[0].count}, Academic levels: ${levelCount.rows[0].count}`);
  process.exit(0);
}

seedCambridgeSubjects().catch((err) => {
  console.error('[Seed Error]', err);
  process.exit(1);
});
