import { getLocalDateString } from '@lpf/shared';
import { query } from './index';

const PASSWORD_HASH = '$2a$10$nr7xZyS6QIXcf8pJlxSpa.9YYLHvAtinEpAOYfhQzpizKOfdecbNK'; // Password123!

export async function seedLargeSystem() {
  console.log('=== STARTING COMPLETE LARGE-SCALE LMS SEEDING ===');

  // 0. Clean old test data (preserving admin@lpf.lk)
  console.log('0. Cleaning legacy non-admin test data...');
  await query(`DELETE FROM users WHERE role != 'ADMIN' AND email != 'admin@lpf.lk';`);
  await query(`DELETE FROM academic_groups;`);
  await query(`DELETE FROM academic_terms;`);

  // Ensure Admin exists
  await query(`
    INSERT INTO users (id, email, password_hash, first_name, last_name, role, is_active, created_at, updated_at)
    VALUES ('usr_admin_01', 'admin@lpf.lk', $1, 'System', 'Administrator', 'ADMIN', true, NOW(), NOW())
    ON CONFLICT (email) DO UPDATE SET password_hash = $1, is_active = true, role = 'ADMIN';
  `, [PASSWORD_HASH]);

  // 1. Institute Settings
  console.log('1. Setting up Institute Profile...');
  await query(`
    INSERT INTO institute_settings (id, name, logo_url, primary_color, email, telephone, hotline, address, website, motto)
    VALUES (
      'inst_lpf_01',
      'LPF Academy of Higher Education',
      '/uploads/materials/InterbankFundTransfer.PDF',
      '#7655C9',
      'admin@lpf.lk',
      '+94 11 234 5678',
      '+94 77 123 4567',
      'No. 45, Cambridge Avenue, Colombo 07, Sri Lanka',
      'https://lpf.lk',
      'Excellence in Cambridge International Education'
    )
    ON CONFLICT (id) DO UPDATE SET
      name = EXCLUDED.name,
      primary_color = EXCLUDED.primary_color,
      email = EXCLUDED.email,
      telephone = EXCLUDED.telephone,
      motto = EXCLUDED.motto;
  `);

  // 2. Academic Year 2026
  console.log('2. Setting up Academic Year 2026...');
  await query(`
    INSERT INTO academic_years (id, year_name, is_active, created_at)
    VALUES ('ay_2026', 'Academic Year 2026', true, NOW())
    ON CONFLICT (id) DO UPDATE SET is_active = true;
  `);

  // 3. Academic Levels & 5 Distinct Class Cohorts
  console.log('3. Setting up Academic Levels & 5 Distinct Class Cohorts...');
  await query(`
    INSERT INTO academic_levels (id, custom_name, created_at)
    VALUES
      ('lvl_1793471000322', 'Cambridge Upper Secondary / IGCSE (Years 10–11)', NOW()),
      ('lvl_1793292222027', 'Cambridge Advanced / Sixth Form (Years 12–13)', NOW())
    ON CONFLICT (id) DO NOTHING;
  `);

  const groups = [
    {
      id: 'grp_10a',
      class_code: 'LPF-IGCSE-10A',
      custom_name: 'Year 10-A (Cambridge IGCSE)',
      year_group: 'Year 10',
      stream: 'STEM & General Sciences',
      badge_color: 'emerald',
      cambridge_stage: 'IGCSE',
      level_id: 'lvl_1793471000322',
    },
    {
      id: 'grp_10b',
      class_code: 'LPF-IGCSE-10B',
      custom_name: 'Year 10-B (Cambridge IGCSE)',
      year_group: 'Year 10',
      stream: 'Computing & Information Tech',
      badge_color: 'blue',
      cambridge_stage: 'IGCSE',
      level_id: 'lvl_1793471000322',
    },
    {
      id: 'grp_11a',
      class_code: 'LPF-IGCSE-11A',
      custom_name: 'Year 11-A (Cambridge IGCSE)',
      year_group: 'Year 11',
      stream: 'Bio-Sciences & Pre-Med',
      badge_color: 'cyan',
      cambridge_stage: 'IGCSE',
      level_id: 'lvl_1793471000322',
    },
    {
      id: 'grp_12a',
      class_code: 'LPF-AL-12A',
      custom_name: 'Year 12-A (Advanced Level)',
      year_group: 'Year 12 (AS Level)',
      stream: 'Physical Sciences & Engineering',
      badge_color: 'purple',
      cambridge_stage: 'ADVANCED',
      level_id: 'lvl_1793292222027',
    },
    {
      id: 'grp_13a',
      class_code: 'LPF-AL-13A',
      custom_name: 'Year 13-A (Advanced Level)',
      year_group: 'Year 13 (A2 Level)',
      stream: 'Pure Mathematics & Computing',
      badge_color: 'amber',
      cambridge_stage: 'ADVANCED',
      level_id: 'lvl_1793292222027',
    },
  ];

  for (const g of groups) {
    await query(`
      INSERT INTO academic_groups (id, academic_year_id, class_code, custom_name, year_group, stream, badge_color, cambridge_stage, academic_level_id, created_at)
      VALUES ($1, 'ay_2026', $2, $3, $4, $5, $6, $7, $8, NOW())
      ON CONFLICT (id) DO UPDATE SET
        academic_year_id = EXCLUDED.academic_year_id,
        class_code = EXCLUDED.class_code,
        custom_name = EXCLUDED.custom_name,
        year_group = EXCLUDED.year_group,
        stream = EXCLUDED.stream,
        badge_color = EXCLUDED.badge_color,
        cambridge_stage = EXCLUDED.cambridge_stage;
    `, [g.id, g.class_code, g.custom_name, g.year_group, g.stream, g.badge_color, g.cambridge_stage, g.level_id]);

    // Create Term 1 (In Progress, Current) and Term 2 (Scheduled) for this class
    await query(`
      INSERT INTO academic_terms (id, academic_year_id, academic_group_id, name, cycle_code, start_date, end_date, is_current_session, status, date_note)
      VALUES
        ($1, 'ay_2026', $2, 'TERM 1', '2026 T1', '2026-01-10', '2026-04-10', true, 'in-progress', 'Term Opening to Mid-Year'),
        ($3, 'ay_2026', $2, 'TERM 2', '2026 T2', '2026-05-05', '2026-08-15', false, 'scheduled', 'Second Term Session')
      ON CONFLICT (academic_year_id, academic_group_id, name) DO UPDATE SET
        is_current_session = EXCLUDED.is_current_session,
        status = EXCLUDED.status;
    `, [`term_${g.id}_t1`, g.id, `term_${g.id}_t2`]);
  }

  // Global term fallback
  await query(`
    INSERT INTO academic_terms (id, academic_year_id, academic_group_id, name, cycle_code, start_date, end_date, is_current_session, status, date_note)
    VALUES
      ('term_global_t1', 'ay_2026', NULL, 'TERM 1', '2026 T1', '2026-01-10', '2026-04-10', true, 'in-progress', 'Term Opening to Mid-Year')
    ON CONFLICT (academic_year_id, academic_group_id, name) DO NOTHING;
  `);

  // Seed Academic Weeks 1 to 12 for all Term 1 sessions
  console.log('3.1 Seeding Academic Weeks 1 to 12 for Term Sessions...');
  for (const g of groups) {
    const termId = `term_${g.id}_t1`;
    const termStart = new Date('2026-01-10');
    for (let w = 1; w <= 12; w++) {
      const weekId = `wk_${g.id}_t1_${w}`;
      const wStart = new Date(termStart.getTime() + (w - 1) * 7 * 86400000);
      const wEnd = new Date(wStart.getTime() + 6 * 86400000);
      await query(`
        INSERT INTO academic_weeks (id, academic_term_id, week_number, title, start_date, end_date, created_at)
        VALUES ($1, $2, $3, $4, $5, $6, NOW())
        ON CONFLICT (academic_term_id, week_number) DO UPDATE SET
          title = EXCLUDED.title,
          start_date = EXCLUDED.start_date,
          end_date = EXCLUDED.end_date;
      `, [weekId, termId, w, `Week ${w}: Syllabus Progression`, wStart.toISOString().split('T')[0], wEnd.toISOString().split('T')[0]]);
    }
  }

  // Global term weeks
  for (let w = 1; w <= 12; w++) {
    const weekId = `wk_global_t1_${w}`;
    const termStart = new Date('2026-01-10');
    const wStart = new Date(termStart.getTime() + (w - 1) * 7 * 86400000);
    const wEnd = new Date(wStart.getTime() + 6 * 86400000);
    await query(`
      INSERT INTO academic_weeks (id, academic_term_id, week_number, title, start_date, end_date, created_at)
      VALUES ($1, 'term_global_t1', $2, $3, $4, $5, NOW())
      ON CONFLICT (academic_term_id, week_number) DO UPDATE SET
        title = EXCLUDED.title,
        start_date = EXCLUDED.start_date,
        end_date = EXCLUDED.end_date;
    `, [weekId, w, `Week ${w}: Syllabus Progression`, wStart.toISOString().split('T')[0], wEnd.toISOString().split('T')[0]]);
  }

  // 3.2 Ensure required Cambridge subjects exist before teacher assignments
  const requiredSubjects = [
    ['sbj_caie_0620', 'Cambridge IGCSE Chemistry', '0620', 'IGCSE Chemistry syllabus'],
    ['sbj_caie_9701', 'Cambridge International AS & A Level Chemistry', '9701', 'A Level Chemistry syllabus'],
    ['sbj_caie_0625', 'Cambridge IGCSE Physics', '0625', 'IGCSE Physics syllabus'],
    ['sbj_caie_9702', 'Cambridge International AS & A Level Physics', '9702', 'A Level Physics syllabus'],
    ['sbj_caie_0610', 'Cambridge IGCSE Biology', '0610', 'IGCSE Biology syllabus'],
    ['sbj_caie_0580', 'Cambridge IGCSE Mathematics', '0580', 'IGCSE Mathematics syllabus'],
    ['sbj_caie_9709', 'Cambridge International AS & A Level Mathematics', '9709', 'A Level Mathematics syllabus'],
    ['sbj_caie_0478', 'Cambridge IGCSE Computer Science', '0478', 'IGCSE Computer Science syllabus'],
    ['sbj_caie_0500', 'Cambridge IGCSE First Language English', '0500', 'IGCSE First Language English syllabus'],
    ['sbj_caie_9618', 'Cambridge International AS & A Level Computer Science', '9618', 'A Level Computer Science syllabus'],
  ] as const;
  for (const [sId, sName, sCode, sDesc] of requiredSubjects) {
    await query(
      `INSERT INTO subjects (id, name, code, description)
       VALUES ($1, $2, $3, $4)
       ON CONFLICT (id) DO NOTHING;`,
      [sId, sName, sCode, sDesc]
    );
  }

  // 4. Create 5 Teachers
  console.log('4. Creating 5 Certified Cambridge Teachers...');
  const teachers = [
    {
      id: 'usr_teacher_01',
      email: 'thejaka@lpf.lk',
      first_name: 'Thejaka',
      last_name: 'Senevirathna',
      assignments: [
        { subjectId: 'sbj_caie_0620', groupId: 'grp_10a' },
        { subjectId: 'sbj_caie_9701', groupId: 'grp_12a' },
      ],
    },
    {
      id: 'usr_teacher_02',
      email: 'nirmal@lpf.lk',
      first_name: 'Nirmal',
      last_name: 'Perera',
      assignments: [
        { subjectId: 'sbj_caie_0625', groupId: 'grp_10b' },
        { subjectId: 'sbj_caie_9702', groupId: 'grp_12a' },
      ],
    },
    {
      id: 'usr_teacher_03',
      email: 'anoma@lpf.lk',
      first_name: 'Anoma',
      last_name: 'Wijesinghe',
      assignments: [
        { subjectId: 'sbj_caie_0610', groupId: 'grp_11a' },
      ],
    },
    {
      id: 'usr_teacher_04',
      email: 'kavinda.fernando@lpf.lk',
      first_name: 'Kavinda',
      last_name: 'Fernando',
      assignments: [
        { subjectId: 'sbj_caie_0580', groupId: 'grp_10a' },
        { subjectId: 'sbj_caie_9709', groupId: 'grp_13a' },
      ],
    },
    {
      id: 'usr_teacher_05',
      email: 'dinuka@lpf.lk',
      first_name: 'Dinuka',
      last_name: 'Jayawardena',
      assignments: [
        { subjectId: 'sbj_caie_0478', groupId: 'grp_10b' },
        { subjectId: 'sbj_caie_9618', groupId: 'grp_13a' },
      ],
    },
  ];

  for (const t of teachers) {
    await query(`
      INSERT INTO users (id, email, password_hash, first_name, last_name, role, is_active, created_at, updated_at)
      VALUES ($1, $2, $3, $4, $5, 'TEACHER', true, NOW(), NOW())
      ON CONFLICT (email) DO UPDATE SET
        first_name = EXCLUDED.first_name,
        last_name = EXCLUDED.last_name,
        password_hash = $3,
        role = 'TEACHER',
        is_active = true;
    `, [t.id, t.email, PASSWORD_HASH, t.first_name, t.last_name]);

    // Assign to teacher_assignments (Strict Level Mapping)
    for (const a of t.assignments) {
      const taId = `ta_${t.id.slice(12)}_${a.subjectId.slice(9)}_${a.groupId.slice(4)}`;
      await query(`
        INSERT INTO teacher_assignments (id, teacher_id, subject_id, academic_group_id, academic_year_id, created_at)
        VALUES ($1, $2, $3, $4, 'ay_2026', NOW())
        ON CONFLICT (id) DO NOTHING;
      `, [taId, t.id, a.subjectId, a.groupId]);
    }
  }

  // 5. Create 50 Students (10 students per class)
  console.log('5. Creating 50 Active Students (10 Per Class)...');
  const studentNames = [
    // Class 1 (Year 10-A): 1 - 10
    ['Kavindi', 'Perera'], ['Tharindu', 'Alwis'], ['Nethmi', 'Jayasinghe'], ['Ravindu', 'Silva'], ['Sanduni', 'Gunawardena'],
    ['Chamath', 'Bandara'], ['Dulani', 'Fernando'], ['Heshan', 'Dias'], ['Isuri', 'Mendis'], ['Janith', 'Abeyratne'],
    // Class 2 (Year 10-B): 11 - 20
    ['Kasun', 'Senanayake'], ['Liyana', 'De Silva'], ['Minoli', 'Ranasinghe'], ['Nuwan', 'Karunaratne'], ['Oshadha', 'Gamage'],
    ['Pabasarani', 'Jayakody'], ['Rumesh', 'Fonseka'], ['Shehan', 'Wickramasinghe'], ['Thilini', 'Rajapaksha'], ['Udara', 'Ekanayake'],
    // Class 3 (Year 11-A): 21 - 30
    ['Vihanga', 'Samarasinghe'], ['Wathsala', 'Liyanage'], ['Yohan', 'Perera'], ['Zahra', 'Mansoor'], ['Akash', 'Jayawardena'],
    ['Binara', 'Gunaratne'], ['Chalani', 'Kariyawasam'], ['Danuka', 'Jayatillake'], ['Eranda', 'Mallawarachchi'], ['Fathima', 'Rizwan'],
    // Class 4 (Year 12-A): 31 - 40
    ['Sahan', 'Wijerathne'], ['Kavindu', 'Sathsara'], ['Amaya', 'Senaratne'], ['Bhanuka', 'Dissanayake'], ['Chathurika', 'Peiris'],
    ['Dineth', 'Subasinghe'], ['Enoka', 'Gunasekara'], ['Fazal', 'Ahamed'], ['Gayan', 'Athukorala'], ['Harini', 'Madushani'],
    // Class 5 (Year 13-A): 41 - 50
    ['Imran', 'Nazir'], ['Jehan', 'Rodrigo'], ['Keshara', 'Samaraweera'], ['Lakshan', 'Premaratne'], ['Malithi', 'Ratnayake'],
    ['Naveen', 'Wickrama'], ['Oshadi', 'Kaluarachchi'], ['Praneeth', 'Kulathunga'], ['Rukshani', 'Attanayake'], ['Sajith', 'Premadasa']
  ];

  const studentUserIds: { id: string; padNum: string; name: string; email: string; groupIndex: number }[] = [];

  for (let i = 0; i < studentNames.length; i++) {
    const num = i + 1;
    const padNum = String(num).padStart(2, '0');
    const [firstName, lastName] = studentNames[i];
    const isSpecialSahan = (i === 30); // Student #31
    const email = isSpecialSahan ? 'wijerathnesahan93@gmail.com' : `student${padNum}@lpf.lk`;
    const stuId = `usr_student_${padNum}`;
    const groupIndex = Math.floor(i / 10); // 0 to 4
    const targetGroup = groups[groupIndex];

    await query(`
      INSERT INTO users (id, email, password_hash, first_name, last_name, role, is_active, created_at, updated_at)
      VALUES ($1, $2, $3, $4, $5, 'STUDENT', true, NOW(), NOW())
      ON CONFLICT (email) DO UPDATE SET
        first_name = EXCLUDED.first_name,
        last_name = EXCLUDED.last_name,
        password_hash = $3,
        role = 'STUDENT',
        is_active = true;
    `, [stuId, email, PASSWORD_HASH, firstName, lastName]);

    studentUserIds.push({ id: stuId, padNum, name: `${firstName} ${lastName}`, email, groupIndex });

    // Link to student_group_assignments
    const sgaId = `sga_${padNum}_${targetGroup.id.slice(4)}`; // e.g. sga_01_10a
    await query(`
      INSERT INTO student_group_assignments (id, student_id, academic_group_id, academic_year_id, is_active, created_at)
      VALUES ($1, $2, $3, 'ay_2026', true, NOW())
      ON CONFLICT (id) DO UPDATE SET is_active = true, academic_group_id = $3;
    `, [sgaId, stuId, targetGroup.id]);

    // Link subject enrollments based on class group
    let enrolledSubjectIds: string[] = [];
    if (groupIndex === 0) enrolledSubjectIds = ['sbj_caie_0620', 'sbj_caie_0580']; // 10-A: Chem + Maths
    if (groupIndex === 1) enrolledSubjectIds = ['sbj_caie_0625', 'sbj_caie_0478']; // 10-B: Phys + CS
    if (groupIndex === 2) enrolledSubjectIds = ['sbj_caie_0610', 'sbj_caie_0500']; // 11-A: Bio + Eng
    if (groupIndex === 3) enrolledSubjectIds = ['sbj_caie_9701', 'sbj_caie_9702']; // 12-A: AS Chem + AS Phys
    if (groupIndex === 4) enrolledSubjectIds = ['sbj_caie_9709', 'sbj_caie_9618']; // 13-A: A2 Maths + A2 CS

    for (const sbjId of enrolledSubjectIds) {
      const seId = `se_${padNum}_${sbjId.slice(9)}`; // e.g. se_01_0620
      await query(`
        INSERT INTO subject_enrollments (id, student_id, subject_id, academic_year_id, created_at)
        VALUES ($1, $2, $3, 'ay_2026', NOW())
        ON CONFLICT (id) DO NOTHING;
      `, [seId, stuId, sbjId]);
    }
  }

  // 6. Topics & Subtopics
  console.log('6. Seeding Comprehensive Syllabus Topics & Subtopics...');
  const topicsData = [
    { id: 'top_10a_chem', subjectId: 'sbj_caie_0620', name: 'Atoms, Elements & Periodic Trends', weekNumber: 1, weekId: 'wk_grp_10a_t1_1' },
    { id: 'top_10b_cs', subjectId: 'sbj_caie_0478', name: 'Binary Logic & Computer Architecture', weekNumber: 2, weekId: 'wk_grp_10b_t1_2' },
    { id: 'top_11a_bio', subjectId: 'sbj_caie_0610', name: 'Cell Membrane Transport & Osmosis', weekNumber: 3, weekId: 'wk_grp_11a_t1_3' },
    { id: 'top_12a_chem', subjectId: 'sbj_caie_9701', name: 'Chemical Bonding & Lattice Enthalpy', weekNumber: 4, weekId: 'wk_grp_12a_t1_4' },
    { id: 'top_13a_math', subjectId: 'sbj_caie_9709', name: 'Differential Calculus & Complex Numbers', weekNumber: 5, weekId: 'wk_grp_13a_t1_5' },
  ];

  for (const t of topicsData) {
    await query(`
      INSERT INTO topics (id, subject_id, name, week_number, academic_week_id, created_at)
      VALUES ($1, $2, $3, $4, $5, NOW())
      ON CONFLICT (id) DO UPDATE SET name = EXCLUDED.name, week_number = EXCLUDED.week_number, academic_week_id = EXCLUDED.academic_week_id;
    `, [t.id, t.subjectId, t.name, t.weekNumber || 1, t.weekId || null]);

    const subtopicId = `sub_${t.id}_01`;
    await query(`
      INSERT INTO subtopics (id, topic_id, name, created_at)
      VALUES ($1, $2, $3, NOW())
      ON CONFLICT (id) DO UPDATE SET name = EXCLUDED.name;
    `, [subtopicId, t.id, `${t.name} - Core Mechanics & Applications`]);
  }

  // 7. Learning Materials per Class Group (Strict class separation)
  console.log('7. Seeding Real Learning Materials per Class Group...');
  for (let i = 0; i < groups.length; i++) {
    const grp = groups[i];
    const top = topicsData[i];
    const teacher = teachers[i];
    const matId = `mat_${grp.id}_pack`;

    await query(`
      INSERT INTO learning_materials (id, title, description, created_by, academic_group_id, subtopic_id, created_at, updated_at)
      VALUES (
        $1,
        $2,
        $3,
        $4,
        $5,
        $6,
        NOW(),
        NOW()
      )
      ON CONFLICT (id) DO UPDATE SET
        title = EXCLUDED.title,
        academic_group_id = EXCLUDED.academic_group_id;
    `, [
      matId,
      `${grp.custom_name} - Cambridge Study Pack`,
      `Official Cambridge syllabus companion covering key formulas, worked theoretical examples, and specimen examination paper questions.`,
      teacher.id,
      grp.id,
      `sub_${top.id}_01`
    ]);

    // Attach file
    const lmfId = `lmf_${grp.id}_01`;
    await query(`
      INSERT INTO learning_material_files (id, material_id, file_name, file_url, file_size_bytes, mime_type, created_at)
      VALUES (
        $1,
        $2,
        'InterbankFundTransfer.PDF',
        '/uploads/materials/InterbankFundTransfer.PDF',
        31110,
        'application/pdf',
        NOW()
      )
      ON CONFLICT (id) DO NOTHING;
    `, [lmfId, matId]);
  }

  // 8. Assignments (1 MCQ Quiz + 1 Essay Task for EACH of the 5 classes = 10 Assignments)
  console.log('8. Creating 10 Cambridge MCQ & Structured Essay Assignments...');
  const assignmentsList = [
    // Class 1 (Year 10-A)
    {
      mcqId: 'asg_10a_mcq',
      mcqTitle: 'Year 10 Chemistry: Periodicity & Electronic Configuration MCQ Quiz',
      essayId: 'asg_10a_essay',
      essayTitle: 'Year 10 Chemistry: Stoichiometry & Gas Laws Structured Paper',
      grpId: 'grp_10a',
      sbjId: 'sbj_caie_0620',
      topId: 'top_10a_chem',
      teacherId: 'usr_teacher_01',
    },
    // Class 2 (Year 10-B)
    {
      mcqId: 'asg_10b_mcq',
      mcqTitle: 'Year 10 Computer Science: Logic Gates & Truth Tables MCQ Challenge',
      essayId: 'asg_10b_essay',
      essayTitle: 'Year 10 Computer Science: Python Algorithm Design & Flowcharts',
      grpId: 'grp_10b',
      sbjId: 'sbj_caie_0478',
      topId: 'top_10b_cs',
      teacherId: 'usr_teacher_05',
    },
    // Class 3 (Year 11-A)
    {
      mcqId: 'asg_11a_mcq',
      mcqTitle: 'Year 11 Biology: Cell Membrane Diffusion & Osmosis MCQ Test',
      essayId: 'asg_11a_essay',
      essayTitle: 'Year 11 Biology: Human Circulatory & Respiratory Systems Extended Essay',
      grpId: 'grp_11a',
      sbjId: 'sbj_caie_0610',
      topId: 'top_11a_bio',
      teacherId: 'usr_teacher_03',
    },
    // Class 4 (Year 12-A)
    {
      mcqId: 'asg_12a_mcq',
      mcqTitle: 'Year 12 Chemistry: AS Energetics & Born-Haber Cycles Diagnostic MCQ',
      essayId: 'asg_12a_essay',
      essayTitle: 'Year 12 Chemistry: Chemical Bonding & Lattice Energy Structured Paper',
      grpId: 'grp_12a',
      sbjId: 'sbj_caie_9701',
      topId: 'top_12a_chem',
      teacherId: 'usr_teacher_01',
    },
    // Class 5 (Year 13-A)
    {
      mcqId: 'asg_13a_mcq',
      mcqTitle: 'Year 13 Mathematics: Pure Mathematics 3 Integration & Vectors Quiz',
      essayId: 'asg_13a_essay',
      essayTitle: 'Year 13 Mathematics: Differential Equations & Mathematical Modelling Project',
      grpId: 'grp_13a',
      sbjId: 'sbj_caie_9709',
      topId: 'top_13a_math',
      teacherId: 'usr_teacher_04',
    },
  ];

  for (const a of assignmentsList) {
    const classTermId = `term_${a.grpId}_t1`;

    // 1. MCQ Assignment
    await query(`
      INSERT INTO assignments (
        id, title, instructions, assignment_type, deadline, max_mark, is_published,
        subject_id, academic_group_id, academic_term_id, topic_id, created_by, created_at, published_at
      )
      VALUES (
        $1, $2,
        'Attempt all questions under timed test conditions. Select exactly one best answer per question.',
        'MCQ',
        NOW() + INTERVAL '14 days',
        30.00,
        true,
        $3, $4, $5, $6, $7, NOW(), NOW()
      )
      ON CONFLICT (id) DO UPDATE SET
        title = EXCLUDED.title,
        academic_group_id = EXCLUDED.academic_group_id,
        academic_term_id = EXCLUDED.academic_term_id,
        is_published = true;
    `, [a.mcqId, a.mcqTitle, a.sbjId, a.grpId, classTermId, a.topId, a.teacherId]);

    // Seed 3 questions per MCQ
    const questions = [
      {
        qId: `q_${a.mcqId}_1`,
        title: 'Core Concept Definition & Theory',
        text: 'Which of the following statements represents the fundamental scientific principle governing this syllabus unit?',
        optA: 'Option A: The reaction/process is determined by energy conservation and minimum entropy change.',
        optB: 'Option B: The primary transition states exhibit higher potential activation barrier.',
        optC: 'Option C: State variables depend exclusively on initial and final boundary equilibrium conditions.',
        optD: 'Option D: Kinetic pathways are independent of ambient reaction temperature.',
        correct: 'C',
        rationale: 'In accordance with Cambridge principles, state functions are independent of path.',
      },
      {
        qId: `q_${a.mcqId}_2`,
        title: 'Analytical Calculation & Data Interpretation',
        text: 'Given standard experimental parameters, calculate the net theoretical yield or rate constant under standard laboratory conditions:',
        optA: 'Option A: 2.45 × 10^-3 units',
        optB: 'Option B: 8.92 × 10^-2 units',
        optC: 'Option C: 1.15 × 10^2 units',
        optD: 'Option D: 4.67 × 10^-1 units',
        correct: 'B',
        rationale: 'Direct substitution into the governing equation yields 8.92 × 10^-2 units.',
      },
      {
        qId: `q_${a.mcqId}_3`,
        title: 'Applied Examination Context & Problem Solving',
        text: 'When experimental anomalies are observed during laboratory testing, which corrective modification provides the most robust empirical outcome?',
        optA: 'Option A: Increase measurement frequency and apply statistical regression filtering.',
        optB: 'Option B: Ignore outlier measurements beyond two standard deviations.',
        optC: 'Option C: Recalibrate the primary sensors using multi-point reference calibration.',
        optD: 'Option D: Decrease sampling resolution to smooth high-frequency variances.',
        correct: 'C',
        rationale: 'Multi-point reference calibration ensures linearity across the measurement range.',
      },
    ];

    for (let qIdx = 0; qIdx < questions.length; qIdx++) {
      const q = questions[qIdx];
      await query(`
        INSERT INTO mcq_questions (
          id, assignment_id, topic_id, sort_order, title, question_text,
          option_a, option_b, option_c, option_d, correct_option, solution_rationale, allocated_marks, created_at
        )
        VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, 10.0, NOW())
        ON CONFLICT (id) DO UPDATE SET
          question_text = EXCLUDED.question_text,
          correct_option = EXCLUDED.correct_option;
      `, [q.qId, a.mcqId, a.topId, qIdx + 1, q.title, q.text, q.optA, q.optB, q.optC, q.optD, q.correct, q.rationale]);
    }

    // 2. Structured Essay Coursework Assignment
    await query(`
      INSERT INTO assignments (
        id, title, instructions, assignment_type, deadline, max_mark, is_published,
        subject_id, academic_group_id, academic_term_id, topic_id, created_by, created_at, published_at
      )
      VALUES (
        $1, $2,
        'Answer all structured questions in Section A and Section B. Provide detailed mathematical proofs, clearly annotated diagrams, and complete working. Submit your solution as a single legible PDF document.',
        'ESSAY',
        NOW() + INTERVAL '10 days',
        100.00,
        true,
        $3, $4, $5, $6, $7, NOW(), NOW()
      )
      ON CONFLICT (id) DO UPDATE SET
        title = EXCLUDED.title,
        academic_group_id = EXCLUDED.academic_group_id,
        academic_term_id = EXCLUDED.academic_term_id,
        is_published = true;
    `, [a.essayId, a.essayTitle, a.sbjId, a.grpId, classTermId, a.topId, a.teacherId]);
  }

  // 9. Rich Student Submissions & Diagnostic Tiers
  console.log('9. Generating 100+ Realistic Submissions across all 50 Students...');
  for (let grpIdx = 0; grpIdx < groups.length; grpIdx++) {
    const asg = assignmentsList[grpIdx];
    const classStudents = studentUserIds.filter(s => s.groupIndex === grpIdx);

    for (let sIdx = 0; sIdx < classStudents.length; sIdx++) {
      const stu = classStudents[sIdx];

      // A. MCQ Submission
      const mcqSubId = `sub_m_${asg.grpId.slice(4)}_${stu.padNum}`;
      let mcqScore = 30; // 100%
      let mcqPct = 100;
      let optAnswers = ['C', 'B', 'C']; // All correct

      if (sIdx >= 0 && sIdx <= 3) {
        // High Score (100%)
        mcqScore = 30;
        mcqPct = 100.0;
        optAnswers = ['C', 'B', 'C'];
      } else if (sIdx >= 4 && sIdx <= 6) {
        // Medium Score (66.7%)
        mcqScore = 20;
        mcqPct = 66.7;
        optAnswers = ['C', 'B', 'A']; // 2 correct, 1 wrong
      } else {
        // Low Score (33.3% -> Weak Topic!)
        mcqScore = 10;
        mcqPct = 33.3;
        optAnswers = ['A', 'B', 'D']; // 1 correct, 2 wrong
      }

      await query(`
        INSERT INTO submissions (
          id, assignment_id, student_id, status, current_attempt_number,
          final_score, final_percentage, final_feedback, graded_by, graded_at, created_at, updated_at
        )
        VALUES (
          $1, $2, $3, 'GRADED', 1,
          $4, $5, 'Automatic grading completed for Cambridge MCQ Diagnostic test.',
          $6, NOW(), NOW(), NOW()
        )
        ON CONFLICT (id) DO UPDATE SET
          final_score = EXCLUDED.final_score,
          final_percentage = EXCLUDED.final_percentage,
          status = 'GRADED';
      `, [mcqSubId, asg.mcqId, stu.id, mcqScore, mcqPct, asg.teacherId]);

      // Insert MCQ answers
      for (let qNo = 0; qNo < 3; qNo++) {
        const qId = `q_${asg.mcqId}_${qNo + 1}`;
        const pick = optAnswers[qNo];
        const isCorrect = (qNo === 0 && pick === 'C') || (qNo === 1 && pick === 'B') || (qNo === 2 && pick === 'C');
        const ansId = `ans_m_${asg.grpId.slice(4)}_${stu.padNum}_${qNo + 1}`;

        await query(`
          INSERT INTO mcq_submission_answers (id, submission_id, question_id, selected_option, is_correct, created_at)
          VALUES ($1, $2, $3, $4, $5, NOW())
          ON CONFLICT (id) DO UPDATE SET
            selected_option = EXCLUDED.selected_option,
            is_correct = EXCLUDED.is_correct;
        `, [ansId, mcqSubId, qId, pick, isCorrect]);
      }

      // B. Essay Coursework Submission
      const essaySubId = `sub_e_${asg.grpId.slice(4)}_${stu.padNum}`;

      if (sIdx <= 2) {
        // 1. Graded Essay Submissions
        const awardedMark = 75 + (sIdx * 8); // 75, 83, 91
        const feedback = sIdx === 2
          ? 'Exceptional mathematical rigor and clear analytical presentation. Comprehensive discussion of Cambridge evaluation points.'
          : 'Thorough answers with minor calculation discrepancies in part B. Overall strong subject mastery.';

        await query(`
          INSERT INTO submissions (
            id, assignment_id, student_id, status, current_attempt_number,
            final_score, final_percentage, final_feedback, graded_by, graded_at, created_at, updated_at
          )
          VALUES (
            $1, $2, $3, 'GRADED', 1,
            $4, $4, $5,
            $6, NOW() - INTERVAL '1 day', NOW() - INTERVAL '2 days', NOW()
          )
          ON CONFLICT (id) DO UPDATE SET
            final_score = EXCLUDED.final_score,
            final_percentage = EXCLUDED.final_percentage,
            status = 'GRADED';
        `, [essaySubId, asg.essayId, stu.id, awardedMark, feedback, asg.teacherId]);

        const verId = `ver_e_${asg.grpId.slice(4)}_${stu.padNum}_1`;
        await query(`
          INSERT INTO submission_versions (id, submission_id, attempt_number, submitted_at, note_text, teacher_feedback, awarded_mark, percentage)
          VALUES ($1, $2, 1, NOW() - INTERVAL '2 days', 'Please find attached my completed coursework submission.', $3, $4, $4)
          ON CONFLICT (id) DO NOTHING;
        `, [verId, essaySubId, feedback, awardedMark]);

        const fileId = `sf_e_${asg.grpId.slice(4)}_${stu.padNum}_1`;
        await query(`
          INSERT INTO submission_files (id, submission_version_id, file_name, file_url, file_size_bytes, mime_type, uploaded_at)
          VALUES ($1, $2, 'Kavindu_Wijerathne.pdf', '/uploads/coursework/Kavindu_Wijerathne.pdf', 739, 'application/pdf', NOW() - INTERVAL '2 days')
          ON CONFLICT (id) DO NOTHING;
        `, [fileId, verId]);

      } else if (sIdx >= 3 && sIdx <= 5) {
        // 2. Awaiting Mark Submissions (Populates Teacher Grading Hub!)
        await query(`
          INSERT INTO submissions (
            id, assignment_id, student_id, status, current_attempt_number,
            final_score, final_percentage, final_feedback, created_at, updated_at
          )
          VALUES (
            $1, $2, $3, 'SUBMITTED', 1,
            NULL, NULL, NULL, NOW() - INTERVAL '4 hours', NOW()
          )
          ON CONFLICT (id) DO UPDATE SET
            status = 'SUBMITTED',
            final_score = NULL,
            final_percentage = NULL;
        `, [essaySubId, asg.essayId, stu.id]);

        const verId = `ver_e_${asg.grpId.slice(4)}_${stu.padNum}_1`;
        await query(`
          INSERT INTO submission_versions (id, submission_id, attempt_number, submitted_at, note_text)
          VALUES ($1, $2, 1, NOW() - INTERVAL '4 hours', 'Coursework submission attached for teacher marking.')
          ON CONFLICT (id) DO NOTHING;
        `, [verId, essaySubId]);

        const fileId = `sf_e_${asg.grpId.slice(4)}_${stu.padNum}_1`;
        await query(`
          INSERT INTO submission_files (id, submission_version_id, file_name, file_url, file_size_bytes, mime_type, uploaded_at)
          VALUES ($1, $2, 'Kavindu_Wijerathne.pdf', '/uploads/coursework/Kavindu_Wijerathne.pdf', 739, 'application/pdf', NOW() - INTERVAL '4 hours')
          ON CONFLICT (id) DO NOTHING;
        `, [fileId, verId]);
      }
    }
  }

  // 10. Physical Exam Marks
  console.log('10. Recording Term Examination Scores for all 50 Students...');
  for (let i = 0; i < studentUserIds.length; i++) {
    const stu = studentUserIds[i];
    const grp = groups[stu.groupIndex];
    const classTermId = `term_${grp.id}_t1`;
    const markId = `pem_${grp.id.slice(4)}_${stu.padNum}`;
    // Realistic bell curve distribution: 55 to 95
    const score = 55 + Math.floor(((i * 7 + 13) % 41));

    await query(`
      INSERT INTO physical_exam_marks (
        id, student_id, subject_id, academic_group_id, academic_year_id, academic_term_id,
        awarded_mark, max_mark, recorded_by, created_at, updated_at
      )
      VALUES (
        $1, $2, $3, $4, 'ay_2026', $5,
        $6, 100.00, 'usr_teacher_01', NOW(), NOW()
      )
      ON CONFLICT (id) DO UPDATE SET
        awarded_mark = EXCLUDED.awarded_mark,
        academic_group_id = EXCLUDED.academic_group_id,
        academic_term_id = EXCLUDED.academic_term_id;
    `, [markId, stu.id, assignmentsList[stu.groupIndex].sbjId, grp.id, classTermId, score]);
  }

  // 11. Attendance Records (Last 5 Weekdays)
  console.log('11. Generating High-Density Attendance Records for all 50 Students...');
  const pastDays = [0, 1, 2, 3, 4]; // Weekdays
  for (const d of pastDays) {
    const dateStr = getLocalDateString(Date.now() - (d * 86400000));

    for (let i = 0; i < studentUserIds.length; i++) {
      const stu = studentUserIds[i];
      const attId = `att_${stu.padNum}_d${d}`;
      let status = 'PRESENT';
      let remarks = 'On-time morning arrival via Digital QR scanner.';

      if ((i + d) % 23 === 0) {
        status = 'ABSENT';
        remarks = 'Excused medical absence with parent notice.';
      } else if ((i + d) % 17 === 0) {
        status = 'PRESENT';
        remarks = 'Arrived 15 minutes late due to traffic congestion.';
      }

      await query(`
        INSERT INTO attendance_records (id, student_id, date, status, remarks, source, recorded_at)
        VALUES ($1, $2, $3, $4, $5, 'DIGITAL_QR', NOW() - ($6 * INTERVAL '1 day'))
        ON CONFLICT (id) DO NOTHING;
      `, [attId, stu.id, dateStr, status, remarks, d]);
    }
  }

  console.log('=== LARGE-SCALE SEEDING SUCCESSFULLY COMPLETED! ===');
}

if (require.main === module) {
  seedLargeSystem()
    .then(() => process.exit(0))
    .catch((err) => {
      console.error('Seeding error:', err);
      process.exit(1);
    });
}
