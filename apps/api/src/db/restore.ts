import fs from 'node:fs';
import path from 'node:path';
import { pool } from './index';
import { BackupEnvelope, unpackBackupArchive } from './backup';

/**
 * Transactional Database Recovery Utility (US-097).
 * Verifies AES-256-GCM authentication tag + SHA-256 checksum before restoring
 * inside a single atomic PostgreSQL transaction.
 */
export async function restoreDatabaseFromBackup(backupFilePath: string): Promise<{
  restoredTables: number;
  restoredRows: number;
}> {
  const resolvedPath = path.resolve(backupFilePath);
  if (!fs.existsSync(resolvedPath)) {
    throw new Error(`Backup file does not exist: ${resolvedPath}`);
  }

  const rawContent = await fs.promises.readFile(resolvedPath, 'utf-8');
  const envelope = JSON.parse(rawContent) as BackupEnvelope;
  const secret = process.env.BACKUP_ENCRYPTION_KEY || process.env.JWT_SECRET || undefined;
  const unpacked = unpackBackupArchive(envelope, secret);

  const client = await pool.connect();
  let restoredTables = 0;
  let restoredRows = 0;

  try {
    await client.query('BEGIN');
    await client.query(`SET session_replication_role = 'replica';`);

    const existingTablesRes = await client.query(
      `SELECT tablename FROM pg_tables WHERE schemaname = 'public'`
    );
    const validTables = new Set(existingTablesRes.rows.map((r) => String(r.tablename)));

    for (const [tableName, rows] of Object.entries(unpacked.tables)) {
      if (!validTables.has(tableName) || !Array.isArray(rows)) continue;

      await client.query(`DELETE FROM "${tableName}"`);
      restoredTables += 1;

      for (const row of rows) {
        const cols = Object.keys(row).filter((c) => /^[a-zA-Z0-9_]+$/.test(c));
        if (cols.length === 0) continue;

        const quotedCols = cols.map((c) => `"${c}"`).join(', ');
        const placeholders = cols.map((_, idx) => `$${idx + 1}`).join(', ');
        const values = cols.map((c) => row[c]);

        await client.query(
          `INSERT INTO "${tableName}" (${quotedCols}) VALUES (${placeholders})`,
          values
        );
        restoredRows += 1;
      }
    }

    await client.query(`SET session_replication_role = 'origin';`);
    await client.query(
      `INSERT INTO audit_logs (id, user_id, action, entity, entity_id, details)
       VALUES ($1, NULL, 'SYSTEM_BACKUP_RESTORED', 'database', $2, $3)`,
      [
        `aud_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
        path.basename(resolvedPath),
        JSON.stringify({ restoredTables, restoredRows }),
      ]
    );
    await client.query('COMMIT');

    return { restoredTables, restoredRows };
  } catch (err) {
    await client.query('ROLLBACK');
    throw err;
  } finally {
    client.release();
  }
}

if (require.main === module) {
  const targetFile = process.argv[2];
  if (!targetFile) {
    console.error('Usage: npm run db:restore -- <path-to-backup-file>');
    process.exit(1);
  }

  restoreDatabaseFromBackup(targetFile)
    .then(async (res) => {
      console.log(
        `[LPF Restore] Completed successfully: ${res.restoredTables} tables, ${res.restoredRows} rows restored.`
      );
      await pool.end();
      process.exit(0);
    })
    .catch(async (err) => {
      console.error('[LPF Restore] Recovery aborted & rolled back:', err);
      await pool.end();
      process.exit(1);
    });
}
