import { USER_ROLES } from '@lpf/shared';
import { query } from '../db';

export type FileAccessDbQueryFn = (
  text: string,
  params?: unknown[]
) => Promise<{ rows: Array<Record<string, unknown>> }>;

/**
 * Repository for verifying object-level authorization when serving protected
 * uploaded files under `/uploads/materials/*` and `/uploads/coursework/*`.
 */
export class FileAccessRepository {
  constructor(private readonly dbQuery: FileAccessDbQueryFn = query) {}

  /**
   * Checks whether the authenticated user may access a learning material file.
   */
  public async canAccessMaterial(params: {
    userId: string;
    role: string;
    fileUrl: string;
    storageKey: string;
  }): Promise<boolean> {
    const { userId, role, fileUrl, storageKey } = params;

    if (role === USER_ROLES.ADMIN) {
      return true;
    }

    if (role === USER_ROLES.TEACHER) {
      const res = await this.dbQuery(
        `SELECT 1
         FROM learning_material_files lmf
         JOIN learning_materials lm ON lmf.material_id = lm.id
         JOIN subtopics st ON st.id = lm.subtopic_id
         JOIN topics t ON t.id = st.topic_id
         LEFT JOIN teacher_assignments ta
           ON ta.subject_id = t.subject_id
          AND ta.teacher_id = $3
          AND (lm.academic_group_id IS NULL OR ta.academic_group_id = lm.academic_group_id)
         WHERE (lmf.file_url = $1 OR lmf.storage_key = $2)
           AND (lm.created_by = $3 OR ta.id IS NOT NULL)
         LIMIT 1`,
        [fileUrl, storageKey, userId]
      );
      return res.rows.length > 0;
    }

    if (role === USER_ROLES.STUDENT) {
      const res = await this.dbQuery(
        `SELECT 1
         FROM learning_material_files lmf
         JOIN learning_materials lm ON lmf.material_id = lm.id
         JOIN subtopics st ON st.id = lm.subtopic_id
         JOIN topics t ON t.id = st.topic_id
         JOIN subject_enrollments se
           ON se.subject_id = t.subject_id
          AND se.student_id = $3
          AND se.status = 'ACTIVE'
         WHERE (lmf.file_url = $1 OR lmf.storage_key = $2)
           AND (
             lm.academic_group_id IS NULL
             OR lm.academic_group_id IN (
               SELECT academic_group_id
               FROM student_group_assignments
               WHERE student_id = $3 AND is_active = true
             )
           )
         LIMIT 1`,
        [fileUrl, storageKey, userId]
      );
      return res.rows.length > 0;
    }

    return false;
  }

  /**
   * Checks whether the authenticated user may access a student coursework file.
   */
  public async canAccessCoursework(params: {
    userId: string;
    role: string;
    fileUrl: string;
    storageKey: string;
    fileName: string;
  }): Promise<boolean> {
    const { userId, role, fileUrl, storageKey, fileName } = params;

    if (role === USER_ROLES.ADMIN) {
      return true;
    }

    if (role === USER_ROLES.TEACHER) {
      const res = await this.dbQuery(
        `SELECT 1
         FROM submission_files sf
         JOIN submission_versions sv ON sf.submission_version_id = sv.id
         JOIN submissions sub ON sv.submission_id = sub.id
         JOIN assignments a ON sub.assignment_id = a.id
         LEFT JOIN teacher_assignments ta
           ON ta.subject_id = a.subject_id
          AND ta.academic_group_id = a.academic_group_id
          AND ta.teacher_id = $4
         WHERE (sf.file_url = $1 OR sf.storage_key = $2 OR sf.file_name = $3)
           AND (a.created_by = $4 OR ta.id IS NOT NULL)
         LIMIT 1`,
        [fileUrl, storageKey, fileName, userId]
      );
      return res.rows.length > 0;
    }

    if (role === USER_ROLES.STUDENT) {
      const res = await this.dbQuery(
        `SELECT 1
         FROM submission_files sf
         JOIN submission_versions sv ON sf.submission_version_id = sv.id
         JOIN submissions sub ON sv.submission_id = sub.id
         WHERE (sf.file_url = $1 OR sf.storage_key = $2 OR sf.file_name = $3)
           AND sub.student_id = $4
         LIMIT 1`,
        [fileUrl, storageKey, fileName, userId]
      );
      return res.rows.length > 0;
    }

    if (role === USER_ROLES.PARENT) {
      const res = await this.dbQuery(
        `SELECT 1
         FROM submission_files sf
         JOIN submission_versions sv ON sf.submission_version_id = sv.id
         JOIN submissions sub ON sv.submission_id = sub.id
         JOIN parent_student_links psl ON psl.student_id = sub.student_id
         WHERE (sf.file_url = $1 OR sf.storage_key = $2 OR sf.file_name = $3)
           AND psl.parent_id = $4
         LIMIT 1`,
        [fileUrl, storageKey, fileName, userId]
      );
      return res.rows.length > 0;
    }

    return false;
  }
}

export const fileAccessRepository = new FileAccessRepository();
