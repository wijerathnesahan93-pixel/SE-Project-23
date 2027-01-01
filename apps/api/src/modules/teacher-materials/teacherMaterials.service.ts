import { USER_ROLES } from '@lpf/shared';
import {
  BadRequestError,
  ConflictError,
  ForbiddenError,
  NotFoundError,
} from '../../core/AppError';
import {
  isSafeBucketOrAllowlistedHttpsUrl,
  isSafeRelativeUploadPath,
} from '../../core/validationSchemas';
import { storageService } from '../../services/storage.service';
import type { UploadedMultipartFile } from '../../core/ports';
import { generateId } from '../../lib/id';
import {
  TeacherMaterialsRepository,
  teacherMaterialsRepository,
} from './teacherMaterials.repository';
import {
  buildTeacherDashboardPayload,
  formatCurriculumTreeResponse,
  resolveCurriculumSelection,
} from './teacherMaterials.curriculum.helper';

/**
 * Business Logic Layer for Teacher Dashboard, Subjects, Learning Materials & Topics.
 */
export class TeacherMaterialsService {
  constructor(private readonly repository: TeacherMaterialsRepository) {}

  private async assertTeacherSubjectAccess(
    teacherId: string,
    requesterRole: string | undefined,
    subjectId: string,
    errorMessage: string,
    academicGroupId?: string | null
  ): Promise<void> {
    if (requesterRole === USER_ROLES.ADMIN) {
      return;
    }
    const isAssigned = await this.repository.isTeacherAssignedToSubject(
      teacherId,
      subjectId,
      academicGroupId || undefined
    );
    if (!isAssigned) {
      throw new ForbiddenError(errorMessage);
    }
  }

  async getDashboard(
    teacherId: string,
    filters: { search?: string; subjectArea?: string; academicGroupId?: string; sort?: string }
  ) {
    const raw = await this.repository.getDashboardData(teacherId);
    return buildTeacherDashboardPayload(teacherId, raw, filters);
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
    const { subjectsList, activeSubject, availableGroups, activeGroupId } =
      resolveCurriculumSelection(subjects, groups, filters);

    if (!activeSubject) {
      return {
        subjects: [],
        academicGroups: [],
        selectedSubject: null,
        selectedGroup: null,
        topics: [],
      };
    }

    const tree = await this.repository.getTopicsWithCurriculumTree(
      activeSubject.id,
      activeGroupId
    );

    return formatCurriculumTreeResponse({
      subjectsList,
      availableGroups,
      allGroups: groups,
      activeSubject,
      tree,
      filters,
    });
  }

