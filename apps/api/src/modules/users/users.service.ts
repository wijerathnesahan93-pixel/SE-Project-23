import crypto from 'node:crypto';
import { hashPassword } from '../../lib/passwordHash';
import {
  BadRequestError,
  ConflictError,
  ForbiddenError,
  NotFoundError,
} from '../../core/AppError';
import { invalidateUserSessionsCache } from '../../middleware/auth.middleware';
import { generateId } from '../../lib/id';
import { UsersRepository, usersRepository } from './users.repository';

export interface UsersSecurityPorts {
  invalidateUserSessionsCache?: (userId: string) => void;
}

interface UserDbRow {
  id: string;
  first_name: string;
  last_name: string;
  email: string;
  role: string;
  is_active: boolean;
  group_name?: string | null;
  level_name?: string | null;
  rfid_card_uid?: string | null;
  specialization_subject_id?: string | null;
  specialization_name?: string | null;
  specialization_code?: string | null;
  teacher_subjects?: string | null;
  linked_child_name?: string | null;
  created_at?: string | null;
}

interface CohortDbRow {
  id: string;
  class_code: string;
  name: string;
  stream: string;
  level_name?: string | null;
  cambridge_stage?: string | null;
  year_group?: string | null;
  badge_color?: string | null;
}

interface ParentLinkDbRow {
  link_id: string;
  link_created_at: string;
  parent_id: string;
  parent_first_name: string;
  parent_last_name: string;
  parent_email: string;
  student_id: string;
  student_first_name: string;
  student_last_name: string;
  student_email: string;
  academic_group_name?: string | null;
  academic_level_name?: string | null;
}

interface ParentLinkGroupItem {
  id: string;
  parentId: string;
  parentName: string;
  parentInitials: string;
  parentEmail: string;
  parentPhone: string;
  linkedStudents: Array<{
    linkId: string;
    studentId: string;
    studentCode: string;
    studentName: string;
    studentEmail: string;
    studentInitials: string;
    academicGroup: string;
  }>;
  academicGroupDisplay: string;
  linkStatus: string;
  verified: boolean;
  createdAt: string;
}

interface CandidateParentDto {
  id: string;
  userCode: string;
  firstName: string;
  lastName: string;
  email: string;
  role: string;
}

interface CandidateStudentDto extends CandidateParentDto {
  academicGroup: string;
}

/**
 * Business Logic Layer for Admin User Governance & Parent-Student Relationship Links.
 */
export class UsersService {
  constructor(
    private readonly repository: UsersRepository,
    private readonly securityPorts: UsersSecurityPorts = {
      invalidateUserSessionsCache,
    }
  ) {}

  private aggregateStats(rows: Array<{ role: string; is_active: boolean; count: number }>) {
    const stats = {
      studentsActive: 0,
      teachersActive: 0,
      parentsActive: 0,
      adminsActive: 0,
    };

    rows.forEach((r) => {
      if (r.is_active) {
        if (r.role === 'STUDENT') stats.studentsActive = r.count;
        if (r.role === 'TEACHER') stats.teachersActive = r.count;
        if (r.role === 'PARENT') stats.parentsActive = r.count;
        if (r.role === 'ADMIN') stats.adminsActive = r.count;
      }
    });

    return stats;
  }

