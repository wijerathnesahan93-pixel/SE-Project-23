import { USER_ROLES } from '@lpf/shared';
import {
  BadRequestError,
  ConflictError,
  ForbiddenError,
  NotFoundError,
} from '../../core/AppError';
import { storageService } from '../../services/storage.service';
import {
  TeacherMaterialsRepository,
  teacherMaterialsRepository,
} from './teacherMaterials.repository';

/**
 * Business Logic Layer for Teacher Dashboard, Subjects, Learning Materials & Topics.
 */
export class TeacherMaterialsService {
  constructor(private readonly repository: TeacherMaterialsRepository) {}

  private async assertTeacherSubjectAccess(
    teacherId: string,
    requesterRole: string | undefined,
    subjectId: string,
    errorMessage: string
  ): Promise<void> {
    if (requesterRole === USER_ROLES.ADMIN) {
      return;
    }
    const isAssigned = await this.repository.isTeacherAssignedToSubject(teacherId, subjectId);
    if (!isAssigned) {
      throw new ForbiddenError(errorMessage);
    }
  }

  async getDashboard(
    teacherId: string,
    filters: { search?: string; subjectArea?: string; academicGroupId?: string; sort?: string }
  ) {
    const raw = await this.repository.getDashboardData(teacherId);
    const teacher = raw.teacher || {
      id: teacherId,
      first_name: 'Teacher',
      last_name: 'User',
      email: 'teacher@lpf.lk',
      role: 'TEACHER',
    };

    const countMap: Record<string, number> = {};
    raw.groupStudentCounts.forEach((r: any) => {
      countMap[r.academic_group_id] = r.student_count;
    });

    const subjectsMap: Record<string, any> = {};
    const allGroupsMap: Record<string, any> = {};

    raw.assignments.forEach((row: any) => {
      if (!subjectsMap[row.subject_id]) {
        subjectsMap[row.subject_id] = {
          id: row.subject_id,
          name: row.subject_name,
          code: row.subject_code,
          description: row.subject_description || 'Cambridge curriculum syllabus.',
          pathway: row.subject_pathway || 'Cambridge Secondary',
          coverImageUrl: row.subject_cover_image_url || null,
          assignedGroups: [],
          totalStudents: 0,
        };
      }

      const studentCount = countMap[row.group_id] || 0;
      subjectsMap[row.subject_id].assignedGroups.push({
        id: row.group_id,
        name: row.group_name,
        studentCount,
      });
      subjectsMap[row.subject_id].totalStudents += studentCount;

      allGroupsMap[row.group_id] = {
        id: row.group_id,
        name: row.group_name,
      };
    });

    let subjects = Object.values(subjectsMap);

    if (filters.search && filters.search.trim() !== '') {
      const q = filters.search.trim().toLowerCase();
      subjects = subjects.filter(
        (s) =>
          s.name.toLowerCase().includes(q) ||
          s.code.toLowerCase().includes(q) ||
          s.assignedGroups.some((g: any) => g.name.toLowerCase().includes(q))
      );
    }

    if (filters.subjectArea && filters.subjectArea !== 'ALL') {
      subjects = subjects.filter(
        (s) => s.pathway.toLowerCase() === filters.subjectArea!.toLowerCase()
      );
    }

    if (filters.academicGroupId && filters.academicGroupId !== 'ALL') {
      subjects = subjects.filter((s) =>
        s.assignedGroups.some(
          (g: any) => g.id === filters.academicGroupId || g.name === filters.academicGroupId
        )
      );
    }

    if (filters.sort === 'name') {
      subjects.sort((a, b) => a.name.localeCompare(b.name));
    } else if (filters.sort === 'students') {
      subjects.sort((a, b) => b.totalStudents - a.totalStudents);
    }

    const totalStudentsSum = subjects.reduce((sum, s) => sum + s.totalStudents, 0);

    return {
      teacher: {
        id: teacher.id,
        firstName: teacher.first_name,
        lastName: teacher.last_name,
        email: teacher.email,
        fullName: `${teacher.first_name} ${teacher.last_name}`,
      },
      kpis: {
        totalStudents: totalStudentsSum,
        activeAssignments: raw.activeAssignmentsCount,
        pendingGrading: 0,
      },
      subjects,
      academicGroups: Object.values(allGroupsMap),
      subjectAreas: [
        'All Subject Areas',
        'Cambridge Secondary',
        'Advanced Level',
        'STEM & Physical Sciences',
      ],
    };
  }

