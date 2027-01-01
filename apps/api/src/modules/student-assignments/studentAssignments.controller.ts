import { Request, Response } from 'express';
import { BadRequestError } from '../../core/AppError';
import { BaseController } from '../../core/BaseController';
import { studentAssignmentsService } from '../../core/composition';
import { resolveTargetStudentId } from '../../core/studentContext';
import { StudentAssignmentsService } from './studentAssignments.service';

/**
 * HTTP Transport Layer for Student Assignments, Submissions, Results & Subject Materials.
 */
export class StudentAssignmentsController extends BaseController {
  constructor(private readonly service: StudentAssignmentsService) {
    super();
  }

  public listAssignments = this.handle(async (req: Request, res: Response): Promise<void> => {
    const studentId = resolveTargetStudentId(req, req.query.studentId as string);
    const academicYearId = req.query.academicYearId ? String(req.query.academicYearId) : undefined;
    this.ok(res, await this.service.listAssignments(studentId, academicYearId));
  });

  public getMcqAttempt = this.handle(async (req: Request, res: Response): Promise<void> => {
    const studentId = resolveTargetStudentId(req, req.query.studentId as string);
    this.ok(res, await this.service.getMcqAttemptDetails(String(req.params.id), studentId));
  });

  public submitMcq = this.handle(async (req: Request, res: Response): Promise<void> => {
    const { studentId, answers, confirmBlankSubmission } = req.body;
    const targetStudentId = resolveTargetStudentId(req, studentId);
    this.ok(
      res,
      await this.service.submitMcq(
        String(req.params.id),
        targetStudentId,
        answers,
        Boolean(confirmBlankSubmission)
      )
    );
  });

  public submitEssay = this.handle(async (req: Request, res: Response): Promise<void> => {
    const { studentId, fileName, fileUrl, fileSize, noteText, base64Data } = req.body;
    const targetStudentId = resolveTargetStudentId(req, studentId);
    const uploadedFile = req.uploadedFiles?.[0];
    this.ok(
      res,
      await this.service.submitEssay(
        String(req.params.id),
        targetStudentId,
        {
          fileName,
          fileUrl,
          fileSize,
          noteText,
          base64Data,
        },
        uploadedFile
      )
    );
  });

  public downloadCoursework = this.handle(
    async (req: Request, res: Response): Promise<void> => {
      const studentId = resolveTargetStudentId(req, req.query.studentId as string);
      const download = await this.service.resolveCourseworkDownload(
        String(req.params.id),
        studentId
      );

      if (download.type === 'file') {
        res.download(download.path, download.fileName);
        return;
      }

      res.setHeader('Content-Type', 'application/pdf');
      res.setHeader('Content-Disposition', `attachment; filename="${download.fileName}"`);
      res.send(download.buffer);
    }
  );

  public getAssignmentResult = this.handle(
    async (req: Request, res: Response): Promise<void> => {
      const studentId = resolveTargetStudentId(req, req.query.studentId as string);
      this.ok(res, await this.service.getAssignmentResult(String(req.params.id), studentId));
    }
  );

  public getSubjectWeeks = this.handle(async (req: Request, res: Response): Promise<void> => {
    const studentId = resolveTargetStudentId(req, req.query.studentId as string);
    const academicYearId = req.query.academicYearId ? String(req.query.academicYearId) : undefined;
    this.ok(res, await this.service.getSubjectWeeks(String(req.params.id), studentId, academicYearId));
  });

  public getSubjectMaterials = this.handle(
    async (req: Request, res: Response): Promise<void> => {
      const studentId = resolveTargetStudentId(req, req.query.studentId as string);
      let weekFilter: number | null = null;
      if (req.query.week !== undefined && String(req.query.week).trim() !== '') {
        const parsedWeek = Number(req.query.week);
        if (!Number.isInteger(parsedWeek) || parsedWeek <= 0) {
          throw new BadRequestError('Week filter must be a positive integer.', 'INVALID_WEEK');
        }
        weekFilter = parsedWeek;
      }
      const academicYearId = req.query.academicYearId ? String(req.query.academicYearId) : undefined;
      this.ok(
        res,
        await this.service.getSubjectMaterials(
          String(req.params.id),
          studentId,
          weekFilter,
          academicYearId
        )
      );
    }
  );
}

export const studentAssignmentsController = new StudentAssignmentsController(
  studentAssignmentsService
);