  private mapUserRow(u: UserDbRow, includeInitFields = false) {
    const rolePrefix =
      u.role === 'STUDENT' ? 'ST' : u.role === 'TEACHER' ? 'T' : u.role === 'PARENT' ? 'P' : 'ADM';

    let allocPrimary = 'Institutional Member';
    let allocSecondary: string | undefined = undefined;

    if (u.role === 'STUDENT') {
      allocPrimary = u.group_name
        ? `${u.level_name || 'Academic'} - ${u.group_name}`
        : 'Unassigned (No Class Enrolled)';
      if (u.rfid_card_uid) allocSecondary = `Digital QR ID: ${u.rfid_card_uid}`;
    } else if (u.role === 'TEACHER') {
      allocPrimary = u.specialization_name
        ? `${u.specialization_name} (${u.specialization_code || 'CAIE'})`
        : u.teacher_subjects || 'General Faculty';
      allocSecondary = 'Assigned Academic Staff';
    } else if (u.role === 'PARENT') {
      allocPrimary = u.linked_child_name ? `Parent of ${u.linked_child_name}` : 'Guardian Profile';
      allocSecondary = 'Parent Relationship';
    } else if (u.role === 'ADMIN') {
      allocPrimary = 'Full System Governance';
      allocSecondary = 'Primary Administrator';
    }

    if (!u.is_active) {
      allocSecondary = 'Account Temporarily Suspended';
    }

    const userCode = `LPF-${rolePrefix}-${u.id.replace(/[^0-9]/g, '').slice(-4) || '1001'}`;

    const base = {
      id: u.id,
      userCode,
      firstName: u.first_name,
      lastName: u.last_name,
      email: u.email,
      role: u.role,
      allocationPrimary: allocPrimary,
      allocationSecondary: allocSecondary,
      status: u.is_active ? 'ACTIVE' : 'INACTIVE',
      specializationSubjectId: u.specialization_subject_id || null,
      specializationName: u.specialization_name || null,
      specializationCode: u.specialization_code || null,
      createdAt: u.created_at,
    };

    if (includeInitFields) {
      return {
        ...base,
        avatarBg:
          u.role === 'STUDENT'
            ? 'purple'
            : u.role === 'TEACHER'
              ? 'amber'
              : u.role === 'PARENT'
                ? 'emerald'
                : 'indigo',
        initials: `${u.first_name?.[0] || ''}${u.last_name?.[0] || ''}`.toUpperCase(),
      };
    }

    return {
      ...base,
      rfidUid: u.rfid_card_uid,
    };
  }

  async getUsersInitData() {
    const raw = await this.repository.fetchUsersInitData();
    const stats = this.aggregateStats(raw.stats);
    const users = (raw.users as UserDbRow[]).map((u) => this.mapUserRow(u, true));
    const cohorts = (raw.cohorts as CohortDbRow[]).map((grp, idx: number) => ({
      id: grp.id,
      classCode: grp.class_code,
      name: grp.name,
      stream: grp.stream,
      levelName: grp.level_name,
      cambridgeStage: grp.cambridge_stage,
      yearGroup: grp.year_group,
      badgeText: `C${idx + 1}`,
      badgeColor: grp.badge_color || (idx % 2 === 0 ? 'purple' : 'amber'),
      terms: [],
      students: [],
      subjects: [],
    }));

    return {
      users,
      stats,
      cohorts,
      subjects: raw.subjects,
    };
  }

  async listUsers(filters: { role?: string; status?: string; q?: string; limit?: string; page?: string }) {
    const limit = Math.min(500, Math.max(1, parseInt(filters.limit || '250', 10) || 250));
    const page = Math.max(1, parseInt(filters.page || '1', 10) || 1);
    const offset = (page - 1) * limit;

    const raw = await this.repository.findUsers({
      role: filters.role,
      status: filters.status,
      q: filters.q,
      limit,
      offset,
    });

    const stats = this.aggregateStats(raw.stats);
    const users = (raw.users as UserDbRow[]).map((u) => this.mapUserRow(u, false));
    const total =
      typeof (raw as { total?: number }).total === 'number'
        ? (raw as { total: number }).total
        : users.length;

    return {
      users,
      stats,
      total,
    };
  }