  async getClasses(teacherId: string) {
    const classes = await this.repository.getAssignedClasses(teacherId);
    return { classes, total: classes.length };
  }

  async getSubjectsCurriculum(
    teacherId: string,
    filters: { subjectCode?: string; classGroup?: string; search?: string }
  ) {
    const { subjects, groups } = await this.repository.getAssignedSubjectsAndGroups(teacherId);
    const subjectsList = subjects.map((s: any) => ({
      id: s.id,
      name: s.name,
      code: s.code,
      description: s.description,
      coverImageUrl: s.cover_image_url || null,
      cover_image_url: s.cover_image_url || null,
    }));

    if (subjectsList.length === 0) {
      return {
        subjects: [],
        academicGroups: [],
        selectedSubject: null,
        selectedGroup: null,
        topics: [],
      };
    }

    let activeSubject = subjectsList[0];
    if (filters.subjectCode) {
      const found = subjectsList.find(
        (s) => s.code === filters.subjectCode || s.id === filters.subjectCode
      );
      if (found) activeSubject = found;
    }

    const subjectSpecificGroups = groups.filter((g: any) => g.subject_id === activeSubject.id);
    const availableGroups = subjectSpecificGroups.length > 0 ? subjectSpecificGroups : groups;

    let activeGroupId: string | null = null;
    if (filters.classGroup) {
      const match = availableGroups.find(
        (g: any) => g.id === filters.classGroup || g.name === filters.classGroup
      );
      if (match) activeGroupId = match.id;
    }
    if (!activeGroupId && availableGroups.length > 0) {
      activeGroupId = availableGroups[0].id;
    }

    const tree = await this.repository.getTopicsWithCurriculumTree(
      activeSubject.id,
      activeGroupId
    );

    const filesByMaterial: Record<string, any[]> = {};
    tree.files.forEach((f: any) => {
      if (!filesByMaterial[f.material_id]) filesByMaterial[f.material_id] = [];
      filesByMaterial[f.material_id].push({
        id: f.id,
        fileName: f.file_name,
        fileUrl: f.file_url,
        fileSizeBytes: parseInt(f.file_size_bytes, 10) || 0,
        fileSizeFormatted: `${((parseInt(f.file_size_bytes, 10) || 0) / (1024 * 1024)).toFixed(1)} MB`,
        mimeType: f.mime_type,
      });
    });

    const materialsBySubtopic: Record<string, any[]> = {};
    tree.materials.forEach((m: any) => {
      if (!materialsBySubtopic[m.subtopic_id]) materialsBySubtopic[m.subtopic_id] = [];
      materialsBySubtopic[m.subtopic_id].push({
        id: m.id,
        title: m.title,
        description: m.description,
        created_at: m.created_at,
        files: filesByMaterial[m.id] || [],
      });
    });

    const subtopicsByTopic: Record<string, any[]> = {};
    tree.subtopics.forEach((st: any) => {
      if (!subtopicsByTopic[st.topic_id]) subtopicsByTopic[st.topic_id] = [];
      const mats = materialsBySubtopic[st.id] || [];
      subtopicsByTopic[st.topic_id].push({
        id: st.id,
        name: st.name,
        materials: mats,
        materialsCount: mats.length,
      });
    });

    let formattedTopics = tree.topics.map((topic: any) => {
      const sts = subtopicsByTopic[topic.id] || [];
      const totalFiles = sts.reduce(
        (sum: number, st: any) =>
          sum + st.materials.reduce((fSum: number, m: any) => fSum + m.files.length, 0),
        0
      );
      return {
        id: topic.id,
        name: topic.name,
        weekNumber: topic.week_number || null,
        academicWeekId: topic.academic_week_id || null,
        weekTitle: topic.week_title || null,
        subtopicsCount: sts.length,
        filesCount: totalFiles,
        subtopics: sts,
      };
    });

    if (filters.search && filters.search.trim() !== '') {
      const q = filters.search.trim().toLowerCase();
      formattedTopics = formattedTopics.filter(
        (t) =>
          t.name.toLowerCase().includes(q) ||
          t.subtopics.some(
            (st: any) =>
              st.name.toLowerCase().includes(q) ||
              st.materials.some((m: any) => m.title.toLowerCase().includes(q))
          )
      );
    }

    const activeGroupName =
      (
        availableGroups.find(
          (g: any) => g.id === filters.classGroup || g.name === filters.classGroup
        ) || availableGroups[0]
      )?.name || '';

    return {
      subjects: subjectsList,
      academicGroups: availableGroups,
      allTeacherGroups: groups,
      selectedSubject: activeSubject,
      selectedGroup: activeGroupName,
      topics: formattedTopics,
    };
  }

