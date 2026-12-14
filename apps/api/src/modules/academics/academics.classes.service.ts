import crypto from 'node:crypto';
import {
  AppError,
  BadRequestError,
  ConflictError,
  NotFoundError,
} from '../../core/AppError';
import { checkTeacherSuitability } from '../../lib/teacher-suitability';
import {
  AcademicsClassesRepository,
  academicsClassesRepository,
} from './academics.classes.repository';

const STAGE_KEY_MAP: Record<string, string> = {
  PRIMARY: 'KS1_KS2',
  LOWER_SECONDARY: 'KS3',
  IGCSE: 'KS4',
  ADVANCED: 'KS5',
};

/**
 * Business Logic Layer for Academic Groups/Classes, Class Terms, Subjects, and Teacher Assignments.
 */
export class AcademicsClassesService {
  constructor(private readonly repository: AcademicsClassesRepository) {}

  private async assertTeacherSuitableForSubject(teacherId: string, subject: any): Promise<void> {
    const teacher = await this.repository.findTeacherForSuitability(teacherId);
    if (!teacher) {
      throw new NotFoundError('Teacher not found or is not a registered teacher.');
    }

    const suitability = checkTeacherSuitability(
      {
        id: teacher.id,
        name: teacher.name,
        email: teacher.email,
        specialization_subject_id: teacher.specialization_subject_id,
        spec_name: teacher.spec_name,
        spec_code: teacher.spec_code,
        spec_pathway: teacher.spec_pathway,
      },
      {
        id: subject.id,
        name: subject.name,
        code: subject.code,
        key_stage: subject.key_stage,
        pathway: subject.pathway,
      }
    );

    if (!suitability.isSuitable) {
      throw new BadRequestError(
        suitability.reason ||
          `Teacher ${teacher.name} is not qualified to teach ${subject.name}.`,
        'UNSUITABLE_TEACHER'
      );
    }
  }

  async listClasses() {
    const raw = await this.repository.listClassesWithDetails();

    const termsByGroup: Record<string, any[]> = {};
    const studentsByGroup: Record<string, any[]> = {};
    const subjectsByGroup: Record<string, any[]> = {};

    raw.terms.forEach((t: any) => {
      if (!termsByGroup[t.academic_group_id]) termsByGroup[t.academic_group_id] = [];
      termsByGroup[t.academic_group_id].push({
        id: t.id,
        termNumber: Number(t.term_number),
        termName: t.term_name,
        cycleCode: t.cycle_code,
        dateRange: t.date_range,
        dateNote: t.date_note,
        status: t.status,
        isCurrentSession: t.is_current_session,
      });
    });

    const colors = ['purple', 'indigo', 'pink', 'blue'];
    raw.students.forEach((s: any, sIdx: number) => {
      if (!studentsByGroup[s.academic_group_id]) studentsByGroup[s.academic_group_id] = [];
      studentsByGroup[s.academic_group_id].push({
        id: s.id,
        userCode: `LPF-ST-${s.id.replace(/[^0-9]/g, '').slice(-4) || String(1000 + sIdx)}`,
        firstName: s.first_name,
        lastName: s.last_name,
        email: s.email,
        rfidUid: s.rfid_uid,
        status: s.status,
        initials: `${s.first_name?.[0] || ''}${s.last_name?.[0] || ''}`.toUpperCase(),
        avatarBg: colors[sIdx % colors.length] || 'purple',
      });
    });

    raw.subjects.forEach((s: any) => {
      if (!subjectsByGroup[s.academic_group_id]) subjectsByGroup[s.academic_group_id] = [];
      subjectsByGroup[s.academic_group_id].push({
        id: s.id,
        name: s.name,
        code: s.code,
        keyStage: s.key_stage,
        examBoard: s.exam_board,
        pathway: s.pathway,
        assignmentId: s.assignment_id,
        teacherId: s.teacher_id,
        teacherName: s.teacher_name?.trim() ? s.teacher_name : null,
        teacherEmail: s.teacher_email || null,
      });
    });

    const cohorts = raw.groups.map((grp: any, idx: number) => {
      const terms = termsByGroup[grp.id] || [];
      const students = studentsByGroup[grp.id] || [];
      const subjects = subjectsByGroup[grp.id] || [];

      return {
        id: grp.id,
        classCode: grp.class_code,
        name: grp.name,
        stream: grp.stream,
        levelName: grp.level_name,
        cambridgeStage: grp.cambridge_stage,
        yearGroup: grp.year_group,
        enrolledCount: students.length,
        termsSummary:
          terms.length > 0 ? `Term ${terms.map((_t, i) => i + 1).join(', ')}` : 'No Terms Yet',
        badgeText: `C${idx + 1}`,
        badgeColor: grp.badge_color || (idx % 2 === 0 ? 'purple' : 'amber'),
        terms,
        students,
        subjects,
      };
    });

    return { cohorts };
  }

