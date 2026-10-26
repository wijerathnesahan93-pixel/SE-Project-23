import { Router, Request, Response, NextFunction } from 'express';
import { USER_ROLES, APIResponse } from '@lpf/shared';
import { query } from '../db/index';
import { requireAuth, requireRole } from '../middleware/auth.middleware';

export const teacherRouter = Router();

// Allow preview mode in dev, or require TEACHER or ADMIN role
teacherRouter.use((req: Request, res: Response, next: NextFunction) => {
  if (req.query.preview === 'true' && process.env.NODE_ENV !== 'production') {
    return next();
  }
  return requireAuth(req, res, () => requireRole([USER_ROLES.TEACHER, USER_ROLES.ADMIN])(req, res, next));
});

// Helper to determine the target teacher ID
async function resolveTeacherId(req: Request): Promise<string> {
  if (req.user?.role === USER_ROLES.TEACHER) {
    return req.user.id;
  }
  // If admin is previewing or testing, find first teacher or fallback
  const firstTeacher = await query("SELECT id FROM users WHERE role = 'TEACHER' AND is_active = true LIMIT 1");
  return firstTeacher.rows[0]?.id || req.user?.id || 'usr_teacher_nuwan_pradeep';
}

// ============================================================================
// 1. GET /api/v1/teacher/dashboard
// Powers Screen 1: Teacher Dashboard
// ============================================================================
teacherRouter.get('/dashboard', async (req: Request, res: Response<APIResponse>, next: NextFunction) => {
  try {
    const teacherId = await resolveTeacherId(req);
    const { search, subjectArea, academicGroupId, sort } = req.query;

    // 1. Get teacher user profile
    const teacherRes = await query(
      "SELECT id, first_name, last_name, email, role FROM users WHERE id = $1",
      [teacherId]
    );
    const teacher = teacherRes.rows[0] || {
      id: teacherId,
      first_name: 'Teacher',
      last_name: 'User',
      email: 'teacher@lpf.lk',
      role: 'TEACHER',
    };

    // 2. Fetch assigned subjects and groups for this teacher from PostgreSQL teacher_assignments
    const assignmentsRes = await query(`
      SELECT 
        s.id as subject_id,
        s.name as subject_name,
        s.code as subject_code,
        s.description as subject_description,
        s.pathway as subject_pathway,
        g.id as group_id,
        g.custom_name as group_name
      FROM teacher_assignments ta
      JOIN subjects s ON ta.subject_id = s.id
      JOIN academic_groups g ON ta.academic_group_id = g.id
      WHERE ta.teacher_id = $1
      ORDER BY s.name ASC, g.custom_name ASC
    `, [teacherId]);

    // Calculate real group student counts
    const groupStudentCountsRes = await query(`
      SELECT academic_group_id, count(student_id)::int as student_count
      FROM student_group_assignments
      WHERE is_active = true
      GROUP BY academic_group_id
    `);
    const countMap: Record<string, number> = {};
    groupStudentCountsRes.rows.forEach(r => {
      countMap[r.academic_group_id] = r.student_count;
    });

    // Group subjects together with assigned groups
    const subjectsMap: Record<string, any> = {};
    const allGroupsMap: Record<string, any> = {};

    assignmentsRes.rows.forEach(row => {
      if (!subjectsMap[row.subject_id]) {
        subjectsMap[row.subject_id] = {
          id: row.subject_id,
          name: row.subject_name,
          code: row.subject_code,
          description: row.subject_description || 'Cambridge curriculum syllabus.',
          pathway: row.subject_pathway || 'Cambridge Secondary',
          assignedGroups: [],
          totalStudents: 0,
        };
      }

      const studentCount = countMap[row.group_id] || 0;
      subjectsMap[row.subject_id].assignedGroups.push({
        id: row.group_id,
        name: row.group_name,
        studentCount: studentCount,
      });
      subjectsMap[row.subject_id].totalStudents += studentCount;

      allGroupsMap[row.group_id] = {
        id: row.group_id,
        name: row.group_name,
      };
    });

    let subjects = Object.values(subjectsMap);

    // Filter by search query
    if (search && typeof search === 'string' && search.trim() !== '') {
      const q = search.trim().toLowerCase();
      subjects = subjects.filter(s =>
        s.name.toLowerCase().includes(q) ||
        s.code.toLowerCase().includes(q) ||
        s.assignedGroups.some((g: any) => g.name.toLowerCase().includes(q))
      );
    }

    // Filter by subject area
    if (subjectArea && typeof subjectArea === 'string' && subjectArea !== 'ALL') {
      subjects = subjects.filter(s => s.pathway.toLowerCase() === subjectArea.toLowerCase());
    }

    // Filter by academic group
    if (academicGroupId && typeof academicGroupId === 'string' && academicGroupId !== 'ALL') {
      subjects = subjects.filter(s =>
        s.assignedGroups.some((g: any) => g.id === academicGroupId || g.name === academicGroupId)
      );
    }

    // Sort
    if (sort === 'name') {
      subjects.sort((a, b) => a.name.localeCompare(b.name));
    } else if (sort === 'students') {
      subjects.sort((a, b) => b.totalStudents - a.totalStudents);
    }

    // Compute real KPIs
    const totalStudentsSum = subjects.reduce((sum, s) => sum + s.totalStudents, 0);

    // Active assignments count
    const assignCountRes = await query(`
      SELECT count(*)::int as count FROM assignments WHERE created_by = $1
    `, [teacherId]);
    const activeAssignments = assignCountRes.rows[0]?.count || 0;

    // Pending submissions count
    const pendingGrading = 0;

    res.json({
      success: true,
      data: {
        teacher: {
          id: teacher.id,
          firstName: teacher.first_name,
          lastName: teacher.last_name,
          email: teacher.email,
          fullName: `${teacher.first_name} ${teacher.last_name}`,
        },
        kpis: {
          totalStudents: totalStudentsSum,
          activeAssignments: activeAssignments,
          pendingGrading: pendingGrading,
        },
        subjects,
        academicGroups: Object.values(allGroupsMap),
        subjectAreas: ['All Subject Areas', 'Cambridge Secondary', 'Advanced Level', 'STEM & Physical Sciences'],
      },
    });
  } catch (error) {
    next(error);
  }
});

