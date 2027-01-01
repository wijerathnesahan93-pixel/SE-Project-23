import { Request, Response } from 'express';
import { USER_ROLES } from '@lpf/shared';
import { BadRequestError } from '../../core/AppError';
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
    const now = new Date();
    const year = req.query.year !== undefined ? Number(req.query.year) : now.getFullYear();
    const month = req.query.month !== undefined ? Number(req.query.month) : now.getMonth() + 1;
    if (!Number.isInteger(year) || year < 2000 || year > 2100) {
      throw new BadRequestError('Year must be a valid integer between 2000 and 2100.', 'INVALID_YEAR');
    }
    if (!Number.isInteger(month) || month < 1 || month > 12) {
      throw new BadRequestError('Month must be an integer between 1 and 12.', 'INVALID_MONTH');
    }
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
    const requireReleased = req.user?.role !== USER_ROLES.ADMIN;
    const { buffer, fileName } = await this.service.generateReportPdf(studentId, termId, {
      requireReleased,
    });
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
