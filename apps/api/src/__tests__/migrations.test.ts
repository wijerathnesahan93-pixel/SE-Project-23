import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {
  DEFAULT_MIGRATIONS_DIR,
  loadMigrationFiles,
  runPendingMigrations,
  type MigrationDbClient,
} from '../db/migrationRunner';

test('Canonical schema.sql defines 47 tables with all reconciled runtime and Cambridge columns (ARCH-03)', () => {
  const schemaPath = path.resolve(__dirname, '../db/schema.sql');
  const schemaSql = fs.readFileSync(schemaPath, 'utf8');

  const createMatches = [...schemaSql.matchAll(/CREATE TABLE IF NOT EXISTS\s+([a-z0-9_]+)/gi)];
  assert.equal(createMatches.length, 47);

  const requiredColumns = [
    ['users', 'specialization_subject_id'],
    ['password_reset_tokens', 'attempt_count'],
    ['institute_settings', 'primary_color'],
    ['institute_settings', 'active_academic_year_id'],
    ['academic_terms', 'academic_group_id'],
    ['academic_terms', 'is_current_session'],
    ['subjects', 'cover_image_url'],
    ['subjects', 'assessment_model'],
    ['assignments', 'question_paper_url'],
    ['mcq_questions', 'solution_rationale'],
    ['mcq_questions', 'allocated_marks'],
    ['submission_versions', 'note_text'],
    ['term_reports', 'academic_group_id'],
    ['physical_exam_marks', 'is_locked'],
    ['academic_levels', 'qualification_track'],
    ['grading_schemes', 'scale_type'],
    ['syllabus_options', 'qualification_type'],
    ['examination_series', 'series_code'],
    ['assessment_components', 'weight_factor'],
    ['grade_thresholds', 'min_mark'],
    ['student_exam_entries', 'carried_forward_entry_id'],
    ['student_component_results', 'weighted_mark'],
    ['student_qualification_results', 'result_snapshot_json'],
    ['class_subjects', 'academic_group_id'],
    ['examinations', 'exam_type'],
    ['student_promotions', 'outcome'],
    ['physical_exam_marks', 'examination_id'],
  ] as const;

  for (const [table, column] of requiredColumns) {
    const tableBlockMatch = schemaSql.match(
      new RegExp(`CREATE TABLE IF NOT EXISTS\\s+${table}\\s*\\(([\\s\\S]*?)\\);`, 'i')
    );
    assert.ok(tableBlockMatch, `Missing CREATE TABLE for ${table}`);
    assert.match(
      tableBlockMatch[1],
      new RegExp(`\\b${column}\\b`, 'i'),
      `Missing column ${table}.${column} in schema.sql`
    );
  }
});

test('Runtime modules and index warm-up contain zero runtime ALTER TABLE statements (ARCH-03)', () => {
  const authRepo = fs.readFileSync(
    path.resolve(__dirname, '../modules/auth/auth.repository.ts'),
    'utf8'
  );
  const indexesFile = fs.readFileSync(path.resolve(__dirname, '../db/indexes.ts'), 'utf8');

  assert.doesNotMatch(authRepo, /ALTER\s+TABLE/i);
  assert.doesNotMatch(indexesFile, /ALTER\s+TABLE/i);
});

test('loadMigrationFiles loads repository SQL migrations in lexicographic order', () => {
  const migrations = loadMigrationFiles(DEFAULT_MIGRATIONS_DIR);
  assert.ok(migrations.length >= 1);
  assert.equal(migrations[0].version, '001_reconcile_runtime_columns.sql');
  assert.equal(migrations[0].checksum.length, 64);
});

test('runPendingMigrations executes pending migrations once, verifies checksums, and rolls back errors', async () => {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'lpf-migrations-'));
  try {
    fs.writeFileSync(path.join(tmpDir, '002_second.sql'), 'CREATE TABLE second_tbl (id INT);', 'utf8');
    fs.writeFileSync(path.join(tmpDir, '001_first.sql'), 'CREATE TABLE first_tbl (id INT);', 'utf8');

    const executed: string[] = [];
    const appliedRows: Array<{ version: string; checksum: string }> = [];

    const mockDb: MigrationDbClient = {
      async query(sql: string, params?: unknown[]) {
        const trimmed = sql.trim();
        executed.push(trimmed);
        if (/SELECT version, checksum FROM schema_migrations/i.test(trimmed)) {
          return { rows: [...appliedRows] };
        }
        if (/INSERT INTO schema_migrations/i.test(trimmed) && params) {
          appliedRows.push({
            version: String(params[0]),
            checksum: String(params[1]),
          });
        }
        return { rows: [] };
      },
    };

    const firstRun = await runPendingMigrations(mockDb, tmpDir);
    assert.deepEqual(firstRun.applied, ['001_first.sql', '002_second.sql']);
    assert.deepEqual(firstRun.skipped, []);
    assert.ok(executed.some((q) => /CREATE TABLE IF NOT EXISTS schema_migrations/i.test(q)));

    // Second run skips already applied migrations
    const secondRun = await runPendingMigrations(mockDb, tmpDir);
    assert.deepEqual(secondRun.applied, []);
    assert.deepEqual(secondRun.skipped, ['001_first.sql', '002_second.sql']);

    // Mutating an already applied migration throws checksum mismatch
    fs.writeFileSync(path.join(tmpDir, '001_first.sql'), 'CREATE TABLE first_tbl (id BIGINT);', 'utf8');
    await assert.rejects(
      () => runPendingMigrations(mockDb, tmpDir),
      /Migration checksum mismatch for "001_first\.sql"/
    );

    // Failed pending migration triggers ROLLBACK
    const failingDbLog: string[] = [];
    const failingDb: MigrationDbClient = {
      async query(sql: string) {
        const trimmed = sql.trim();
        failingDbLog.push(trimmed);
        if (/SELECT version, checksum FROM schema_migrations/i.test(trimmed)) {
          return { rows: [] };
        }
        if (/CREATE TABLE first_tbl/i.test(trimmed)) {
          throw new Error('simulated syntax error');
        }
        return { rows: [] };
      },
    };

    await assert.rejects(
      () => runPendingMigrations(failingDb, tmpDir),
      /simulated syntax error/
    );
    assert.ok(failingDbLog.includes('BEGIN'));
    assert.ok(failingDbLog.includes('ROLLBACK'));
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});
