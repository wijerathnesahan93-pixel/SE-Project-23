import test from 'node:test';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import pkg from 'pg';
import { runPendingMigrations } from '../db/migrationRunner';
import { FileAccessRepository } from '../services/fileAccess.repository';
import { AiRepository } from '../modules/ai/ai.repository';

const { Client } = pkg;

const testDbUrl = process.env.TEST_DATABASE_URL?.trim();

function isSameDatabaseTarget(urlA: string, urlB?: string): boolean {
  if (!urlB) return false;
  return urlA.trim() === urlB.trim();
}

test(
  'PostgreSQL schema, idempotent migrations, and real SQL join repositories execute cleanly against isolated test DB (ARCH-14)',
  {
    skip: !testDbUrl
      ? 'TEST_DATABASE_URL is not configured; skipping live PostgreSQL integration test cleanly.'
      : isSameDatabaseTarget(testDbUrl, process.env.DATABASE_URL) &&
          process.env.ALLOW_TEST_DB_ON_PRIMARY !== 'true'
        ? 'TEST_DATABASE_URL matches primary DATABASE_URL; refusing to mutate primary database.'
        : false,
  },
  async () => {
    const schemaName = `ci_integ_${crypto.randomBytes(4).toString('hex')}`;
    const client = new Client({
      connectionString: testDbUrl,
      ssl:
        testDbUrl &&
        !testDbUrl.includes('localhost') &&
        !testDbUrl.includes('127.0.0.1')
          ? { rejectUnauthorized: false }
          : false,
    });

    await client.connect();
    try {
      await client.query(`CREATE SCHEMA "${schemaName}"`);
      await client.query(`SET search_path TO "${schemaName}", public`);

      const schemaSql = fs.readFileSync(
        path.resolve(__dirname, '../db/schema.sql'),
        'utf8'
      );
      await client.query(schemaSql);

      const firstRun = await runPendingMigrations(client);
      assert.ok(firstRun.applied.includes('001_reconcile_runtime_columns.sql'));

      const secondRun = await runPendingMigrations(client);
      assert.deepEqual(secondRun.applied, []);

      const tablesRes = await client.query<{ table_name: string }>(
        `SELECT table_name
         FROM information_schema.tables
         WHERE table_schema = $1
         ORDER BY table_name ASC`,
        [schemaName]
      );
      assert.ok(
        tablesRes.rows.length >= 35,
        `Expected >= 35 tables in test schema, found ${tablesRes.rows.length}`
      );

      // Seed minimal relational graph to exercise multi-table SQL joins end-to-end
      await client.query(
        `INSERT INTO users (id, first_name, last_name, email, password_hash, role, is_active)
         VALUES
           ('usr_t_int', 'Teacher', 'Integ', 'teacher.int@lpf.lk', 'hash', 'TEACHER', true),
           ('usr_s_int', 'Student', 'Integ', 'student.int@lpf.lk', 'hash', 'STUDENT', true)`
      );
      await client.query(
        `INSERT INTO academic_years (id, year_name, start_date, end_date, is_active)
         VALUES ('ay_int_2026', '2026 Academic Year', '2026-01-01', '2026-12-31', true)`
      );
      await client.query(
        `INSERT INTO subjects (id, name, code, is_active)
         VALUES ('sub_cs_int', 'Computer Science', 'CS9618', true)`
      );
      await client.query(
        `INSERT INTO subject_enrollments (id, student_id, subject_id, academic_year_id, status)
         VALUES ('enr_int_1', 'usr_s_int', 'sub_cs_int', 'ay_int_2026', 'ACTIVE')`
      );
      await client.query(
        `INSERT INTO topics (id, subject_id, name)
         VALUES ('top_int_1', 'sub_cs_int', 'Binary Arithmetic')`
      );
      await client.query(
        `INSERT INTO subtopics (id, topic_id, name)
         VALUES ('subtop_int_1', 'top_int_1', 'Two Complement')`
      );
      await client.query(
        `INSERT INTO learning_materials (id, subtopic_id, title, description, created_by)
         VALUES ('mat_int_1', 'subtop_int_1', 'Binary Guide', 'Sign bit rules', 'usr_t_int')`
      );
      await client.query(
        `INSERT INTO learning_material_files (id, material_id, file_name, file_url, storage_key, file_size_bytes, mime_type)
         VALUES ('fil_int_1', 'mat_int_1', 'binary.pdf', '/uploads/materials/binary.pdf', 'materials/binary.pdf', 1024, 'application/pdf')`
      );
      await client.query(
        `INSERT INTO ai_chat_conversations (id, student_id, title, subject_id)
         VALUES ('conv_int_1', 'usr_s_int', 'Integ Session', 'sub_cs_int')`
      );

      const dbQuery = (sql: string, params?: unknown[]) => client.query(sql, params);
      const fileAccessRepo = new FileAccessRepository(dbQuery);

      const enrolledStudentAllowed = await fileAccessRepo.canAccessMaterial({
        userId: 'usr_s_int',
        role: 'STUDENT',
        fileUrl: '/uploads/materials/binary.pdf',
        storageKey: 'materials/binary.pdf',
      });
      assert.equal(enrolledStudentAllowed, true);

      const unenrolledStudentDenied = await fileAccessRepo.canAccessMaterial({
        userId: 'usr_other_student',
        role: 'STUDENT',
        fileUrl: '/uploads/materials/binary.pdf',
        storageKey: 'materials/binary.pdf',
      });
      assert.equal(unenrolledStudentDenied, false);

      const aiRepo = new AiRepository(dbQuery);
      const ctx = await aiRepo.getStudentTutoringContext('usr_s_int', 'conv_int_1');
      assert.equal(ctx.student?.id, 'usr_s_int');
      assert.equal(ctx.enrolledSubjects.length, 1);
      assert.equal(ctx.materials?.length, 1);
      assert.equal(ctx.materials?.[0].material_title, 'Binary Guide');
    } finally {
      await client.query(`DROP SCHEMA IF EXISTS "${schemaName}" CASCADE`).catch(() => {});
      await client.end().catch(() => {});
    }
  }
);
