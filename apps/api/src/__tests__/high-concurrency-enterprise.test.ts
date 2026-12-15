import test from 'node:test';
import assert from 'node:assert/strict';
import express from 'express';
import jwt from 'jsonwebtoken';
import request from 'supertest';
import { hash as bcryptHash } from '@node-rs/bcrypt';
import { hashPassword, verifyPassword } from '../lib/passwordHash';
import { RedisTcpCacheBackend, ScopedTtlCache } from '../lib/cache';
import {
  InMemoryRateLimitStore,
  RedisTcpRateLimitStore,
  aiRateLimiter,
  generalApiRateLimiter,
  getRateLimitStore,
  loginRateLimiter,
  resetLoginAttempts,
  setRateLimitStore,
} from '../middleware/rateLimit.middleware';

test('hashPassword and verifyPassword support Argon2id and legacy bcrypt hashes on native worker threads', async () => {
  const argonHash = await hashPassword('StrongPass!2026');
  assert.ok(argonHash.startsWith('$argon2id$'));

  const okArgon = await verifyPassword('StrongPass!2026', argonHash);
  assert.deepEqual(okArgon, { valid: true, needsRehash: false });

  const badArgon = await verifyPassword('WrongPass!2026', argonHash);
  assert.deepEqual(badArgon, { valid: false, needsRehash: false });

  const legacyBcrypt = await bcryptHash('LegacyPass!2026', { cost: 6, version: '2b' });
  assert.ok(legacyBcrypt.startsWith('$2b$'));

  const okLegacy = await verifyPassword('LegacyPass!2026', legacyBcrypt);
  assert.deepEqual(okLegacy, { valid: true, needsRehash: true });

  // Concurrent batch verification must complete cleanly without throwing or corrupting state
  const checks = await Promise.all(
    Array.from({ length: 16 }, () => verifyPassword('StrongPass!2026', argonHash))
  );
  assert.equal(checks.every((c) => c.valid), true);
});

test('Campus NAT IP loginRateLimiter isolates brute-force lockouts per (email + ip) without blocking peers on same IP', async () => {
  const prevStore = getRateLimitStore();
  const prevAcctMax = process.env.LOGIN_ACCOUNT_MAX_ATTEMPTS;
  const prevIpMax = process.env.LOGIN_IP_MAX_ATTEMPTS;

  process.env.LOGIN_ACCOUNT_MAX_ATTEMPTS = '2';
  process.env.LOGIN_IP_MAX_ATTEMPTS = '100';
  setRateLimitStore(new InMemoryRateLimitStore());

  try {
    const app = express();
    app.use(express.json());
    app.post('/login', loginRateLimiter, (_req, res) => {
      res.json({ ok: true });
    });

    // Student A exhausts 2 failed attempts from shared school NAT IP
    assert.equal(
      (await request(app).post('/login').send({ email: 'student.a@lpf.lk' })).status,
      200
    );
    assert.equal(
      (await request(app).post('/login').send({ email: 'student.a@lpf.lk' })).status,
      200
    );
    const blockedA = await request(app).post('/login').send({ email: 'student.a@lpf.lk' });
    assert.equal(blockedA.status, 429);

    // Student B from the exact same school NAT IP is NOT blocked
    const allowedB = await request(app).post('/login').send({ email: 'student.b@lpf.lk' });
    assert.equal(allowedB.status, 200);

    // Resetting Student A allows login again cleanly
    resetLoginAttempts('::ffff:127.0.0.1', 'student.a@lpf.lk');
    resetLoginAttempts('127.0.0.1', 'student.a@lpf.lk');
    assert.equal(
      (await request(app).post('/login').send({ email: 'student.a@lpf.lk' })).status,
      200
    );
  } finally {
    setRateLimitStore(prevStore);
    if (prevAcctMax === undefined) delete process.env.LOGIN_ACCOUNT_MAX_ATTEMPTS;
    else process.env.LOGIN_ACCOUNT_MAX_ATTEMPTS = prevAcctMax;
    if (prevIpMax === undefined) delete process.env.LOGIN_IP_MAX_ATTEMPTS;
    else process.env.LOGIN_IP_MAX_ATTEMPTS = prevIpMax;
  }
});

