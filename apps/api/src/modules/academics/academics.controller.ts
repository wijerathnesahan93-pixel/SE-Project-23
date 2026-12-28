import { Request, Response } from 'express';
import { BaseController } from '../../core/BaseController';
import {
  AcademicsStructureService,
  academicsStructureService,
} from './academics.structure.service';
import {
  AcademicsClassesService,
  academicsClassesService,
} from './academics.classes.service';
import {
  AcademicsCambridgeService,
  academicsCambridgeService,
} from './academics.cambridge.service';

/**
 * HTTP Transport Layer for Admin Academic Structure, Classes, Subjects, Calendar & Cambridge Assessments.
 */
export class AcademicsController extends BaseController {
  constructor(
    private readonly structureService: AcademicsStructureService,
    private readonly classesService: AcademicsClassesService,
    private readonly cambridgeService: AcademicsCambridgeService = academicsCambridgeService
  ) {
    super();
  }

  // --- Categories ---
  public listCategories = this.handle(async (_req: Request, res: Response): Promise<void> => {
    this.ok(res, await this.structureService.listCategories());
  });

  public createCategory = this.handle(async (req: Request, res: Response): Promise<void> => {
    const result = await this.structureService.createCategory(req.body);
    res.status(201).json({ success: true, message: result.message, data: result.data });
  });

  public updateCategory = this.handle(async (req: Request, res: Response): Promise<void> => {
    const result = await this.structureService.updateCategory(String(req.params.id), req.body);
    res.status(200).json({ success: true, message: result.message, data: result.data });
  });

  public setCategoryStatus = this.handle(async (req: Request, res: Response): Promise<void> => {
    const result = await this.structureService.setCategoryStatus(
      String(req.params.id),
      req.body.isActive
    );
    res.status(200).json({ success: true, message: result.message, data: result.data });
  });

  // --- Levels ---
  public listLevels = this.handle(async (_req: Request, res: Response): Promise<void> => {
    this.ok(res, await this.structureService.listLevels());
  });

  public createLevel = this.handle(async (req: Request, res: Response): Promise<void> => {
    const result = await this.structureService.createLevel(req.body);
    res.status(201).json({ success: true, message: result.message, data: result.data });
  });

  public updateLevel = this.handle(async (req: Request, res: Response): Promise<void> => {
    const result = await this.structureService.updateLevel(String(req.params.id), req.body);
    res.status(200).json({ success: true, message: result.message, data: result.data });
  });

  public setLevelStatus = this.handle(async (req: Request, res: Response): Promise<void> => {
    const result = await this.structureService.setLevelStatus(
      String(req.params.id),
      req.body.isActive
    );
    res.status(200).json({ success: true, message: result.message, data: result.data });
  });

  // --- Enrollments ---
  public listEnrollments = this.handle(async (req: Request, res: Response): Promise<void> => {
    const data = await this.structureService.listEnrollments({
      subjectId: req.query.subjectId ? String(req.query.subjectId) : undefined,
      classId: req.query.classId ? String(req.query.classId) : undefined,
      status: req.query.status ? String(req.query.status) : undefined,
      search: req.query.search ? String(req.query.search) : undefined,
    });
    this.ok(res, data);
  });

  public enrolStudent = this.handle(async (req: Request, res: Response): Promise<void> => {
    const result = await this.structureService.enrolStudentInSubject(
      req.body.studentId,
      req.body.subjectId
    );
    res.status(201).json({ success: true, message: result.message });
  });

  public withdrawStudent = this.handle(async (req: Request, res: Response): Promise<void> => {
    const result = await this.structureService.withdrawStudentFromSubject(
      req.body.studentId,
      req.body.subjectId
    );
    res.status(200).json({ success: true, message: result.message });
  });

  // --- Calendar ---
  public getCalendar = this.handle(async (_req: Request, res: Response): Promise<void> => {
    this.ok(res, await this.structureService.getCalendar());
  });

  public createAcademicYear = this.handle(async (req: Request, res: Response): Promise<void> => {
    const result = await this.structureService.createAcademicYear(req.body);
    res.status(201).json({ success: true, message: result.message, data: result.data });
  });

  public activateAcademicYear = this.handle(async (req: Request, res: Response): Promise<void> => {
    const result = await this.structureService.activateAcademicYear(String(req.params.id));
    res.status(200).json({ success: true, message: result.message });
  });

  public deleteAcademicYear = this.handle(async (req: Request, res: Response): Promise<void> => {
    const result = await this.structureService.deleteAcademicYear(String(req.params.id));
    res.status(200).json({ success: true, message: result.message });
  });

  public createTermForYear = this.handle(async (req: Request, res: Response): Promise<void> => {
    const result = await this.structureService.createTermForYear(String(req.params.id), req.body);
    res.status(201).json({ success: true, message: result.message, data: result.data });
  });

