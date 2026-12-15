import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
import crypto from 'node:crypto';
import { pool, query } from './index';
import { generateId } from '../lib/id';

export interface BackupEnvelope {
  format: 'LPF_INTELLILEARN_BACKUP_V1';
  createdAt: string;
  encrypted: boolean;
  iv?: string;
  authTag?: string;
  checksumSha256: string;
  payloadBase64: string;
  tableCounts: Record<string, number>;
}

function deriveAesKey(secret: string): Buffer {
  return crypto.createHash('sha256').update(secret).digest();
}

export function packBackupArchive(
  tablesData: Record<string, any[]>,
  encryptionSecret?: string
): BackupEnvelope {
  const tableCounts: Record<string, number> = {};
  for (const [tbl, rows] of Object.entries(tablesData)) {
    tableCounts[tbl] = rows.length;
  }

  const rawJson = Buffer.from(
    JSON.stringify({ version: 1, exportedAt: new Date().toISOString(), tables: tablesData }),
    'utf-8'
  );
  const compressed = zlib.gzipSync(rawJson);
  const checksumSha256 = crypto.createHash('sha256').update(compressed).digest('hex');

  if (encryptionSecret) {
    const key = deriveAesKey(encryptionSecret);
    const iv = crypto.randomBytes(12);
    const cipher = crypto.createCipheriv('aes-256-gcm', key, iv);
    const encryptedBuf = Buffer.concat([cipher.update(compressed), cipher.final()]);
    const authTag = cipher.getAuthTag();

    return {
      format: 'LPF_INTELLILEARN_BACKUP_V1',
      createdAt: new Date().toISOString(),
      encrypted: true,
      iv: iv.toString('hex'),
      authTag: authTag.toString('hex'),
      checksumSha256,
      payloadBase64: encryptedBuf.toString('base64'),
      tableCounts,
    };
  }

  return {
    format: 'LPF_INTELLILEARN_BACKUP_V1',
    createdAt: new Date().toISOString(),
    encrypted: false,
    checksumSha256,
    payloadBase64: compressed.toString('base64'),
    tableCounts,
  };
}

export function unpackBackupArchive(
  envelope: BackupEnvelope,
  encryptionSecret?: string
): { version: number; exportedAt: string; tables: Record<string, any[]> } {
  if (!envelope || envelope.format !== 'LPF_INTELLILEARN_BACKUP_V1') {
    throw new Error('Unsupported or corrupted backup archive format.');
  }

  let compressed: Buffer;
  const rawPayload = Buffer.from(envelope.payloadBase64, 'base64');

  if (envelope.encrypted) {
    if (!encryptionSecret || !envelope.iv || !envelope.authTag) {
      throw new Error('Encrypted backup requires BACKUP_ENCRYPTION_KEY or JWT_SECRET to decrypt.');
    }
    const key = deriveAesKey(encryptionSecret);
    const decipher = crypto.createDecipheriv(
      'aes-256-gcm',
      key,
      Buffer.from(envelope.iv, 'hex')
    );
    decipher.setAuthTag(Buffer.from(envelope.authTag, 'hex'));
    compressed = Buffer.concat([decipher.update(rawPayload), decipher.final()]);
  } else {
    compressed = rawPayload;
  }

  const actualHash = crypto.createHash('sha256').update(compressed).digest('hex');
  if (actualHash !== envelope.checksumSha256) {
    throw new Error('Backup SHA-256 integrity verification failed (checksum mismatch).');
  }

  const decompressed = zlib.gunzipSync(compressed);
  return JSON.parse(decompressed.toString('utf-8'));
}

export async function runDatabaseBackup(outputDir?: string): Promise<string> {
  const backupDir = outputDir
    ? path.resolve(outputDir)
    : path.resolve(__dirname, '../../storage/backups');
  if (!fs.existsSync(backupDir)) {
    fs.mkdirSync(backupDir, { recursive: true });
  }

  const tablesRes = await query(
    `SELECT tablename
     FROM pg_tables
     WHERE schemaname = 'public'
     ORDER BY tablename ASC`
  );

  const tablesData: Record<string, any[]> = {};
  for (const row of tablesRes.rows) {
    const tableName = String(row.tablename).replace(/[^a-zA-Z0-9_]/g, '');
    const dataRes = await query(`SELECT * FROM "${tableName}"`);
    tablesData[tableName] = dataRes.rows;
  }

  const secret = process.env.BACKUP_ENCRYPTION_KEY || process.env.JWT_SECRET || undefined;
  const envelope = packBackupArchive(tablesData, secret);

  const stamp = new Date().toISOString().replace(/[:.]/g, '-');
  const filePath = path.join(backupDir, `lpf_backup_${stamp}.lpf.json`);
  await fs.promises.writeFile(filePath, JSON.stringify(envelope, null, 2), 'utf-8');

  try {
    await query(
      `INSERT INTO audit_logs (id, user_id, action, entity, entity_id, details)
       VALUES ($1, NULL, 'SYSTEM_BACKUP_CREATED', 'database', $2, $3)`,
      [
        generateId('aud'),
        path.basename(filePath),
        JSON.stringify({ encrypted: envelope.encrypted, tables: Object.keys(tablesData).length }),
      ]
    );
  } catch (err) {
    console.warn('[LPF Backup] Audit log write skipped:', err);
  }

  return filePath;
}

if (require.main === module) {
  runDatabaseBackup()
    .then(async (outPath) => {
      console.log(`[LPF Backup] Encrypted snapshot saved to: ${outPath}`);
      await pool.end();
      process.exit(0);
    })
    .catch(async (err) => {
      console.error('[LPF Backup] Failed:', err);
      await pool.end();
      process.exit(1);
    });
}
