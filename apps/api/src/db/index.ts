import pkg from 'pg';
import dotenv from 'dotenv';
import path from 'path';

dotenv.config({ path: path.resolve(__dirname, '../../../../.env') });
dotenv.config();

const { Pool } = pkg;

const connectionString = process.env.DATABASE_URL;
const isCloudDb = !!(connectionString && !connectionString.includes('localhost') && !connectionString.includes('127.0.0.1'));

export const pool = connectionString
  ? new Pool({
      connectionString,
      ssl: isCloudDb ? { rejectUnauthorized: false } : false,
      max: 10,
      min: 0, // Never keep idle connections against PgBouncer pooler
      idleTimeoutMillis: 30000,
      connectionTimeoutMillis: 20000,
      keepAlive: true,
      keepAliveInitialDelayMillis: 10000,
    })
  : new Pool({
      host: process.env.DB_HOST || '127.0.0.1',
      port: parseInt(process.env.DB_PORT || '5432', 10),
      user: process.env.DB_USER || 'postgres',
      password: process.env.DB_PASSWORD || 'postgres',
      database: process.env.DB_NAME || 'lms_se_project',
      max: 20,
      idleTimeoutMillis: 30000,
      connectionTimeoutMillis: 5000,
    });

pool.on('error', (err) => {
  console.error('[PostgreSQL Pool Error]: Unexpected error on idle client', err);
});

export async function query<T extends pkg.QueryResultRow = any>(text: string, params?: any[]): Promise<pkg.QueryResult<T>> {
  const start = Date.now();
  const res = await pool.query<T>(text, params);
  const duration = Date.now() - start;
  if (process.env.NODE_ENV === 'development') {
    console.log('[DB Query]', { text: text.trim().substring(0, 100), duration: `${duration}ms`, rows: res.rowCount });
  }
  return res;
}
