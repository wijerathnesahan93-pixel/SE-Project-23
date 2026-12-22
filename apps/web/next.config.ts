import type { NextConfig } from "next";
import fs from "node:fs";
import path from "node:path";
import { buildCspPolicy, resolveApiOrigin } from "./lib/api-config";

/**
 * Loads server-only JWT_SECRET from the monorepo root `.env` into Node's
 * `process.env` (never `nextConfig.env`) so Edge middleware verifies JWTs
 * against the same secret as `@lpf/api` without exposing it to client bundles.
 */
function ensureRootJwtSecretLoaded(): void {
  if (process.env.JWT_SECRET) return;

  const candidateDirs = [process.cwd(), path.resolve(process.cwd(), '..', '..')];
  for (const startDir of candidateDirs) {
    let curr = path.resolve(startDir);
    while (curr && curr !== path.dirname(curr)) {
      const envPath = path.join(curr, '.env');
      if (fs.existsSync(envPath)) {
        const raw = fs.readFileSync(envPath, 'utf8');
        for (const line of raw.split(/\r?\n/)) {
          const trimmed = line.trim();
          if (!trimmed || trimmed.startsWith('#')) continue;
          const match = trimmed.match(/^JWT_SECRET\s*=\s*(.+)$/);
          if (match) {
            let val = match[1].trim();
            if (
              (val.startsWith('"') && val.endsWith('"')) ||
              (val.startsWith("'") && val.endsWith("'"))
            ) {
              val = val.slice(1, -1);
            }
            if (val) {
              process.env.JWT_SECRET = val;
              return;
            }
          }
        }
      }
      curr = path.dirname(curr);
    }
  }
}

ensureRootJwtSecretLoaded();

const apiOrigin = resolveApiOrigin();

const securityHeaders = [
  {
    key: 'X-DNS-Prefetch-Control',
    value: 'on',
  },
  {
    key: 'Strict-Transport-Security',
    value: 'max-age=63072000; includeSubDomains; preload',
  },
  {
    key: 'X-Frame-Options',
    value: 'DENY',
  },
  {
    key: 'X-Content-Type-Options',
    value: 'nosniff',
  },
  {
    key: 'Referrer-Policy',
    value: 'strict-origin-when-cross-origin',
  },
  {
    key: 'Permissions-Policy',
    value: 'camera=(self), microphone=(), geolocation=()',
  },
  {
    key: 'Content-Security-Policy',
    value: buildCspPolicy(apiOrigin),
  },
];

const nextConfig: NextConfig = {
  reactStrictMode: true,
  devIndicators: false,
  experimental: {
    optimizePackageImports: ['lucide-react'],
    proxyTimeout: 60_000,
  },
  async headers() {
    return [
      {
        source: '/:path*',
        headers: securityHeaders,
      },
    ];
  },
  async rewrites() {
    return [
      {
        source: '/api/v1/:path*',
        destination: `${apiOrigin}/api/v1/:path*`,
      },
      {
        source: '/uploads/:path*',
        destination: `${apiOrigin}/uploads/:path*`,
      },
    ];
  },
};

export default nextConfig;
