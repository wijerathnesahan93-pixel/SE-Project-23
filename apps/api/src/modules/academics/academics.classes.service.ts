import crypto from 'node:crypto';
import {
  normalizeCambridgeStage,
  resolveKeyStageFromStage,
} from '@lpf/shared';
import {
  AppError,
  BadRequestError,
  ConflictError,
  NotFoundError,
} from '../../core/AppError';
import { clearCurrentTermCache } from '../../lib/cache';
import { checkTeacherSuitability } from '../../lib/teacher-suitability';
import { generateId } from '../../lib/id';
import {
  AcademicsClassesRepository,
  academicsClassesRepository,
} from './academics.classes.repository';

interface SubjectSuitabilityTarget {
  id: string;
  name: string;
  code?: string | null;
  key_stage?: string | null;
  pathway?: string | null;
}

interface ClassTermRow {
  id: string;
  academic_group_id: string;
  term_number: number | string;
  term_name: string;
  cycle_code: string;
  date_range: string;
  date_note: string;
  status: string;
  is_current_session: boolean;
}

interface ClassStudentRow {
  id: string;
  academic_group_id: string;
  first_name: string;
  last_name: string;
  email: string;
  rfid_uid?: string | null;
  status: string;
}

interface ClassStudentSubjectRow {
  academic_group_id: string;
  student_id: string;
  subject_id: string;
}

interface ClassSubjectRow {
  id: string;
  academic_group_id: string;
  name: string;
  code: string;
  key_stage?: string | null;
  exam_board?: string | null;
  pathway?: string | null;
  assignment_id?: string | null;
  teacher_id?: string | null;
  teacher_name?: string | null;
  teacher_email?: string | null;
}

interface ClassGroupRow {
  id: string;
  class_code: string;
  name: string;
  stream: string;
  level_name?: string | null;
  cambridge_stage?: string | null;
  year_group?: string | null;
  badge_color?: string | null;
}

/**
 * Business Logic Layer for Academic Groups/Classes, Class Terms, Subjects, and Teacher Assignments.
 */
export class AcademicsClassesService {
  constructor(private readonly repository: AcademicsClassesRepository) {}