  async uploadSubjectCover(
    teacherId: string,
    requesterRole: string | undefined,
    subjectId: string,
    body: { imageBase64?: string; coverImageUrl?: string; fileName?: string }
  ) {
    if (requesterRole !== USER_ROLES.ADMIN) {
      const assigned = await this.repository.isTeacherAssignedToSubject(teacherId, subjectId);
      if (!assigned) {
        throw new ForbiddenError('You are not assigned to teach this subject.');
      }
    }

    let resolvedCoverUrl = '';
    if (body.imageBase64 && typeof body.imageBase64 === 'string') {
      let ext = 'png';
      if (
        body.imageBase64.includes('image/jpeg') ||
        body.imageBase64.includes('image/jpg')
      ) {
        ext = 'jpg';
      } else if (body.imageBase64.includes('image/webp')) {
        ext = 'webp';
      } else if (body.fileName && typeof body.fileName === 'string') {
        const parts = body.fileName.split('.');
        if (parts.length > 1) {
          const rawExt = parts.pop()?.toLowerCase();
          if (rawExt && ['png', 'jpg', 'jpeg', 'webp'].includes(rawExt)) ext = rawExt;
        }
      }

      const cleanSubjectId = subjectId.replace(/[^a-zA-Z0-9_-]/g, '_');
      const safeFileName = `subject_${cleanSubjectId}_${Date.now()}.${ext}`;
      const saved = await storageService.saveBase64File(
        'subjects',
        safeFileName,
        body.imageBase64
      );
      resolvedCoverUrl = saved.publicUrl;
    } else if (
      body.coverImageUrl &&
      typeof body.coverImageUrl === 'string' &&
      body.coverImageUrl.trim()
    ) {
      resolvedCoverUrl = body.coverImageUrl.trim();
    } else {
      throw new BadRequestError('Either imageBase64 or coverImageUrl is required.');
    }

    await this.repository.updateSubjectCover(subjectId, resolvedCoverUrl);

    return {
      subjectId,
      coverImageUrl: resolvedCoverUrl,
      message: 'Subject cover image updated successfully',
    };
  }

  async listMaterials(
    teacherId: string,
    filters: { subjectId?: string; academicGroupId?: string; search?: string }
  ) {
    const { materials, files } = await this.repository.listMaterials(teacherId, filters);

    const filesMap: Record<string, any[]> = {};
    let totalFilesCount = 0;
    let totalSizeBytes = 0;

    for (const f of files) {
      if (!filesMap[f.material_id]) filesMap[f.material_id] = [];
      const bytes = Number(f.file_size_bytes) || 0;
      totalSizeBytes += bytes;
      totalFilesCount += 1;

      let sizeFormatted = '0 KB';
      if (bytes >= 1048576) {
        sizeFormatted = `${(bytes / 1048576).toFixed(1)} MB`;
      } else if (bytes > 0) {
        sizeFormatted = `${Math.round(bytes / 1024)} KB`;
      }

      filesMap[f.material_id].push({
        id: f.id,
        fileName: f.file_name,
        fileUrl: f.file_url,
        fileSizeBytes: bytes,
        fileSizeFormatted: sizeFormatted,
        mimeType: f.mime_type,
        createdAt: f.created_at,
      });
    }

    const formattedMaterials = materials.map((m: any) => ({
      id: m.id,
      title: m.title,
      description: m.description,
      createdAt: m.created_at,
      updatedAt: m.updated_at,
      subject: {
        id: m.subject_id,
        name: m.subject_name,
        code: m.subject_code,
      },
      academicGroup: m.academic_group_id
        ? {
            id: m.academic_group_id,
            name: m.group_name,
            cambridgeStage: m.cambridge_stage,
          }
        : null,
      topic: {
        id: m.topic_id,
        name: m.topic_name,
      },
      subtopic: {
        id: m.subtopic_id,
        name: m.subtopic_name,
      },
      files: filesMap[m.id] || [],
    }));

    let totalStorageFormatted = '0 MB';
    if (totalSizeBytes >= 1048576) {
      totalStorageFormatted = `${(totalSizeBytes / 1048576).toFixed(1)} MB`;
    } else if (totalSizeBytes > 0) {
      totalStorageFormatted = `${Math.round(totalSizeBytes / 1024)} KB`;
    }

    return {
      materials: formattedMaterials,
      stats: {
        totalMaterials: formattedMaterials.length,
        totalFiles: totalFilesCount,
        totalSizeBytes,
        totalStorageFormatted,
      },
    };
  }

