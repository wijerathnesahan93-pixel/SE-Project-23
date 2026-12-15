import test from 'node:test';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import { NextRequest } from 'next/server';
import { extractVerifiedRoleFromJwt } from '../lib/edge-jwt';
import { middleware } from '../middleware';

function signJwt(
  payload: Record<string, unknown>,
  secret: string,
  header: Record<string, unknown> = { alg: 'HS256', typ: 'JWT' }
): string {
  const headerB64 = Buffer.from(JSON.stringify(header)).toString('base64url');
  const payloadB64 = Buffer.from(JSON.stringify(payload)).toString('base64url');
  const data = `${headerB64}.${payloadB64}`;
  const sigB64 = crypto.createHmac('sha256', secret).update(data).digest('base64url');
  return `${data}.${sigB64}`;
}

const TEST_SECRET = 'edge-test-secret-0123456789abcdef';

test('extractVerifiedRoleFromJwt verifies HS256 JWTs and fails closed without JWT_SECRET', async () => {
  const prevSecret = process.env.JWT_SECRET;
  const futureExp = Math.floor(Date.now() / 1000) + 3600;
  const validToken = signJwt({ id: 'usr_1', role: 'ADMIN', exp: futureExp }, TEST_SECRET);

  try {
    delete process.env.JWT_SECRET;
    assert.equal(await extractVerifiedRoleFromJwt(validToken), null);

    process.env.JWT_SECRET = TEST_SECRET;
    assert.equal(await extractVerifiedRoleFromJwt(validToken), 'ADMIN');
    assert.equal(await extractVerifiedRoleFromJwt(validToken, 'wrong-secret'), null);

    const noneAlg = signJwt({ id: 'usr_1', role: 'ADMIN', exp: futureExp }, TEST_SECRET, {
      alg: 'none',
      typ: 'JWT',
    });
    assert.equal(await extractVerifiedRoleFromJwt(noneAlg), null);

    const expiredToken = signJwt({ id: 'usr_1', role: 'ADMIN', exp: futureExp - 7200 }, TEST_SECRET);
    assert.equal(await extractVerifiedRoleFromJwt(expiredToken), null);

    const [h, , s] = validToken.split('.');
    const tamperedPayload = Buffer.from(
      JSON.stringify({ id: 'usr_1', role: 'TEACHER', exp: futureExp })
    ).toString('base64url');
    assert.equal(await extractVerifiedRoleFromJwt(`${h}.${tamperedPayload}.${s}`), null);
  } finally {
    if (prevSecret === undefined) {
      delete process.env.JWT_SECRET;
    } else {
      process.env.JWT_SECRET = prevSecret;
    }
  }
});

test('Edge middleware rejects forged lpf_auth_role cookie fallback and enforces signed JWT roles', async () => {
  const prevSecret = process.env.JWT_SECRET;
  const futureExp = Math.floor(Date.now() / 1000) + 3600;
  const validAdminJwt = signJwt({ id: 'usr_admin', role: 'ADMIN', exp: futureExp }, TEST_SECRET);
  const validStudentJwt = signJwt({ id: 'usr_stu', role: 'STUDENT', exp: futureExp }, TEST_SECRET);

  try {
    process.env.JWT_SECRET = TEST_SECRET;

    // 1. Spoofed lpf_auth_role=ADMIN with an unsigned/forged token must redirect to /login
    const spoofedReq = new NextRequest('http://localhost:3000/admin', {
      headers: {
        cookie: 'lpf_auth_token=forged.token.value; lpf_auth_role=ADMIN',
      },
    });
    const spoofedRes = await middleware(spoofedReq);
    assert.equal(spoofedRes.status, 307);
    assert.equal(spoofedRes.headers.get('location'), 'http://localhost:3000/login?redirect=%2Fadmin');

    // 2. Even when student carries spoofed lpf_auth_role=ADMIN, verified STUDENT role cannot access /admin
    const escalationReq = new NextRequest('http://localhost:3000/admin', {
      headers: {
        cookie: `lpf_auth_token=${validStudentJwt}; lpf_auth_role=ADMIN`,
      },
    });
    const escalationRes = await middleware(escalationReq);
    assert.equal(escalationRes.status, 307);

    // 3. Valid signed ADMIN JWT is allowed into /admin
    const adminReq = new NextRequest('http://localhost:3000/admin', {
      headers: {
        cookie: `lpf_auth_token=${validAdminJwt}`,
      },
    });
    const adminRes = await middleware(adminReq);
    assert.equal(adminRes.status, 200);

    // 4. Missing JWT_SECRET fails closed even with an otherwise valid token
    delete process.env.JWT_SECRET;
    const noSecretRes = await middleware(adminReq);
    assert.equal(noSecretRes.status, 307);
  } finally {
    if (prevSecret === undefined) {
      delete process.env.JWT_SECRET;
    } else {
      process.env.JWT_SECRET = prevSecret;
    }
  }
});