  async createClass(body: Record<string, any>) {
    const {
      name,
      classCode,
      stream,
      levelName,
      cambridgeStage,
      yearGroup,
      selectedSubjectIds,
    } = body;

    if (!name || !classCode) {
      throw new BadRequestError('Class name and code are required.');
    }

    const cStage = cambridgeStage || 'ADVANCED';
    const yGroup = yearGroup || 'Year 12';
    const cStream =
      stream ||
      (cStage === 'PRIMARY'
        ? 'General Foundation'
        : cStage === 'LOWER_SECONDARY'
          ? 'General Bridging'
          : cStage === 'IGCSE'
            ? 'Cambridge ICE Curriculum'
            : 'STEM & Physical Sciences');
    const lvlName =
      levelName ||
      (cStage === 'PRIMARY'
        ? 'Cambridge Primary (Years 1–6)'
        : cStage === 'LOWER_SECONDARY'
          ? 'Cambridge Lower Secondary (Years 7–9)'
          : cStage === 'IGCSE'
            ? 'Cambridge Upper Secondary / IGCSE (Years 10–11)'
            : 'Cambridge Advanced / Sixth Form (Years 12–13)');

    const groupId = `grp_${crypto.randomUUID().replace(/-/g, '').slice(0, 16)}`;
    const { nextIdx, badgeColor, initialSubjects } =
      await this.repository.createClassTransaction({
        groupId,
        name: String(name).trim(),
        classCode: String(classCode).trim().toUpperCase(),
        stream: cStream,
        levelName: lvlName,
        cambridgeStage: cStage,
        yearGroup: yGroup,
        selectedSubjectIds,
      });

    return {
      id: groupId,
      classCode: String(classCode).toUpperCase(),
      name,
      stream: cStream,
      levelName: lvlName,
      cambridgeStage: cStage,
      yearGroup: yGroup,
      enrolledCount: 0,
      termsSummary: 'No Terms Yet',
      badgeText: `C${nextIdx}`,
      badgeColor,
      terms: [],
      students: [],
      subjects: initialSubjects,
    };
  }

  async updateClass(id: string, body: Record<string, any>) {
    const { name, classCode, stream, cambridgeStage, yearGroup } = body;
    const updated = await this.repository.updateClass(id, {
      name: name || null,
      classCode: classCode ? String(classCode).toUpperCase() : null,
      stream: stream || null,
      cambridgeStage: cambridgeStage || null,
      yearGroup: yearGroup || null,
    });
    if (!updated) {
      throw new NotFoundError('Class cohort not found.');
    }
    return { message: 'Class cohort updated successfully.' };
  }

  async deleteClass(id: string) {
    const deleted = await this.repository.deleteClass(id);
    if (!deleted) {
      throw new NotFoundError('Class cohort not found.');
    }
    return { message: 'Class cohort deleted successfully.' };
  }