  async getMaterialsMeta(teacherId: string) {
    return this.repository.getMaterialsMeta(teacherId);
  }

  async createMaterial(
    teacherId: string,
    requesterRole: string | undefined,
    body: Record<string, any>
  ) {
    const { subjectId, academicGroupId, topicName, subtopicName, title, description, files } =
      body;

    if (!subjectId) {
      throw new BadRequestError('Subject is required.', 'VALIDATION_ERROR');
    }
    if (!topicName || !String(topicName).trim()) {
      throw new BadRequestError('Topic name is required.', 'VALIDATION_ERROR');
    }
    if (!subtopicName || !String(subtopicName).trim()) {
      throw new BadRequestError('At least one Subtopic name is required.', 'VALIDATION_ERROR');
    }
    if (!Array.isArray(files) || files.length === 0) {
      throw new BadRequestError(
        'At least one learning material file is required.',
        'VALIDATION_ERROR'
      );
    }
    if (files.length > 20) {
      throw new BadRequestError('Maximum 20 files allowed per upload.', 'VALIDATION_ERROR');
    }

    if (requesterRole !== USER_ROLES.ADMIN) {
      const assigned = await this.repository.isTeacherAssignedToSubject(
        teacherId,
        subjectId,
        academicGroupId
      );
      if (!assigned) {
        throw new ForbiddenError('You are not assigned to this subject/class.');
      }
    }

    const cleanTopicName = String(topicName).trim() || 'General';
    const cleanSubtopicName = String(subtopicName).trim() || 'General Notes & Study Guides';
    const fallbackTitle = files[0].fileName
      ? String(files[0].fileName).replace(/\.[^/.]+$/, '')
      : cleanTopicName;
    const cleanTitle = title && String(title).trim() ? String(title).trim() : fallbackTitle;
    const cleanDesc = description ? String(description).trim() : '';

    const materialId = `mat_${Date.now()}_${Math.random().toString(36).substring(2, 6)}`;
    const filesToInsert: Array<{
      id: string;
      fileName: string;
      fileUrl: string;
      fileSizeBytes: number;
      mimeType: string;
      storageKey: string;
    }> = [];

    for (const file of files) {
      const fileId = `fil_${Date.now()}_${Math.random().toString(36).substring(2, 6)}`;
      const rawBase64 = String(file.base64Data || '').trim();
      const { fileName, sizeBytes: fileSizeBytes } = storageService.validateUploadFile({
        bucket: 'materials',
        fileName: String(file.fileName || 'Document.pdf'),
        reportedSizeBytes: Number(file.fileSizeBytes) || 1048576,
        base64Data: rawBase64 || undefined,
      });
      const mimeType = String(file.mimeType || 'application/pdf').replace(
        /[^a-zA-Z0-9\/\-+.]/g,
        ''
      );
      const rawUrl = String(file.fileUrl || '').trim();
      const isSafe =
        !rawUrl ||
        rawUrl.startsWith('https://') ||
        rawUrl.startsWith('http://') ||
        rawUrl.startsWith('/uploads/');
      const fileUrl = isSafe && rawUrl ? rawUrl : `/uploads/materials/${fileName}`;
      const storageKey = `materials/${fileName}`;

      if (rawBase64) {
        await storageService.saveBase64File('materials', fileName, rawBase64);
      }

      filesToInsert.push({
        id: fileId,
        fileName,
        fileUrl,
        fileSizeBytes,
        mimeType,
        storageKey,
      });
    }

    const { topicId, subtopicId } = await this.repository.createMaterialTransaction({
      materialId,
      subjectId,
      academicGroupId: academicGroupId || null,
      topicName: cleanTopicName,
      subtopicName: cleanSubtopicName,
      title: cleanTitle,
      description: cleanDesc,
      teacherId,
      filesToInsert,
    });

    return {
      materialId,
      topicId,
      subtopicId,
      title: cleanTitle,
      description: cleanDesc,
      files: filesToInsert.map(({ storageKey: _k, ...rest }) => rest),
      message: 'Learning material and documents published successfully.',
    };
  }

