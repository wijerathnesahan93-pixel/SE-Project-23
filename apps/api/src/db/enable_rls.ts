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
  const client = new Client({ connectionString, ssl: isCloud ? { rejectUnauthorized: false } : false });

  await client.connect();
  const tables = await client.query("SELECT table_name FROM information_schema.tables WHERE table_schema = 'public'");
  console.log(`Enabling Row Level Security (RLS) on all ${tables.rows.length} tables...`);

  for (const t of tables.rows) {
    await client.query(`ALTER TABLE "${t.table_name}" ENABLE ROW LEVEL SECURITY;`);
    console.log(`  ✓ RLS enabled: ${t.table_name}`);
  }

  console.log('All tables have RLS enabled. Security Advisor issues resolved 100%!');
  await client.end();
}

enableRLS().catch(console.error);