  async createClassTerm(classId: string, body: Record<string, any>) {
    const { termName, cycleCode, startDate, endDate, dateNote, status, isCurrentSession } = body;
    const termStatus = status || 'in-progress';
    const isCurrent = Boolean(isCurrentSession);

    if (!termName || !cycleCode || !startDate || !endDate) {
      throw new BadRequestError(
        'Term name, cycle code, start date, and end date are required.',
        'VALIDATION_ERROR'
      );
    }

    if (
      !['in-progress', 'upcoming', 'completed'].includes(termStatus) ||
      (isCurrent && termStatus !== 'in-progress')
    ) {
      throw new BadRequestError(
        'Only an in-progress term can be selected as the current term.',
        'VALIDATION_ERROR'
      );
    }

    const yearId = await this.repository.getActiveAcademicYearId();
    if (!yearId) {
      throw new AppError(
        'Create or activate an academic year before adding a term.',
        409,
        'ACTIVE_ACADEMIC_YEAR_REQUIRED'
      );
    }

    const termId = `term_${Date.now()}`;
    await this.repository.createClassTerm({
      termId,
      yearId,
      classId,
      termName,
      startDate,
      endDate,
      cycleCode,
      dateNote: dateNote || 'Term Opening to Vacation',
      termStatus,
      isCurrent,
    });

    return {
      message: 'Term added successfully.',
      data: { id: termId, label: `${termName} - ${new Date(startDate).getFullYear()}` },
    };
  }

  async updateClassTerm(classId: string, termId: string, body: Record<string, any>) {
    const { termName, cycleCode, dateNote, status, isCurrentSession } = body;
    const termStatus = status || 'in-progress';
    const isCurrent = Boolean(isCurrentSession);

    if (
      !['in-progress', 'upcoming', 'completed'].includes(termStatus) ||
      (isCurrent && termStatus !== 'in-progress')
    ) {
      throw new BadRequestError(
        'Only an in-progress term can be selected as the current term.',
        'VALIDATION_ERROR'
      );
    }

    const updated = await this.repository.updateClassTerm({
      classId,
      termId,
      termName: termName || null,
      cycleCode: cycleCode || null,
      dateNote: dateNote || null,
      termStatus,
      isCurrent,
    });

    if (!updated) {
      throw new NotFoundError('The term was not found for this class.', 'TERM_NOT_FOUND');
    }

    return { message: 'Term updated successfully.' };
  }

  async enrolStudentInClass(classId: string, body: Record<string, any>) {
    const { firstName, lastName, email, rfidUid } = body;
    if (!email || !String(email).trim()) {
      throw new BadRequestError('Student email is required.');
    }

    const status = await this.repository.enrolStudentInClassTransaction({
      classId,
      cleanEmail: String(email).trim().toLowerCase(),
      firstName,
      lastName,
      rfidUid,
    });

    if (status === 'NOT_FOUND_GROUP') {
      throw new NotFoundError('Class cohort not found.');
    }
    if (status === 'MISSING_NAME') {
      throw new BadRequestError('First name and last name are required for a new student.');
    }

    return { message: 'Student enrolled successfully.' };
  }

  async unmapStudentFromClass(classId: string, studentId: string) {
    await this.repository.unmapStudentFromClass(classId, studentId);
    return { message: 'Student unmapped from class successfully.' };
  }

  async listSubjects(keyStage?: string) {
    const subjects = await this.repository.listSubjects(keyStage);
    return { subjects, total: subjects.length };
  }

  async createSubject(body: Record<string, any>) {
    const { name, code, description, keyStage, examBoard, coverImageUrl } = body;
    if (!name || !code) {
      throw new BadRequestError('Subject name and code are required.');
    }

    const cleanCode = String(code).trim().toUpperCase();
    const existing = await this.repository.findSubjectByCode(cleanCode);
    if (existing) {
      throw new ConflictError(`Subject code '${cleanCode}' already exists.`);
    }

    const id = `sbj_${Date.now().toString(36)}_${Math.random().toString(36).substring(2, 6)}`;
    const row = await this.repository.createSubject({
      id,
      name: String(name).trim(),
      cleanCode,
      description: description || null,
      keyStage: keyStage || 'KS1_KS2',
      examBoard: examBoard || 'CUSTOM',
      coverImageUrl: coverImageUrl || null,
    });

    return { data: row, message: 'New subject created successfully.' };
  }

