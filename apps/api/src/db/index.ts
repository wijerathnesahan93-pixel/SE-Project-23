import dns from 'node:dns';

// Force IPv4-first resolution to prevent IPv6 timeouts on Sri Lankan ISP connections
try {
  dns.setDefaultResultOrder('ipv4first');
} catch {}

import pkg from 'pg';
import dotenv from 'dotenv';
import path from 'path';
import fs from 'fs';
import { ensurePerformanceIndexes } from './indexes';

function findRootEnv(): string {
  let curr = __dirname;
  while (curr && curr !== path.dirname(curr)) {
    const candidate = path.join(curr, '.env');
    if (fs.existsSync(candidate)) return candidate;
    curr = path.dirname(curr);
  }
  let fromCwd = process.cwd();
  while (fromCwd && fromCwd !== path.dirname(fromCwd)) {
    const candidate = path.join(fromCwd, '.env');
    if (fs.existsSync(candidate)) return candidate;
    fromCwd = path.dirname(fromCwd);
  }
  return path.resolve('.env');
}

dotenv.config({ path: findRootEnv() });
dotenv.config();

const { Pool } = pkg;

const connectionString = process.env.DATABASE_URL;
const isCloudDb = !!(connectionString && !connectionString.includes('localhost') && !connectionString.includes('127.0.0.1'));

const sslConfig = isCloudDb
  ? {
      rejectUnauthorized: process.env.DB_SSL_REJECT_UNAUTHORIZED === 'true' || false,
    }
  : false;

export const pool = connectionString
  ? new Pool({
      connectionString,
      ssl: sslConfig,
      max: 10,
      idleTimeoutMillis: 30000,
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

pool.on('error', (err: any) => {
  // Catch idle client drops silently without crashing process
  const code = err?.code || '';
  if (code === 'ECONNRESET' || code === 'EPIPE') {
    return;
  }
  console.warn('[PostgreSQL Pool]: Notice on idle socket', err?.message || err);
});

function isTransientDbError(err: any): boolean {
  if (!err) return false;
  const msg = String(err.message || '').toLowerCase();
  const code = String(err.code || '').toLowerCase();
  const name = String(err.name || '').toLowerCase();

  if (
    msg.includes('connection terminated') ||
    msg.includes('timeout') ||
    msg.includes('closed') ||
    msg.includes('econnreset') ||
    msg.includes('epipe') ||
    msg.includes('etimedout') ||
    code === 'econnreset' ||
    code === 'etimedout' ||
    code === 'epipe' ||
    name.includes('aggregateerror')
  ) {
    return true;
  }

  if (Array.isArray(err.errors)) {
    return err.errors.some((inner: any) => isTransientDbError(inner));
  }

  return false;
}

export async function query<T extends pkg.QueryResultRow = any>(
  text: string,
  params?: any[],
  maxRetries = 2
): Promise<pkg.QueryResult<T>> {
  let attempt = 0;
  while (attempt <= maxRetries) {
    const start = Date.now();
    try {
      const res = await pool.query<T>(text, params);
      const duration = Date.now() - start;
      if (process.env.NODE_ENV === 'development') {
        console.log('[DB Query]', {
          text: text.trim().substring(0, 100),
          duration: `${duration}ms`,
          rows: res.rowCount,
        });
      }
      return res;
    } catch (err: any) {
      attempt++;
      if (attempt <= maxRetries && isTransientDbError(err)) {
        console.warn(`[DB Query Retry] Attempt ${attempt} after transient error (${err.message || err.code || 'socket reset'}), retrying in 100ms...`);
        await new Promise((r) => setTimeout(r, 100));
        continue;
      }
      throw err;
    }
  }
  throw new Error('Query failed after max retries');
}

export async function warmUpDatabase(): Promise<void> {
  try {
    console.log('[PostgreSQL Pool]: Pre-warming database connection...');
    const start = Date.now();
    await query('SELECT 1');
    await ensurePerformanceIndexes(pool);
    console.log(`[PostgreSQL Pool]: Primary connection & performance indexes verified in ${Date.now() - start}ms!`);
  } catch (err: any) {
    console.warn('[PostgreSQL Pool]: Warmup notice:', err?.message || err);
  }
}