// ============================================================================
// 2. GET /api/v1/teacher/subjects
// Powers Screen 2: My Subjects & Academic Groups
// ============================================================================
teacherRouter.get('/subjects', async (req: Request, res: Response<APIResponse>, next: NextFunction) => {
  try {
    const teacherId = await resolveTeacherId(req);
    const { subjectCode, classGroup, search } = req.query;

    // Fetch subjects assigned to this teacher
    const subjectsRes = await query(`
      SELECT DISTINCT s.id, s.name, s.code, s.description
      FROM teacher_assignments ta
      JOIN subjects s ON ta.subject_id = s.id
      WHERE ta.teacher_id = $1
      ORDER BY s.name ASC
    `, [teacherId]);

    // Fetch academic groups assigned to this teacher
    const groupsRes = await query(`
      SELECT DISTINCT g.id, g.custom_name as name
      FROM teacher_assignments ta
      JOIN academic_groups g ON ta.academic_group_id = g.id
      WHERE ta.teacher_id = $1
      ORDER BY g.custom_name ASC
    `, [teacherId]);

    const subjectsList = subjectsRes.rows;
    const groupsList = groupsRes.rows;

    // If teacher has no assigned subjects, return empty response
    if (subjectsList.length === 0) {
      res.json({
        success: true,
        data: {
          subjects: [],
          academicGroups: [],
          selectedSubject: null,
          selectedGroup: null,
          topics: [],
        },
      });
      return;
    }

    // Target subject to display curriculum for
    let activeSubject = subjectsList[0];
    if (subjectCode) {
      const found = subjectsList.find(s => s.code === subjectCode || s.id === subjectCode);
      if (found) activeSubject = found;
    }

    // Fetch real topics for active subject from PostgreSQL topics table
    const topicsRes = await query(`
      SELECT id, name, created_at
      FROM topics
      WHERE subject_id = $1
      ORDER BY created_at ASC
    `, [activeSubject.id]);

    const topics = topicsRes.rows;

    // For each topic, fetch subtopics and attached materials from DB
    const formattedTopics = await Promise.all(
      topics.map(async (topic) => {
        const subtopicsRes = await query(`
          SELECT id, name
          FROM subtopics
          WHERE topic_id = $1
          ORDER BY name ASC
        `, [topic.id]);

        const subtopics = subtopicsRes.rows;

        // Attach learning materials to each subtopic
        const subtopicsWithMaterials = await Promise.all(
          subtopics.map(async (st) => {
            const matRes = await query(`
              SELECT m.id, m.title, m.description, m.created_at
              FROM learning_materials m
              WHERE m.subtopic_id = $1
              ORDER BY m.created_at DESC
            `, [st.id]);

            const materials = matRes.rows;

            // Fetch files for materials
            const materialsWithFiles = await Promise.all(
              materials.map(async (mat) => {
                const filesRes = await query(`
                  SELECT id, file_name, file_url, file_size_bytes, mime_type
                  FROM learning_material_files
                  WHERE material_id = $1
                `, [mat.id]);

                const files = filesRes.rows;

                return {
                  ...mat,
                  files: files.map(f => ({
                    id: f.id,
                    fileName: f.file_name,
                    fileUrl: f.file_url,
                    fileSizeBytes: parseInt(f.file_size_bytes, 10) || 0,
                    fileSizeFormatted: `${((parseInt(f.file_size_bytes, 10) || 0) / (1024 * 1024)).toFixed(1)} MB`,
                    mimeType: f.mime_type,
                  })),
                };
              })
            );

            return {
              id: st.id,
              name: st.name,
              materials: materialsWithFiles,
              materialsCount: materialsWithFiles.length,
            };
          })
        );

        const totalFiles = subtopicsWithMaterials.reduce(
          (sum, st) => sum + st.materials.reduce((fSum: number, m: any) => fSum + m.files.length, 0),
          0
        );

        return {
          id: topic.id,
          name: topic.name,
          subtopicsCount: subtopicsWithMaterials.length,
          filesCount: totalFiles,
          subtopics: subtopicsWithMaterials,
        };
      })
    );

    // Apply search filter if provided
    let finalTopics = formattedTopics;
    if (search && typeof search === 'string' && search.trim() !== '') {
      const q = search.trim().toLowerCase();
      finalTopics = formattedTopics.filter(t =>
        t.name.toLowerCase().includes(q) ||
        t.subtopics.some(st =>
          st.name.toLowerCase().includes(q) ||
          st.materials.some((m: any) => m.title.toLowerCase().includes(q))
        )
      );
    }

    res.json({
      success: true,
      data: {
        subjects: subjectsList,
        academicGroups: groupsList,
        selectedSubject: activeSubject,
        selectedGroup: classGroup || groupsList[0]?.name || '',
        topics: finalTopics,
      },
    });
  } catch (error) {
    next(error);
  }
});

