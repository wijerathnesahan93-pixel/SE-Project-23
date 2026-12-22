import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';

export interface MigrationDbClient {
  query(sql: string, params?: unknown[]): Promise<{ rows: any[] }>;
}

export interface MigrationFile {
  version: string;
  filePath: string;
  sql: string;
  checksum: string;
}

export interface MigrationRunResult {
  applied: string[];
  skipped: string[];
}

export const DEFAULT_MIGRATIONS_DIR = path.resolve(__dirname, 'migrations');

/**
 * Ensures the `schema_migrations` tracking table exists.
 */
export async function ensureMigrationsTable(db: MigrationDbClient): Promise<void> {
  await db.query(`
    CREATE TABLE IF NOT EXISTS schema_migrations (
      version VARCHAR(255) PRIMARY KEY,
      checksum VARCHAR(64) NOT NULL,
      applied_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
    );
  `);
}

/**
 * Loads all `.sql` migration scripts from `migrationsDir` in lexicographic order.
 */
export function loadMigrationFiles(migrationsDir: string = DEFAULT_MIGRATIONS_DIR): MigrationFile[] {
  if (!fs.existsSync(migrationsDir)) {
    return [];
  }

  return fs
    .readdirSync(migrationsDir, { withFileTypes: true })
    .filter((entry) => entry.isFile() && entry.name.toLowerCase().endsWith('.sql'))
    .map((entry) => entry.name)
    .sort((a, b) => a.localeCompare(b, 'en'))
    .map((version) => {
      const filePath = path.join(migrationsDir, version);
      const sql = fs.readFileSync(filePath, 'utf8');
      const normalizedSql = sql.replace(/\r\n/g, '\n');
      const checksum = crypto.createHash('sha256').update(normalizedSql).digest('hex');
      return { version, filePath, sql, checksum };
    });
}

/**
 * Applies pending versioned SQL migrations inside individual transactions and
 * records their SHA-256 checksums in `schema_migrations`.
 */
export async function runPendingMigrations(
  db: MigrationDbClient,
  migrationsDir: string = DEFAULT_MIGRATIONS_DIR
): Promise<MigrationRunResult> {
  await ensureMigrationsTable(db);

  const existingRes = await db.query(
    `SELECT version, checksum FROM schema_migrations ORDER BY version ASC`
  );
  const appliedMap = new Map<string, string>();
  for (const row of existingRes.rows) {
    appliedMap.set(String(row.version), String(row.checksum));
  }

  const files = loadMigrationFiles(migrationsDir);
  const applied: string[] = [];
  const skipped: string[] = [];

  for (const file of files) {
    const previousChecksum = appliedMap.get(file.version);
    if (previousChecksum !== undefined) {
      if (previousChecksum !== file.checksum) {
        throw new Error(
          `Migration checksum mismatch for "${file.version}": expected ${previousChecksum}, found ${file.checksum}.`
        );
      }
      skipped.push(file.version);
      continue;
    }

    await db.query('BEGIN');
    try {
      await db.query(file.sql);
      await db.query(
        `INSERT INTO schema_migrations (version, checksum) VALUES ($1, $2)`,
        [file.version, file.checksum]
      );
      await db.query('COMMIT');
      applied.push(file.version);
    } catch (error) {
      await db.query('ROLLBACK').catch(() => undefined);
      throw error;
    }
  }

  return { applied, skipped };
}
