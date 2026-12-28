import { Request, Response } from 'express';
import { BaseController } from '../../core/BaseController';
import { teacherMarksService } from '../../core/composition';
import { resolveTeacherId } from '../../middleware/teacherContext.middleware';
import { TeacherMarksService } from './teacherMarks.service';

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

  public assignRemedialPractice = this.handle(async (req: Request, res: Response): Promise<void> => {
    const teacherId = await resolveTeacherId(req);
    const data = await this.service.assignRemedialPractice(teacherId, req.user?.role, req.body);
    this.created(res, data);
  });

  public exportDiagnosticPdf = this.handle(async (req: Request, res: Response): Promise<void> => {
    const teacherId = await resolveTeacherId(req);
    const { academicGroupId, subjectId, diagnosticStatus, search } = req.query as Record<
      string,
      string | undefined
    >;
    const { buffer, fileName } = await this.service.exportDiagnosticSummaryPdf(
      teacherId,
      req.user?.role,
      {
        academicGroupId,
        subjectId,
        diagnosticStatus,
        search,
      }
    );
    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader('Content-Disposition', `attachment; filename="${fileName}"`);
    res.send(buffer);
  });

  public getCambridgeMeta = this.handle(async (req: Request, res: Response): Promise<void> => {
    const teacherId = await resolveTeacherId(req);
    this.ok(res, await this.service.getCambridgeMeta(teacherId, req.user?.role));
  });

  public getCambridgeMarksRoster = this.handle(
    async (req: Request, res: Response): Promise<void> => {
      const teacherId = await resolveTeacherId(req);
      const { seriesId, optionId, groupId } = req.query as Record<string, string | undefined>;
      this.ok(
        res,
        await this.service.getCambridgeMarksRoster(teacherId, req.user?.role, {
          seriesId: seriesId || '',
          optionId: optionId || '',
          groupId: groupId || '',
        })
      );
    }
  );

  public saveCambridgeComponentMarks = this.handle(
    async (req: Request, res: Response): Promise<void> => {
      const teacherId = await resolveTeacherId(req);
      this.ok(
        res,
        await this.service.saveCambridgeComponentMarks(teacherId, req.user?.role, req.body)
      );
    }
  );

  public listExaminations = this.handle(async (req: Request, res: Response): Promise<void> => {
    const teacherId = await resolveTeacherId(req);
    const { academicYearId, academicTermId, academicGroupId } = req.query as Record<
      string,
      string | undefined
    >;
    this.ok(
      res,
      await this.service.listExaminations(teacherId, req.user?.role, {
        academicYearId,
        academicTermId,
        academicGroupId,
      })
    );
  });

  public createExamination = this.handle(async (req: Request, res: Response): Promise<void> => {
    const teacherId = await resolveTeacherId(req);
    const data = await this.service.createExamination(teacherId, req.user?.role, req.body);
    this.created(res, data);
  });
}

export const teacherMarksController = new TeacherMarksController(teacherMarksService);