// ============================================================================
// 3. GET /api/v1/teacher/materials/meta
// Prepares dropdown data for Screen 3: Upload Learning Materials
// ============================================================================
teacherRouter.get('/materials/meta', async (req: Request, res: Response<APIResponse>, next: NextFunction) => {
  try {
    const teacherId = await resolveTeacherId(req);

    // Fetch teacher's assigned subjects strictly from teacher_assignments
    const subjectsRes = await query(`
      SELECT DISTINCT s.id, s.name, s.code, s.description
      FROM teacher_assignments ta
      JOIN subjects s ON ta.subject_id = s.id
      WHERE ta.teacher_id = $1
      ORDER BY s.name ASC
    `, [teacherId]);

    // Fetch teacher's assigned groups strictly from teacher_assignments
    const groupsRes = await query(`
      SELECT DISTINCT g.id, g.custom_name as name
      FROM teacher_assignments ta
      JOIN academic_groups g ON ta.academic_group_id = g.id
      WHERE ta.teacher_id = $1
      ORDER BY g.custom_name ASC
    `, [teacherId]);

    // Fetch existing topics across teacher's subjects
    let topicsList: any[] = [];
    if (subjectsRes.rows.length > 0) {
      const subjectIds = subjectsRes.rows.map(s => s.id);
      const topicsRes = await query(`
        SELECT DISTINCT id, subject_id, name
        FROM topics
        WHERE subject_id = ANY($1)
        ORDER BY name ASC
      `, [subjectIds]);
      topicsList = topicsRes.rows;
    }

    res.json({
      success: true,
      data: {
        subjects: subjectsRes.rows,
        academicGroups: groupsRes.rows,
        topics: topicsList,
      },
    });
  } catch (error) {
    next(error);
  }
});