  public activateAcademicTerm = this.handle(async (req: Request, res: Response): Promise<void> => {
    const result = await this.structureService.activateAcademicTerm(String(req.params.id));
    res.status(200).json({ success: true, message: result.message });
  });

  public deleteAcademicTerm = this.handle(async (req: Request, res: Response): Promise<void> => {
    const result = await this.structureService.deleteAcademicTerm(String(req.params.id));
    res.status(200).json({ success: true, message: result.message });
  });

  // --- Classes & Cohorts ---
  public listClasses = this.handle(async (_req: Request, res: Response): Promise<void> => {
    this.ok(res, await this.classesService.listClasses());
  });

  public createClass = this.handle(async (req: Request, res: Response): Promise<void> => {
    this.created(res, await this.classesService.createClass(req.body));
  });

  public updateClass = this.handle(async (req: Request, res: Response): Promise<void> => {
    const result = await this.classesService.updateClass(String(req.params.id), req.body);
    res.status(200).json({ success: true, message: result.message });
  });

  public deleteClass = this.handle(async (req: Request, res: Response): Promise<void> => {
    const result = await this.classesService.deleteClass(String(req.params.id));
    res.status(200).json({ success: true, message: result.message });
  });

  public createClassTerm = this.handle(async (req: Request, res: Response): Promise<void> => {
    const result = await this.classesService.createClassTerm(String(req.params.id), req.body);
    res.status(201).json({ success: true, message: result.message, data: result.data });
  });

  public updateClassTerm = this.handle(async (req: Request, res: Response): Promise<void> => {
    const result = await this.classesService.updateClassTerm(
      String(req.params.id),
      String(req.params.termId),
      req.body
    );
    res.status(200).json({ success: true, message: result.message });
  });

  public enrolStudentInClass = this.handle(async (req: Request, res: Response): Promise<void> => {
    const result = await this.classesService.enrolStudentInClass(String(req.params.id), req.body);
    res.status(201).json({ success: true, message: result.message, data: result.data });
  });

  public unmapStudentFromClass = this.handle(
    async (req: Request, res: Response): Promise<void> => {
      const result = await this.classesService.unmapStudentFromClass(
        String(req.params.id),
        String(req.params.studentId)
      );
      res.status(200).json({ success: true, message: result.message });
    }
  );

  // --- Subjects & Class Subject Mapping ---
  public listSubjects = this.handle(async (req: Request, res: Response): Promise<void> => {
    const keyStage = req.query.keyStage ? String(req.query.keyStage) : undefined;
    this.ok(res, await this.classesService.listSubjects(keyStage));
  });

  public createSubject = this.handle(async (req: Request, res: Response): Promise<void> => {
    const result = await this.classesService.createSubject(req.body);
    res.status(201).json({ success: true, data: result.data, message: result.message });
  });

  public updateSubject = this.handle(async (req: Request, res: Response): Promise<void> => {
    const result = await this.classesService.updateSubject(String(req.params.id), req.body);
    res.status(200).json({ success: true, data: result.data, message: result.message });
  });

  public setSubjectStatus = this.handle(async (req: Request, res: Response): Promise<void> => {
    const result = await this.structureService.setSubjectStatus(
      String(req.params.id),
      req.body.isActive
    );
    res.status(200).json({ success: true, message: result.message, data: result.data });
  });

  public getSubjectEnrollments = this.handle(
    async (req: Request, res: Response): Promise<void> => {
      this.ok(res, await this.structureService.getSubjectEnrollments(String(req.params.id)));
    }
  );

  public assignTeacherToSubject = this.handle(
    async (req: Request, res: Response): Promise<void> => {
      const result = await this.classesService.assignTeacherToSubject(
        String(req.params.id),
        req.body.teacherId,
        req.body.classId
      );
      res.status(200).json({ success: true, message: result.message });
    }
  );

  public addSubjectToClass = this.handle(async (req: Request, res: Response): Promise<void> => {
    const result = await this.classesService.addSubjectToClass(
      String(req.params.id),
      req.body.subjectId,
      req.body.teacherId,
      req.body.studentIds
    );
    res.status(201).json({ success: true, message: result.message, data: result.data });
  });

  public updateClassSubjectStudents = this.handle(
    async (req: Request, res: Response): Promise<void> => {
      const result = await this.classesService.updateClassSubjectStudents(
        String(req.params.id),
        String(req.params.subjectId),
        req.body.studentIds
      );
      res.status(200).json({ success: true, message: result.message, data: result.data });
    }
  );

  public updateClassStudentsSubjects = this.handle(
    async (req: Request, res: Response): Promise<void> => {
      const result = await this.classesService.updateClassStudentsSubjects(
        String(req.params.id),
        req.body
      );
      res.status(200).json({ success: true, message: result.message, data: result.data });
    }
  );