  async createUser(body: Record<string, unknown>, actorUserId: string) {
    const firstName = body.firstName as string | undefined;
    const lastName = body.lastName as string | undefined;
    const email = body.email as string | undefined;
    const role = body.role as string | undefined;
    const password = body.password as string | undefined;
    const allocationPrimary = body.allocationPrimary as string | undefined;
    const allocationSecondary = body.allocationSecondary as string | undefined;
    const classId = body.classId as string | undefined;
    const subjectId = body.subjectId as string | undefined;
    const linkedStudentId = body.linkedStudentId as string | undefined;
    const specializationSubjectId = body.specializationSubjectId as string | undefined;

    if (!firstName || !lastName || !email || !role) {
      throw new BadRequestError(
        'First Name, Last Name, Email, and Role are required.',
        'VALIDATION_ERROR'
      );
    }

    const cleanEmail = String(email).trim().toLowerCase();
    const existing = await this.repository.findUserByEmail(cleanEmail);
    if (existing) {
      throw new ConflictError(
        `A user account with email "${cleanEmail}" is already registered.`,
        'EMAIL_ALREADY_EXISTS'
      );
    }

    const validRoles = ['ADMIN', 'TEACHER', 'STUDENT', 'PARENT'];
    if (!validRoles.includes(role)) {
      throw new BadRequestError(
        `Invalid role specified. Allowed roles: ${validRoles.join(', ')}`,
        'INVALID_ROLE'
      );
    }

    if (password !== undefined && String(password).trim().length > 0 && String(password).trim().length < 8) {
      throw new BadRequestError(
        'Password must be at least 8 characters long.',
        'WEAK_PASSWORD'
      );
    }
    const rawPassword =
      password && String(password).trim().length >= 8
        ? String(password)
        : `LPF@${crypto.randomBytes(6).toString('hex')}!2026`;
    const passwordHash = await hashPassword(rawPassword);
    const userId = `usr_${crypto.randomUUID().replace(/-/g, '').slice(0, 16)}`;

    let qrToken = '';
    if (role === 'STUDENT') {
      if (allocationSecondary) {
        if (allocationSecondary.includes('Digital QR:')) {
          qrToken = allocationSecondary.replace('Digital QR:', '').trim();
        } else if (allocationSecondary.includes('RFID UID:')) {
          qrToken = allocationSecondary.replace('RFID UID:', '').trim();
        }
      }
      if (!qrToken) {
        const randNum = crypto.randomInt(1000, 10000);
        const randSuffix = crypto.randomBytes(2).toString('hex').toUpperCase();
        qrToken = `QR-2026-ST-${randNum}-${randSuffix}`;
      }
    }

    await this.repository.createUserTransaction({
      userId,
      cleanEmail,
      passwordHash,
      firstName: String(firstName).trim(),
      lastName: String(lastName).trim(),
      role,
      subjectId: specializationSubjectId || subjectId,
      qrToken,
      classId,
      linkedStudentId,
      actorUserId,
    });

    const rolePrefix =
      role === 'STUDENT' ? 'ST' : role === 'TEACHER' ? 'T' : role === 'PARENT' ? 'P' : 'ADM';

    return {
      id: userId,
      userCode: `LPF-${rolePrefix}-${userId.slice(-4)}`,
      firstName,
      lastName,
      email: cleanEmail,
      role,
      allocationPrimary:
        allocationPrimary ||
        (role === 'STUDENT' ? 'Unassigned (No Class Enrolled)' : 'Institutional Member'),
      allocationSecondary: qrToken
        ? `Digital QR: ${qrToken}`
        : allocationSecondary || undefined,
      status: 'ACTIVE',
      createdAt: new Date().toISOString(),
    };
  }

