import { Request, Response } from 'express';
import { USER_ROLES } from '@lpf/shared';
import { UnauthorizedError } from '../../core/AppError';
import { BaseController } from '../../core/BaseController';
import { AiService, aiService } from './ai.service';

/**
 * HTTP Transport Layer for Student AI Learning Assistant endpoints.
 */
export class AiController extends BaseController {
  constructor(private readonly service: AiService) {
    super();
  }

  private resolveStudentId(req: Request): string {
    if (req.user?.role === USER_ROLES.STUDENT) {
      return req.user.id;
    }
    if (req.user?.role === USER_ROLES.ADMIN && req.query.studentId) {
      return String(req.query.studentId);
    }
    return req.user?.id || '';
  }

  public listConversations = this.handle(async (req: Request, res: Response): Promise<void> => {
    const studentId = this.resolveStudentId(req);
    if (!studentId) {
      throw new UnauthorizedError();
    }
    const role = req.user?.role || USER_ROLES.STUDENT;
    const result = await this.service.listConversations(studentId, role);
    this.ok(res, result);
  });

  public createConversation = this.handle(async (req: Request, res: Response): Promise<void> => {
    const studentId = this.resolveStudentId(req);
    if (!studentId) {
      throw new UnauthorizedError();
    }
    const role = req.user?.role || USER_ROLES.STUDENT;
    const { subjectId, title } = req.body;
    const conversation = await this.service.createConversation(studentId, subjectId, title, role);
    this.ok(res, conversation);
  });

  public getConversation = this.handle(async (req: Request, res: Response): Promise<void> => {
    const studentId = this.resolveStudentId(req);
    const id = String(req.params.id);
    const role = req.user?.role || USER_ROLES.STUDENT;
    const thread = await this.service.getConversationThread(id, studentId, role);
    this.ok(res, thread);
  });

  public sendMessage = this.handle(async (req: Request, res: Response): Promise<void> => {
    const studentId = this.resolveStudentId(req);
    const id = String(req.params.id);
    const role = req.user?.role || USER_ROLES.STUDENT;
    const { prompt } = req.body;

    const reply = await this.service.sendMessage({
      conversationId: id,
      studentId,
      requesterRole: role,
      prompt: typeof prompt === 'string' ? prompt : '',
    });
    this.ok(res, reply);
  });

  public deleteConversation = this.handle(async (req: Request, res: Response): Promise<void> => {
    const studentId = this.resolveStudentId(req);
    const id = String(req.params.id);
    const role = req.user?.role || USER_ROLES.STUDENT;
    const result = await this.service.deleteConversation(id, studentId, role);
    this.ok(res, result);
  });

  public getSuggestedPrompts = this.handle(async (req: Request, res: Response): Promise<void> => {
    const studentId = this.resolveStudentId(req);
    const role = req.user?.role || USER_ROLES.STUDENT;
    const result = await this.service.getSuggestedPrompts(studentId, role);
    this.ok(res, result);
  });
}

export const aiController = new AiController(aiService);