  public updateClassSubjectTeacher = this.handle(
    async (req: Request, res: Response): Promise<void> => {
      const result = await this.classesService.updateClassSubjectTeacher(
        String(req.params.id),
        String(req.params.subjectId),
        req.body.teacherId
      );
      res.status(200).json({ success: true, message: result.message });
    }
  );

  public removeSubjectFromClass = this.handle(
    async (req: Request, res: Response): Promise<void> => {
      const result = await this.classesService.removeSubjectFromClass(
        String(req.params.id),
        String(req.params.subjectId)
      );
      res.status(200).json({ success: true, message: result.message });
    }
  );

  // --- Cambridge Grading Schemes, Syllabus Options, Series, Thresholds & Release ---
  public listGradingSchemes = this.handle(async (_req: Request, res: Response): Promise<void> => {
    this.ok(res, await this.cambridgeService.listGradingSchemes());
  });

  public updateGradingSchemeBoundaries = this.handle(
    async (req: Request, res: Response): Promise<void> => {
      const result = await this.cambridgeService.updateGradingSchemeBoundaries(
        String(req.params.id),
        req.body.boundaries
      );
      this.ok(res, result);
    }
  );

  public listSyllabusOptions = this.handle(async (req: Request, res: Response): Promise<void> => {
    const subjectId = req.query.subjectId ? String(req.query.subjectId) : undefined;
    this.ok(res, await this.cambridgeService.listSyllabusOptions(subjectId));
  });

  public createSyllabusOption = this.handle(async (req: Request, res: Response): Promise<void> => {
    const result = await this.cambridgeService.createSyllabusOption(req.body);
    this.created(res, result);
  });

  public addSyllabusComponent = this.handle(async (req: Request, res: Response): Promise<void> => {
    const result = await this.cambridgeService.addComponent(String(req.params.id), req.body);
    this.created(res, result);
  });

  public listExaminationSeries = this.handle(
    async (_req: Request, res: Response): Promise<void> => {
      this.ok(res, await this.cambridgeService.listSeries());
    }
  );

  public createExaminationSeries = this.handle(
    async (req: Request, res: Response): Promise<void> => {
      const result = await this.cambridgeService.createSeries(req.body);
      this.created(res, result);
    }
  );

  public getGradeThresholds = this.handle(async (req: Request, res: Response): Promise<void> => {
    const seriesId = String(req.query.seriesId || '');
    const optionId = String(req.query.optionId || '');
    this.ok(res, await this.cambridgeService.getThresholds(seriesId, optionId));
  });

  public saveGradeThresholds = this.handle(async (req: Request, res: Response): Promise<void> => {
    const result = await this.cambridgeService.saveThresholds(req.body);
    this.ok(res, result);
  });

  public listExamEntries = this.handle(async (req: Request, res: Response): Promise<void> => {
    const seriesId = String(req.query.seriesId || '');
    const optionId = String(req.query.optionId || '');
    this.ok(res, await this.cambridgeService.listEntries(seriesId, optionId));
  });

  public createOrUpdateExamEntry = this.handle(
    async (req: Request, res: Response): Promise<void> => {
      const result = await this.cambridgeService.createOrUpdateEntry(req.body);
      this.created(res, result);
    }
  );

  public releaseCambridgeResults = this.handle(
    async (req: Request, res: Response): Promise<void> => {
      const adminId = this.requireUserId(req);
      const result = await this.cambridgeService.releaseCambridgeResults(adminId, req.body);
      this.ok(res, result);
    }
  );

  public listPromotions = this.handle(async (req: Request, res: Response): Promise<void> => {
    const fromYearId = req.query.fromYearId ? String(req.query.fromYearId) : undefined;
    const toYearId = req.query.toYearId ? String(req.query.toYearId) : undefined;
    const studentId = req.query.studentId ? String(req.query.studentId) : undefined;
    this.ok(res, await this.structureService.listPromotions({ fromYearId, toYearId, studentId }));
  });

  public promoteStudents = this.handle(async (req: Request, res: Response): Promise<void> => {
    const adminId = this.requireUserId(req);
    const result = await this.structureService.promoteStudents(adminId, req.body);
    this.ok(res, result);
  });

  public updateClassSubjectWeights = this.handle(
    async (req: Request, res: Response): Promise<void> => {
      const classId = String(req.params.id);
      const subjectId = String(req.params.subjectId);
      const result = await this.classesService.updateClassSubjectWeights(
        classId,
        subjectId,
        Number(req.body.courseworkWeight),
        Number(req.body.examWeight)
      );
      this.ok(res, result);
    }
  );
}

export const academicsController = new AcademicsController(
  academicsStructureService,
  academicsClassesService,
  academicsCambridgeService
);
