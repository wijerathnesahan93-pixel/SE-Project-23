import { Request, Response } from 'express';
import { BaseController } from '../../core/BaseController';
import { studentAnalyticsService } from '../../core/composition';
import { resolveTargetStudentId } from '../../core/studentContext';
import { StudentAnalyticsService } from './studentAnalytics.service';

/**
 * HTTP Transport Layer for Student Dashboard, Subjects, Attendance, Reports & Performance.
 */
export class StudentAnalyticsController extends BaseController {
  constructor(private readonly service: StudentAnalyticsService) {
    super();
  }

  public getAcademicYears = this.handle(
    async (req: Request, res: Response): Promise<void> => {
      const studentId = resolveTargetStudentId(req, req.query.studentId as string);
      this.ok(res, await this.service.getAcademicYears(studentId));
    }
  );

  public getDashboardOverview = this.handle(
    async (req: Request, res: Response): Promise<void> => {
      const studentId = resolveTargetStudentId(req, req.query.studentId as string);
      const academicYearId = req.query.academicYearId ? String(req.query.academicYearId) : undefined;
      this.ok(res, await this.service.getDashboardOverview(studentId, academicYearId));
    }
  );

  public getSubjects = this.handle(async (req: Request, res: Response): Promise<void> => {
    const studentId = resolveTargetStudentId(req, req.query.studentId as string);
    const academicYearId = req.query.academicYearId ? String(req.query.academicYearId) : undefined;
    this.ok(res, await this.service.getEnrolledSubjects(studentId, academicYearId));
  });

  public getAttendance = this.handle(async (req: Request, res: Response): Promise<void> => {
    const studentId = resolveTargetStudentId(req, req.query.studentId as string);
    const year = parseInt(req.query.year as string, 10) || new Date().getFullYear();
    const month = parseInt(req.query.month as string, 10) || new Date().getMonth() + 1;
    const termId = req.query.termId ? String(req.query.termId) : undefined;
    const academicYearId = req.query.academicYearId ? String(req.query.academicYearId) : undefined;
    this.ok(res, await this.service.getAttendance(studentId, year, month, termId, academicYearId));
  });

  public getReports = this.handle(async (req: Request, res: Response): Promise<void> => {
    const studentId = resolveTargetStudentId(req, req.query.studentId as string);
    const termId = req.query.termId ? String(req.query.termId) : undefined;
    const academicYearId = req.query.academicYearId ? String(req.query.academicYearId) : undefined;
    this.ok(res, await this.service.getReports(studentId, termId, academicYearId));
  });

  public downloadReportPdf = this.handle(async (req: Request, res: Response): Promise<void> => {
    const studentId = resolveTargetStudentId(req, req.query.studentId as string);
    const termId = req.query.termId ? String(req.query.termId) : undefined;
    const { buffer, fileName } = await this.service.generateReportPdf(studentId, termId);
    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader('Content-Disposition', `attachment; filename="${fileName}"`);
    res.send(buffer);
  });

  public releaseTermReports = this.handle(async (req: Request, res: Response): Promise<void> => {
    const adminId = this.requireUserId(req);
    const { academicTermId, academicGroupId, status } = req.body || {};
    const result = await this.service.releaseTermReports({
      academicTermId: String(academicTermId || ''),
      academicGroupId: academicGroupId ? String(academicGroupId) : undefined,
      status,
      adminId,
    });
    this.ok(res, result);
  });

  public getPerformance = this.handle(async (req: Request, res: Response): Promise<void> => {
    const studentId = resolveTargetStudentId(req, req.query.studentId as string);
    const academicYearId = req.query.academicYearId ? String(req.query.academicYearId) : undefined;
    this.ok(res, await this.service.getPerformance(studentId, academicYearId));
  });

  public getAnnualReport = this.handle(async (req: Request, res: Response): Promise<void> => {
    const studentId = resolveTargetStudentId(req, req.query.studentId as string);
    const yearId = req.query.yearId ? String(req.query.yearId) : undefined;
    this.ok(res, await this.service.getAnnualReport(studentId, yearId));
  });
}

export const studentAnalyticsController = new StudentAnalyticsController(
  studentAnalyticsService
);