  async updateUser(id: string, body: Record<string, unknown>, actorUserId: string) {
    const firstName = body.firstName as string | undefined;
    const lastName = body.lastName as string | undefined;
    const email = body.email as string | undefined;
    const role = body.role as string | undefined;
    const allocationPrimary = body.allocationPrimary as string | undefined;
    const allocationSecondary = body.allocationSecondary as string | undefined;
    const specializationSubjectId = body.specializationSubjectId as string | null | undefined;

    const existing = await this.repository.findUserById(id);
    if (!existing) {
      throw new NotFoundError('User account not found.', 'USER_NOT_FOUND');
    }

    if (role) {
      const normalizedRole = String(role).toUpperCase();
      const validRoles = ['ADMIN', 'TEACHER', 'STUDENT', 'PARENT'];
      if (!validRoles.includes(normalizedRole)) {
        throw new BadRequestError('Invalid user role specified.', 'INVALID_ROLE');
      }
    }

    const cleanEmail = email ? String(email).trim().toLowerCase() : existing.email;
    if (cleanEmail !== existing.email) {
      const collides = await this.repository.findEmailCollision(cleanEmail, id);
      if (collides) {
        throw new ConflictError(
          'Email address already in use by another account.',
          'EMAIL_ALREADY_EXISTS'
        );
      }
    }

    const nextRole = role ? String(role).toUpperCase() : existing.role;

    if (existing.role === 'ADMIN' && nextRole !== 'ADMIN') {
      if (
        id === 'usr_admin_01' ||
        existing.email === 'admin@lpf.edu' ||
        existing.email === 'admin@lpf.lk'
      ) {
        throw new ForbiddenError(
          'Primary System Administrator cannot be demoted.',
          'PROTECTED_ACCOUNT'
        );
      }
      if (id === actorUserId) {
        throw new ForbiddenError(
          'You cannot demote your own active administrator account.',
          'SELF_ACTION_FORBIDDEN'
        );
      }
      if (typeof this.repository.countActiveAdminsExcluding === 'function') {
        const remainingAdmins = await this.repository.countActiveAdminsExcluding(id);
        if (remainingAdmins === 0) {
          throw new ConflictError(
            'Cannot demote the last active Administrator account.',
            'LAST_ADMIN_PROTECTED'
          );
        }
      }
    }

    await this.repository.updateUserWithAudit({
      id,
      firstName,
      lastName,
      cleanEmail,
      role: nextRole,
      specializationSubjectId:
        specializationSubjectId === undefined
          ? undefined
          : specializationSubjectId || null,
      actorUserId,
    });

    if (nextRole !== existing.role) {
      (this.securityPorts.invalidateUserSessionsCache ?? invalidateUserSessionsCache)(String(id));
    }

    return {
      id,
      firstName,
      lastName,
      email: cleanEmail,
      role: nextRole,
      allocationPrimary,
      allocationSecondary,
      status: existing.is_active ? 'ACTIVE' : 'INACTIVE',
    };
  }

  async toggleUserStatus(id: string, actorUserId: string, explicitIsActive?: boolean) {
    if (id === 'usr_admin_01') {
      throw new ForbiddenError(
        'Primary System Administrator cannot be deactivated.',
        'PROTECTED_ACCOUNT'
      );
    }

    if (id === actorUserId) {
      throw new ForbiddenError(
        'You cannot deactivate your own active administrator account.',
        'SELF_ACTION_FORBIDDEN'
      );
    }

    const existing = await this.repository.findUserById(id);
    if (!existing) {
      throw new NotFoundError('User account not found.', 'USER_NOT_FOUND');
    }

    const newStatus =
      typeof explicitIsActive === 'boolean' ? explicitIsActive : !existing.is_active;

    if (
      !newStatus &&
      existing.role === 'ADMIN' &&
      typeof this.repository.countActiveAdminsExcluding === 'function'
    ) {
      const remainingAdmins = await this.repository.countActiveAdminsExcluding(id);
      if (remainingAdmins === 0) {
        throw new ConflictError(
          'Cannot deactivate the last active Administrator account.',
          'LAST_ADMIN_PROTECTED'
        );
      }
    }

    if (newStatus === Boolean(existing.is_active)) {
      if (!newStatus) {
        (this.securityPorts.invalidateUserSessionsCache ?? invalidateUserSessionsCache)(String(id));
      }
      return {
        id,
        isActive: newStatus,
        status: newStatus ? 'ACTIVE' : 'INACTIVE',
      };
    }

    await this.repository.toggleUserStatusWithAudit({
      id,
      email: existing.email,
      newStatus,
      actorUserId,
    });

    // Invalidate session cache AFTER PostgreSQL commit so concurrent in-flight requests
    // cannot repopulate the cache with stale pre-commit is_active state (P4-BUG-001).
    (this.securityPorts.invalidateUserSessionsCache ?? invalidateUserSessionsCache)(String(id));

    return {
      id,
      isActive: newStatus,
      status: newStatus ? 'ACTIVE' : 'INACTIVE',
    };
  }

