import { query } from '../db';

export async function seedAttendanceData() {
  console.log('Seeding Attendance Data...');

  // 1. Ensure Cambridge Academic Levels exist
  await query(`
    INSERT INTO academic_levels (id, custom_name)
    VALUES 
      ('lvl_pri', 'Cambridge Primary (Years 1–6)'),
      ('lvl_sec', 'Cambridge Lower Secondary (Years 7–9)'),
      ('lvl_igcse', 'Cambridge Upper Secondary (IGCSE)'),
      ('lvl_al', 'Cambridge Advanced (A/L Stream)')
    ON CONFLICT (custom_name) DO NOTHING;
  `);

  // Get level IDs
  const levelsRes = await query(`SELECT id, custom_name FROM academic_levels;`);
  const levelMap = new Map(levelsRes.rows.map(r => [r.custom_name, r.id]));
  const priId = levelMap.get('Cambridge Primary (Years 1–6)') || 'lvl_pri';
  const alId = levelMap.get('Cambridge Advanced (A/L Stream)') || 'lvl_al';
  const igcseId = levelMap.get('Cambridge Upper Secondary (IGCSE)') || 'lvl_igcse';

  // 2. Ensure Academic Groups / Classes exist
  const classes = [
    { id: 'grp_maths_al', level_id: alId, name: '2026 Combined Maths Batch' },
    { id: 'grp_bio_al', level_id: alId, name: '2026 A/L Bio Science Class' },
    { id: 'grp_phy_al', level_id: alId, name: '2027 Physical Science Class' },
    { id: 'grp_comm_al', level_id: alId, name: '2026 Commerce Stream Class' },
    { id: 'grp_tech_al', level_id: alId, name: '2026 Technology Batch' },
    { id: 'grp_igcse_10', level_id: igcseId, name: 'Year 10-A Cambridge IGCSE' },
    { id: 'grp_pri_1', level_id: priId, name: 'Year 1-A (Primary Foundation)' },
  ];

  for (const c of classes) {
    await query(`
      INSERT INTO academic_groups (id, academic_level_id, custom_name)
      VALUES ($1, $2, $3)
      ON CONFLICT (id) DO UPDATE SET custom_name = EXCLUDED.custom_name;
    `, [c.id, c.level_id, c.name]);
  }

  // 3. Ensure Academic Terms exist
  await query(`
    INSERT INTO academic_terms (id, academic_year_id, name, start_date, end_date)
    VALUES 
      ('term_2026_t1', 'ay_2026', 'Term 1', '2026-01-10', '2026-04-10'),
      ('term_2026_t2', 'ay_2026', 'Term 2', '2026-05-02', '2026-08-15'),
      ('term_2026_t3', 'ay_2026', 'Term 3', '2026-09-01', '2026-12-05')
    ON CONFLICT (academic_year_id, name) DO NOTHING;
  `);

  // 4. Students for Combined Maths
  const mathsStudents = [
    { first: 'Kavindi', last: 'Perera', id_num: 'LPF-ST-0284', rfid: '8849-2041-A', attended: 37, total: 40, group: 'grp_maths_al' },
    { first: 'Tharushi', last: 'Fernando', id_num: 'LPF-ST-0290', rfid: '8849-2042-B', attended: 38, total: 40, group: 'grp_maths_al' },
    { first: 'Dinithi', last: 'Jayasuriya', id_num: 'LPF-ST-0325', rfid: '8849-2045-E', attended: 35, total: 40, group: 'grp_maths_al' },
    { first: 'Kaveen', last: 'Senanayake', id_num: 'LPF-ST-0331', rfid: '8849-2048-H', attended: 28, total: 40, group: 'grp_maths_al' }, // At-Risk (70%)
    { first: 'Nuwan', last: 'Bandara', id_num: 'LPF-ST-0318', rfid: '8849-2043-C', attended: 36, total: 40, group: 'grp_maths_al' },
    { first: 'Sahan', last: 'Wickramasinghe', id_num: 'LPF-ST-0312', rfid: '8849-2044-D', attended: 39, total: 40, group: 'grp_maths_al' },
    { first: 'Rashmi', last: 'Mendis', id_num: 'LPF-ST-0329', rfid: '8849-2047-G', attended: 36, total: 40, group: 'grp_maths_al' },
    { first: 'Charith', last: 'De Silva', id_num: 'LPF-ST-0340', rfid: '8849-2049-K', attended: 31, total: 40, group: 'grp_maths_al' }, // At-Risk (77.5%)
    { first: 'Amasha', last: 'Gunawardena', id_num: 'LPF-ST-0345', rfid: '8849-2050-L', attended: 40, total: 40, group: 'grp_maths_al' },
    { first: 'Isuru', last: 'Gamage', id_num: 'LPF-ST-0352', rfid: '8849-2051-M', attended: 37, total: 40, group: 'grp_maths_al' },
  ];

  // 5. Students for Bio Science
  const bioStudents = [
    { first: 'Anuki', last: 'Ratnayake', id_num: 'LPF-ST-0410', rfid: '8849-3011-A', attended: 39, total: 40, group: 'grp_bio_al' },
    { first: 'Minura', last: 'Wijesinghe', id_num: 'LPF-ST-0412', rfid: '8849-3012-B', attended: 36, total: 40, group: 'grp_bio_al' },
    { first: 'Dulmi', last: 'Herath', id_num: 'LPF-ST-0415', rfid: '8849-3013-C', attended: 26, total: 40, group: 'grp_bio_al' }, // At-Risk (65%)
    { first: 'Thisara', last: 'Liyanage', id_num: 'LPF-ST-0418', rfid: '8849-3014-D', attended: 38, total: 40, group: 'grp_bio_al' },
    { first: 'Oshadhi', last: 'Samarawickrama', id_num: 'LPF-ST-0422', rfid: '8849-3015-E', attended: 35, total: 40, group: 'grp_bio_al' },
    { first: 'Kasun', last: 'Alwis', id_num: 'LPF-ST-0426', rfid: '8849-3016-F', attended: 30, total: 40, group: 'grp_bio_al' }, // At-Risk (75%)
  ];

  // 6. Students for IGCSE
  const igcseStudents = [
    { first: 'Senumi', last: 'Abeykoon', id_num: 'LPF-ST-0501', rfid: '8849-4011-A', attended: 40, total: 40, group: 'grp_igcse_10' },
    { first: 'Hirun', last: 'Ranasinghe', id_num: 'LPF-ST-0504', rfid: '8849-4012-B', attended: 34, total: 40, group: 'grp_igcse_10' },
    { first: 'Methma', last: 'Kulasinghe', id_num: 'LPF-ST-0508', rfid: '8849-4013-C', attended: 37, total: 40, group: 'grp_igcse_10' },
    { first: 'Yohan', last: 'Dias', id_num: 'LPF-ST-0512', rfid: '8849-4014-D', attended: 29, total: 40, group: 'grp_igcse_10' }, // At-Risk (72.5%)
    { first: 'Neluni', last: 'Jayawardena', id_num: 'LPF-ST-0515', rfid: '8849-4015-E', attended: 39, total: 40, group: 'grp_igcse_10' },
  ];

  // 7. Students for Physical Science, Commerce, Technology, Primary
  const otherStudents = [
    // Physical Science (grp_phy_al)
    { first: 'Janith', last: 'Vidanage', id_num: 'LPF-ST-0601', rfid: '8849-5011-A', attended: 38, total: 40, group: 'grp_phy_al' },
    { first: 'Sanduni', last: 'Silva', id_num: 'LPF-ST-0602', rfid: '8849-5012-B', attended: 35, total: 40, group: 'grp_phy_al' },
    { first: 'Roshan', last: 'Madduma', id_num: 'LPF-ST-0603', rfid: '8849-5013-C', attended: 31, total: 40, group: 'grp_phy_al' }, // 77.5% At-Risk
    { first: 'Vinodi', last: 'Kularatne', id_num: 'LPF-ST-0604', rfid: '8849-5014-D', attended: 39, total: 40, group: 'grp_phy_al' },
    // Commerce (grp_comm_al)
    { first: 'Devin', last: 'Warnakulasuriya', id_num: 'LPF-ST-0701', rfid: '8849-6011-A', attended: 36, total: 40, group: 'grp_comm_al' },
    { first: 'Malshi', last: 'Dassanayake', id_num: 'LPF-ST-0702', rfid: '8849-6012-B', attended: 27, total: 40, group: 'grp_comm_al' }, // 67.5% At-Risk
    { first: 'Sudaraka', last: 'Pathirana', id_num: 'LPF-ST-0703', rfid: '8849-6013-C', attended: 37, total: 40, group: 'grp_comm_al' },
    // Technology (grp_tech_al)
    { first: 'Supun', last: 'Rathnayake', id_num: 'LPF-ST-0801', rfid: '8849-7011-A', attended: 34, total: 40, group: 'grp_tech_al' },
    { first: 'Harini', last: 'Jayatissa', id_num: 'LPF-ST-0802', rfid: '8849-7012-B', attended: 39, total: 40, group: 'grp_tech_al' },
    { first: 'Danuka', last: 'Ekanayake', id_num: 'LPF-ST-0803', rfid: '8849-7013-C', attended: 29, total: 40, group: 'grp_tech_al' }, // 72.5% At-Risk
    // Primary Foundation (grp_pri_1)
    { first: 'Ayuka', last: 'Perera', id_num: 'LPF-ST-0901', rfid: '8849-8011-A', attended: 40, total: 40, group: 'grp_pri_1' },
    { first: 'Sanuka', last: 'Samaraweera', id_num: 'LPF-ST-0902', rfid: '8849-8012-B', attended: 38, total: 40, group: 'grp_pri_1' },
    { first: 'Tenuki', last: 'De Alwis', id_num: 'LPF-ST-0903', rfid: '8849-8013-C', attended: 36, total: 40, group: 'grp_pri_1' },
  ];

  const allSeedStudents = [...mathsStudents, ...bioStudents, ...igcseStudents, ...otherStudents];

  for (const s of allSeedStudents) {
    const email = `${s.first.toLowerCase()}.${s.last.toLowerCase()}@lpf.lk`;
    const userRes = await query(`
      INSERT INTO users (id, first_name, last_name, email, password_hash, role, is_active)
      VALUES ($1, $2, $3, $4, 'hash_placeholder', 'STUDENT', true)
      ON CONFLICT (email) DO UPDATE SET first_name = EXCLUDED.first_name
      RETURNING id;
    `, [`usr_st_${s.id_num.replace(/[^a-zA-Z0-9]/g, '_')}`, s.first, s.last, email]);

    const studentId = userRes.rows[0].id;

    await query(`
      INSERT INTO student_group_assignments (id, student_id, academic_group_id, academic_year_id, is_active)
      VALUES ($1, $2, $3, 'ay_2026', true)
      ON CONFLICT (id) DO NOTHING;
    `, [`sga_${studentId}`, studentId, s.group]);

    await query(`
      INSERT INTO attendance_student_mappings (id, student_id, provider, rfid_card_uid, is_active)
      VALUES ($1, $2, 'COMMERCIAL_RFID', $3, true)
      ON CONFLICT (rfid_card_uid) DO UPDATE SET student_id = EXCLUDED.student_id;
    `, [`rfid_${studentId}`, studentId, s.rfid]);

    for (let dayOffset = 1; dayOffset <= 40; dayOffset++) {
      const isPresent = dayOffset <= s.attended;
      const d = new Date();
      d.setDate(d.getDate() - (40 - dayOffset));
      const dateStr = d.toISOString().split('T')[0];

      await query(`
        INSERT INTO attendance_records (id, student_id, date, status, source)
        VALUES ($1, $2, $3, $4, 'RFID')
        ON CONFLICT (student_id, date) DO UPDATE SET status = EXCLUDED.status;
      `, [`att_${studentId}_${dateStr}`, studentId, dateStr, isPresent ? 'PRESENT' : 'ABSENT']);
    }
  }

  console.log('Attendance seeding complete successfully!');
}

seedAttendanceData().catch(console.error).finally(() => process.exit());
