import { Request, Response } from 'express';
import { BaseController } from '../../core/BaseController';
import { teacherAssignmentsService } from '../../core/composition';
import { resolveTeacherId } from '../../middleware/teacherContext.middleware';
import { TeacherAssignmentsService } from './teacherAssignments.service';

/**
 * HTTP Transport Layer for Teacher Assignments, Questions, Submissions & Grading.
 */
export class TeacherAssignmentsController extends BaseController {
  constructor(private readonly service: TeacherAssignmentsService) {
    super();
  }

  public listAssignments = this.handle(async (req: Request, res: Response): Promise<void> => {
    const teacherId = await resolveTeacherId(req);
    const { search, academicGroupId, assignmentType, status } = req.query as Record<
      string,
      string | undefined
    >;
    const items = await this.service.listAssignments(teacherId, {
      search,
      academicGroupId,
      assignmentType,
      status,
    });
    this.ok(res, items);
  });

  public createAssignment = this.handle(async (req: Request, res: Response): Promise<void> => {
    const teacherId = await resolveTeacherId(req);
    const data = await this.service.createAssignment(teacherId, req.user?.role, req.body);
    this.created(res, data);
  });

  public getMeta = this.handle(async (req: Request, res: Response): Promise<void> => {
    const teacherId = await resolveTeacherId(req);
    this.ok(res, await this.service.getMeta(teacherId));
  });

  public getAssignment = this.handle(async (req: Request, res: Response): Promise<void> => {
    const teacherId = await resolveTeacherId(req);
    this.ok(res, await this.service.getAssignment(String(req.params.id), teacherId, req.user?.role));
  });

  public updateAssignment = this.handle(async (req: Request, res: Response): Promise<void> => {
    const teacherId = await resolveTeacherId(req);
    const data = await this.service.updateAssignment(
      String(req.params.id),
      teacherId,
      req.user?.role,
      req.body
    );
    this.ok(res, data);
  });

  public deleteAssignment = this.handle(async (req: Request, res: Response): Promise<void> => {
    const teacherId = await resolveTeacherId(req);
    const data = await this.service.deleteAssignment(
      String(req.params.id),
      teacherId,
      req.user?.role
    );
    this.ok(res, data);
  });

  public getQuestions = this.handle(async (req: Request, res: Response): Promise<void> => {
    const teacherId = await resolveTeacherId(req);
    this.ok(res, await this.service.getQuestions(String(req.params.id), teacherId, req.user?.role));
  });

  public saveQuestions = this.handle(async (req: Request, res: Response): Promise<void> => {
    const teacherId = await resolveTeacherId(req);
    const data = await this.service.saveQuestions(
      String(req.params.id),
      teacherId,
      req.user?.role,
      req.body
    );
    this.ok(res, data);
  });

  public getSubmissions = this.handle(async (req: Request, res: Response): Promise<void> => {
    const teacherId = await resolveTeacherId(req);
    const { search, status } = req.query as Record<string, string | undefined>;
    const items = await this.service.getSubmissions(
      String(req.params.id),
      teacherId,
      req.user?.role,
      { search, status }
    );
    this.ok(res, items);
  });

  public downloadSubmission = this.handle(async (req: Request, res: Response): Promise<void> => {
    const teacherId = await resolveTeacherId(req);
    const download = await this.service.resolveSubmissionDownload(
      String(req.params.id),
      String(req.params.subId),
      teacherId,
      req.user?.role
    );

    if (download.type === 'file') {
      res.download(download.path, download.fileName);
      return;
    }

    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader('Content-Disposition', `attachment; filename="${download.fileName}"`);
    res.send(download.buffer);
  });

  public gradeSubmission = this.handle(async (req: Request, res: Response): Promise<void> => {
    const teacherId = await resolveTeacherId(req);
    const data = await this.service.gradeSubmission(
      String(req.params.id),
      teacherId,
      req.user?.role,
      req.body
    );
    this.ok(res, data);
  });

  public getAnalytics = this.handle(async (req: Request, res: Response): Promise<void> => {
    const teacherId = await resolveTeacherId(req);
    this.ok(res, await this.service.getAnalytics(String(req.params.id), teacherId, req.user?.role));
  });
}

export const teacherAssignmentsController = new TeacherAssignmentsController(
  teacherAssignmentsService
);