  async deleteUser(id: string, actorUserId: string) {
    if (id === 'usr_admin_01') {
      throw new ForbiddenError(
        'Primary System Administrator cannot be deleted.',
        'PROTECTED_ACCOUNT'
      );
    }

    if (id === actorUserId) {
      throw new ForbiddenError(
        'You cannot delete your own active administrator account.',
        'SELF_ACTION_FORBIDDEN'
      );
    }

    const existing = await this.repository.findUserById(id);
    if (!existing) {
      throw new NotFoundError('User account not found.');
    }

    if (existing.email === 'admin@lpf.edu' || existing.email === 'admin@lpf.lk') {
      throw new ForbiddenError(
        'Primary System Administrator cannot be deleted.',
        'PROTECTED_ACCOUNT'
      );
    }

    if (
      existing.role === 'ADMIN' &&
      typeof this.repository.countActiveAdminsExcluding === 'function'
    ) {
      const remainingAdmins = await this.repository.countActiveAdminsExcluding(id);
      if (remainingAdmins === 0) {
        throw new ConflictError(
          'Cannot delete the last active Administrator account.',
          'LAST_ADMIN_PROTECTED'
        );
      }
    }

    await this.repository.deleteUserWithAudit(id, existing.email, actorUserId);
    (this.securityPorts.invalidateUserSessionsCache ?? invalidateUserSessionsCache)(String(id));

    return { message: 'User account permanently deleted from database.' };
  }

  async getParentStudentLinks() {
    const raw = await this.repository.fetchParentStudentLinksData();
    const parentMap = new Map<string, ParentLinkGroupItem>();

    (raw.links as ParentLinkDbRow[]).forEach((r) => {
      const pId = r.parent_id;
      if (!parentMap.has(pId)) {
        const pName = `${r.parent_first_name} ${r.parent_last_name}`;
        const parts = pName.split(' ');
        const initials = (
          (parts[0]?.[0] || 'P') + (parts[1]?.[0] || parts[0]?.[1] || 'A')
        ).toUpperCase();
        parentMap.set(pId, {
          id: `rel_${pId}`,
          parentId: pId,
          parentName: pName,
          parentInitials: initials,
          parentEmail: r.parent_email,
          parentPhone: '',
          linkedStudents: [],
          academicGroupDisplay:
            r.academic_group_name || r.academic_level_name || 'Assigned Cohort',
          linkStatus: 'Verified Link',
          verified: true,
          createdAt: r.link_created_at,
        });
      }

      const pObj = parentMap.get(pId)!;
      const sName = `${r.student_first_name} ${r.student_last_name}`;
      const sParts = sName.split(' ');
      const sInitials = ((sParts[0]?.[0] || 'S') + (sParts[1]?.[0] || '')).toUpperCase();
      pObj.linkedStudents.push({
        linkId: r.link_id,
        studentId: r.student_id,
        studentCode: `LPF-ST-${r.student_id.replace(/[^0-9]/g, '').slice(-4) || '1001'}`,
        studentName: sName,
        studentEmail: r.student_email,
        studentInitials: sInitials,
        academicGroup: r.academic_group_name || r.academic_level_name || 'Unassigned',
      });
      if (pObj.linkedStudents.length > 1) {
        pObj.linkStatus = `${pObj.linkedStudents.length} Children OK`;
      }
    });

    const candidateParents: CandidateParentDto[] = [];
    const candidateStudents: CandidateStudentDto[] = [];

    for (const u of raw.candidates) {
      if (u.role === 'PARENT') {
        candidateParents.push({
          id: u.id,
          userCode: `LPF-P-${u.id.replace(/[^0-9]/g, '').slice(-4) || String(1001 + candidateParents.length).padStart(4, '0')}`,
          firstName: u.first_name,
          lastName: u.last_name,
          email: u.email,
          role: u.role,
        });
      } else if (u.role === 'STUDENT') {
        candidateStudents.push({
          id: u.id,
          userCode: `LPF-ST-${u.id.replace(/[^0-9]/g, '').slice(-4) || String(1001 + candidateStudents.length).padStart(4, '0')}`,
          firstName: u.first_name,
          lastName: u.last_name,
          email: u.email,
          role: u.role,
          academicGroup: u.academic_group || 'Unassigned',
        });
      }
    }

    return {
      relationships: Array.from(parentMap.values()),
      candidateParents,
      candidateStudents,
      availableGroups: (raw.groups as Array<{ name: string }>).map((g) => g.name).filter(Boolean),
    };
  }

