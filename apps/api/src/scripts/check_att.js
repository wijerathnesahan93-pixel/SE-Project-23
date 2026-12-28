// Note: Run with `npx tsx src/scripts/check_att.ts` or compile first.
// Updated to load TypeScript DB module cleanly when executed via `tsx`.
const path = require('node:path');
const fs = require('node:fs');

async function main() {
  const distDbPath = path.resolve(__dirname, '../../dist/db/index.js');
  const dbModule = fs.existsSync(distDbPath) ? require(distDbPath) : require('../db');
  const { query } = dbModule;

  const users = await query(
    "SELECT id, first_name, last_name, email, role FROM users WHERE role = 'STUDENT' LIMIT 10"
  );
  console.log('Students in DB:', users.rows);

  const groups = await query(`
    SELECT g.id, g.custom_name as group_name, l.custom_name as level_name,
      (SELECT COUNT(*) FROM student_group_assignments WHERE academic_group_id = g.id AND is_active = true) as student_count
    FROM academic_groups g
    LEFT JOIN academic_levels l ON l.id = g.academic_level_id
  `);
  console.log('\nAcademic Groups in DB:', groups.rows);

  const qrMappings = await query('SELECT COUNT(*) FROM attendance_student_mappings');
  console.log('\nDigital QR Mappings Count:', qrMappings.rows[0].count);

  const att = await query('SELECT COUNT(*) FROM attendance_records');
  console.log('Attendance Records Count:', att.rows[0].count);
}

main()
  .catch((err) => {
    console.error('[check_att] Failed:', err instanceof Error ? err.message : err);
    process.exitCode = 1;
  })
  .finally(() => process.exit());
