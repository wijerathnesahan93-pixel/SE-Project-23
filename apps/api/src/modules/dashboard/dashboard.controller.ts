import { Request, Response } from 'express';
import { BaseController } from '../../core/BaseController';
import { DashboardService, dashboardService } from './dashboard.service';

/**
 * HTTP Transport Layer for Admin Dashboard endpoints.
 */
export class DashboardController extends BaseController {
  constructor(private readonly service: DashboardService) {
    super();
  }

  public getOverview = this.handle(async (_req: Request, res: Response): Promise<void> => {
    const overview = await this.service.getAdminOverview();
    this.ok(res, overview);
  });
}

export const dashboardController = new DashboardController(dashboardService);
