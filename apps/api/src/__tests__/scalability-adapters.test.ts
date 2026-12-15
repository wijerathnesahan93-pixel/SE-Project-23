import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {
  HttpObjectStorageAdapter,
  LocalDiskStorageAdapter,
  StorageService,
} from '../services/storage.service';
import { parseMultipartPayloadBuffer } from '../middleware/multipartUpload.middleware';
import { RedisRestCacheBackend, ScopedTtlCache } from '../lib/cache';
import { InMemoryRateLimitStore, RedisRestRateLimitStore } from '../middleware/rateLimit.middleware';

test('LocalDiskStorageAdapter and StorageService support streaming Buffer uploads and magic-byte validation (ARCH-13)', async () => {
  const tempRoot = fs.mkdtempSync(path.join(os.tmpdir(), 'lpf-storage-test-'));
  try {
    const adapter = new LocalDiskStorageAdapter(tempRoot);
    const storage = new StorageService(adapter);

    const pdfBytes = Buffer.from('%PDF-1.4\n1 0 obj <<>> endobj\n%%EOF', 'utf8');
    const validated = storage.validateUploadFile({
      bucket: 'materials',
      fileName: '../../lecture notes?.pdf',
      buffer: pdfBytes,
    });
    assert.equal(validated.fileName, 'lecture_notes_.pdf');
    assert.equal(validated.sizeBytes, pdfBytes.length);

    const saved = await storage.saveBufferFile(
      'materials',
      validated.fileName,
      pdfBytes,
      'application/pdf'
    );
    assert.equal(saved.publicUrl, '/uploads/materials/lecture_notes_.pdf');
    assert.equal(
      await adapter.exists({ bucket: 'materials', fileName: validated.fileName }),
      true
    );

    const stream = await adapter.getObjectStream({
      bucket: 'materials',
      fileName: validated.fileName,
    });
    assert.ok(stream);
    const chunks: Buffer[] = [];
    for await (const chunk of stream) {
      chunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk));
    }
    assert.equal(Buffer.concat(chunks).toString('utf8'), pdfBytes.toString('utf8'));
  } finally {
    fs.rmSync(tempRoot, { recursive: true, force: true });
  }
});

test('HttpObjectStorageAdapter supports remote object PUT/HEAD/GET via configurable endpoint (ARCH-13)', async () => {
  const originalFetch = globalThis.fetch;
  const requests: Array<{ url: string; method?: string; auth?: string }> = [];

  globalThis.fetch = (async (input: string | URL | Request, init?: RequestInit) => {
    const url = typeof input === 'string' ? input : input.toString();
    const headers = (init?.headers || {}) as Record<string, string>;
    requests.push({ url, method: init?.method, auth: headers.Authorization });

    if (init?.method === 'GET') {
      const stream = new ReadableStream({
        start(controller) {
          controller.enqueue(new TextEncoder().encode('%PDF-1.4 remote'));
          controller.close();
        },
      });
      return new Response(stream, { status: 200 });
    }
    return new Response(null, { status: 200 });
  }) as typeof fetch;

  try {
    const adapter = new HttpObjectStorageAdapter({
      providerName: 'supabase',
      endpoint: 'https://storage.example.test/object',
      serviceKey: 'svc-secret',
      bucketPrefix: 'lpf-bucket',
      publicBaseUrl: 'https://cdn.example.test',
    });

    assert.equal(adapter.getRootDir(), null);

    const res = await adapter.putObject({
      bucket: 'coursework',
      fileName: 'essay 1.pdf',
      data: Buffer.from('%PDF-1.4\n'),
      contentType: 'application/pdf',
    });
    assert.equal(res.publicUrl, 'https://cdn.example.test/coursework/essay%201.pdf');
    assert.equal(await adapter.exists({ bucket: 'coursework', fileName: 'essay 1.pdf' }), true);
    assert.ok(await adapter.getObjectStream({ bucket: 'coursework', fileName: 'essay 1.pdf' }));

    assert.equal(requests[0].method, 'POST');
    assert.equal(requests[0].auth, 'Bearer svc-secret');
    assert.match(requests[0].url, /\/lpf-bucket\/coursework\/essay%201\.pdf$/);
  } finally {
    globalThis.fetch = originalFetch;
  }
});

