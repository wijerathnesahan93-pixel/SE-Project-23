import { Request, Response } from 'express';
import { BaseController } from '../../core/BaseController';
import { InstituteService, instituteService } from './institute.service';

/**
 * HTTP Transport Layer for Admin Institute Profile endpoints.
 */
export class InstituteController extends BaseController {
  constructor(private readonly service: InstituteService) {
    super();
  }

  public getProfile = this.handle(async (_req: Request, res: Response): Promise<void> => {
    const data = await this.service.getProfile();
    this.ok(res, data);
  });

  public updateProfile = this.handle(async (req: Request, res: Response): Promise<void> => {
    const result = await this.service.updateProfile(
      req.body,
      req.user?.id || 'usr_admin_01'
    );
    res.status(200).json({
      success: true,
      message: result.message,
      data: result.data,
    });
  });
}

export const instituteController = new InstituteController(instituteService);
