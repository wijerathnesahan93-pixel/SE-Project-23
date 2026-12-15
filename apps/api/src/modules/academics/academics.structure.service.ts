import {
  ACCEPTED_CAMBRIDGE_STAGE_INPUTS,
  normalizeCambridgeStage,
} from '@lpf/shared';
import {
  BadRequestError,
  ConflictError,
  NotFoundError,
} from '../../core/AppError';
import { clearCurrentTermCache } from '../../lib/cache';
import { generateId } from '../../lib/id';
import {
  AcademicsStructureRepository,
  academicsStructureRepository,
} from './academics.structure.repository';

/**
 * Business Logic Layer for Cambridge Categories, Levels, Enrollments, and Academic Calendar.
 */
export class AcademicsStructureService {
  constructor(private readonly repository: AcademicsStructureRepository) {}

  async listCategories() {
    const categories = await this.repository.listCategories();
    return { categories };
  }

  async createCategory(body: Record<string, any>) {
    const { name, cambridgeStage, qualification, ageRange, description } = body;
    if (!name || !String(name).trim() || !cambridgeStage || !qualification) {
      throw new BadRequestError(
        'Category Name, Cambridge Stage, and Qualification are required.'
      );
    }

    if (!(ACCEPTED_CAMBRIDGE_STAGE_INPUTS as readonly string[]).includes(cambridgeStage)) {
      throw new BadRequestError(
        `Invalid Cambridge Stage. Must be one of: ${ACCEPTED_CAMBRIDGE_STAGE_INPUTS.join(', ')}`
      );
    }

    const canonicalStage = normalizeCambridgeStage(cambridgeStage);
    const id = generateId('cat');
    const row = await this.repository.createCategory({
      id,
      name: String(name).trim(),
      cambridgeStage: canonicalStage,
      qualification: String(qualification).trim(),
      ageRange: ageRange?.trim() || null,
      description: description?.trim() || null,
    });

    return { message: 'Academic category created successfully.', data: row };
  }

  async updateCategory(id: string, body: Record<string, any>) {
    const { name, cambridgeStage, qualification, ageRange, description } = body;
    if (!name || !String(name).trim()) {
      throw new BadRequestError('Category Name is required.');
    }

    const normalizedStage =
      cambridgeStage && (ACCEPTED_CAMBRIDGE_STAGE_INPUTS as readonly string[]).includes(cambridgeStage)
        ? normalizeCambridgeStage(cambridgeStage)
        : cambridgeStage;

    const row = await this.repository.updateCategory(id, {
      name: String(name).trim(),
      cambridgeStage: normalizedStage,
      qualification,
      ageRange: ageRange?.trim() || null,
      description: description?.trim() || null,
    });
    if (!row) {
      throw new NotFoundError('Academic category not found.');
    }

    return { message: 'Academic category updated successfully.', data: row };
  }

  async setCategoryStatus(id: string, isActive: unknown) {
    if (typeof isActive !== 'boolean') {
      throw new BadRequestError('isActive boolean is required.');
    }

    const row = await this.repository.setCategoryStatus(id, isActive);
    if (!row) {
      throw new NotFoundError('Academic category not found.');
    }

    return {
      message: `Category ${isActive ? 'activated' : 'deactivated'} successfully.`,
      data: row,
    };
  }

  async listLevels() {
    const levels = await this.repository.listLevels();
    return { levels };
  }

  async createLevel(body: Record<string, any>) {
    const { customName, categoryId, displayName, description } = body;
    if (!customName || !String(customName).trim()) {
      throw new BadRequestError('Custom Level Name is required.');
    }

    const existing = await this.repository.findLevelByName(String(customName).trim());
    if (existing) {
      throw new ConflictError(`Academic level '${customName}' already exists.`);
    }

    const id = generateId('lvl');
    const row = await this.repository.createLevel({
      id,
      customName: String(customName).trim(),
      categoryId: categoryId || null,
      displayName: displayName?.trim() || String(customName).trim(),
      description: description?.trim() || null,
    });

    return { message: 'Academic level created successfully.', data: row };
  }

  async updateLevel(id: string, body: Record<string, any>) {
    const { customName, categoryId, displayName, description } = body;
    if (!customName || !String(customName).trim()) {
      throw new BadRequestError('Custom Level Name is required.');
    }

    const row = await this.repository.updateLevel(id, {
      customName: String(customName).trim(),
      categoryId: categoryId || null,
      displayName: displayName?.trim() || String(customName).trim(),
      description: description?.trim() || null,
    });
    if (!row) {
      throw new NotFoundError('Academic level not found.');
    }

    return { message: 'Academic level updated successfully.', data: row };
  }

