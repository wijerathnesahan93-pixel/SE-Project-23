import pkg from 'pg';
import dotenv from 'dotenv';
import path from 'path';

dotenv.config({ path: path.resolve(__dirname, '../../../../.env') });
dotenv.config();

const { Client } = pkg;
const connectionString = process.env.DATABASE_URL;

async function enableRLS() {
  if (!connectionString) {
    console.error('DATABASE_URL not set');
    return;
  }
  const isCloud = !connectionString.includes('localhost') && !connectionString.includes('127.0.0.1');
  const rejectUnauthorized =
    process.env.DB_SSL_REJECT_UNAUTHORIZED !== undefined
      ? process.env.DB_SSL_REJECT_UNAUTHORIZED === 'true'
      : true;
  const client = new Client({
    connectionString,
    ssl: isCloud ? { rejectUnauthorized } : false,
  });

  await client.connect();
  const tables = await client.query(
    "SELECT table_name FROM information_schema.tables WHERE table_schema = 'public' AND table_type = 'BASE TABLE' ORDER BY table_name"
  );
  console.log(`Enabling Row Level Security (RLS) on ${tables.rows.length} base tables...`);
  console.log('NOTE: Without CREATE POLICY statements, RLS denies PostgREST anon/authenticated access while the API DB owner/service role bypasses RLS.');

  for (const t of tables.rows) {
    await client.query(`ALTER TABLE "public"."${t.table_name}" ENABLE ROW LEVEL SECURITY;`);
    console.log(`  ✓ RLS enabled: ${t.table_name}`);
  }

  console.log('All base tables have RLS enabled.');
  await client.end();
}

enableRLS().catch(console.error);