test('generalApiRateLimiter and aiRateLimiter scope quotas per authenticated userId across shared NAT IPs', async () => {
  const prevStore = getRateLimitStore();
  const prevUserMax = process.env.API_RATE_LIMIT_USER_MAX;
  const prevAiMax = process.env.AI_RATE_LIMIT_USER_MAX;
  const prevSecret = process.env.JWT_SECRET;

  process.env.JWT_SECRET = 'unit-test-secret-key-for-rate-limit-32chars';
  process.env.API_RATE_LIMIT_USER_MAX = '2';
  process.env.AI_RATE_LIMIT_USER_MAX = '1';
  setRateLimitStore(new InMemoryRateLimitStore());

  try {
    const app = express();
    app.use('/api', generalApiRateLimiter);
    app.get('/api/ping', (_req, res) => res.json({ ok: true }));
    app.post('/api/ai', aiRateLimiter, (_req, res) => res.json({ ok: true }));

    const tokenA = jwt.sign({ id: 'usr_campus_a', role: 'STUDENT' }, process.env.JWT_SECRET);
    const tokenB = jwt.sign({ id: 'usr_campus_b', role: 'STUDENT' }, process.env.JWT_SECRET);

    // User A consumes their 2-request quota; User B on same IP remains unaffected
    assert.equal(
      (await request(app).get('/api/ping').set('Authorization', `Bearer ${tokenA}`)).status,
      200
    );
    assert.equal(
      (await request(app).get('/api/ping').set('Authorization', `Bearer ${tokenA}`)).status,
      200
    );
    assert.equal(
      (await request(app).get('/api/ping').set('Authorization', `Bearer ${tokenA}`)).status,
      429
    );
    assert.equal(
      (await request(app).get('/api/ping').set('Cookie', `lpf_auth_token=${tokenB}`)).status,
      200
    );

    // AI limiter scopes to userId via cookie/header too
    assert.equal(
      (await request(app).post('/api/ai').set('Cookie', `lpf_auth_token=${tokenB}`)).status,
      200
    );
    assert.equal(
      (await request(app).post('/api/ai').set('Cookie', `lpf_auth_token=${tokenB}`)).status,
      429
    );
  } finally {
    setRateLimitStore(prevStore);
    if (prevUserMax === undefined) delete process.env.API_RATE_LIMIT_USER_MAX;
    else process.env.API_RATE_LIMIT_USER_MAX = prevUserMax;
    if (prevAiMax === undefined) delete process.env.AI_RATE_LIMIT_USER_MAX;
    else process.env.AI_RATE_LIMIT_USER_MAX = prevAiMax;
    if (prevSecret === undefined) delete process.env.JWT_SECRET;
    else process.env.JWT_SECRET = prevSecret;
  }
});

test('RedisTcpCacheBackend and RedisTcpRateLimitStore operate via ioredis client across shared instances', async () => {
  const store = new Map<string, string>();
  const mockRedis = {
    status: 'ready',
    on: () => mockRedis,
    get: async (k: string) => store.get(k) ?? null,
    set: async (k: string, v: string) => {
      store.set(k, v);
      return 'OK';
    },
    del: async (...keys: string[]) => {
      for (const k of keys) store.delete(k);
      return keys.length;
    },
    scan: async (_cursor: string, _m: string, pattern: string) => {
      const prefix = pattern.replace(/\*$/, '');
      const matches = [...store.keys()].filter((k) => k.startsWith(prefix));
      return ['0', matches] as [string, string[]];
    },
    multi: () => {
      let currentKey = '';
      return {
        incr(k: string) {
          currentKey = k;
          return this;
        },
        pttl() {
          return this;
        },
        async exec() {
          const nextVal = Number(store.get(currentKey) || '0') + 1;
          store.set(currentKey, String(nextVal));
          return [
            [null, nextVal],
            [null, nextVal === 1 ? -1 : 55000],
          ];
        },
      };
    },
    pexpire: async () => 1,
  };

  const backend = new RedisTcpCacheBackend('redis://localhost:6379', mockRedis as never);
  const replica1 = new ScopedTtlCache(50, backend);
  const replica2 = new ScopedTtlCache(50, backend);

  assert.equal(replica1.providerName, 'redis+memory-l1');
  await replica1.setAsync('session:tok1', { userId: 'u42' }, 30_000);
  assert.deepEqual(await replica2.getAsync<{ userId: string }>('session:tok1'), { userId: 'u42' });

  replica1.invalidatePrefix('session:');
  // Give fire-and-forget async deletePrefix a tick to complete
  await new Promise((r) => setTimeout(r, 10));
  replica2.clear();
  assert.equal(await replica2.getAsync('session:tok1'), null);

  const rlStore = new RedisTcpRateLimitStore('redis://localhost:6379', mockRedis as never);
  const d1 = await rlStore.consume('rl:api:user:u42', 1, 60_000);
  const d2 = await rlStore.consume('rl:api:user:u42', 1, 60_000);
  assert.equal(d1.allowed, true);
  assert.equal(d2.allowed, false);
});
