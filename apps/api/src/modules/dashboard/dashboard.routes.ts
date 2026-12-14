import { Router } from 'express';
import { USER_ROLES } from '@lpf/shared';
import { requireAuth, requireRole } from '../../middleware/auth.middleware';
import { dashboardController } from './dashboard.controller';

export const dashboardRouter = Router();

// Strictly enforce Authentication & Administrator Role
dashboardRouter.use(requireAuth, requireRole([USER_ROLES.ADMIN]));

/**
 * GET /api/v1/admin/dashboard-overview
 * GET /api/v1/admin/dashboard-stats
 */
dashboardRouter.get(['/dashboard-overview', '/dashboard-stats'], dashboardController.getOverview);
