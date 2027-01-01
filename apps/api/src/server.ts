import dns from 'node:dns';

// Force IPv4 first DNS lookup to prevent Sri Lanka ISP (SLT/Dialog/Mobitel) IPv6 connection timeouts on Supabase WAN
dns.setDefaultResultOrder('ipv4first');

import crypto from 'node:crypto';
import express from 'express';
import cors from 'cors';
import dotenv from 'dotenv';
import path from 'node:path';
import fs from 'node:fs';

function findRootEnv(): string {
  let curr = __dirname;
  while (curr && curr !== path.dirname(curr)) {
    const candidate = path.join(curr, '.env');
    if (fs.existsSync(candidate)) return candidate;
    curr = path.dirname(curr);
  }
  return path.resolve('.env');
}

dotenv.config({ path: findRootEnv() });
dotenv.config();

import { healthRouter } from './routes/health.route';
import { authModuleRouter } from './modules/auth/auth.routes';
import { dashboardRouter } from './modules/dashboard/dashboard.routes';
import { attendanceModuleRouter } from './modules/attendance/attendance.routes';
import { instituteModuleRouter } from './modules/institute/institute.routes';
import { usersModuleRouter } from './modules/users/users.routes';
import { academicsModuleRouter } from './modules/academics/academics.routes';
import { teacherMarksModuleRouter } from './modules/teacher-marks/teacherMarks.routes';
import { teacherAssignmentsModuleRouter } from './modules/teacher-assignments/teacherAssignments.routes';
import { teacherMaterialsModuleRouter } from './modules/teacher-materials/teacherMaterials.routes';
import { studentAnalyticsModuleRouter } from './modules/student-analytics/studentAnalytics.routes';
import { studentAssignmentsModuleRouter } from './modules/student-assignments/studentAssignments.routes';
import { parentModuleRouter } from './modules/parent/parent.routes';
import { aiModuleRouter } from './modules/ai/ai.routes';
import { notificationsModuleRouter } from './modules/notifications/notifications.routes';
import { errorHandler } from './middleware/error.middleware';
import { ForbiddenError, NotFoundError } from './core/AppError';
import { uploadsAuthGuard } from './middleware/uploadsAuth.middleware';
import { generalApiRateLimiter } from './middleware/rateLimit.middleware';
import { pool, warmUpDatabase } from './db';
import { storageService } from './services/storage.service';

const app = express();
app.disable('x-powered-by');
app.set('trust proxy', 1);
const PORT = process.env.PORT || 4000;
const API_PREFIX = process.env.API_PREFIX || '/api/v1';

// Baseline HTTP Security Headers (OWASP defense-in-depth) + Correlation ID
app.use((req, res, next) => {
  const requestId = (req.headers['x-request-id'] as string) || crypto.randomUUID();
  res.setHeader('X-Request-Id', requestId);
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('X-Frame-Options', 'DENY');
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
  res.setHeader('Permissions-Policy', 'camera=(), microphone=(), geolocation=()');
  res.setHeader('Strict-Transport-Security', 'max-age=31536000; includeSubDomains');

  if (process.env.NODE_ENV !== 'test') {
    const start = Date.now();
    res.on('finish', () => {
      if (res.statusCode >= 400) {
        console.warn(
          JSON.stringify({
            level: 'warn',
            requestId,
            method: req.method,
            path: req.originalUrl,
            status: res.statusCode,
            durationMs: Date.now() - start,
          })
        );
      }
    });
  }
  next();
});

// Resilient CORS configuration: only allow local dev origins outside production
const allowedOrigins = (
  process.env.NODE_ENV === 'production'
    ? [process.env.CORS_ORIGIN]
    : ['http://localhost:3000', 'http://127.0.0.1:3000', process.env.CORS_ORIGIN]
).filter(Boolean) as string[];

app.use(
  cors({
    origin: (origin, callback) => {
      // Allow requests with no origin (e.g. mobile apps, curl, server-to-server)
      if (!origin) {
        return callback(null, true);
      }
      if (allowedOrigins.includes(origin)) {
        return callback(null, true);
      }
      return callback(new ForbiddenError(`CORS blocked request from origin: ${origin}`, 'CORS_BLOCKED'));
    },
    credentials: true,
    maxAge: 86400, // Cache preflight OPTIONS requests for 24 hours
  })
);

app.use(generalApiRateLimiter);

