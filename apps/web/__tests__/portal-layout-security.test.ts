import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';

const WEB_ROOT = path.resolve(__dirname, '..');

function walkFiles(dir: string): string[] {
  const results: string[] = [];
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      results.push(...walkFiles(full));
    } else if (/\.(ts|tsx)$/.test(entry.name)) {
      results.push(full);
    }
  }
  return results;
}

test('No ?preview=true or isPreview auth bypasses remain in apps/web/app or components (ARCH-04)', () => {
  const dirs = [path.join(WEB_ROOT, 'app'), path.join(WEB_ROOT, 'components')];
  for (const dir of dirs) {
    for (const file of walkFiles(dir)) {
      const content = fs.readFileSync(file, 'utf8');
      assert.doesNotMatch(
        content,
        /preview=true|\bisPreview\b/,
        `Unexpected preview bypass in ${path.relative(WEB_ROOT, file)}`
      );
    }
  }
});

test('All four portal layouts enforce client role verification and shared providers (ARCH-04)', () => {
  const hookPath = path.join(WEB_ROOT, 'hooks/useAuthSession.ts');
  assert.ok(fs.existsSync(hookPath), 'Missing shared useAuthSession hook');
  const hookContent = fs.readFileSync(hookPath, 'utf8');
  assert.match(hookContent, /clearAuthSession/);
  assert.match(hookContent, /router\.replace\(['"]\/login['"]\)/);
  assert.match(hookContent, /allowedRolesRef\.current\.includes\(storedUser\.role\)/);

  const layouts = [
    { file: 'app/(admin)/layout.tsx', required: /useAuthSession\(\[\s*'ADMIN'\s*\]/, extra: /AdminSidebar[\s\S]*AdminHeader/ },
    { file: 'app/(teacher)/layout.tsx', required: /useAuthSession\(\[\s*'TEACHER'\s*,\s*'ADMIN'\s*\]/ },
    { file: 'app/(student)/layout.tsx', required: /useAuthSession\(\[\s*'STUDENT'\s*,\s*'ADMIN'\s*\]/ },
    { file: 'app/(parent)/layout.tsx', required: /useAuthSession\(\[\s*'PARENT'\s*,\s*'ADMIN'\s*\]/ },
  ];

  for (const item of layouts) {
    const fullPath = path.join(WEB_ROOT, item.file);
    assert.ok(fs.existsSync(fullPath), `Missing portal layout ${item.file}`);
    const content = fs.readFileSync(fullPath, 'utf8');
    assert.match(content, /AcademicTermProvider/);
    assert.match(content, item.required);
    if (item.extra) {
      assert.match(content, item.extra);
    }
  }
});

test('Portal pages, headers, sidebars, and layouts contain no hardcoded user profile defaults (ARCH-04)', () => {
  const targets = [
    'app/(admin)',
    'app/(teacher)',
    'app/(student)',
    'app/(parent)',
    'components/admin/AdminHeader.tsx',
    'components/admin/AdminSidebar.tsx',
    'components/admin/data.ts',
    'components/student/StudentHeader.tsx',
    'components/student/StudentSidebar.tsx',
    'components/teacher/TeacherHeader.tsx',
    'components/teacher/TeacherSidebar.tsx',
  ];

  for (const target of targets) {
    const full = path.join(WEB_ROOT, target);
    const files = fs.statSync(full).isDirectory() ? walkFiles(full) : [full];
    for (const file of files) {
      const content = fs.readFileSync(file, 'utf8');
      assert.doesNotMatch(
        content,
        /A\. Dharmasiri|Kavindi Perera|Nuwan Pradeep/,
        `Hardcoded profile identity found in ${path.relative(WEB_ROOT, file)}`
      );
    }
  }
});
