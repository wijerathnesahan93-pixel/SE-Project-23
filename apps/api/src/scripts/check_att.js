const { query } = require('../db');

async function main() {
  const users = await query("SELECT id, first_name, last_name, email, role FROM users WHERE role = 'STUDENT' LIMIT 10");
  console.log('Students in DB:', users.rows);

  const groups = await query(`
    SELECT g.id, g.custom_name as group_name, l.custom_name as level_name,
      (SELECT COUNT(*) FROM student_group_assignments WHERE academic_group_id = g.id AND is_active = true) as student_count
    FROM academic_groups g
    LEFT JOIN academic_levels l ON l.id = g.academic_level_id
  `);
  console.log('\nAcademic Groups in DB:', groups.rows);

  const rfid = await query("SELECT COUNT(*) FROM attendance_student_mappings");
  console.log('\nRFID Mappings Count:', rfid.rows[0].count);

  const att = await query("SELECT COUNT(*) FROM attendance_records");
  console.log('Attendance Records Count:', att.rows[0].count);
}

main().catch(console.error).finally(() => process.exit());
