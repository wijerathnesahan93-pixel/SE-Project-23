import { Request, Response } from 'express';
import { BaseController } from '../../core/BaseController';
import { resolveTeacherId } from '../../core/teacherContext';
import { TeacherMarksService, teacherMarksService } from './teacherMarks.service';

/**
 * HTTP Transport Layer for Teacher Performance Diagnostics & Physical Exam Marks.
 */
export class TeacherMarksController extends BaseController {
  constructor(private readonly service: TeacherMarksService) {
    super();
  }

  public getPerformance = this.handle(async (req: Request, res: Response): Promise<void> => {
    const teacherId = await resolveTeacherId(req);
    const { academicGroupId, subjectId, diagnosticStatus, search } = req.query as Record<
      string,
      string | undefined
    >;
    const data = await this.service.getPerformanceDiagnostics(
      teacherId,
      req.user?.role,
      {
        academicGroupId,
        subjectId,
        diagnosticStatus,
        search,
      }
    );
    this.ok(res, data);
  });

  public getMarksMeta = this.handle(async (req: Request, res: Response): Promise<void> => {
    const teacherId = await resolveTeacherId(req);
    const data = await this.service.getMarksMeta(teacherId, req.user?.role);
    this.ok(res, data);
  });

  public getPhysicalMarks = this.handle(async (req: Request, res: Response): Promise<void> => {
    const teacherId = await resolveTeacherId(req);
    const { yearId, termId, groupId, subjectId, status, search } = req.query as Record<
      string,
      string | undefined
    >;
    const data = await this.service.getPhysicalMarks(
      teacherId,
      req.user?.role,
      {
        yearId,
        termId,
        groupId,
        subjectId,
        status,
        search,
      }
    );
    this.ok(res, data);
  });

  public savePhysicalMarks = this.handle(async (req: Request, res: Response): Promise<void> => {
    const teacherId = await resolveTeacherId(req);
    const data = await this.service.savePhysicalMarks(teacherId, req.user?.role, req.body);
    this.ok(res, data);
  });

  public getAttendance = this.handle(async (req: Request, res: Response): Promise<void> => {
    const teacherId = await resolveTeacherId(req);
    const { groupId, termId, search } = req.query as Record<string, string | undefined>;
    const data = await this.service.getAttendance(teacherId, req.user?.role, {
      groupId,
      termId,
      search,
    });
    this.ok(res, data);
  });
}

export const teacherMarksController = new TeacherMarksController(teacherMarksService);