// CSRF origin defense-in-depth for cookie-authenticated state-changing requests
app.use((req, res, next) => {
  if (
    process.env.NODE_ENV === 'test' ||
    ['GET', 'HEAD', 'OPTIONS'].includes(req.method) ||
    req.headers.authorization?.startsWith('Bearer ')
  ) {
    return next();
  }
  const fetchSite = req.headers['sec-fetch-site'];
  if (fetchSite && fetchSite !== 'same-origin' && fetchSite !== 'same-site' && fetchSite !== 'none') {
    res.status(403).json({
      success: false,
      error: { code: 'CSRF_BLOCKED', message: 'Cross-site mutation blocked.' },
    });
    return;
  }
  const origin = req.headers.origin;
  if (origin && !allowedOrigins.includes(origin)) {
    res.status(403).json({
      success: false,
      error: { code: 'CSRF_ORIGIN_MISMATCH', message: 'Untrusted request origin.' },
    });
    return;
  }
  next();
});

const largePayloadParser = express.json({ limit: '50mb' });
const largeUploadJsonRoutes = [
  `${API_PREFIX}/teacher/materials`,
  `${API_PREFIX}/teacher/subjects`,
  `${API_PREFIX}/teacher/assignments`,
  `${API_PREFIX}/student/assignments`,
];
app.use(largeUploadJsonRoutes, (req, res, next) => {
  if (req.method === 'POST' || req.method === 'PUT' || req.method === 'PATCH') {
    largePayloadParser(req, res, next);
    return;
  }
  next();
});
app.use(express.json({ limit: '1mb' }));
app.use(express.urlencoded({ extended: true, limit: '1mb' }));

// Subject cover images remain accessible for UI cards; materials & coursework require authentication + authorization
const uploadsRouter = express.Router();
uploadsRouter.get('/:bucket/:fileName', async (req, res, next) => {
  try {
    const bucket = String(req.params.bucket || '');
    const fileName = storageService.sanitizeFileName(String(req.params.fileName || ''));
    if (bucket !== 'materials' && bucket !== 'coursework' && bucket !== 'subjects') {
      next();
      return;
    }
    const stream = await storageService.getAdapter().getObjectStream({ bucket, fileName });
    if (!stream) {
      next();
      return;
    }
    res.setHeader('Content-Security-Policy', "default-src 'none'; sandbox");
    const disposition = bucket === 'subjects' ? 'inline' : 'attachment';
    res.setHeader('Content-Disposition', `${disposition}; filename="${fileName}"`);
    stream.pipe(res);
  } catch (err) {
    next(err);
  }
});
app.use('/uploads', uploadsAuthGuard, uploadsRouter);

// Routes
app.use(API_PREFIX, healthRouter);
app.use(`${API_PREFIX}/auth`, authModuleRouter);
app.use(`${API_PREFIX}/admin`, dashboardRouter);
app.use(`${API_PREFIX}/admin`, attendanceModuleRouter);
app.use(`${API_PREFIX}/admin`, instituteModuleRouter);
app.use(`${API_PREFIX}/admin`, usersModuleRouter);
app.use(`${API_PREFIX}/admin`, academicsModuleRouter);
app.use(`${API_PREFIX}/teacher`, teacherMarksModuleRouter);
app.use(`${API_PREFIX}/teacher`, teacherAssignmentsModuleRouter);
app.use(`${API_PREFIX}/teacher`, teacherMaterialsModuleRouter);
app.use(`${API_PREFIX}/student/ai`, aiModuleRouter);
app.use(`${API_PREFIX}/student`, studentAnalyticsModuleRouter);
app.use(`${API_PREFIX}/student`, studentAssignmentsModuleRouter);
app.use(`${API_PREFIX}/parent`, parentModuleRouter);
app.use(`${API_PREFIX}/notifications`, notificationsModuleRouter);

// JSON 404 fallback for unmatched API routes
app.use((req, _res, next) => {
  next(new NotFoundError(`Endpoint not found: ${req.method} ${req.originalUrl}`, 'ROUTE_NOT_FOUND'));
});

// Centralized Error Handling
app.use(errorHandler);

if (require.main === module) {
  const numericPort = Number(PORT) || 4000;
  const server = app.listen(numericPort, '0.0.0.0', 1024, async () => {
    console.log(`[LPF IntelliLearn API] Running on http://localhost:${PORT}${API_PREFIX}`);
    console.log(`[Health Endpoint] http://localhost:${PORT}${API_PREFIX}/health`);
    await warmUpDatabase();
  });
  server.keepAliveTimeout = 65_000;
  server.headersTimeout = 66_000;

  const shutdown = (signal: string) => {
    console.log(`[LPF IntelliLearn API] Received ${signal}, shutting down gracefully...`);
    server.close(async () => {
      await pool.end().catch(() => {});
      process.exit(0);
    });
    setTimeout(() => process.exit(1), 10000).unref();
  };

  process.on('SIGTERM', () => shutdown('SIGTERM'));
  process.on('SIGINT', () => shutdown('SIGINT'));
}

export default app;