  async createParentStudentLink(body: Record<string, unknown>) {
    const { parentId, parentName, parentEmail, studentIds } = body;
    let actualParentId = parentId ? String(parentId) : '';

    if (!actualParentId || actualParentId.startsWith('parent_manual_')) {
      actualParentId = generateId('usr_p');
      const nameParts = String(parentName || 'Parent User').split(' ');
      const fName = nameParts[0] || 'Parent';
      const lName = nameParts.slice(1).join(' ') || 'User';
      const email =
        typeof parentEmail === 'string' && parentEmail.trim()
          ? parentEmail.trim()
          : `${fName.toLowerCase()}.${lName.toLowerCase() || 'parent'}@gmail.com`;
      const tempPassword = crypto.randomBytes(16).toString('base64url');
      const tempHash = await hashPassword(tempPassword);

      actualParentId = await this.repository.createManualParent(
        actualParentId,
        fName,
        lName,
        email,
        tempHash
      );
    }

    const studentsToLink: string[] = Array.isArray(studentIds)
      ? studentIds.map(String).filter(Boolean)
      : [];
    await this.repository.linkStudentsToParent(actualParentId, studentsToLink);

    return {
      message: 'Parent-student link established successfully.',
      data: { parentId: actualParentId, linkedCount: studentsToLink.length },
    };
  }

  async updateParentStudentLink(parentId: string, body: Record<string, unknown>) {
    const { studentIds, unlinkStudentId, removeStudentIds, addStudentId, addStudentIds } = body;

    if (Array.isArray(studentIds)) {
      await this.repository.replaceParentStudentLinks(
        parentId,
        studentIds.map(String).filter(Boolean)
      );
      return { message: 'Parent relationship updated successfully.' };
    }

    if (unlinkStudentId) {
      await this.repository.unlinkStudentFromParent(parentId, String(unlinkStudentId));
    }

    if (Array.isArray(removeStudentIds) && removeStudentIds.length > 0) {
      await this.repository.unlinkStudentsFromParent(
        parentId,
        removeStudentIds.map(String).filter(Boolean)
      );
    }

    const studentsToAdd: string[] = [];
    if (addStudentId && typeof addStudentId === 'string') studentsToAdd.push(addStudentId);
    if (Array.isArray(addStudentIds)) studentsToAdd.push(...addStudentIds.map(String).filter(Boolean));

    await this.repository.linkStudentsToParent(parentId, studentsToAdd);

    return { message: 'Parent relationship updated successfully.' };
  }

  async deleteParentStudentLink(parentId: string) {
    await this.repository.unlinkAllFromParent(parentId);
    return { message: 'Parent relationship unlinked successfully.' };
  }
}

export const usersService = new UsersService(usersRepository);
