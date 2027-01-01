import { query, withTransaction } from '../../db/index';
import { generateId } from '../../lib/id';

export class TeacherMaterialsRepository {
  async getDashboardData(teacherId: string) {
    const [teacherRes, assignmentsRes, groupStudentCountsRes, assignCountRes, pendingGradingRes] =
      await Promise.all([
        query('SELECT id, first_name, last_name, email, role FROM users WHERE id = $1', [
          teacherId,
        ]),
        query(
          `
            SELECT 
              s.id as subject_id, s.name as subject_name, s.code as subject_code,
              s.description as subject_description, s.pathway as subject_pathway,
              s.cover_image_url as subject_cover_image_url,
              g.id as group_id, g.custom_name as group_name
            FROM teacher_assignments ta
            JOIN subjects s ON ta.subject_id = s.id
            JOIN academic_groups g ON ta.academic_group_id = g.id
            WHERE ta.teacher_id = $1
            ORDER BY s.name ASC, g.custom_name ASC
          `,
          [teacherId]
        ),
        query(`
          SELECT academic_group_id, count(student_id)::int as student_count
          FROM student_group_assignments
          WHERE is_active = true
          GROUP BY academic_group_id
        `),
        query(
          `SELECT count(*)::int as count
           FROM assignments a
           JOIN teacher_assignments ta
             ON ta.subject_id = a.subject_id
            AND ta.academic_group_id = a.academic_group_id
            AND ta.teacher_id = $1
           WHERE a.created_by = $1`,
          [teacherId]
        ),
        query(
          `SELECT count(DISTINCT sub.id)::int as count
           FROM submissions sub
           JOIN assignments a ON sub.assignment_id = a.id
           JOIN teacher_assignments ta
             ON ta.subject_id = a.subject_id
            AND ta.academic_group_id = a.academic_group_id
            AND ta.teacher_id = $1
           WHERE sub.status = 'SUBMITTED'
             AND a.assignment_type = 'ESSAY'`,
          [teacherId]
        ),
      ]);

    return {
      teacher: teacherRes.rows[0] || null,
      assignments: assignmentsRes.rows,
      groupStudentCounts: groupStudentCountsRes.rows,
      activeAssignmentsCount: assignCountRes.rows[0]?.count || 0,
      pendingGradingCount: pendingGradingRes.rows[0]?.count || 0,
    };
  }

  async getAssignedClasses(teacherId: string) {
    const res = await query(
      `
        SELECT DISTINCT 
          g.id, g.custom_name as name, g.class_code as "classCode",
          g.cambridge_stage as "cambridgeStage", g.year_group as "yearGroup", g.stream,
          COUNT(DISTINCT sga.student_id)::int as "studentCount"
        FROM teacher_assignments ta
        JOIN academic_groups g ON ta.academic_group_id = g.id
        LEFT JOIN student_group_assignments sga ON sga.academic_group_id = g.id AND sga.is_active = true
        WHERE ta.teacher_id = $1
        GROUP BY g.id, g.custom_name, g.class_code, g.cambridge_stage, g.year_group, g.stream
        ORDER BY g.custom_name ASC
      `,
      [teacherId]
    );
    return res.rows;
  }

  async getAssignedSubjectsAndGroups(teacherId: string) {
    const [subjectsRes, groupsRes] = await Promise.all([
      query(
        `
          SELECT DISTINCT s.id, s.name, s.code, s.description, s.cover_image_url
          FROM teacher_assignments ta
          JOIN subjects s ON ta.subject_id = s.id
          WHERE ta.teacher_id = $1
          ORDER BY s.name ASC
        `,
        [teacherId]
      ),
      query(
        `
          SELECT DISTINCT g.id, g.custom_name as name, ta.subject_id, g.cambridge_stage, g.year_group
          FROM teacher_assignments ta
          JOIN academic_groups g ON ta.academic_group_id = g.id
          WHERE ta.teacher_id = $1
          ORDER BY g.custom_name ASC
        `,
        [teacherId]
      ),
    ]);

    return { subjects: subjectsRes.rows, groups: groupsRes.rows };
  }

