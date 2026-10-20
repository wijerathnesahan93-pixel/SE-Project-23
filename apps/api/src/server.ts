import express from 'express';
import cors from 'cors';
import dotenv from 'dotenv';
import { healthRouter } from './routes/health.route';
import { attendanceRouter } from './routes/attendance.route';
import { aiRouter } from './routes/ai.route';
import { parentRouter } from './routes/parent.route';
import { notificationsRouter } from './routes/notifications.route';
import { errorHandler } from './middleware/error.middleware';

dotenv.config({ path: '../../.env' });
dotenv.config();

const app = express();
const PORT = process.env.PORT || 4000;
const CORS_ORIGIN = process.env.CORS_ORIGIN || 'http://localhost:3000';
const API_PREFIX = process.env.API_PREFIX || '/api/v1';

app.use(cors({
  origin: CORS_ORIGIN,
  credentials: true,
}));

app.use(express.json({ limit: '10mb' }));
app.use(express.urlencoded({ extended: true }));

// Core & Health Routes
app.use(API_PREFIX, healthRouter);

// Member 4 Assigned Routes
app.use(`${API_PREFIX}/attendance`, attendanceRouter);
app.use(`${API_PREFIX}/ai`, aiRouter);
app.use(`${API_PREFIX}/parent`, parentRouter);
app.use(`${API_PREFIX}/notifications`, notificationsRouter);

// Centralized Error Handling
app.use(errorHandler);

app.listen(PORT, () => {
  console.log(`[LPF IntelliLearn API] Running on http://localhost:${PORT}${API_PREFIX}`);
  console.log(`[Health Endpoint] http://localhost:${PORT}${API_PREFIX}/health`);
  console.log(`[Member 4 Scope] RFID Attendance, AI Assistant, Parent Portal & Notifications active.`);
});

export default app;
