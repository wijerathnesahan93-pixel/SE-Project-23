import express from 'express';
import cors from 'cors';
import dotenv from 'dotenv';
import { healthRouter } from './routes/health.route';
import { authRouter } from './routes/auth.route';
import { adminRouter } from './routes/admin.route';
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

// Routes
app.use(API_PREFIX, healthRouter);
app.use(`${API_PREFIX}/auth`, authRouter);
app.use(`${API_PREFIX}/admin`, adminRouter);

// Centralized Error Handling
app.use(errorHandler);

app.listen(PORT, () => {
  console.log(`[LPF IntelliLearn API] Running on http://localhost:${PORT}${API_PREFIX}`);
  console.log(`[Health Endpoint] http://localhost:${PORT}${API_PREFIX}/health`);
});

export default app;