  async getTopicsWithCurriculumTree(subjectId: string, activeGroupId: string | null) {
    const topicsRes = await query(
      `
        SELECT t.id, t.name, t.week_number, t.academic_week_id, t.created_at,
               aw.title as week_title
        FROM topics t
        LEFT JOIN academic_weeks aw ON aw.id = t.academic_week_id
        WHERE t.subject_id = $1
        ORDER BY COALESCE(t.week_number, 999) ASC, t.created_at ASC
      `,
      [subjectId]
    );

    const topics = topicsRes.rows;
    const topicIds = topics.map((t) => t.id);
    if (topicIds.length === 0) {
      return { topics, subtopics: [], materials: [], files: [] };
    }

    const subtopicsRes = await query(
      `SELECT id, topic_id, name FROM subtopics WHERE topic_id = ANY($1) ORDER BY name ASC`,
      [topicIds]
    );
    const subtopics = subtopicsRes.rows;
    const subtopicIds = subtopics.map((s) => s.id);

    let materialsQuery = `
      SELECT m.id, m.subtopic_id, m.title, m.description, m.created_at, m.academic_group_id
      FROM learning_materials m
      WHERE m.subtopic_id = ANY($1)
    `;
    const materialsParams: any[] = [subtopicIds];
    if (activeGroupId) {
      materialsQuery += ` AND (m.academic_group_id = $2 OR m.academic_group_id IS NULL)`;
      materialsParams.push(activeGroupId);
    }
    materialsQuery += ` ORDER BY m.created_at DESC`;

    const materialsRes =
      subtopicIds.length > 0 ? await query(materialsQuery, materialsParams) : { rows: [] };
    const materials = materialsRes.rows;
    const materialIds = materials.map((m) => m.id);

    const filesRes =
      materialIds.length > 0
        ? await query(
            `SELECT id, material_id, file_name, file_url, file_size_bytes, mime_type
             FROM learning_material_files
             WHERE material_id = ANY($1)`,
            [materialIds]
          )
        : { rows: [] };

    return {
      topics,
      subtopics,
      materials,
      files: filesRes.rows,
    };
  }

  async isTeacherAssignedToSubject(
    teacherId: string,
    subjectId: string,
    academicGroupId?: string
  ): Promise<boolean> {
    const authCheck = await query(
      `SELECT 1 FROM teacher_assignments WHERE teacher_id = $1 AND subject_id = $2
       ${academicGroupId ? 'AND academic_group_id = $3' : ''} LIMIT 1`,
      academicGroupId ? [teacherId, subjectId, academicGroupId] : [teacherId, subjectId]
    );
    return authCheck.rows.length > 0;
  }

  async updateSubjectCover(subjectId: string, coverImageUrl: string) {
    await query('UPDATE subjects SET cover_image_url = $1 WHERE id = $2', [
      coverImageUrl,
      subjectId,
    ]);
  }

  async listMaterials(
    teacherId: string,
    filters: { subjectId?: string; academicGroupId?: string; search?: string }
  ) {
    let sql = `
      SELECT m.id, m.title, m.description, m.created_at, m.updated_at,
             m.academic_group_id, g.custom_name as group_name, g.cambridge_stage,
             st.id as subtopic_id, st.name as subtopic_name,
             t.id as topic_id, t.name as topic_name,
             s.id as subject_id, s.name as subject_name, s.code as subject_code
      FROM learning_materials m
      JOIN subtopics st ON st.id = m.subtopic_id
      JOIN topics t ON t.id = st.topic_id
      JOIN subjects s ON s.id = t.subject_id
      LEFT JOIN academic_groups g ON g.id = m.academic_group_id
      JOIN teacher_assignments ta ON ta.subject_id = s.id AND ta.teacher_id = $1
      WHERE COALESCE(s.is_active, TRUE) = TRUE
        AND (m.academic_group_id IS NULL OR m.academic_group_id = ta.academic_group_id)
    `;
    const params: any[] = [teacherId];

    if (filters.subjectId) {
      params.push(filters.subjectId);
      sql += ` AND s.id = $${params.length}`;
    }

    if (filters.academicGroupId) {
      params.push(filters.academicGroupId);
      sql += ` AND (m.academic_group_id = $${params.length} OR m.academic_group_id IS NULL)`;
    }

    if (filters.search && filters.search.trim()) {
      params.push(`%${filters.search.trim()}%`);
      sql += ` AND (m.title ILIKE $${params.length} OR t.name ILIKE $${params.length} OR st.name ILIKE $${params.length})`;
    }

    sql += `
      GROUP BY m.id, g.custom_name, g.cambridge_stage, st.id, st.name, t.id, t.name, s.id, s.name, s.code
      ORDER BY m.created_at DESC
    `;

    const materialsRes = await query(sql, params);
    const materials = materialsRes.rows;
    const materialIds = materials.map((m: any) => m.id);

    const filesRes =
      materialIds.length > 0
        ? await query(
            `SELECT id, material_id, file_name, file_url, file_size_bytes, mime_type, created_at
             FROM learning_material_files
             WHERE material_id = ANY($1)
             ORDER BY created_at ASC`,
            [materialIds]
          )
        : { rows: [] };

    return { materials, files: filesRes.rows };
  }

