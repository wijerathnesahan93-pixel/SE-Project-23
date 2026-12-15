import test from 'node:test';
import assert from 'node:assert/strict';
import request from 'supertest';

process.env.NODE_ENV = 'test';
import app from '../server';

test('API includes OWASP security headers and X-Request-Id on responses', async () => {
  const res = await request(app).post('/api/v1/auth/login').send({
    email: 'invalid-email',
    password: '',
  });

  assert.equal(res.status, 400);
  assert.equal(res.body.success, false);
  assert.equal(res.body.error.code, 'VALIDATION_ERROR');
  assert.equal(res.headers['x-content-type-options'], 'nosniff');
  assert.equal(res.headers['x-frame-options'], 'DENY');
  assert.ok(res.headers['x-request-id']);
});

test('Protected endpoints across all 4 portals fail closed with 401 when unauthenticated', async () => {
  const endpoints = [
    '/api/v1/admin/users',
    '/api/v1/admin/academic-categories',
    '/api/v1/admin/cambridge/series',
    '/api/v1/teacher/assignments',
    '/api/v1/student/assignments',
    '/api/v1/student/ai/conversations',
    '/api/v1/parent/children',
  ];

  for (const endpoint of endpoints) {
    const res = await request(app).get(endpoint);
    assert.equal(res.status, 401, `Expected 401 for ${endpoint}, got ${res.status}`);
    assert.equal(res.body.success, false);
    assert.equal(res.body.error.code, 'UNAUTHORIZED');
  }
});

test('Static /uploads guard blocks unauthenticated access to coursework and materials', async () => {
  const courseworkRes = await request(app).get('/uploads/coursework/student_essay.pdf');
  assert.equal(courseworkRes.status, 401);
  assert.equal(courseworkRes.body.error.code, 'UNAUTHORIZED');

  const materialsRes = await request(app).get('/uploads/materials/lecture_notes.pdf');
  assert.equal(materialsRes.status, 401);
  assert.equal(materialsRes.body.error.code, 'UNAUTHORIZED');
});

test('Auth reset-password rejects weak passwords at validation middleware before DB hit', async () => {
  const res = await request(app).post('/api/v1/auth/reset-password').send({
    email: 'student@lpf.lk',
    code: '123456',
    newPassword: '123',
  });

  assert.equal(res.status, 400);
  assert.equal(res.body.success, false);
  assert.equal(res.body.error.code, 'VALIDATION_ERROR');
});
