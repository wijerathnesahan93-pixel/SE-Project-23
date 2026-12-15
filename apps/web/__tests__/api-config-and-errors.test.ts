import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { buildCspPolicy, resolveApiBaseUrl, resolveApiOrigin } from '../lib/api-config';

test('resolveApiOrigin and resolveApiBaseUrl support configurable proxy origins (ARCH-06)', () => {
  assert.equal(resolveApiOrigin({}), 'http://localhost:4000');
  assert.equal(
    resolveApiOrigin({ API_PROXY_TARGET: 'https://api.lpf.lk/' }),
    'https://api.lpf.lk'
  );
  assert.equal(
    resolveApiOrigin({ NEXT_PUBLIC_API_URL: 'https://api.lpf.lk/api/v1/' }),
    'https://api.lpf.lk'
  );

  assert.equal(resolveApiBaseUrl(true, { API_PROXY_TARGET: 'https://api.lpf.lk' }), '/api/v1');
  assert.equal(
    resolveApiBaseUrl(false, { API_PROXY_TARGET: 'https://api.lpf.lk/' }),
    'https://api.lpf.lk/api/v1'
  );
  assert.equal(
    resolveApiBaseUrl(false, { NEXT_PUBLIC_API_URL: 'https://custom.lpf.lk/api/v1/' }),
    'https://custom.lpf.lk/api/v1'
  );
});

test('buildCspPolicy uses production origin without hardcoded localhost in non-local environments (ARCH-06)', () => {
  const prodCsp = buildCspPolicy('https://api.lpf.lk');
  assert.match(prodCsp, /connect-src 'self' https:\/\/api\.lpf\.lk/);
  assert.doesNotMatch(prodCsp, /localhost:4000/);

  const localCsp = buildCspPolicy('http://localhost:4000');
  assert.match(localCsp, /localhost:4000/);
  assert.match(localCsp, /127\.0\.0\.1:4000/);
});

test('next.config.ts and lib/api.ts do not hardcode localhost:4000 rewrite/base defaults directly (ARCH-06)', () => {
  const webRoot = path.resolve(__dirname, '..');
  const nextConfig = fs.readFileSync(path.join(webRoot, 'next.config.ts'), 'utf8');
  const apiClient = fs.readFileSync(path.join(webRoot, 'lib/api.ts'), 'utf8');

  assert.doesNotMatch(nextConfig, /localhost:4000/);
  assert.doesNotMatch(apiClient, /localhost:4000/);
});

test('All App Router portal segments and root define Next.js error boundaries and 404 page (ARCH-10)', () => {
  const webRoot = path.resolve(__dirname, '..');
  const requiredBoundaryFiles = [
    'components/shared/PortalErrorFallback.tsx',
    'app/(admin)/error.tsx',
    'app/(teacher)/error.tsx',
    'app/(student)/error.tsx',
    'app/(parent)/error.tsx',
    'app/(auth)/error.tsx',
    'app/global-error.tsx',
    'app/not-found.tsx',
  ];

  for (const rel of requiredBoundaryFiles) {
    const full = path.join(webRoot, rel);
    assert.ok(fs.existsSync(full), `Missing Next.js boundary file: ${rel}`);
  }
});