  async getMaterialsMeta(teacherId: string) {
    const { subjects, groups } = await this.getAssignedSubjectsAndGroups(teacherId);
    let topics: any[] = [];
    if (subjects.length > 0) {
      const subjectIds = subjects.map((s) => s.id);
      const topicsRes = await query(
        `SELECT DISTINCT id, subject_id, name FROM topics WHERE subject_id = ANY($1) ORDER BY name ASC`,
        [subjectIds]
      );
      topics = topicsRes.rows;
    }
    return { subjects, academicGroups: groups, topics };
  }

  async createMaterialTransaction(params: {
    materialId: string;
    subjectId: string;
    academicGroupId: string | null;
    topicName: string;
    subtopicName: string;
    title: string;
    description: string;
    teacherId: string;
    filesToInsert: Array<{
      id: string;
      fileName: string;
      fileUrl: string;
      fileSizeBytes: number;
      mimeType: string;
      storageKey: string;
    }>;
  }) {
    return withTransaction(async (client) => {
      let topicId = '';
      const existingTopic = await client.query(
        'SELECT id FROM topics WHERE subject_id = $1 AND LOWER(name) = LOWER($2)',
        [params.subjectId, params.topicName]
      );
      if (existingTopic.rows.length > 0) {
        topicId = existingTopic.rows[0].id;
      } else {
        topicId = generateId('top');
        await client.query('INSERT INTO topics (id, subject_id, name) VALUES ($1, $2, $3)', [
          topicId,
          params.subjectId,
          params.topicName,
        ]);
      }

      let subtopicId = '';
      const existingSubtopic = await client.query(
        'SELECT id FROM subtopics WHERE topic_id = $1 AND LOWER(name) = LOWER($2)',
        [topicId, params.subtopicName]
      );
      if (existingSubtopic.rows.length > 0) {
        subtopicId = existingSubtopic.rows[0].id;
      } else {
        subtopicId = generateId('subtop');
        await client.query('INSERT INTO subtopics (id, topic_id, name) VALUES ($1, $2, $3)', [
          subtopicId,
          topicId,
          params.subtopicName,
        ]);
      }

      await client.query(
        `INSERT INTO learning_materials (id, subtopic_id, title, description, created_by, academic_group_id)
         VALUES ($1, $2, $3, $4, $5, $6)`,
        [
          params.materialId,
          subtopicId,
          params.title,
          params.description,
          params.teacherId,
          params.academicGroupId,
        ]
      );

      if (params.filesToInsert.length > 0) {
        const values: unknown[] = [];
        const tuples = params.filesToInsert.map((f, i) => {
          const offset = i * 7;
          values.push(
            f.id,
            params.materialId,
            f.fileName,
            f.fileUrl,
            f.fileSizeBytes,
            f.mimeType,
            f.storageKey
          );
          return `($${offset + 1}, $${offset + 2}, $${offset + 3}, $${offset + 4}, $${offset + 5}, $${offset + 6}, $${offset + 7})`;
        });
        await client.query(
          `INSERT INTO learning_material_files (id, material_id, file_name, file_url, file_size_bytes, mime_type, storage_key)
           VALUES ${tuples.join(', ')}`,
          values
        );
      }

      return { topicId, subtopicId };
    });
  }

  async findTopicByName(subjectId: string, cleanName: string) {
    const res = await query(
      'SELECT id FROM topics WHERE subject_id = $1 AND LOWER(name) = LOWER($2)',
      [subjectId, cleanName]
    );
    return res.rows[0] || null;
  }

  async createTopic(
    id: string,
    subjectId: string,
    cleanName: string,
    weekNumber: number | null,
    academicWeekId: string | null
  ) {
    await query(
      'INSERT INTO topics (id, subject_id, name, week_number, academic_week_id) VALUES ($1, $2, $3, $4, $5)',
      [id, subjectId, cleanName, weekNumber, academicWeekId]
    );
  }

  async updateTopic(
    id: string,
    cleanName: string,
    weekNumber: number | null,
    academicWeekId: string | null
  ) {
    await query(
      `UPDATE topics 
       SET name = $1,
           week_number = COALESCE($2, week_number),
           academic_week_id = COALESCE($3, academic_week_id)
       WHERE id = $4`,
      [cleanName, weekNumber, academicWeekId, id]
    );
  }

  async assignTopicWeek(id: string, weekNumber: number | null, academicWeekId: string | null) {
    await query(
      `UPDATE topics SET week_number = $1, academic_week_id = $2 WHERE id = $3`,
      [weekNumber, academicWeekId, id]
    );
  }

  async deleteTopic(id: string) {
    await query('DELETE FROM topics WHERE id = $1', [id]);
  }

  async findSubtopicByName(topicId: string, cleanName: string) {
    const res = await query(
      'SELECT id FROM subtopics WHERE topic_id = $1 AND LOWER(name) = LOWER($2)',
      [topicId, cleanName]
    );
    return res.rows[0] || null;
  }