test('parseMultipartPayloadBuffer extracts form fields and binary file buffers accurately (ARCH-13)', () => {
  const boundary = '----LpfTestBoundary1234';
  const payload = [
    `--${boundary}`,
    'Content-Disposition: form-data; name="subjectId"',
    '',
    'sub_cs_9618',
    `--${boundary}`,
    'Content-Disposition: form-data; name="files"; filename="chapter1.pdf"',
    'Content-Type: application/pdf',
    '',
    '%PDF-1.4\nHello Binary',
    `--${boundary}--`,
    '',
  ].join('\r\n');

  const parsed = parseMultipartPayloadBuffer(Buffer.from(payload, 'utf8'), boundary);
  assert.equal(parsed.fields.subjectId, 'sub_cs_9618');
  assert.equal(parsed.files.length, 1);
  assert.equal(parsed.files[0].fieldName, 'files');
  assert.equal(parsed.files[0].fileName, 'chapter1.pdf');
  assert.equal(parsed.files[0].mimeType, 'application/pdf');
  assert.equal(parsed.files[0].buffer.toString('utf8'), '%PDF-1.4\nHello Binary');
});

test('ScopedTtlCache + RedisRestCacheBackend support L1 caching and L2 distributed fallback (ARCH-07, ARCH-13)', async () => {
  const originalFetch = globalThis.fetch;
  const kv = new Map<string, string>();

  globalThis.fetch = (async (_url: string | URL | Request, init?: RequestInit) => {
    const cmd = JSON.parse(String(init?.body || '[]')) as Array<string | number>;
    if (cmd[0] === 'SET') {
      kv.set(String(cmd[1]), String(cmd[2]));
      return new Response(JSON.stringify({ result: 'OK' }), { status: 200 });
    }
    if (cmd[0] === 'GET') {
      return new Response(JSON.stringify({ result: kv.get(String(cmd[1])) ?? null }), {
        status: 200,
      });
    }
    if (cmd[0] === 'KEYS') {
      const pattern = String(cmd[1]).replace(/\*$/, '');
      const matches = [...kv.keys()].filter((k) => k.startsWith(pattern));
      return new Response(JSON.stringify({ result: matches }), { status: 200 });
    }
    if (cmd[0] === 'DEL') {
      for (const k of cmd.slice(1)) kv.delete(String(k));
      return new Response(JSON.stringify({ result: 1 }), { status: 200 });
    }
    return new Response(JSON.stringify({ result: null }), { status: 200 });
  }) as typeof fetch;

  try {
    const l2 = new RedisRestCacheBackend('https://redis.example.test', 'token-123');
    const instanceA = new ScopedTtlCache(100, l2);
    const instanceB = new ScopedTtlCache(100, l2);

    assert.equal(instanceA.providerName, 'redis-rest+memory-l1');
    await instanceA.setAsync('session:hash1', { userId: 'u1', isActive: true }, 60_000);

    // Instance B misses L1, reads cleanly from L2 Redis REST store
    const fetched = await instanceB.getAsync<{ userId: string; isActive: boolean }>('session:hash1');
    assert.deepEqual(fetched, { userId: 'u1', isActive: true });

    await instanceA.delAsync('session:hash1');
    instanceB.clear();
    assert.equal(await instanceB.getAsync('session:hash1'), null);
  } finally {
    globalThis.fetch = originalFetch;
  }
});

test('InMemoryRateLimitStore and RedisRestRateLimitStore enforce limits and fail open to memory on network errors (ARCH-13)', async () => {
  const memStore = new InMemoryRateLimitStore(10);
  const d1 = await memStore.consume('rl:test:ip1', 2, 60_000);
  const d2 = await memStore.consume('rl:test:ip1', 2, 60_000);
  const d3 = await memStore.consume('rl:test:ip1', 2, 60_000);

  assert.equal(d1.allowed, true);
  assert.equal(d2.allowed, true);
  assert.equal(d3.allowed, false);
  assert.ok(d3.retryAfterSeconds >= 1);

  await memStore.reset('rl:test:ip1');
  assert.equal((await memStore.consume('rl:test:ip1', 2, 60_000)).allowed, true);

  const originalFetch = globalThis.fetch;
  globalThis.fetch = (async () => {
    throw new Error('Redis unreachable');
  }) as typeof fetch;

  try {
    const redisStore = new RedisRestRateLimitStore('https://redis.example.test', 'tok');
    const fallback1 = await redisStore.consume('rl:login:1.2.3.4', 1, 60_000);
    const fallback2 = await redisStore.consume('rl:login:1.2.3.4', 1, 60_000);
    assert.equal(fallback1.allowed, true);
    assert.equal(fallback2.allowed, false);
  } finally {
    globalThis.fetch = originalFetch;
  }
});