  async createTopic(
    teacherId: string,
    requesterRole: string | undefined,
    body: Record<string, any>
  ) {
    const { subjectId, name, weekNumber, academicWeekId } = body;
    if (!subjectId || !name || !String(name).trim()) {
      throw new BadRequestError(
        'Subject ID and Topic name are required.',
        'VALIDATION_ERROR'
      );
    }

    await this.assertTeacherSubjectAccess(
      teacherId,
      requesterRole,
      subjectId,
      'You are not assigned to teach this subject.'
    );

    const cleanName = String(name).trim();
    const existing = await this.repository.findTopicByName(subjectId, cleanName);
    if (existing) {
      throw new ConflictError(
        'A topic with this name already exists in this subject.',
        'DUPLICATE_TOPIC'
      );
    }

    const id = `top_${Date.now()}_${Math.random().toString(36).substring(2, 6)}`;
    await this.repository.createTopic(
      id,
      subjectId,
      cleanName,
      weekNumber ? parseInt(weekNumber, 10) : null,
      academicWeekId || null
    );
    return { id, subjectId, name: cleanName, message: 'Topic created successfully.' };
  }

  async createSubtopic(
    teacherId: string,
    requesterRole: string | undefined,
    body: Record<string, any>
  ) {
    const { topicId, name } = body;
    if (!topicId || !name || !String(name).trim()) {
      throw new BadRequestError(
        'Topic ID and Subtopic name are required.',
        'VALIDATION_ERROR'
      );
    }

    const subjectId = await this.repository.findSubjectIdByTopicId(topicId);
    if (!subjectId) {
      throw new NotFoundError('Topic not found.');
    }
    await this.assertTeacherSubjectAccess(
      teacherId,
      requesterRole,
      subjectId,
      'You are not authorized to add subtopics to this subject.'
    );

    const cleanName = String(name).trim();
    const existing = await this.repository.findSubtopicByName(topicId, cleanName);
    if (existing) {
      throw new ConflictError(
        'A subtopic with this name already exists in this topic.',
        'DUPLICATE_SUBTOPIC'
      );
    }

    const id = `subtop_${Date.now()}_${Math.random().toString(36).substring(2, 6)}`;
    await this.repository.createSubtopic(id, topicId, cleanName);
    return { id, topicId, name: cleanName, message: 'Subtopic created successfully.' };
  }

  async updateTopic(
    id: string,
    teacherId: string,
    requesterRole: string | undefined,
    body: Record<string, any>
  ) {
    const { name, weekNumber, academicWeekId } = body;
    if (!name || !String(name).trim()) {
      throw new BadRequestError('Topic name is required.', 'VALIDATION_ERROR');
    }

    const subjectId = await this.repository.findSubjectIdByTopicId(id);
    if (!subjectId) {
      throw new NotFoundError('Topic not found.');
    }
    await this.assertTeacherSubjectAccess(
      teacherId,
      requesterRole,
      subjectId,
      'You are not authorized to update this topic.'
    );

    try {
      await this.repository.updateTopic(
        id,
        String(name).trim(),
        weekNumber ? parseInt(weekNumber, 10) : null,
        academicWeekId || null
      );
      return { id, name: String(name).trim(), message: 'Topic updated successfully.' };
    } catch (error: any) {
      if (error.code === '23505') {
        throw new ConflictError(
          'A topic with this name already exists in this subject.',
          'DUPLICATE_TOPIC'
        );
      }
      throw error;
    }
  }

  async assignTopicWeek(
    id: string,
    teacherId: string,
    requesterRole: string | undefined,
    body: Record<string, any>
  ) {
    const subjectId = await this.repository.findSubjectIdByTopicId(id);
    if (!subjectId) {
      throw new NotFoundError('Topic not found.');
    }
    await this.assertTeacherSubjectAccess(
      teacherId,
      requesterRole,
      subjectId,
      'You are not authorized to assign academic weeks for this topic.'
    );

    const { weekNumber, academicWeekId } = body;
    await this.repository.assignTopicWeek(
      id,
      weekNumber ? parseInt(weekNumber, 10) : null,
      academicWeekId || null
    );
    return { message: 'Topic academic week assigned successfully.' };
  }