  async createSubtopic(id: string, topicId: string, cleanName: string) {
    await query('INSERT INTO subtopics (id, topic_id, name) VALUES ($1, $2, $3)', [
      id,
      topicId,
      cleanName,
    ]);
  }

  async updateSubtopic(id: string, cleanName: string) {
    await query('UPDATE subtopics SET name = $1 WHERE id = $2', [cleanName, id]);
  }

  async deleteSubtopic(id: string) {
    await query('DELETE FROM subtopics WHERE id = $1', [id]);
  }

  async updateMaterial(id: string, title: string, description: string) {
    await query(
      'UPDATE learning_materials SET title = $1, description = $2, updated_at = CURRENT_TIMESTAMP WHERE id = $3',
      [title, description, id]
    );
  }

  async findSubjectIdByTopicId(topicId: string): Promise<string | null> {
    const res = await query('SELECT subject_id FROM topics WHERE id = $1 LIMIT 1', [topicId]);
    return res.rows[0]?.subject_id || null;
  }

  async findSubjectIdBySubtopicId(subtopicId: string): Promise<string | null> {
    const res = await query(
      `SELECT t.subject_id
       FROM subtopics st
       JOIN topics t ON st.topic_id = t.id
       WHERE st.id = $1
       LIMIT 1`,
      [subtopicId]
    );
    return res.rows[0]?.subject_id || null;
  }

  async findMaterialAuthMeta(
    materialId: string
  ): Promise<{ subject_id: string; uploaded_by: string; academic_group_id: string | null } | null> {
    const res = await query(
      `SELECT t.subject_id, lm.created_by AS uploaded_by, lm.academic_group_id
       FROM learning_materials lm
       JOIN subtopics st ON st.id = lm.subtopic_id
       JOIN topics t ON t.id = st.topic_id
       WHERE lm.id = $1
       LIMIT 1`,
      [materialId]
    );
    return res.rows[0] || null;
  }

  async findMaterialFileAuthMeta(
    fileId: string
  ): Promise<{ subject_id: string; uploaded_by: string; academic_group_id: string | null } | null> {
    const res = await query(
      `SELECT t.subject_id, lm.created_by AS uploaded_by, lm.academic_group_id
       FROM learning_material_files lmf
       JOIN learning_materials lm ON lmf.material_id = lm.id
       JOIN subtopics st ON st.id = lm.subtopic_id
       JOIN topics t ON t.id = st.topic_id
       WHERE lmf.id = $1
       LIMIT 1`,
      [fileId]
    );
    return res.rows[0] || null;
  }

  async countAssignmentsOrQuestionsByTopicId(topicId: string): Promise<number> {
    const res = await query(
      `SELECT (
         (SELECT COUNT(*)::int FROM assignments WHERE topic_id = $1) +
         (SELECT COUNT(*)::int FROM mcq_questions WHERE topic_id = $1)
       ) AS total_refs`,
      [topicId]
    );
    return Number(res.rows[0]?.total_refs ?? 0);
  }

  async findMaterialFilesByMaterialId(materialId: string): Promise<Array<{ storage_key: string | null; file_url: string | null }>> {
    const res = await query(
      `SELECT storage_key, file_url FROM learning_material_files WHERE material_id = $1`,
      [materialId]
    );
    return res.rows;
  }

  async findMaterialFileById(fileId: string): Promise<{ storage_key: string | null; file_url: string | null } | null> {
    const res = await query(
      `SELECT storage_key, file_url FROM learning_material_files WHERE id = $1 LIMIT 1`,
      [fileId]
    );
    return res.rows[0] || null;
  }

  async findMaterialFilesByTopicId(topicId: string): Promise<Array<{ storage_key: string | null; file_url: string | null }>> {
    const res = await query(
      `SELECT lmf.storage_key, lmf.file_url
       FROM learning_material_files lmf
       JOIN learning_materials lm ON lm.id = lmf.material_id
       JOIN subtopics st ON st.id = lm.subtopic_id
       WHERE st.topic_id = $1`,
      [topicId]
    );
    return res.rows;
  }

  async findMaterialFilesBySubtopicId(subtopicId: string): Promise<Array<{ storage_key: string | null; file_url: string | null }>> {
    const res = await query(
      `SELECT lmf.storage_key, lmf.file_url
       FROM learning_material_files lmf
       JOIN learning_materials lm ON lm.id = lmf.material_id
       WHERE lm.subtopic_id = $1`,
      [subtopicId]
    );
    return res.rows;
  }

  async deleteMaterial(id: string) {
    await query('DELETE FROM learning_materials WHERE id = $1', [id]);
  }

  async deleteMaterialFile(fileId: string) {
    await query('DELETE FROM learning_material_files WHERE id = $1', [fileId]);
  }
}

export const teacherMaterialsRepository = new TeacherMaterialsRepository();
