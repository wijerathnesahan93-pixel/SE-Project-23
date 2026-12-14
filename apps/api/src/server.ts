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
import { notificationsModuleRouter } from './modules/notifications/notifications.routes';
import { errorHandler } from './middleware/error.middleware';
import { requireAuth } from './middleware/auth.middleware';
import { generalApiRateLimiter } from './middleware/rateLimit.middleware';
import { query, warmUpDatabase } from './db';
import { storageService } from './services/storage.service';
import { USER_ROLES } from '@lpf/shared';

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

// Subject cover images remain accessible for UI cards; materials & coursework require authentication + authorization
const uploadsAuthGuard: express.RequestHandler = async (req, res, next) => {
  const cleanPath = req.path.replace(/^\/+/, '');
  if (cleanPath.startsWith('subjects/')) {
    next();
    return;
  }

  // Require valid authenticated session for materials, coursework, or unknown buckets
  await new Promise<void>((resolve, reject) => {
    requireAuth(req, res, (err?: any) => (err ? reject(err) : resolve()));
  }).catch(() => undefined);

  if (!req.user) {
    return;
  }

  const role = req.user.role;
  const userId = req.user.id;

  if (role === USER_ROLES.ADMIN) {
    next();
    return;
  }

  try {
    if (cleanPath.startsWith('materials/')) {
      if (role === USER_ROLES.TEACHER) {
        next();
        return;
      }
      if (role === USER_ROLES.STUDENT) {
        const fileUrl = `/uploads/${cleanPath}`;
        const storageKey = cleanPath;
        const accessRes = await query(
          `SELECT 1
           FROM learning_material_files lmf
           JOIN learning_materials lm ON lmf.learning_material_id = lm.id
           JOIN subject_enrollments se ON se.subject_id = lm.subject_id
           WHERE (lmf.file_url = $1 OR lmf.storage_key = $2)
             AND se.student_id = $3
             AND se.status = 'ACTIVE'
           LIMIT 1`,
          [fileUrl, storageKey, userId]
        );
        if (accessRes.rows.length > 0) {
          next();
          return;
        }
      }
      res.status(403).json({
        success: false,
        error: { code: 'FORBIDDEN', message: 'You are not authorized to access this learning material.' },
      });
      return;
    }

    if (cleanPath.startsWith('coursework/')) {
      const fileUrl = `/uploads/${cleanPath}`;
      const fileName = path.basename(cleanPath);
      if (role === USER_ROLES.TEACHER) {
        const teacherRes = await query(
          `SELECT 1
           FROM submission_files sf
           JOIN submission_versions sv ON sf.submission_version_id = sv.id
           JOIN submissions sub ON sv.submission_id = sub.id
           JOIN assignments a ON sub.assignment_id = a.id
           LEFT JOIN teacher_assignments ta
             ON ta.subject_id = a.subject_id
            AND ta.academic_group_id = a.academic_group_id
            AND ta.teacher_id = $3
           WHERE (sf.file_url = $1 OR sf.file_name = $2)
             AND (a.created_by = $3 OR ta.id IS NOT NULL)
           LIMIT 1`,
          [fileUrl, fileName, userId]
        );
        if (teacherRes.rows.length > 0) {
          next();
          return;
        }
      } else if (role === USER_ROLES.STUDENT) {
        const stuRes = await query(
          `SELECT 1
           FROM submission_files sf
           JOIN submission_versions sv ON sf.submission_version_id = sv.id
           JOIN submissions sub ON sv.submission_id = sub.id
           WHERE (sf.file_url = $1 OR sf.file_name = $2)
             AND sub.student_id = $3
           LIMIT 1`,
          [fileUrl, fileName, userId]
        );
        if (stuRes.rows.length > 0) {
          next();
          return;
        }
      } else if (role === USER_ROLES.PARENT) {
        const parentRes = await query(
          `SELECT 1
           FROM submission_files sf
           JOIN submission_versions sv ON sf.submission_version_id = sv.id
           JOIN submissions sub ON sv.submission_id = sub.id
           JOIN parent_student_links psl ON psl.student_id = sub.student_id
           WHERE (sf.file_url = $1 OR sf.file_name = $2)
             AND psl.parent_id = $3
           LIMIT 1`,
          [fileUrl, fileName, userId]
        );
        if (parentRes.rows.length > 0) {
          next();
          return;
        }
      }
      res.status(403).json({
        success: false,
        error: { code: 'FORBIDDEN', message: 'You are not authorized to access this coursework file.' },
      });
      return;
    }

    res.status(403).json({
      success: false,
      error: { code: 'FORBIDDEN', message: 'Access to this storage path is restricted.' },
    });
  } catch {
    res.status(500).json({
      success: false,
      error: { code: 'SERVER_ERROR', message: 'Failed to verify file authorization.' },
    });
  }
};

app.use('/uploads', uploadsAuthGuard, express.static(storageService.getRootDir()));
const legacyUploadsDir = storageService.getLegacyWebUploadsDir();
if (legacyUploadsDir) {
  app.use('/uploads', uploadsAuthGuard, express.static(legacyUploadsDir));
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
app.use(`${API_PREFIX}/notifications`, notificationsModuleRouter);

// Centralized Error Handling
app.use(errorHandler);

app.listen(PORT, async () => {
  console.log(`[LPF IntelliLearn API] Running on http://localhost:${PORT}${API_PREFIX}`);
  console.log(`[Health Endpoint] http://localhost:${PORT}${API_PREFIX}/health`);
  await warmUpDatabase();
});

export default app;
