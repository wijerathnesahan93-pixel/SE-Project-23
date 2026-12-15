import { pool } from './index';
import { runPendingMigrations } from './migrationRunner';

async function main() {
  const result = await runPendingMigrations(pool);
  console.log('[Migrations]', JSON.stringify(result));
  await pool.end();
}

main().catch(async (err) => {
  console.error('[Migrations Error]', err);
  await pool.end().catch(() => {});
  process.exit(1);
});