// ============================================================================
// 4. POST /api/v1/teacher/materials
// Saves new learning material and file attachments for Screen 3
// ============================================================================
teacherRouter.post('/materials', async (req: Request, res: Response<APIResponse>, next: NextFunction) => {
  try {
    const teacherId = await resolveTeacherId(req);
    const { subjectId, academicGroupId, topicName, subtopicName, title, description, files } = req.body;

    if (!subjectId || !topicName || !title) {
      res.status(400).json({
        success: false,
        error: {
          code: 'VALIDATION_ERROR',
          message: 'Subject, topic name, and material title are required.',
        },
      });
      return;
    }

    const cleanTopicName = String(topicName).trim();
    const cleanSubtopicName = subtopicName ? String(subtopicName).trim() : 'General Notes & Study Guides';
    const cleanTitle = String(title).trim();
    const cleanDesc = description ? String(description).trim() : '';

    // 1. Find or create Topic
    let topicId: string;
    const existingTopic = await query(
      "SELECT id FROM topics WHERE subject_id = $1 AND LOWER(name) = LOWER($2)",
      [subjectId, cleanTopicName]
    );

    if (existingTopic.rows.length > 0) {
      topicId = existingTopic.rows[0].id;
    } else {
      topicId = `top_${Date.now()}_${Math.random().toString(36).substring(2, 6)}`;
      await query(
        "INSERT INTO topics (id, subject_id, name) VALUES ($1, $2, $3)",
        [topicId, subjectId, cleanTopicName]
      );
    }

    // 2. Find or create Subtopic
    let subtopicId: string;
    const existingSubtopic = await query(
      "SELECT id FROM subtopics WHERE topic_id = $1 AND LOWER(name) = LOWER($2)",
      [topicId, cleanSubtopicName]
    );

    if (existingSubtopic.rows.length > 0) {
      subtopicId = existingSubtopic.rows[0].id;
    } else {
      subtopicId = `subtop_${Date.now()}_${Math.random().toString(36).substring(2, 6)}`;
      await query(
        "INSERT INTO subtopics (id, topic_id, name) VALUES ($1, $2, $3)",
        [subtopicId, topicId, cleanSubtopicName]
      );
    }

    // 3. Create Learning Material
    const materialId = `mat_${Date.now()}_${Math.random().toString(36).substring(2, 6)}`;
    await query(
      `INSERT INTO learning_materials (id, subtopic_id, title, description, created_by)
       VALUES ($1, $2, $3, $4, $5)`,
      [materialId, subtopicId, cleanTitle, cleanDesc, teacherId]
    );

    // 4. Create Material Files if provided
    const createdFiles: any[] = [];
    if (Array.isArray(files) && files.length > 0) {
      for (const file of files) {
        const fileId = `fil_${Date.now()}_${Math.random().toString(36).substring(2, 6)}`;
        const fileName = file.fileName || 'Document.pdf';
        const fileSizeBytes = Number(file.fileSizeBytes) || 1048576;
        const mimeType = file.mimeType || 'application/pdf';
        const fileUrl = file.fileUrl || `/uploads/materials/${fileName}`;
        const storageKey = `materials/${fileName}`;

        await query(
          `INSERT INTO learning_material_files (id, material_id, file_name, file_url, file_size_bytes, mime_type, storage_key)
           VALUES ($1, $2, $3, $4, $5, $6, $7)`,
          [fileId, materialId, fileName, fileUrl, fileSizeBytes, mimeType, storageKey]
        );

        createdFiles.push({
          id: fileId,
          fileName,
          fileUrl,
          fileSizeBytes,
          mimeType,
        });
      }
    }

    res.status(201).json({
      success: true,
      data: {
        materialId,
        topicId,
        subtopicId,
        title: cleanTitle,
        description: cleanDesc,
        files: createdFiles,
        message: 'Learning material and documents published successfully.',
      },
    });
  } catch (error) {
    next(error);
  }
});


