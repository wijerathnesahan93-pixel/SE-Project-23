import { Request, Response } from 'express';
import { BaseController } from '../../core/BaseController';
import { UsersService, usersService } from './users.service';

/**
 * HTTP Transport Layer for Admin Users & Parent-Student Linking endpoints.
 */
export class UsersController extends BaseController {
  constructor(private readonly service: UsersService) {
    super();
  }

  public getUsersInitData = this.handle(async (_req: Request, res: Response): Promise<void> => {
    const data = await this.service.getUsersInitData();
    this.ok(res, data);
  });

  public listUsers = this.handle(async (req: Request, res: Response): Promise<void> => {
    const data = await this.service.listUsers({
      role: req.query.role ? String(req.query.role) : undefined,
      status: req.query.status ? String(req.query.status) : undefined,
      q: req.query.q ? String(req.query.q) : undefined,
      limit: req.query.limit ? String(req.query.limit) : undefined,
      page: req.query.page ? String(req.query.page) : undefined,
    });
    this.ok(res, data);
  });

  public createUser = this.handle(async (req: Request, res: Response): Promise<void> => {
    const data = await this.service.createUser(req.body, req.user?.id || 'usr_admin_01');
    this.created(res, data);
  });

  public updateUser = this.handle(async (req: Request, res: Response): Promise<void> => {
    const data = await this.service.updateUser(
      String(req.params.id),
      req.body,
      req.user?.id || 'usr_admin_01'
    );
    this.ok(res, data);
  });

  public toggleUserStatus = this.handle(async (req: Request, res: Response): Promise<void> => {
    const data = await this.service.toggleUserStatus(
      String(req.params.id),
      req.user?.id || 'usr_admin_01'
    );
    this.ok(res, data);
  });

  public deleteUser = this.handle(async (req: Request, res: Response): Promise<void> => {
    const result = await this.service.deleteUser(
      String(req.params.id),
      req.user?.id || 'usr_admin_01'
    );
    res.status(200).json({ success: true, message: result.message });
  });

  public getParentStudentLinks = this.handle(
    async (_req: Request, res: Response): Promise<void> => {
      const data = await this.service.getParentStudentLinks();
      this.ok(res, data);
    }
  );

  public createParentStudentLink = this.handle(
    async (req: Request, res: Response): Promise<void> => {
      const result = await this.service.createParentStudentLink(req.body);
      res.status(201).json({
        success: true,
        message: result.message,
        data: result.data,
      });
    }
  );

  public updateParentStudentLink = this.handle(
    async (req: Request, res: Response): Promise<void> => {
      const result = await this.service.updateParentStudentLink(
        String(req.params.parentId),
        req.body
      );
      res.status(200).json({ success: true, message: result.message });
    }
  );

  public deleteParentStudentLink = this.handle(
    async (req: Request, res: Response): Promise<void> => {
      const result = await this.service.deleteParentStudentLink(String(req.params.parentId));
      res.status(200).json({ success: true, message: result.message });
    }
  );
}

export const usersController = new UsersController(usersService);
