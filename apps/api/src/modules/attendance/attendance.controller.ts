import { Request, Response } from 'express';
import { BaseController } from '../../core/BaseController';
import { attendanceService } from '../../core/composition';
import { AttendanceService } from './attendance.service';

/**
 * HTTP Transport Layer for Admin Attendance & RFID Turnstile endpoints.
 */
export class AttendanceController extends BaseController {
  constructor(private readonly service: AttendanceService) {
    super();
  }

  public getSummary = this.handle(async (_req: Request, res: Response): Promise<void> => {
    const data = await this.service.getSummary();
    this.ok(res, data);
  });

  public getDailyLogs = this.handle(async (_req: Request, res: Response): Promise<void> => {
    const data = await this.service.getDailyLogs();
    this.ok(res, data);
  });

  public getClasses = this.handle(async (_req: Request, res: Response): Promise<void> => {
    const data = await this.service.getClassesOverview();
    this.ok(res, data);
  });

  public getClassRoster = this.handle(async (req: Request, res: Response): Promise<void> => {
    const data = await this.service.getClassRoster(String(req.params.classId));
    this.ok(res, data);
  });

  public getStudentHistory = this.handle(async (req: Request, res: Response): Promise<void> => {
    const data = await this.service.getStudentHistory(String(req.params.studentId));
    this.ok(res, data);
  });

  public markAttendance = this.handle(async (req: Request, res: Response): Promise<void> => {
    const { studentId, qrCode, codeString, date, status, source, remarks } = req.body;
    const result = await this.service.markAttendance({
      studentId,
      qrCode,
      codeString,
      date,
      status,
      source,
      remarks,
      actorUserId: this.requireUserId(req),
    });

    res.status(200).json({
      success: true,
      alreadyMarked: result.alreadyMarked,
      message: result.message,
      data: result.data,
    });
  });

  public simulateBatch = this.handle(async (req: Request, res: Response): Promise<void> => {
    const { classId, attendanceRatio, date } = req.body;
    const result = await this.service.simulateBatch(
      String(classId),
      attendanceRatio !== undefined ? Number(attendanceRatio) : 0.9,
      date ? String(date) : undefined
    );

    res.status(200).json({
      success: true,
      message: result.message,
      data: result.data,
    });
  });

  public exportClassCsv = this.handle(async (req: Request, res: Response): Promise<void> => {
    const { fileName, csvContent } = await this.service.exportClassCsv(
      String(req.params.classId)
    );
    res.setHeader('Content-Type', 'text/csv');
    res.setHeader('Content-Disposition', `attachment; filename="${fileName}"`);
    res.status(200).send(csvContent);
  });
}

export const attendanceController = new AttendanceController(attendanceService);