// ============================================================================
// 5. Topic & Subtopic Management (Edit / Delete)
// ============================================================================
teacherRouter.put('/topics/:id', async (req: Request, res: Response<APIResponse>, next: NextFunction) => {
  try {
    const { id } = req.params;
    const { name } = req.body;
    if (!name || !name.trim()) {
      res.status(400).json({ success: false, error: { code: 'VALIDATION_ERROR', message: 'Topic name is required.' } });
      return;
    }
    await query('UPDATE topics SET name = $1 WHERE id = $2', [name.trim(), id]);
    res.json({ success: true, data: { id, name: name.trim(), message: 'Topic updated successfully.' } });
  } catch (error) {
    next(error);
  }
});

teacherRouter.delete('/topics/:id', async (req: Request, res: Response<APIResponse>, next: NextFunction) => {
  try {
    const { id } = req.params;
    await query('DELETE FROM topics WHERE id = $1', [id]);
    res.json({ success: true, data: { message: 'Topic deleted successfully.' } });
  } catch (error) {
    next(error);
  }
});

teacherRouter.put('/subtopics/:id', async (req: Request, res: Response<APIResponse>, next: NextFunction) => {
  try {
    const { id } = req.params;
    const { name } = req.body;
    if (!name || !name.trim()) {
      res.status(400).json({ success: false, error: { code: 'VALIDATION_ERROR', message: 'Subtopic name is required.' } });
      return;
    }
    await query('UPDATE subtopics SET name = $1 WHERE id = $2', [name.trim(), id]);
    res.json({ success: true, data: { id, name: name.trim(), message: 'Subtopic updated successfully.' } });
  } catch (error) {
    next(error);
  }
});

teacherRouter.delete('/subtopics/:id', async (req: Request, res: Response<APIResponse>, next: NextFunction) => {
  try {
    const { id } = req.params;
    await query('DELETE FROM subtopics WHERE id = $1', [id]);
    res.json({ success: true, data: { message: 'Subtopic deleted successfully.' } });
  } catch (error) {
    next(error);
  }
});

// ============================================================================
// 6. Learning Material & File Management (Edit / Delete)
// ============================================================================
teacherRouter.put('/materials/:id', async (req: Request, res: Response<APIResponse>, next: NextFunction) => {
  try {
    const { id } = req.params;
    const { title, description } = req.body;
    if (!title || !title.trim()) {
      res.status(400).json({ success: false, error: { code: 'VALIDATION_ERROR', message: 'Material title is required.' } });
      return;
    }
    await query(
      'UPDATE learning_materials SET title = $1, description = $2, updated_at = CURRENT_TIMESTAMP WHERE id = $3',
      [title.trim(), description ? description.trim() : '', id]
    );
    res.json({
      success: true,
      data: { id, title: title.trim(), description, message: 'Learning material updated successfully.' },
    });
  } catch (error) {
    next(error);
  }
});

teacherRouter.delete('/materials/:id', async (req: Request, res: Response<APIResponse>, next: NextFunction) => {
  try {
    const { id } = req.params;
    await query('DELETE FROM learning_materials WHERE id = $1', [id]);
    res.json({ success: true, data: { message: 'Learning material deleted successfully.' } });
  } catch (error) {
    next(error);
  }
});

teacherRouter.delete('/materials/files/:fileId', async (req: Request, res: Response<APIResponse>, next: NextFunction) => {
  try {
    const { fileId } = req.params;
    await query('DELETE FROM learning_material_files WHERE id = $1', [fileId]);
    res.json({ success: true, data: { message: 'File deleted successfully.' } });
  } catch (error) {
    next(error);
  }
});
