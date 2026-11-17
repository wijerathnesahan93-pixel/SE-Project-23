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
import { authRouter } from './routes/auth.route';
import { adminRouter } from './routes/admin.route';
import { teacherRouter } from './routes/teacher.route';
import { studentRouter } from './routes/student.route';
import { parentRouter } from './routes/parent.route';
import { aiRouter } from './routes/ai.route';
import { errorHandler } from './middleware/error.middleware';
import { generalApiRateLimiter } from './middleware/rateLimit.middleware';
import { warmUpDatabase } from './db';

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

// Serve static uploads
const uploadsDir = path.resolve(__dirname, '../../web/public/uploads');
if (!fs.existsSync(uploadsDir)) {
  fs.mkdirSync(uploadsDir, { recursive: true });
}
app.use('/uploads', express.static(uploadsDir));

// Routes
app.use(API_PREFIX, healthRouter);
app.use(`${API_PREFIX}/auth`, authRouter);
app.use(`${API_PREFIX}/admin`, adminRouter);
app.use(`${API_PREFIX}/teacher`, teacherRouter);
app.use(`${API_PREFIX}/student/ai`, aiRouter);
app.use(`${API_PREFIX}/student`, studentRouter);
app.use(`${API_PREFIX}/parent`, parentRouter);

// Centralized Error Handling
app.use(errorHandler);

app.listen(PORT, async () => {
  console.log(`[LPF IntelliLearn API] Running on http://localhost:${PORT}${API_PREFIX}`);
  console.log(`[Health Endpoint] http://localhost:${PORT}${API_PREFIX}/health`);
  await warmUpDatabase();
});

export default app;