  async uploadSubjectCover(
    teacherId: string,
    requesterRole: string | undefined,
    subjectId: string,
    body: { imageBase64?: string; base64Data?: string; coverImageUrl?: string; fileName?: string }
  ) {
    if (requesterRole !== USER_ROLES.ADMIN) {
      const assigned = await this.repository.isTeacherAssignedToSubject(teacherId, subjectId);
      if (!assigned) {
        throw new ForbiddenError('You are not assigned to teach this subject.');
      }
    }

    let resolvedCoverUrl = '';
    const coverBase64 = body.imageBase64 || body.base64Data;
    if (coverBase64 && typeof coverBase64 === 'string') {
      let ext = 'png';
      if (
        coverBase64.includes('image/jpeg') ||
        coverBase64.includes('image/jpg')
      ) {
        ext = 'jpg';
      } else if (coverBase64.includes('image/webp')) {
        ext = 'webp';
      } else if (body.fileName && typeof body.fileName === 'string') {
        const parts = body.fileName.split('.');
        if (parts.length > 1) {
          const rawExt = parts.pop()?.toLowerCase();
          if (rawExt && ['png', 'jpg', 'jpeg', 'webp'].includes(rawExt)) ext = rawExt;
        }
      }

      const cleanSubjectId = subjectId.replace(/[^a-zA-Z0-9_-]/g, '_');
      const safeFileName = `${generateId(`subject_${cleanSubjectId}`)}.${ext}`;
      storageService.validateUploadFile({
        bucket: 'subjects',
        fileName: safeFileName,
        base64Data: coverBase64,
      });
      const saved = await storageService.saveBase64File(
        'subjects',
        safeFileName,
        coverBase64
      );
      resolvedCoverUrl = saved.publicUrl;
    } else if (
      body.coverImageUrl &&
      typeof body.coverImageUrl === 'string' &&
      body.coverImageUrl.trim()
    ) {
      const rawCover = body.coverImageUrl.trim();
      const safeCover =
        !rawCover.includes('..') &&
        !rawCover.includes('\\') &&
        (rawCover.startsWith('https://') ||
          rawCover.startsWith('http://') ||
          rawCover.startsWith('/uploads/subjects/'));
      if (!safeCover) {
        throw new BadRequestError(
          'Insecure cover image URL. Only HTTP(S) or /uploads/subjects/ paths are permitted.',
          'INVALID_COVER_URL'
        );
      }
      resolvedCoverUrl = rawCover;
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
    body: Record<string, any>,
    uploadedFiles: UploadedMultipartFile[] = []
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

    const materialId = generateId('mat');
    const filesToInsert: Array<{
      id: string;
      fileName: string;
      fileUrl: string;
      fileSizeBytes: number;
      mimeType: string;
      storageKey: string;
    }> = [];

    const validatedEntries = files.map((file, idx) => {
      const fileId = generateId('fil');
      const rawBase64 = String(file.base64Data || '').trim();
      const matchedMultipart =
        uploadedFiles.find((u) => u.fileName === file.fileName) || uploadedFiles[idx];
      const { fileName, sizeBytes: fileSizeBytes, decodedBuffer } = storageService.validateUploadFile({
        bucket: 'materials',
        fileName: String(file.fileName || matchedMultipart?.fileName || 'Document.pdf'),
        reportedSizeBytes: matchedMultipart?.sizeBytes || Number(file.fileSizeBytes) || 1048576,
        base64Data: matchedMultipart ? undefined : rawBase64 || undefined,
        buffer: matchedMultipart?.buffer,
      });
      const mimeType = String(
        file.mimeType || matchedMultipart?.mimeType || 'application/pdf'
      ).replace(/[^a-zA-Z0-9\/\-+.]/g, '');
      const rawUrl = String(file.fileUrl || '').trim();
      const hasBinary = Boolean(
        (matchedMultipart?.buffer && matchedMultipart.buffer.length > 0) || rawBase64
      );
      if (rawUrl && !isSafeBucketOrAllowlistedHttpsUrl(rawUrl, 'materials')) {
        throw new BadRequestError(
          'Insecure or unapproved material URL provided. Upload the file directly or use an approved HTTPS storage URL.',
          'INVALID_FILE_URL'
        );
      }
      if (!hasBinary && !rawUrl) {
        throw new BadRequestError(
          'Material file content is required for each uploaded file.',
          'FILE_PAYLOAD_REQUIRED'
        );
      }
      return {
        fileId,
        fileName,
        fileSizeBytes,
        mimeType,
        rawBase64,
        decodedBuffer,
        matchedMultipart,
        rawUrl,
        hasBinary,
      };
    });

    for (const item of validatedEntries) {
      if (!item.hasBinary && isSafeRelativeUploadPath(item.rawUrl, 'materials')) {
        const refName = decodeURIComponent(item.rawUrl.slice('/uploads/materials/'.length));
        const exists = await storageService.fileExists('materials', refName);
        if (!exists) {
          throw new BadRequestError(
            'Referenced material file does not exist in storage. Please upload the file content.',
            'FILE_NOT_FOUND'
          );
        }
      }
    }

    const writtenFileNames: string[] = [];
    let topicId: string;
    let subtopicId: string;
    try {
      for (const item of validatedEntries) {
        const {
          fileId,
          fileName,
          fileSizeBytes,
          mimeType,
          rawBase64,
          decodedBuffer,
          matchedMultipart,
          rawUrl,
        } = item;
        const objectFileName = `${fileId}_${fileName}`;
        let fileUrl = rawUrl || `/uploads/materials/${objectFileName}`;
        let storageKey = `materials/${objectFileName}`;

        if (matchedMultipart?.buffer && matchedMultipart.buffer.length > 0) {
          const stored = await storageService.saveBufferFile(
            'materials',
            objectFileName,
            matchedMultipart.buffer,
            mimeType
          );
          writtenFileNames.push(stored.fileName);
          storageKey = stored.storageKey;
          fileUrl = stored.publicUrl;
        } else if (decodedBuffer && decodedBuffer.length > 0) {
          const stored = await storageService.saveBufferFile(
            'materials',
            objectFileName,
            decodedBuffer,
            mimeType
          );
          writtenFileNames.push(stored.fileName);
          storageKey = stored.storageKey;
          fileUrl = stored.publicUrl;
        } else if (rawBase64) {
          const stored = await storageService.saveBase64File('materials', objectFileName, rawBase64);
          writtenFileNames.push(stored.fileName);
          storageKey = stored.storageKey;
          fileUrl = stored.publicUrl;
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

      const persisted = await this.repository.createMaterialTransaction({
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
      topicId = persisted.topicId;
      subtopicId = persisted.subtopicId;
    } catch (err) {
      if (writtenFileNames.length > 0) {
        await Promise.allSettled(
          writtenFileNames.map((name) => storageService.deleteFile('materials', name))
        );
      }
      throw err;
    }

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

    const id = generateId('top');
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

    const id = generateId('subtop');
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

  private extractStoredMaterialFileNames(
    rows: Array<{ storage_key?: string | null; file_url?: string | null }>
  ): string[] {
    const names = new Set<string>();
    for (const row of rows) {
      const storageKey = String(row.storage_key || '').trim();
      const fileUrl = String(row.file_url || '').trim();
      if (storageKey.startsWith('materials/')) {
        names.add(storageKey.slice('materials/'.length));
      } else if (fileUrl.startsWith('/uploads/materials/')) {
        try {
          names.add(decodeURIComponent(fileUrl.slice('/uploads/materials/'.length)));
        } catch {
          names.add(fileUrl.slice('/uploads/materials/'.length));
        }
      }
    }
    return Array.from(names).filter(Boolean);
  }

  private async cleanupStoredMaterialFiles(
    rows: Array<{ storage_key?: string | null; file_url?: string | null }>
  ): Promise<void> {
    const fileNames = this.extractStoredMaterialFileNames(rows);
    if (fileNames.length === 0) return;
    await Promise.allSettled(
      fileNames.map((fileName) => storageService.deleteFile('materials', fileName))
    );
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

    if (typeof this.repository.countAssignmentsOrQuestionsByTopicId === 'function') {
      const refCount = await this.repository.countAssignmentsOrQuestionsByTopicId(id);
      if (refCount > 0) {
        throw new ConflictError(
          'Cannot delete a topic that is linked to existing assignments or MCQ questions.',
          'TOPIC_IN_USE'
        );
      }
    }

    const storedFiles =
      typeof this.repository.findMaterialFilesByTopicId === 'function'
        ? await this.repository.findMaterialFilesByTopicId(id)
        : [];
    await this.repository.deleteTopic(id);
    await this.cleanupStoredMaterialFiles(storedFiles);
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

    const storedFiles =
      typeof this.repository.findMaterialFilesBySubtopicId === 'function'
        ? await this.repository.findMaterialFilesBySubtopicId(id)
        : [];
    await this.repository.deleteSubtopic(id);
    await this.cleanupStoredMaterialFiles(storedFiles);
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
        'You are not authorized to modify this learning material.',
        meta.academic_group_id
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
        'You are not authorized to delete this learning material.',
        meta.academic_group_id
      );
    }

    const storedFiles =
      typeof this.repository.findMaterialFilesByMaterialId === 'function'
        ? await this.repository.findMaterialFilesByMaterialId(id)
        : [];
    await this.repository.deleteMaterial(id);
    await this.cleanupStoredMaterialFiles(storedFiles);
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
        'You are not authorized to delete this file.',
        meta.academic_group_id
      );
    }

    const storedFile =
      typeof this.repository.findMaterialFileById === 'function'
        ? await this.repository.findMaterialFileById(fileId)
        : null;
    await this.repository.deleteMaterialFile(fileId);
    if (storedFile) {
      await this.cleanupStoredMaterialFiles([storedFile]);
    }
    return { message: 'File deleted successfully.' };
  }
}

export const teacherMaterialsService = new TeacherMaterialsService(
  teacherMaterialsRepository
);
