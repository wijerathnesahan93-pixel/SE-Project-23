/**
 * High-Concurrency Load Test Runner for LPF IntelliLearn (`1,000+` virtual users simulation).
 *
 * Exercises Campus NAT shared-IP login bursts, native worker-thread password verification,
 * and health/API response latencies without mutating production/database state.
 *
 * Usage:
 *   npx tsx scripts/load-test.ts --users=1000 --concurrency=200 --mode=mixed --base-url=http://localhost:4000/api/v1
 *   npx tsx scripts/load-test.ts --users=200 --concurrency=50 --mode=health --base-url=http://localhost:4000/api/v1
 *   npx tsx scripts/load-test.ts --users=200 --concurrency=50 --mode=login-burst --email=student@lpf.lk --password=...
 */

interface LoadStats {
  total: number;
  succeeded: number;
  statusCounts: Record<number, number>;
  networkErrors: number;
  networkErrorReasons: Record<string, number>;
  latenciesMs: number[];
}

function parseArg(name: string, fallback: string): string {
  const prefix = `--${name}=`;
  const match = process.argv.find((arg) => arg.startsWith(prefix));
  return match ? match.slice(prefix.length) : fallback;
}

function percentile(sorted: number[], p: number): number {
  if (sorted.length === 0) return 0;
  const idx = Math.min(sorted.length - 1, Math.max(0, Math.ceil((p / 100) * sorted.length) - 1));
  return sorted[idx];
}

async function runBatch(): Promise<void> {
  const totalRequests = Math.max(1, Number.parseInt(parseArg('users', '1000'), 10));
  const concurrency = Math.max(1, Number.parseInt(parseArg('concurrency', '150'), 10));
  const mode = parseArg('mode', 'mixed'); // health | login-burst | mixed
  const baseUrl = parseArg('base-url', 'http://localhost:4000/api/v1').replace(/\/+$/, '');
  const sharedCampusIp = parseArg('campus-ip', '203.115.10.25');
  const seedEmail = parseArg('email', '');
  const seedPassword = parseArg('password', 'LoadTestPassword!2026');

  const stats: LoadStats = {
    total: totalRequests,
    succeeded: 0,
    statusCounts: {},
    networkErrors: 0,
    networkErrorReasons: {},
    latenciesMs: [],
  };

  let cursor = 0;
  const startedAt = performance.now();

  async function worker() {
    while (true) {
      const idx = cursor++;
      if (idx >= totalRequests) break;

      const reqStart = performance.now();
      try {
        let res: Response;
        if (mode === 'health') {
          res = await fetch(`${baseUrl}/health`, {
            headers: { 'X-Forwarded-For': sharedCampusIp },
          });
        } else {
          const useLogin = mode === 'login-burst' || (mode === 'mixed' && idx % 4 === 0);
          res = useLogin
            ? await fetch(`${baseUrl}/auth/login`, {
                method: 'POST',
                headers: {
                  'Content-Type': 'application/json',
                  'X-Forwarded-For': sharedCampusIp,
                },
                body: JSON.stringify({
                  email: seedEmail || `campus.student.${idx}@lpf.lk`,
                  password: seedPassword,
                }),
              })
            : await fetch(`${baseUrl}/auth/institute`, {
                headers: { 'X-Forwarded-For': sharedCampusIp },
              });
        }

        await res.arrayBuffer();
        const elapsed = performance.now() - reqStart;
        stats.latenciesMs.push(elapsed);
        stats.statusCounts[res.status] = (stats.statusCounts[res.status] || 0) + 1;

        if (res.status < 500 && res.status !== 429) {
          stats.succeeded += 1;
        }
      } catch (err: unknown) {
        stats.networkErrors += 1;
        const cause =
          err && typeof err === 'object' && 'cause' in err
            ? (err as { cause?: { code?: string; message?: string } }).cause
            : undefined;
        const reason =
          cause?.code ||
          (err instanceof Error ? err.message : 'unknown_network_error');
        stats.networkErrorReasons[reason] = (stats.networkErrorReasons[reason] || 0) + 1;
        stats.latenciesMs.push(performance.now() - reqStart);
      }
    }
  }

  console.log(
    `[Load Test] Starting ${totalRequests} requests (concurrency=${concurrency}, mode=${mode}, baseUrl=${baseUrl}, sharedCampusIp=${sharedCampusIp})...`
  );

  await Promise.all(Array.from({ length: concurrency }, () => worker()));

  const totalDurationMs = Math.max(1, performance.now() - startedAt);
  const sorted = [...stats.latenciesMs].sort((a, b) => a - b);
  const rps = (totalRequests / (totalDurationMs / 1000)).toFixed(1);

  const summary = {
    totalRequests,
    concurrency,
    mode,
    durationMs: Math.round(totalDurationMs),
    requestsPerSecond: Number(rps),
    networkErrors: stats.networkErrors,
    networkErrorReasons: stats.networkErrorReasons,
    rateLimited429Count: stats.statusCounts[429] || 0,
    serverErrors5xxCount: Object.entries(stats.statusCounts)
      .filter(([code]) => Number(code) >= 500)
      .reduce((sum, [, count]) => sum + count, 0),
    statusBreakdown: stats.statusCounts,
    latencyMs: {
      p50: Number(percentile(sorted, 50).toFixed(1)),
      p95: Number(percentile(sorted, 95).toFixed(1)),
      p99: Number(percentile(sorted, 99).toFixed(1)),
      max: Number((sorted[sorted.length - 1] || 0).toFixed(1)),
    },
  };

  console.log('[Load Test Result]', JSON.stringify(summary, null, 2));

  if (summary.networkErrors > 0 || summary.serverErrors5xxCount > 0 || summary.rateLimited429Count > 0) {
    console.error(
      '[Load Test FAILED] Detected network errors, 5xx failures, or Campus NAT 429 rate-limit lockouts.'
    );
    process.exit(1);
  }
}

void runBatch();