  async setLevelStatus(id: string, isActive: unknown) {
    if (typeof isActive !== 'boolean') {
      throw new BadRequestError('isActive boolean is required.');
    }

    const row = await this.repository.setLevelStatus(id, isActive);
    if (!row) {
      throw new NotFoundError('Academic level not found.');
    }

    return {
      message: `Level ${isActive ? 'activated' : 'deactivated'} successfully.`,
      data: row,
    };
  }

  async setSubjectStatus(id: string, isActive: unknown) {
    if (typeof isActive !== 'boolean') {
      throw new BadRequestError('isActive boolean is required.');
    }

    const row = await this.repository.setSubjectStatus(id, isActive);
    if (!row) {
      throw new NotFoundError('Subject not found.');
    }

    return {
      message: `Subject ${isActive ? 'activated' : 'deactivated'} successfully.`,
      data: row,
    };
  }

  async getSubjectEnrollments(subjectId: string) {
    const data = await this.repository.getSubjectEnrollments(subjectId);
    if (!data.subject) {
      throw new NotFoundError('Subject not found.');
    }
    return data;
  }

  async listEnrollments(filters: {
    subjectId?: string;
    classId?: string;
    status?: string;
    search?: string;
  }) {
    const enrollments = await this.repository.listEnrollments(filters);
    return { enrollments };
  }

  async enrolStudentInSubject(studentId?: string, subjectId?: string) {
    if (!studentId || !subjectId) {
      throw new BadRequestError('studentId and subjectId are required.');
    }
    await this.repository.enrolStudentInSubject(studentId, subjectId);
    return { message: 'Student enrolled in subject successfully.' };
  }

  async withdrawStudentFromSubject(studentId?: string, subjectId?: string) {
    if (!studentId || !subjectId) {
      throw new BadRequestError('studentId and subjectId are required.');
    }
    await this.repository.withdrawStudentFromSubject(studentId, subjectId);
    return {
      message:
        'Student withdrawn from subject. Historical academic records and past marks preserved.',
    };
  }

  async getCalendar() {
    return this.repository.getCalendarData();
  }

  async createAcademicYear(body: Record<string, any>) {
    const { yearName, startDate, endDate } = body;
    if (!yearName || !startDate || !endDate) {
      throw new BadRequestError('Year name, start date, and end date are required.');
    }
    if (new Date(startDate) >= new Date(endDate)) {
      throw new BadRequestError('Start date must be before end date.');
    }

    const id = generateId('ay');
    const row = await this.repository.createAcademicYear(
      id,
      String(yearName).trim(),
      startDate,
      endDate
    );

    return { message: 'Academic year created successfully.', data: row };
  }

  async activateAcademicYear(id: string) {
    const existing = await this.repository.findAcademicYearById(id);
    if (!existing) {
      throw new NotFoundError('Academic year not found.');
    }
    await this.repository.activateAcademicYear(id);
    return { message: 'Active academic year updated successfully.' };
  }

  async createTermForYear(academicYearId: string, body: Record<string, any>) {
    const { name, startDate, endDate, cycleCode, dateNote } = body;
    if (!name || !startDate || !endDate) {
      throw new BadRequestError('Term name, start date, and end date are required.');
    }
    if (new Date(startDate) >= new Date(endDate)) {
      throw new BadRequestError('Start date must be before end date.');
    }

    const yr = await this.repository.findAcademicYearById(academicYearId);
    if (!yr) {
      throw new NotFoundError('Academic year not found.');
    }

    const overlap = await this.repository.findOverlappingTerm(
      academicYearId,
      startDate,
      endDate
    );
    if (overlap) {
      throw new BadRequestError(
        `Term dates overlap with existing term: '${overlap.name}'.`
      );
    }

    const termId = generateId('term');
    const row = await this.repository.createTermForYear({
      termId,
      academicYearId,
      name: String(name).trim(),
      startDate,
      endDate,
      cycleCode: cycleCode || null,
      dateNote: dateNote || null,
    });
    clearCurrentTermCache();

    return { message: 'Academic term created successfully.', data: row };
  }

  async activateAcademicTerm(id: string) {
    const existing = await this.repository.findAcademicTermById(id);
    if (!existing) {
      throw new NotFoundError('Academic term not found.');
    }
    await this.repository.activateAcademicTerm(id);
    clearCurrentTermCache();
    return { message: 'Active academic term session updated successfully.' };
  }
}

export const academicsStructureService = new AcademicsStructureService(
  academicsStructureRepository
);
