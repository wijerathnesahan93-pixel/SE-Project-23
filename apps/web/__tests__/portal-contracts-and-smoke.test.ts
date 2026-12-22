import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {
  clearAuthSession,
  getStoredToken,
  getStoredUser,
  isAuthenticated,
  saveAuthSession,
} from '../lib/auth';

function createMockStorage(): Storage {
  const map = new Map<string, string>();
  return {
    get length() {
      return map.size;
    },
    clear() {
      map.clear();
    },
    getItem(key: string) {
      return map.has(key) ? map.get(key)! : null;
    },
    key(index: number) {
      return [...map.keys()][index] ?? null;
    },
    removeItem(key: string) {
      map.delete(key);
    },
    setItem(key: string, value: string) {
      map.set(key, String(value));
    },
  };
}

test('All primary portal pages across Admin, Teacher, Student, Parent, and Auth exist (ARCH-14)', () => {
  const appRoot = path.resolve(__dirname, '../app');
  const expectedRoutes = [
    '(auth)/login/page.tsx',
    '(admin)/admin/page.tsx',
    '(admin)/admin/users/page.tsx',
    '(admin)/admin/classes/page.tsx',
    '(admin)/admin/attendance/page.tsx',
    '(admin)/admin/institute-profile/page.tsx',
    '(admin)/admin/parent-student/page.tsx',
    '(teacher)/teacher/page.tsx',
    '(teacher)/teacher/subjects/page.tsx',
    '(teacher)/teacher/materials/page.tsx',
    '(teacher)/teacher/assignments/page.tsx',
    '(teacher)/teacher/marks/page.tsx',
    '(teacher)/teacher/attendance/page.tsx',
    '(teacher)/teacher/performance/page.tsx',
    '(student)/student/home/page.tsx',
    '(student)/student/subjects/page.tsx',
    '(student)/student/assignments/page.tsx',
    '(student)/student/attendance/page.tsx',
    '(student)/student/performance/page.tsx',
    '(student)/student/reports/page.tsx',
    '(student)/student/ai-assistant/page.tsx',
    '(parent)/parent/dashboard/page.tsx',
    '(parent)/parent/children/page.tsx',
    '(parent)/parent/attendance/page.tsx',
    '(parent)/parent/progress/page.tsx',
    '(parent)/parent/reports/page.tsx',
  ];

  for (const rel of expectedRoutes) {
    assert.equal(
      fs.existsSync(path.join(appRoot, rel)),
      true,
      `Missing expected App Router route page: ${rel}`
    );
  }
});

test('Client auth session helpers never persist raw JWTs in localStorage and clear portal caches on role switch (ARCH-14)', () => {
  const origWindow = (globalThis as Record<string, unknown>).window;
  const origLocalStorage = (globalThis as Record<string, unknown>).localStorage;
  const origDocument = (globalThis as Record<string, unknown>).document;
  const origFetch = globalThis.fetch;

  const storage = createMockStorage();
  const doc = { cookie: '' };
  (globalThis as Record<string, unknown>).window = {
    location: { protocol: 'http:' },
  };
  (globalThis as Record<string, unknown>).localStorage = storage;
  (globalThis as Record<string, unknown>).document = doc;
  globalThis.fetch = (async () => new Response(null, { status: 200 })) as typeof fetch;

  try {
    storage.setItem('lpf_parent_selected_child_id', 'stu_old');
    saveAuthSession('secret-jwt-should-not-store', {
      id: 'usr_s1',
      email: 'student@lpf.lk',
      firstName: 'Nethmi',
      lastName: 'Perera',
      role: 'STUDENT',
    });

    assert.equal(storage.getItem('lpf_auth_token'), null);
    assert.equal(storage.getItem('lpf_parent_selected_child_id'), null);
    assert.equal(getStoredToken(), 'httponly-cookie');
    assert.equal(isAuthenticated(), true);
    assert.equal(getStoredUser()?.role, 'STUDENT');

    clearAuthSession();
    assert.equal(isAuthenticated(), false);
    assert.equal(getStoredUser(), null);
  } finally {
    globalThis.fetch = origFetch;
    if (origWindow === undefined) delete (globalThis as Record<string, unknown>).window;
    else (globalThis as Record<string, unknown>).window = origWindow;
    if (origLocalStorage === undefined)
      delete (globalThis as Record<string, unknown>).localStorage;
    else (globalThis as Record<string, unknown>).localStorage = origLocalStorage;
    if (origDocument === undefined) delete (globalThis as Record<string, unknown>).document;
    else (globalThis as Record<string, unknown>).document = origDocument;
  }
});

test(
  'Live web server smoke check serves /login (200), redirects unauthenticated portal access, and exposes API health (ARCH-14)',
  {
    skip: !process.env.WEB_SMOKE_URL
      ? 'WEB_SMOKE_URL not configured; set WEB_SMOKE_URL=http://localhost:3000 to run live HTTP portal smoke test.'
      : false,
  },
  async () => {
    const baseUrl = String(process.env.WEB_SMOKE_URL).replace(/\/+$/, '');

    const loginRes = await fetch(`${baseUrl}/login`, { redirect: 'manual' });
    assert.equal(loginRes.status, 200);

    const adminRedirect = await fetch(`${baseUrl}/admin`, { redirect: 'manual' });
    assert.equal(adminRedirect.status, 307);

    const healthRes = await fetch(`${baseUrl}/api/v1/health`);
    assert.equal(healthRes.status, 200);
    const body = (await healthRes.json()) as { success: boolean; data?: { status?: string } };
    assert.equal(body.success, true);
    assert.equal(body.data?.status, 'healthy');
  }
);