  async deleteTopic(id: string, teacherId: string, requesterRole: string | undefined) {
    const subjectId = await this.repository.findSubjectIdByTopicId(id);
    if (!subjectId) {
      throw new NotFoundError('Topic not found.');
    }
    await this.assertTeacherSubjectAccess(
      teacherId,
      requesterRole,
      subjectId,
      'You are not authorized to delete this topic.'
    );

    await this.repository.deleteTopic(id);
    return { message: 'Topic deleted successfully.' };
  }

  async updateSubtopic(
    id: string,
    teacherId: string,
    requesterRole: string | undefined,
    body: Record<string, any>
  ) {
    const { name } = body;
    if (!name || !String(name).trim()) {
      throw new BadRequestError('Subtopic name is required.', 'VALIDATION_ERROR');
    }

    const subjectId = await this.repository.findSubjectIdBySubtopicId(id);
    if (!subjectId) {
      throw new NotFoundError('Subtopic not found.');
    }
    await this.assertTeacherSubjectAccess(
      teacherId,
      requesterRole,
      subjectId,
      'You are not authorized to update this subtopic.'
    );

    await this.repository.updateSubtopic(id, String(name).trim());
    return { id, name: String(name).trim(), message: 'Subtopic updated successfully.' };
  }

  async deleteSubtopic(id: string, teacherId: string, requesterRole: string | undefined) {
    const subjectId = await this.repository.findSubjectIdBySubtopicId(id);
    if (!subjectId) {
      throw new NotFoundError('Subtopic not found.');
    }
    await this.assertTeacherSubjectAccess(
      teacherId,
      requesterRole,
      subjectId,
      'You are not authorized to delete this subtopic.'
    );

    await this.repository.deleteSubtopic(id);
    return { message: 'Subtopic deleted successfully.' };
  }

  async updateMaterial(
    id: string,
    teacherId: string,
    requesterRole: string | undefined,
    body: Record<string, any>
  ) {
    const { title, description } = body;
    if (!title || !String(title).trim()) {
      throw new BadRequestError('Material title is required.', 'VALIDATION_ERROR');
    }

    const meta = await this.repository.findMaterialAuthMeta(id);
    if (!meta) {
      throw new NotFoundError('Learning material not found.');
    }
    if (requesterRole !== USER_ROLES.ADMIN && meta.uploaded_by !== teacherId) {
      await this.assertTeacherSubjectAccess(
        teacherId,
        requesterRole,
        meta.subject_id,
        'You are not authorized to modify this learning material.'
      );
    }

    await this.repository.updateMaterial(
      id,
      String(title).trim(),
      description ? String(description).trim() : ''
    );
    return {
      id,
      title: String(title).trim(),
      description,
      message: 'Learning material updated successfully.',
    };
  }

  async deleteMaterial(id: string, teacherId: string, requesterRole: string | undefined) {
    const meta = await this.repository.findMaterialAuthMeta(id);
    if (!meta) {
      throw new NotFoundError('Learning material not found.');
    }
    if (requesterRole !== USER_ROLES.ADMIN && meta.uploaded_by !== teacherId) {
      await this.assertTeacherSubjectAccess(
        teacherId,
        requesterRole,
        meta.subject_id,
        'You are not authorized to delete this learning material.'
      );
    }

    await this.repository.deleteMaterial(id);
    return { message: 'Learning material deleted successfully.' };
  }

  async deleteMaterialFile(fileId: string, teacherId: string, requesterRole: string | undefined) {
    const meta = await this.repository.findMaterialFileAuthMeta(fileId);
    if (!meta) {
      throw new NotFoundError('File not found.');
    }
    if (requesterRole !== USER_ROLES.ADMIN && meta.uploaded_by !== teacherId) {
      await this.assertTeacherSubjectAccess(
        teacherId,
        requesterRole,
        meta.subject_id,
        'You are not authorized to delete this file.'
      );
    }

    await this.repository.deleteMaterialFile(fileId);
    return { message: 'File deleted successfully.' };
  }
}

export const teacherMaterialsService = new TeacherMaterialsService(
  teacherMaterialsRepository
);