  async updateSubject(id: string, body: Record<string, any>) {
    const { name, description, coverImageUrl, keyStage, examBoard } = body;
    const fields: string[] = [];
    const values: any[] = [];

    if (name) {
      values.push(String(name).trim());
      fields.push(`name = $${values.length}`);
    }
    if (description !== undefined) {
      values.push(description);
      fields.push(`description = $${values.length}`);
    }
    if (coverImageUrl !== undefined) {
      values.push(coverImageUrl);
      fields.push(`cover_image_url = $${values.length}`);
    }
    if (keyStage) {
      values.push(keyStage);
      fields.push(`key_stage = $${values.length}`);
    }
    if (examBoard) {
      values.push(examBoard);
      fields.push(`exam_board = $${values.length}`);
    }

    if (fields.length === 0) {
      throw new BadRequestError('No fields provided to update.');
    }

    values.push(id);
    const row = await this.repository.updateSubjectFields(id, fields, values);
    if (!row) {
      throw new NotFoundError('Subject not found.');
    }

    return { data: row, message: 'Subject updated successfully.' };
  }

  async assignTeacherToSubject(subjectId: string, teacherId?: string, classId?: string) {
    if (!teacherId) {
      throw new BadRequestError('teacherId is required.');
    }
    await this.repository.assignTeacherToSubject(subjectId, teacherId, classId);
    return { message: 'Teacher assigned to subject successfully.' };
  }

  async addSubjectToClass(classId: string, subjectId?: string, teacherId?: string) {
    if (!subjectId) {
      throw new BadRequestError('subjectId is required.');
    }

    const cohort = await this.repository.findGroupBasic(classId);
    if (!cohort) {
      throw new NotFoundError('Class cohort not found.');
    }

    const subject = await this.repository.findSubjectBasic(subjectId);
    if (!subject) {
      throw new NotFoundError('Subject not found.');
    }

    if (cohort.cambridge_stage && subject.key_stage) {
      const expectedKeyStage = STAGE_KEY_MAP[cohort.cambridge_stage];
      if (expectedKeyStage && subject.key_stage !== expectedKeyStage) {
        throw new BadRequestError(
          `Subject "${subject.name}" (${subject.key_stage}) does not belong to Cambridge Stage "${cohort.cambridge_stage}" (expected ${expectedKeyStage}).`,
          'INCOMPATIBLE_STAGE'
        );
      }
    }

    if (teacherId) {
      await this.assertTeacherSuitableForSubject(teacherId, subject);
    }

    const data = await this.repository.addSubjectToClassTransaction(
      classId,
      subjectId,
      teacherId
    );
    return { message: 'Subject added to class successfully.', data };
  }

  async updateClassSubjectTeacher(classId: string, subjectId: string, teacherId?: string) {
    if (teacherId) {
      const subject = await this.repository.findSubjectBasic(subjectId);
      if (!subject) {
        throw new NotFoundError('Subject not found.');
      }
      await this.assertTeacherSuitableForSubject(teacherId, subject);
    }

    await this.repository.upsertClassSubjectTeacher(classId, subjectId, teacherId);
    return { message: 'Teacher assignment updated successfully.' };
  }

  async removeSubjectFromClass(classId: string, subjectId: string) {
    await this.repository.removeSubjectFromClass(classId, subjectId);
    return { message: 'Subject removed from class cohort successfully.' };
  }
}

export const academicsClassesService = new AcademicsClassesService(
  academicsClassesRepository
);
