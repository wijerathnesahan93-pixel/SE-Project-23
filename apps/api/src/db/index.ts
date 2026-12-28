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

function resolveSslCa(): string | undefined {
  const inlineOrPath = process.env.DB_SSL_CA || process.env.PGSSLROOTCERT;
  if (!inlineOrPath) return undefined;
  const trimmed = inlineOrPath.trim();
  if (trimmed.includes('BEGIN CERTIFICATE')) {
    return trimmed.replace(/\\n/g, '\n');
  }
  const resolved = path.resolve(trimmed);
  if (fs.existsSync(resolved)) {
    return fs.readFileSync(resolved, 'utf8');
  }
  return undefined;
}

export function resolveSslConfig(connString?: string) {
  const isCloud = !!(
    connString &&
    !connString.includes('localhost') &&
    !connString.includes('127.0.0.1')
  );
  if (!isCloud) return false;

  const ca = resolveSslCa();
  return {
    rejectUnauthorized:
      process.env.DB_SSL_REJECT_UNAUTHORIZED !== undefined
        ? process.env.DB_SSL_REJECT_UNAUTHORIZED === 'true'
        : process.env.NODE_ENV === 'production',
    ...(ca ? { ca } : {}),
  };
}

const connectionString = process.env.DATABASE_URL;
const sslConfig = resolveSslConfig(connectionString);

const poolMax = Number.parseInt(String(process.env.DB_POOL_MAX || ''), 10);
const statementTimeoutMs = Number.parseInt(String(process.env.DB_STATEMENT_TIMEOUT_MS || ''), 10);
const resolvedStatementTimeout =
  Number.isFinite(statementTimeoutMs) && statementTimeoutMs >= 0 ? statementTimeoutMs : 15000;
const resolvedQueryTimeout = resolvedStatementTimeout > 0 ? resolvedStatementTimeout + 5000 : 0;
const applicationName = process.env.DB_APPLICATION_NAME || 'lpf-intellilearn-api';

export const pool = connectionString
  ? new Pool({
      connectionString,
      ssl: sslConfig,
      max: Number.isFinite(poolMax) && poolMax > 0 ? poolMax : 20,
      idleTimeoutMillis: 30000,
      connectionTimeoutMillis: 10000,
      statement_timeout: resolvedStatementTimeout,
      query_timeout: resolvedQueryTimeout,
      application_name: applicationName,
    })
  : new Pool({
      host: process.env.DB_HOST || '127.0.0.1',
      port: parseInt(process.env.DB_PORT || '5432', 10),
      user: process.env.DB_USER || 'postgres',
      password: process.env.DB_PASSWORD || 'postgres',
      database: process.env.DB_NAME || 'lms_se_project',
      max: Number.isFinite(poolMax) && poolMax > 0 ? poolMax : 25,
      idleTimeoutMillis: 30000,
      connectionTimeoutMillis: 10000,
      statement_timeout: resolvedStatementTimeout,
      query_timeout: resolvedQueryTimeout,
      application_name: applicationName,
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

export interface QueryOptions {
  maxRetries?: number;
  allowRetry?: boolean;
}

export async function query<T extends pkg.QueryResultRow = any>(
  text: string,
  params?: any[],
  maxRetriesOrOptions: number | QueryOptions = 2
): Promise<pkg.QueryResult<T>> {
  const options: QueryOptions =
    typeof maxRetriesOrOptions === 'number'
      ? { maxRetries: maxRetriesOrOptions }
      : maxRetriesOrOptions;
  const trimmedSql = text.trimStart().toUpperCase();
  const isReadQuery = trimmedSql.startsWith('SELECT') || trimmedSql.startsWith('WITH');
  const allowRetry = options.allowRetry ?? isReadQuery;
  const maxRetries = allowRetry ? (options.maxRetries ?? 2) : 0;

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

export async function withTransaction<T>(
  fn: (client: pkg.PoolClient) => Promise<T>
): Promise<T> {
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    const result = await fn(client);
    await client.query('COMMIT');
    return result;
  } catch (err) {
    await client.query('ROLLBACK').catch(() => {});
    throw err;
  } finally {
    client.release();
  }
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