  private async assertTeacherSuitableForSubject(
    teacherId: string,
    subject: SubjectSuitabilityTarget
  ): Promise<void> {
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

    const termsByGroup: Record<string, Array<Record<string, unknown>>> = {};
    const studentsByGroup: Record<string, Array<Record<string, unknown>>> = {};
    const subjectsByGroup: Record<string, Array<Record<string, unknown>>> = {};
    const studentSubjectsMap = new Map<string, string[]>();
    const subjectStudentCounts = new Map<string, number>();

    ((raw.studentSubjects || []) as ClassStudentSubjectRow[]).forEach((row) => {
      const stuKey = `${row.academic_group_id}:${row.student_id}`;
      const existing = studentSubjectsMap.get(stuKey) || [];
      if (!existing.includes(row.subject_id)) {
        existing.push(row.subject_id);
        studentSubjectsMap.set(stuKey, existing);
        const subKey = `${row.academic_group_id}:${row.subject_id}`;
        subjectStudentCounts.set(subKey, (subjectStudentCounts.get(subKey) || 0) + 1);
      }
    });

    (raw.terms as ClassTermRow[]).forEach((t) => {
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
    (raw.students as ClassStudentRow[]).forEach((s, sIdx: number) => {
      if (!studentsByGroup[s.academic_group_id]) studentsByGroup[s.academic_group_id] = [];
      studentsByGroup[s.academic_group_id].push({
        id: s.id,
        userCode: `LPF-ST-${s.id.replace(/[^0-9]/g, '').slice(-4) || String(1000 + sIdx)}`,
        firstName: s.first_name,
        lastName: s.last_name,
        email: s.email,
        rfidUid: s.rfid_uid,
        status: s.status,
        enrolledSubjectIds: studentSubjectsMap.get(`${s.academic_group_id}:${s.id}`) || [],
        initials: `${s.first_name?.[0] || ''}${s.last_name?.[0] || ''}`.toUpperCase(),
        avatarBg: colors[sIdx % colors.length] || 'purple',
      });
    });

    (raw.subjects as ClassSubjectRow[]).forEach((s) => {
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
        enrolledCount: subjectStudentCounts.get(`${s.academic_group_id}:${s.id}`) || 0,
      });
    });

    const cohorts = (raw.groups as ClassGroupRow[]).map((grp, idx: number) => {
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

    const rawStage = String(cambridgeStage || 'ADVANCED').trim().toUpperCase();
    const cStage = normalizeCambridgeStage(rawStage);
    const yGroup =
      yearGroup ||
      (cStage === 'EARLY_YEARS'
        ? 'Early Years'
        : cStage === 'PRIMARY'
          ? 'Year 6'
          : cStage === 'LOWER_SECONDARY'
            ? 'Year 9'
            : cStage === 'UPPER_SECONDARY'
              ? 'Year 10'
              : 'Year 12');
    const cStream =
      stream ||
      (cStage === 'EARLY_YEARS'
        ? 'Early Years Foundation'
        : cStage === 'PRIMARY'
          ? 'General Foundation'
          : cStage === 'LOWER_SECONDARY'
            ? 'General Bridging'
            : rawStage === 'O_LEVEL'
              ? 'Cambridge O Level Pathway'
              : cStage === 'UPPER_SECONDARY'
                ? 'Cambridge ICE Curriculum'
                : rawStage === 'AS_LEVEL'
                  ? 'Cambridge AS Level Pathway'
                  : 'STEM & Physical Sciences');
    const lvlName =
      levelName ||
      (cStage === 'EARLY_YEARS'
        ? 'Cambridge Early Years'
        : cStage === 'PRIMARY'
          ? 'Cambridge Primary (Years 1–6)'
          : cStage === 'LOWER_SECONDARY'
            ? 'Cambridge Lower Secondary (Years 7–9)'
            : rawStage === 'O_LEVEL'
              ? 'Cambridge O Level (Years 10–11)'
              : cStage === 'UPPER_SECONDARY'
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
      cambridgeStage: cambridgeStage ? normalizeCambridgeStage(cambridgeStage) : null,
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

    const parsedStart = new Date(startDate);
    const parsedEnd = new Date(endDate);
    if (Number.isNaN(parsedStart.getTime()) || Number.isNaN(parsedEnd.getTime()) || parsedStart >= parsedEnd) {
      throw new BadRequestError(
        'Term start date must be a valid date earlier than the end date.',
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

    const termId = generateId('term');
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
    clearCurrentTermCache();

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
    clearCurrentTermCache();

    return { message: 'Term updated successfully.' };
  }

  async enrolStudentInClass(classId: string, body: Record<string, any>) {
    const { firstName, lastName, email, rfidUid, subjectIds } = body;
    if (!email || !String(email).trim()) {
      throw new BadRequestError('Student email is required.');
    }

    const result = await this.repository.enrolStudentInClassTransaction({
      classId,
      cleanEmail: String(email).trim().toLowerCase(),
      firstName,
      lastName,
      rfidUid,
      subjectIds: Array.isArray(subjectIds) ? subjectIds : undefined,
    });

    if (result.status === 'NOT_FOUND_GROUP') {
      throw new NotFoundError('Class cohort not found.');
    }
    if (result.status === 'MISSING_NAME') {
      throw new BadRequestError('First name and last name are required for a new student.');
    }

    return {
      message: 'Student enrolled successfully.',
      data: {
        id: result.studentId,
        enrolledSubjectIds: result.enrolledSubjectIds || [],
      },
    };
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

    const id = generateId('sbj');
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
    if (
      !name &&
      description === undefined &&
      coverImageUrl === undefined &&
      !keyStage &&
      !examBoard
    ) {
      throw new BadRequestError('No fields provided to update.');
    }

    const row = await this.repository.updateSubjectFields(id, {
      name: name ? String(name).trim() : undefined,
      description,
      coverImageUrl,
      keyStage,
      examBoard,
    });
    if (!row) {
      throw new NotFoundError('Subject not found.');
    }

    return { data: row, message: 'Subject updated successfully.' };
  }

  async assignTeacherToSubject(subjectId: string, teacherId?: string, classId?: string) {
    if (!teacherId) {
      throw new BadRequestError('teacherId is required.');
    }
    const subject = await this.repository.findSubjectBasic(subjectId);
    if (!subject) {
      throw new NotFoundError('Subject not found.');
    }
    await this.assertTeacherSuitableForSubject(teacherId, subject);
    await this.repository.assignTeacherToSubject(subjectId, teacherId, classId);
    return { message: 'Teacher assigned to subject successfully.' };
  }

  async addSubjectToClass(
    classId: string,
    subjectId?: string,
    teacherId?: string,
    studentIds?: string[]
  ) {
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
      const expectedKeyStage = resolveKeyStageFromStage(cohort.cambridge_stage);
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
      teacherId,
      Array.isArray(studentIds) ? studentIds : undefined
    );
    return { message: 'Subject added to class successfully.', data };
  }

  async updateClassSubjectStudents(classId: string, subjectId: string, studentIds: string[]) {
    const result = await this.repository.updateClassSubjectStudentsTransaction(
      classId,
      subjectId,
      studentIds
    );
    if (!result.found) {
      throw new NotFoundError('Subject assignment not found for this class cohort.');
    }
    return {
      message: 'Class subject student enrollments updated successfully.',
      data: { enrolledStudentIds: result.enrolledStudentIds },
    };
  }

  async updateClassStudentsSubjects(
    classId: string,
    body: {
      studentIds: string[];
      exactSubjectIds?: string[];
      addSubjectIds?: string[];
      removeSubjectIds?: string[];
    }
  ) {
    if (!Array.isArray(body.studentIds) || body.studentIds.length === 0) {
      throw new BadRequestError('Select at least one student.');
    }
    const hasMutation =
      body.exactSubjectIds !== undefined ||
      (Array.isArray(body.addSubjectIds) && body.addSubjectIds.length > 0) ||
      (Array.isArray(body.removeSubjectIds) && body.removeSubjectIds.length > 0);
    if (!hasMutation) {
      throw new BadRequestError('Provide subject selections to apply.');
    }

    const result = await this.repository.updateClassStudentsSubjectsTransaction({
      classId,
      studentIds: body.studentIds,
      exactSubjectIds: body.exactSubjectIds,
      addSubjectIds: body.addSubjectIds,
      removeSubjectIds: body.removeSubjectIds,
    });
    if (result.status === 'NOT_FOUND_GROUP') {
      throw new NotFoundError('Class cohort not found.');
    }
    if (result.status === 'NO_VALID_STUDENTS') {
      throw new BadRequestError('No selected students are active in this class cohort.');
    }
    return {
      message: 'Student class subject selections updated successfully.',
      data: { updatedStudentIds: result.updatedStudentIds },
    };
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

  async updateClassSubjectWeights(
    classId: string,
    subjectId: string,
    courseworkWeight: number,
    examWeight: number
  ) {
    if (Math.abs(courseworkWeight + examWeight - 100) >= 0.001) {
      throw new BadRequestError('Coursework weight and exam weight must sum to 100%.');
    }
    const data = await this.repository.updateClassSubjectWeights(
      classId,
      subjectId,
      courseworkWeight,
      examWeight
    );
    return { message: 'Assessment weighting updated successfully.', data };
  }

  async removeSubjectFromClass(classId: string, subjectId: string) {
    await this.repository.removeSubjectFromClass(classId, subjectId);
    return { message: 'Subject removed from class cohort successfully.' };
  }
}

export const academicsClassesService = new AcademicsClassesService(
  academicsClassesRepository
);
