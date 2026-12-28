import { test, expect } from '@playwright/test';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';

function readRootJwtSecret(): string {
  if (process.env.JWT_SECRET) return process.env.JWT_SECRET;
  const envPath = path.resolve(__dirname, '../.env');
  if (fs.existsSync(envPath)) {
    for (const line of fs.readFileSync(envPath, 'utf8').split(/\r?\n/)) {
      const m = line.trim().match(/^JWT_SECRET\s*=\s*(.+)$/);
      if (m) {
        return m[1].trim().replace(/^['"]|['"]$/g, '');
      }
    }
  }
  return 'e2e-fallback-jwt-secret';
}

function signTestJwt(payload: {
  id: string;
  email: string;
  firstName: string;
  lastName: string;
  role: 'ADMIN' | 'TEACHER' | 'STUDENT' | 'PARENT';
}): string {
  const header = Buffer.from(JSON.stringify({ alg: 'HS256', typ: 'JWT' })).toString('base64url');
  const nowSec = Math.floor(Date.now() / 1000);
  const body = Buffer.from(
    JSON.stringify({ ...payload, iat: nowSec, exp: nowSec + 3600 })
  ).toString('base64url');
  const sig = crypto
    .createHmac('sha256', readRootJwtSecret())
    .update(`${header}.${body}`)
    .digest('base64url');
  return `${header}.${body}.${sig}`;
}

test.describe('LPF IntelliLearn Full Browser E2E Verification', () => {
  test('Unauthenticated portal visits and forged role cookies redirect cleanly to /login', async ({
    page,
    context,
  }) => {
    for (const protectedPath of ['/admin', '/teacher', '/student/home', '/parent/dashboard']) {
      await page.goto(protectedPath);
      await expect(page).toHaveURL(/\/login\?redirect=/);
    }

    // Inject unsigned role cookie without valid HS256 JWT; Edge middleware must fail closed
    await context.addCookies([
      {
        name: 'lpf_auth_role',
        value: 'ADMIN',
        url: 'http://localhost:3000',
      },
    ]);
    await page.goto('/admin');
    await expect(page).toHaveURL(/\/login\?redirect=/);
  });

  test('Login screen renders cleanly, rejects invalid credentials via live API, and shows error UI', async ({
    page,
  }) => {
    const pageErrors: string[] = [];
    page.on('pageerror', (err) => pageErrors.push(err.message));

    await page.goto('/login');
    await expect(page.locator('input[type="email"]')).toBeVisible();
    await expect(page.locator('input[type="password"]')).toBeVisible();

    await page.fill('input[type="email"]', 'nonexistent.e2e@lpf.lk');
    await page.fill('input[type="password"]', 'WrongPassword123!');
    await page.click('button[type="submit"]');

    await expect(page.locator('text=/Invalid email address or password|Sign in failed/i')).toBeVisible();
    expect(pageErrors).toEqual([]);
  });

  test('Custom App Router 404 page renders on unknown routes', async ({ page }) => {
    const response = await page.goto('/this-route-does-not-exist-e2e');
    expect(response?.status()).toBe(404);
    await expect(page.locator('body')).toContainText(/404|Not Found|Return/i);
  });

  test('Authenticated Admin, Teacher, Student, and Parent portals render with Edge JWT + API payloads and zero uncaught page errors', async ({
    page,
    context,
  }) => {
    const pageErrors: string[] = [];
    page.on('pageerror', (err) => pageErrors.push(err.message));

    const portalFixtures: Array<{
      role: 'ADMIN' | 'TEACHER' | 'STUDENT' | 'PARENT';
      id: string;
      email: string;
      firstName: string;
      lastName: string;
      path: string;
      expectedText: RegExp;
    }> = [
      {
        role: 'ADMIN',
        id: 'usr_e2e_admin',
        email: 'admin.e2e@lpf.lk',
        firstName: 'E2E',
        lastName: 'Admin',
        path: '/admin',
        expectedText: /Control Center|Administrator|Overview/i,
      },
      {
        role: 'TEACHER',
        id: 'usr_e2e_teacher',
        email: 'teacher.e2e@lpf.lk',
        firstName: 'E2E',
        lastName: 'Teacher',
        path: '/teacher',
        expectedText: /Teacher|Subjects|My Classes/i,
      },
      {
        role: 'STUDENT',
        id: 'usr_e2e_student',
        email: 'student.e2e@lpf.lk',
        firstName: 'E2E',
        lastName: 'Student',
        path: '/student/home',
        expectedText: /Welcome|Subjects|Assignments/i,
      },
      {
        role: 'PARENT',
        id: 'usr_e2e_parent',
        email: 'parent.e2e@lpf.lk',
        firstName: 'E2E',
        lastName: 'Parent',
        path: '/parent/dashboard',
        expectedText: /Parent|Overview|Children/i,
      },
    ];

    for (const fixture of portalFixtures) {
      await context.clearCookies();
      const jwtToken = signTestJwt({
        id: fixture.id,
        email: fixture.email,
        firstName: fixture.firstName,
        lastName: fixture.lastName,
        role: fixture.role,
      });

      await context.addCookies([
        {
          name: 'lpf_auth_token',
          value: jwtToken,
          url: 'http://localhost:3000',
          httpOnly: true,
        },
      ]);

      await page.route('**/api/v1/**', async (route) => {
        const url = route.request().url();
        if (url.includes('/auth/me')) {
          return route.fulfill({
            status: 200,
            contentType: 'application/json',
            body: JSON.stringify({
              success: true,
              data: {
                user: {
                  id: fixture.id,
                  email: fixture.email,
                  firstName: fixture.firstName,
                  lastName: fixture.lastName,
                  role: fixture.role,
                },
              },
            }),
          });
        }
        if (url.includes('/auth/institute')) {
          return route.fulfill({
            status: 200,
            contentType: 'application/json',
            body: JSON.stringify({
              success: true,
              data: { name: 'LPF Academy Dehiwala', primaryColor: '#7655C9' },
            }),
          });
        }
        if (url.includes('/notifications')) {
          return route.fulfill({
            status: 200,
            contentType: 'application/json',
            body: JSON.stringify({ success: true, data: { notifications: [], unreadCount: 0 } }),
          });
        }
        return route.fulfill({
          status: 200,
          contentType: 'application/json',
          body: JSON.stringify({
            success: true,
            data: {
              kpis: { totalStudents: 120, activeSubjects: 8, attendanceRate: 95, activeAssignments: 3 },
              subjects: [],
              children: [],
              recentAlerts: [],
              upcomingEvents: [],
              assignments: [],
              academicGroups: [],
            },
          }),
        });
      });

      await page.addInitScript((user) => {
        window.localStorage.setItem('lpf_auth_user', JSON.stringify(user));
      }, {
        id: fixture.id,
        email: fixture.email,
        firstName: fixture.firstName,
        lastName: fixture.lastName,
        role: fixture.role,
      });

      await page.goto(fixture.path);
      await expect(page).toHaveURL(new RegExp(fixture.path));
      await expect(page.locator('body')).toContainText(fixture.expectedText);
      await page.unroute('**/api/v1/**');
    }

    expect(pageErrors).toEqual([]);
  });

  test('Cambridge Assessment, Attendance No-Data, and Teacher Performance routes render with zero runtime errors', async ({
    page,
    context,
  }) => {
    const pageErrors: string[] = [];
    page.on('pageerror', (err) => pageErrors.push(err.message));

    const routeChecks: Array<{
      role: 'ADMIN' | 'TEACHER' | 'STUDENT' | 'PARENT';
      paths: Array<{ path: string; expectText: RegExp }>;
    }> = [
      {
        role: 'ADMIN',
        paths: [
          { path: '/admin/classes', expectText: /Classes|Cambridge|Curriculum/i },
          { path: '/admin/attendance', expectText: /Attendance|Turnout/i },
        ],
      },
      {
        role: 'TEACHER',
        paths: [
          { path: '/teacher/attendance', expectText: /Attendance|No Data|Cohort/i },
          { path: '/teacher/performance', expectText: /Diagnostic|Topics|Performance/i },
          { path: '/teacher/marks', expectText: /Physical|Cambridge|Marks/i },
        ],
      },
      {
        role: 'STUDENT',
        paths: [
          { path: '/student/attendance', expectText: /Attendance|No Data|Eligibility/i },
          { path: '/student/performance', expectText: /Performance|Topics/i },
          { path: '/student/reports', expectText: /Reports|Transcript|Academic/i },
          { path: '/student/ai-assistant', expectText: /AI|Assistant|Study/i },
        ],
      },
      {
        role: 'PARENT',
        paths: [
          { path: '/parent/children', expectText: /Linked Student Records|Subjects/i },
          { path: '/parent/attendance', expectText: /No Data|Attendance Policy Rule/i },
          { path: '/parent/progress', expectText: /Coursework|Physical Exam|Progress/i },
          { path: '/parent/reports', expectText: /Term Academic Reports|Verification/i },
        ],
      },
    ];

    for (const group of routeChecks) {
      await context.clearCookies();
      const user = {
        id: `usr_e2e_${group.role.toLowerCase()}`,
        email: `${group.role.toLowerCase()}.e2e@lpf.lk`,
        firstName: 'E2E',
        lastName: group.role,
        role: group.role,
      };
      const jwtToken = signTestJwt(user);
      await context.addCookies([
        { name: 'lpf_auth_token', value: jwtToken, url: 'http://localhost:3000', httpOnly: true },
      ]);

      await page.route('**/api/v1/**', async (route) => {
        const url = route.request().url();
        if (url.includes('/auth/me')) {
          return route.fulfill({
            status: 200,
            contentType: 'application/json',
            body: JSON.stringify({ success: true, data: { user } }),
          });
        }
        if (url.includes('/auth/institute')) {
          return route.fulfill({
            status: 200,
            contentType: 'application/json',
            body: JSON.stringify({
              success: true,
              data: { name: 'LPF Academy Dehiwala', primaryColor: '#7655C9' },
            }),
          });
        }
        if (url.includes('/auth/current-term')) {
          return route.fulfill({
            status: 200,
            contentType: 'application/json',
            body: JSON.stringify({
              success: true,
              data: { term: { id: 'term_1', name: 'Term 1', year: 2026 } },
            }),
          });
        }
        return route.fulfill({
          status: 200,
          contentType: 'application/json',
          body: JSON.stringify({
            success: true,
            data: {
              kpis: { totalStudents: 0, activeSubjects: 0, attendanceRate: null, activeAssignments: 0 },
              summary: {
                attendancePercentage: null,
                presentDays: 0,
                lateDays: 0,
                absentDays: 0,
                excusedDays: 0,
                totalDaysHeld: 0,
                totalHeld: 0,
                isEligible: true,
                totalAbsences: 0,
                excusedAbsences: 0,
                unexcusedAbsences: 0,
              },
              attendance: { percentage: null, presentCount: 0, totalHeld: 0, isEligible: true },
              subjects: [],
              children: [],
              recentAlerts: [],
              upcomingEvents: [],
              assignments: [],
              academicGroups: [],
              cohorts: [],
              classes: [],
              categories: [],
              teachers: [],
              allTeachers: [],
              students: [],
              logs: [],
              topics: [],
              reports: [],
              coursework: [],
              physicalExams: [],
              cambridgeQualificationResults: [],
              schemes: [],
              options: [],
              series: [],
              years: [],
              terms: [],
              thresholds: [],
              entries: [],
              groups: [],
              conversations: [],
              enrolledSubjects: [],
              suggestions: [],
              notifications: [],
              unreadCount: 0,
              filterOptions: { subjects: [], terms: [], groups: [] },
            },
          }),
        });
      });

      await page.addInitScript((u) => {
        window.localStorage.setItem('lpf_auth_user', JSON.stringify(u));
      }, user);

      for (const item of group.paths) {
        await page.goto(item.path);
        await expect(page).toHaveURL(new RegExp(item.path));
        await expect(page.locator('body')).toContainText(item.expectText);
        if (item.path === '/admin/classes') {
          await expect(page.getByRole('button', { name: 'Classes & Students' })).toBeVisible();
          await expect(page.getByRole('button', { name: 'Subject Catalog' })).toBeVisible();
          await expect(page.getByRole('button', { name: 'Exams, Grading & Reports' })).toBeVisible();
          await expect(page.getByRole('button', { name: 'Cambridge Stages (Setup)' })).toBeVisible();
          await page.getByRole('button', { name: 'Subject Catalog' }).click();
          await expect(page.locator('body')).toContainText('Cambridge & Academy Subjects Catalog');
          await expect(page.locator('body')).not.toContainText('Enrol Student in Subject');
        }
      }

      await page.unroute('**/api/v1/**');
    }

    expect(pageErrors).toEqual([]);
  });

  test('Member 4 Student AI Assistant and NotificationBell render mocked payloads cleanly', async ({
    page,
    context,
  }) => {
    const pageErrors: string[] = [];
    page.on('pageerror', (err) => pageErrors.push(err.message));

    const studentUser = {
      id: 'usr_e2e_student_m4',
      email: 'student.m4@lpf.lk',
      firstName: 'E2E',
      lastName: 'Student',
      role: 'STUDENT' as const,
    };

    const jwtToken = signTestJwt(studentUser);
    await context.addCookies([
      { name: 'lpf_auth_token', value: jwtToken, url: 'http://localhost:3000', httpOnly: true },
    ]);
    await page.addInitScript((u) => {
      window.localStorage.setItem('lpf_auth_user', JSON.stringify(u));
    }, studentUser);

    await page.route('**/api/v1/**', async (route) => {
      const url = route.request().url();
      if (url.includes('/auth/me')) {
        return route.fulfill({
          status: 200,
          contentType: 'application/json',
          body: JSON.stringify({ success: true, data: { user: studentUser } }),
        });
      }
      if (url.includes('/auth/institute')) {
        return route.fulfill({
          status: 200,
          contentType: 'application/json',
          body: JSON.stringify({
            success: true,
            data: { name: 'LPF Academy Dehiwala', primaryColor: '#7655C9' },
          }),
        });
      }
      if (url.includes('/notifications')) {
        return route.fulfill({
          status: 200,
          contentType: 'application/json',
          body: JSON.stringify({
            success: true,
            data: {
              unreadCount: 1,
              notifications: [
                {
                  id: 'ntf_e2e_1',
                  title: 'Attendance Update (PRESENT)',
                  message: 'Attendance recorded as PRESENT for 2026-12-28.',
                  type: 'ATTENDANCE',
                  linkUrl: '/student/attendance',
                  isRead: false,
                  createdAt: '2026-12-28T08:00:00Z',
                },
              ],
            },
          }),
        });
      }
      if (url.includes('/ai/suggested-prompts')) {
        return route.fulfill({
          status: 200,
          contentType: 'application/json',
          body: JSON.stringify({
            success: true,
            data: { suggestions: ['Explain Newton First Law with an example'] },
          }),
        });
      }
      if (url.includes('/ai/conversations')) {
        return route.fulfill({
          status: 200,
          contentType: 'application/json',
          body: JSON.stringify({
            success: true,
            data: {
              conversations: [],
              enrolledSubjects: [{ id: 'sbj_phy_10', name: 'Physics', code: 'PHY-10' }],
            },
          }),
        });
      }
      return route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({ success: true, data: {} }),
      });
    });

    await page.goto('/student/ai-assistant');
    await expect(page).toHaveURL(/\/student\/ai-assistant/);
    await expect(page.locator('body')).toContainText(/Explain Newton First Law|Physics|AI/i);
    expect(pageErrors).toEqual([]);
  });
});
