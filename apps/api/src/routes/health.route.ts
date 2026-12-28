import { Router, Request, Response } from 'express';
import { query } from '../db/index';
import { APIResponse } from '@lpf/shared';

export const healthRouter = Router();

healthRouter.get('/', (_req: Request, res: Response<APIResponse>): void => {
  res.json({
    success: true,
    data: {
      message: 'LPF IntelliLearn Backend API v1 is active and running.',
      platform: 'LPF IntelliLearn API',
      healthEndpoint: '/api/v1/health',
      ...(process.env.CORS_ORIGIN ? { frontendUrl: process.env.CORS_ORIGIN } : {}),
    },
  });
});

healthRouter.get('/health', async (req: Request, res: Response<APIResponse>): Promise<void> => {
  let dbStatus = 'disconnected';
  try {
    const dbRes = await query('SELECT NOW() as current_time');
    if (dbRes.rows.length > 0) {
      dbStatus = 'connected';
    }
  } catch (err: unknown) {
    console.warn('[Health] Database ping failed:', err instanceof Error ? err.message : String(err));
    dbStatus = 'unavailable';
  }

  const isHealthy = dbStatus === 'connected';
  res.status(isHealthy ? 200 : 503).json({
    success: isHealthy,
    data: {
      status: isHealthy ? 'healthy' : 'degraded',
      platform: 'LPF IntelliLearn API',
      database: dbStatus,
      timestamp: new Date().toISOString(),
      uptime: process.uptime(),
    },
  });
});
