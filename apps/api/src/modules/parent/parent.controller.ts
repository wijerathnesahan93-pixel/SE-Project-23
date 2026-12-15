import { Request, Response } from 'express';
import { BaseController } from '../../core/BaseController';
import { parentService } from '../../core/composition';
import { ParentService } from './parent.service';

/**
 * HTTP Transport Layer for Parent Portal endpoints.
 */
export class ParentController extends BaseController {
  constructor(private readonly service: ParentService) {
    super();
  }

  public getChildren = this.handle(async (req: Request, res: Response): Promise<void> => {
    const data = await this.service.getLinkedChildren(req.user!.id);
    this.ok(res, data);
  });

  public getChildDashboard = this.handle(async (req: Request, res: Response): Promise<void> => {
    const data = await this.service.getChildDashboard(req.user!.id, String(req.params.studentId));
    this.ok(res, data);
  });

  public getChildSubjects = this.handle(async (req: Request, res: Response): Promise<void> => {
    const data = await this.service.getChildSubjects(req.user!.id, String(req.params.studentId));
    this.ok(res, data);
  });

  public getChildProgress = this.handle(async (req: Request, res: Response): Promise<void> => {
    const { subjectId, type } = req.query;
    const data = await this.service.getChildProgress(req.user!.id, String(req.params.studentId), {
      subjectId: subjectId ? String(subjectId) : undefined,
      type: type ? String(type) : undefined,
    });
    this.ok(res, data);
  });

  public getChildAttendance = this.handle(async (req: Request, res: Response): Promise<void> => {
    const data = await this.service.getChildAttendance(req.user!.id, String(req.params.studentId));
    this.ok(res, data);
  });

  public getChildReports = this.handle(async (req: Request, res: Response): Promise<void> => {
    const data = await this.service.getChildReports(req.user!.id, String(req.params.studentId));
    this.ok(res, data);
  });

  public downloadChildReportPdf = this.handle(
    async (req: Request, res: Response): Promise<void> => {
      const { buffer, fileName } = await this.service.downloadChildReportPdf(
        req.user!.id,
        String(req.params.studentId),
        String(req.params.reportId)
      );
      res.setHeader('Content-Type', 'application/pdf');
      res.setHeader('Content-Disposition', `attachment; filename="${fileName}"`);
      res.send(buffer);
    }
  );

  public getNotifications = this.handle(async (req: Request, res: Response): Promise<void> => {
    const data = await this.service.getNotifications(req.user!.id);
    this.ok(res, data);
  });

  public markNotificationsRead = this.handle(async (req: Request, res: Response): Promise<void> => {
    const { notificationId, markAll } = req.body;
    const data = await this.service.markNotificationsRead(req.user!.id, {
      notificationId: notificationId ? String(notificationId) : undefined,
      markAll: Boolean(markAll),
    });
    this.ok(res, data);
  });
}

export const parentController = new ParentController(parentService);
