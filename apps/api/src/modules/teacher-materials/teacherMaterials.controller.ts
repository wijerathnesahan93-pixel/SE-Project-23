import { Request, Response } from 'express';
import { BaseController } from '../../core/BaseController';
import { teacherMaterialsService } from '../../core/composition';
import { resolveTeacherId } from '../../middleware/teacherContext.middleware';
import { TeacherMaterialsService } from './teacherMaterials.service';

/**
 * HTTP Transport Layer for Teacher Dashboard, Subjects, Materials & Topics.
 */
export class TeacherMaterialsController extends BaseController {
  constructor(private readonly service: TeacherMaterialsService) {
    super();
  }

  public getDashboard = this.handle(async (req: Request, res: Response): Promise<void> => {
    const teacherId = await resolveTeacherId(req);
    const { search, subjectArea, academicGroupId, sort } = req.query as Record<
      string,
      string | undefined
    >;
    const data = await this.service.getDashboard(teacherId, {
      search,
      subjectArea,
      academicGroupId,
      sort,
    });
    this.ok(res, data);
  });

  public getClasses = this.handle(async (req: Request, res: Response): Promise<void> => {
    const teacherId = await resolveTeacherId(req);
    this.ok(res, await this.service.getClasses(teacherId));
  });

  public getSubjects = this.handle(async (req: Request, res: Response): Promise<void> => {
    const teacherId = await resolveTeacherId(req);
    const { subjectCode, classGroup, search } = req.query as Record<
      string,
      string | undefined
    >;
    this.ok(
      res,
      await this.service.getSubjectsCurriculum(teacherId, {
        subjectCode,
        classGroup,
        search,
      })
    );
  });

  public uploadSubjectCover = this.handle(async (req: Request, res: Response): Promise<void> => {
    const teacherId = await resolveTeacherId(req);
    const data = await this.service.uploadSubjectCover(
      teacherId,
      req.user?.role,
      String(req.params.id),
      req.body
    );
    this.ok(res, data);
  });

  public listMaterials = this.handle(async (req: Request, res: Response): Promise<void> => {
    const teacherId = await resolveTeacherId(req);
    const { subjectId, academicGroupId, search } = req.query as Record<
      string,
      string | undefined
    >;
    this.ok(
      res,
      await this.service.listMaterials(teacherId, { subjectId, academicGroupId, search })
    );
  });

  public getMaterialsMeta = this.handle(async (req: Request, res: Response): Promise<void> => {
    const teacherId = await resolveTeacherId(req);
    this.ok(res, await this.service.getMaterialsMeta(teacherId));
  });

  public createMaterial = this.handle(async (req: Request, res: Response): Promise<void> => {
    const teacherId = await resolveTeacherId(req);
    const data = await this.service.createMaterial(
      teacherId,
      req.user?.role,
      req.body,
      req.uploadedFiles
    );
    this.created(res, data);
  });

  public createTopic = this.handle(async (req: Request, res: Response): Promise<void> => {
    const teacherId = await resolveTeacherId(req);
    this.ok(res, await this.service.createTopic(teacherId, req.user?.role, req.body));
  });

  public createSubtopic = this.handle(async (req: Request, res: Response): Promise<void> => {
    const teacherId = await resolveTeacherId(req);
    this.ok(res, await this.service.createSubtopic(teacherId, req.user?.role, req.body));
  });

  public updateTopic = this.handle(async (req: Request, res: Response): Promise<void> => {
    const teacherId = await resolveTeacherId(req);
    this.ok(res, await this.service.updateTopic(String(req.params.id), teacherId, req.user?.role, req.body));
  });

  public assignTopicWeek = this.handle(async (req: Request, res: Response): Promise<void> => {
    const teacherId = await resolveTeacherId(req);
    this.ok(res, await this.service.assignTopicWeek(String(req.params.id), teacherId, req.user?.role, req.body));
  });

  public deleteTopic = this.handle(async (req: Request, res: Response): Promise<void> => {
    const teacherId = await resolveTeacherId(req);
    this.ok(res, await this.service.deleteTopic(String(req.params.id), teacherId, req.user?.role));
  });

  public updateSubtopic = this.handle(async (req: Request, res: Response): Promise<void> => {
    const teacherId = await resolveTeacherId(req);
    this.ok(res, await this.service.updateSubtopic(String(req.params.id), teacherId, req.user?.role, req.body));
  });

  public deleteSubtopic = this.handle(async (req: Request, res: Response): Promise<void> => {
    const teacherId = await resolveTeacherId(req);
    this.ok(res, await this.service.deleteSubtopic(String(req.params.id), teacherId, req.user?.role));
  });

  public updateMaterial = this.handle(async (req: Request, res: Response): Promise<void> => {
    const teacherId = await resolveTeacherId(req);
    this.ok(res, await this.service.updateMaterial(String(req.params.id), teacherId, req.user?.role, req.body));
  });

  public deleteMaterial = this.handle(async (req: Request, res: Response): Promise<void> => {
    const teacherId = await resolveTeacherId(req);
    this.ok(res, await this.service.deleteMaterial(String(req.params.id), teacherId, req.user?.role));
  });

  public deleteMaterialFile = this.handle(async (req: Request, res: Response): Promise<void> => {
    const teacherId = await resolveTeacherId(req);
    this.ok(res, await this.service.deleteMaterialFile(String(req.params.fileId), teacherId, req.user?.role));
  });
}

export const teacherMaterialsController = new TeacherMaterialsController(
  teacherMaterialsService
);
