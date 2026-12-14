import dns from 'node:dns';

// Force IPv4 first DNS lookup to prevent Sri Lanka ISP (SLT/Dialog/Mobitel) IPv6 connection timeouts on Supabase WAN
dns.setDefaultResultOrder('ipv4first');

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
import { errorHandler } from './middleware/error.middleware';
import { generalApiRateLimiter } from './middleware/rateLimit.middleware';
import { warmUpDatabase } from './db';
import { storageService } from './services/storage.service';

const app = express();
app.set('trust proxy', 1);
const PORT = process.env.PORT || 4000;
const API_PREFIX = process.env.API_PREFIX || '/api/v1';

// Baseline HTTP Security Headers (OWASP defense-in-depth)
app.use((_req, res, next) => {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('X-Frame-Options', 'DENY');
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
  res.setHeader('Permissions-Policy', 'camera=(), microphone=(), geolocation=()');
  res.setHeader('Strict-Transport-Security', 'max-age=31536000; includeSubDomains');
  next();
});

// Resilient CORS configuration for localhost & 127.0.0.1
const allowedOrigins = [
  'http://localhost:3000',
  'http://127.0.0.1:3000',
  process.env.CORS_ORIGIN,
].filter(Boolean) as string[];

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
      return callback(new Error(`CORS blocked request from origin: ${origin}`));
    },
    credentials: true,
    maxAge: 86400, // Cache preflight OPTIONS requests for 24 hours
  })
);

app.use(generalApiRateLimiter);
app.use(express.json({ limit: '50mb' }));
app.use(express.urlencoded({ extended: true, limit: '50mb' }));

// Serve static uploads from decoupled API storage (with legacy fallback for pre-existing seeded assets)
app.use('/uploads', express.static(storageService.getRootDir()));
const legacyUploadsDir = storageService.getLegacyWebUploadsDir();
if (legacyUploadsDir) {
  app.use('/uploads', express.static(legacyUploadsDir));
}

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

// Centralized Error Handling
app.use(errorHandler);

app.listen(PORT, async () => {
  console.log(`[LPF IntelliLearn API] Running on http://localhost:${PORT}${API_PREFIX}`);
  console.log(`[Health Endpoint] http://localhost:${PORT}${API_PREFIX}/health`);
  await warmUpDatabase();
});

export default app;
