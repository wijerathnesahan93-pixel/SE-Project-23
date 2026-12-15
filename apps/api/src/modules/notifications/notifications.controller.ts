import { Request, Response } from 'express';
import { BaseController } from '../../core/BaseController';
import { NotificationsService, notificationsService } from './notifications.service';

export class NotificationsController extends BaseController {
  constructor(private readonly service: NotificationsService) {
    super();
  }

  public getMyNotifications = this.handle(async (req: Request, res: Response): Promise<void> => {
    const data = await this.service.getMyNotifications(req.user!.id);
    this.ok(res, data);
  });

  public markRead = this.handle(async (req: Request, res: Response): Promise<void> => {
    const data = await this.service.markRead(req.user!.id, req.body || {});
    this.ok(res, data);
  });

  public broadcast = this.handle(async (req: Request, res: Response): Promise<void> => {
    const data = await this.service.broadcastAnnouncement(req.user!.id, req.body || {});
    this.created(res, data);
  });

  public listBroadcasts = this.handle(async (_req: Request, res: Response): Promise<void> => {
    const data = await this.service.listBroadcasts();
    this.ok(res, data);
  });
}

export const notificationsController = new NotificationsController(notificationsService);
