import type { NotificationType } from '@lpf/shared';
import { query, withTransaction } from '../../db';
import { generateId } from '../../lib/id';

export type { NotificationType };

export class NotificationsRepository {
  async findUserNotifications(userId: string) {
    const res = await query(
      `
        SELECT
          n.id,
          n.title,
          n.message,
          n.type,
          n.link_url,
          n.created_at,
          nr.is_read,
          nr.read_at
        FROM notification_recipients nr
        JOIN notifications n ON n.id = nr.notification_id
        WHERE nr.user_id = $1
        ORDER BY n.created_at DESC
        LIMIT 30
      `,
      [userId]
    );
    return res.rows;
  }

  async markRead(userId: string, notificationId?: string, markAll = false) {
    if (markAll) {
      await query(
        `UPDATE notification_recipients
         SET is_read = TRUE, read_at = CURRENT_TIMESTAMP
         WHERE user_id = $1 AND is_read = FALSE`,
        [userId]
      );
      return;
    }
    if (notificationId) {
      await query(
        `UPDATE notification_recipients
         SET is_read = TRUE, read_at = CURRENT_TIMESTAMP
         WHERE user_id = $1 AND notification_id = $2`,
        [userId, notificationId]
      );
    }
  }

  async createNotificationWithRecipients(params: {
    title: string;
    message: string;
    type: NotificationType;
    linkUrl?: string | null;
    createdBy?: string | null;
    recipientIds: string[];
  }): Promise<string | null> {
    const uniqueRecipients = Array.from(new Set(params.recipientIds.filter(Boolean)));
    if (uniqueRecipients.length === 0) return null;

    const notifId = generateId('ntf');
    await withTransaction(async (client) => {
      await client.query(
        `INSERT INTO notifications (id, title, message, type, link_url, created_by)
         VALUES ($1, $2, $3, $4, $5, $6)`,
        [
          notifId,
          params.title.slice(0, 255),
          params.message,
          params.type,
          params.linkUrl || null,
          params.createdBy || null,
        ]
      );

      const recIds: string[] = [];
      const userIds: string[] = [];
      uniqueRecipients.forEach((uid) => {
        recIds.push(generateId('nr'));
        userIds.push(uid);
      });

      await client.query(
        `INSERT INTO notification_recipients (id, notification_id, user_id, is_read)
         SELECT rid, $1, uid, FALSE
         FROM UNNEST($2::text[], $3::text[]) AS t(rid, uid)
         ON CONFLICT (notification_id, user_id) DO NOTHING`,
        [notifId, recIds, userIds]
      );
    });
    return notifId;
  }

  async resolveAudienceUserIds(
    audience: 'ALL' | 'STUDENTS' | 'TEACHERS' | 'PARENTS',
    academicGroupId?: string
  ): Promise<string[]> {
    if (academicGroupId) {
      const res = await query(
        `
          SELECT sga.student_id AS user_id
          FROM student_group_assignments sga
          JOIN users u ON u.id = sga.student_id AND u.is_active = TRUE
          WHERE sga.academic_group_id = $1 AND sga.is_active = TRUE
          UNION
          SELECT psl.parent_id AS user_id
          FROM student_group_assignments sga
          JOIN parent_student_links psl ON psl.student_id = sga.student_id
          JOIN users pu ON pu.id = psl.parent_id AND pu.is_active = TRUE
          WHERE sga.academic_group_id = $1 AND sga.is_active = TRUE
        `,
        [academicGroupId]
      );
      return res.rows.map((r) => r.user_id);
    }

    const roleMap: Record<string, string | null> = {
      ALL: null,
      STUDENTS: 'STUDENT',
      TEACHERS: 'TEACHER',
      PARENTS: 'PARENT',
    };
    const targetRole = roleMap[audience] ?? null;

    const res = targetRole
      ? await query(`SELECT id FROM users WHERE is_active = TRUE AND role = $1`, [targetRole])
      : await query(
          `SELECT id FROM users WHERE is_active = TRUE AND role IN ('STUDENT', 'TEACHER', 'PARENT')`
        );
    return res.rows.map((r) => r.id);
  }

  async findStudentsAndParentsForGroupSubject(
    academicGroupId: string,
    subjectId: string
  ): Promise<string[]> {
    const res = await query(
      `
        SELECT sga.student_id AS user_id
        FROM student_group_assignments sga
        JOIN subject_enrollments se
          ON se.student_id = sga.student_id
         AND se.subject_id = $2
         AND se.status = 'ACTIVE'
        WHERE sga.academic_group_id = $1 AND sga.is_active = TRUE
        UNION
        SELECT psl.parent_id AS user_id
        FROM student_group_assignments sga
        JOIN subject_enrollments se
          ON se.student_id = sga.student_id
         AND se.subject_id = $2
         AND se.status = 'ACTIVE'
        JOIN parent_student_links psl ON psl.student_id = sga.student_id
        WHERE sga.academic_group_id = $1 AND sga.is_active = TRUE
      `,
      [academicGroupId, subjectId]
    );
    return res.rows.map((r) => r.user_id);
  }

  async findStudentAndParents(studentId: string): Promise<string[]> {
    const res = await query(
      `SELECT parent_id FROM parent_student_links WHERE student_id = $1`,
      [studentId]
    );
    return [studentId, ...res.rows.map((r) => r.parent_id)];
  }

  async findStudentsAndParentsBatch(studentIds: string[]): Promise<string[]> {
    const clean = Array.from(new Set(studentIds.filter(Boolean)));
    if (clean.length === 0) return [];
    const res = await query(
      `SELECT parent_id FROM parent_student_links WHERE student_id = ANY($1::text[])`,
      [clean]
    );
    return Array.from(new Set([...clean, ...res.rows.map((r) => String(r.parent_id))]));
  }

  async findAssignmentTeacherId(assignmentId: string): Promise<string | null> {
    const res = await query(`SELECT created_by FROM assignments WHERE id = $1 LIMIT 1`, [
      assignmentId,
    ]);
    return res.rows[0]?.created_by || null;
  }

  async listRecentBroadcasts() {
    const res = await query(
      `
        SELECT
          n.id,
          n.title,
          n.message,
          n.type,
          n.created_at,
          COUNT(nr.id)::int AS recipients_count,
          COUNT(nr.id) FILTER (WHERE nr.is_read = TRUE)::int AS read_count
        FROM notifications n
        LEFT JOIN notification_recipients nr ON nr.notification_id = n.id
        GROUP BY n.id
        ORDER BY n.created_at DESC
        LIMIT 25
      `
    );
    return res.rows;
  }
}

export const notificationsRepository = new NotificationsRepository();
