export interface TeacherProfileRow {
  id: string;
  first_name: string;
  last_name: string;
  email: string;
  role?: string;
}

export interface TeacherAssignedRow {
  subject_id: string;
  subject_name: string;
  subject_code: string;
  subject_description?: string | null;
  subject_pathway?: string | null;
  subject_cover_image_url?: string | null;
  group_id: string;
  group_name: string;
}

export interface GroupStudentCountRow {
  academic_group_id: string;
  student_count: number;
}

export interface CurriculumSubjectRow {
  id: string;
  name: string;
  code: string;
  description?: string | null;
  cover_image_url?: string | null;
}

export interface CurriculumGroupRow {
  id: string;
  name: string;
  subject_id?: string;
}

export interface CurriculumTopicRow {
  id: string;
  name: string;
  week_number?: number | null;
  academic_week_id?: string | null;
  week_title?: string | null;
}

export interface CurriculumSubtopicRow {
  id: string;
  topic_id: string;
  name: string;
}

export interface CurriculumMaterialRow {
  id: string;
  subtopic_id: string;
  title: string;
  description?: string | null;
  created_at: string;
}

export interface CurriculumMaterialFileRow {
  id: string;
  material_id: string;
  file_name: string;
  file_url: string;
  file_size_bytes: string | number | null;
  mime_type: string;
}

export interface FormattedMaterialFile {
  id: string;
  fileName: string;
  fileUrl: string;
  fileSizeBytes: number;
  fileSizeFormatted: string;
  mimeType: string;
}

export interface FormattedMaterialItem {
  id: string;
  title: string;
  description: string | null | undefined;
  created_at: string;
  files: FormattedMaterialFile[];
}

export interface FormattedSubtopicItem {
  id: string;
  name: string;
  materials: FormattedMaterialItem[];
  materialsCount: number;
}

interface DashboardSubjectEntry {
  id: string;
  name: string;
  code: string;
  description: string;
  pathway: string;
  coverImageUrl: string | null;
  assignedGroups: Array<{ id: string; name: string; studentCount: number }>;
  totalStudents: number;
}

/**
 * Pure formatting and filtering helpers for Teacher Dashboard and Curriculum Trees.
 */
export function buildTeacherDashboardPayload(
  teacherId: string,
  raw: {
    teacher: TeacherProfileRow | null;
    assignments: TeacherAssignedRow[];
    groupStudentCounts: GroupStudentCountRow[];
    activeAssignmentsCount: number;
  },
  filters: { search?: string; subjectArea?: string; academicGroupId?: string; sort?: string }
) {
  const teacher: TeacherProfileRow = raw.teacher || {
    id: teacherId,
    first_name: 'Teacher',
    last_name: 'User',
    email: 'teacher@lpf.lk',
    role: 'TEACHER',
  };

  const countMap: Record<string, number> = {};
  raw.groupStudentCounts.forEach((r) => {
    countMap[r.academic_group_id] = r.student_count;
  });

  const subjectsMap: Record<string, DashboardSubjectEntry> = {};
  const allGroupsMap: Record<string, { id: string; name: string }> = {};

  raw.assignments.forEach((row) => {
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
        s.assignedGroups.some((g) => g.name.toLowerCase().includes(q))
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
        (g) => g.id === filters.academicGroupId || g.name === filters.academicGroupId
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
      pendingGrading: (raw as { pendingGradingCount?: number }).pendingGradingCount ?? 0,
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

export function resolveCurriculumSelection(
  subjects: CurriculumSubjectRow[],
  groups: CurriculumGroupRow[],
  filters: { subjectCode?: string; classGroup?: string }
) {
  const subjectsList = subjects.map((s) => ({
    id: s.id,
    name: s.name,
    code: s.code,
    description: s.description,
    coverImageUrl: s.cover_image_url || null,
    cover_image_url: s.cover_image_url || null,
  }));

  if (subjectsList.length === 0) {
    return {
      subjectsList,
      activeSubject: null,
      availableGroups: [] as CurriculumGroupRow[],
      activeGroupId: null as string | null,
    };
  }

  let activeSubject = subjectsList[0];
  if (filters.subjectCode) {
    const found = subjectsList.find(
      (s) => s.code === filters.subjectCode || s.id === filters.subjectCode
    );
    if (found) activeSubject = found;
  }

  const subjectSpecificGroups = groups.filter((g) => g.subject_id === activeSubject.id);
  const availableGroups = subjectSpecificGroups.length > 0 ? subjectSpecificGroups : groups;

  let activeGroupId: string | null = null;
  if (filters.classGroup) {
    const match = availableGroups.find(
      (g) => g.id === filters.classGroup || g.name === filters.classGroup
    );
    if (match) activeGroupId = match.id;
  }
  if (!activeGroupId && availableGroups.length > 0) {
    activeGroupId = availableGroups[0].id;
  }

  return { subjectsList, activeSubject, availableGroups, activeGroupId };
}

export function formatCurriculumTreeResponse(params: {
  subjectsList: Array<{
    id: string;
    name: string;
    code: string;
    description?: string | null;
    coverImageUrl: string | null;
    cover_image_url: string | null;
  }>;
  availableGroups: CurriculumGroupRow[];
  allGroups: CurriculumGroupRow[];
  activeSubject: {
    id: string;
    name: string;
    code: string;
    description?: string | null;
    coverImageUrl: string | null;
    cover_image_url: string | null;
  } | null;
  tree: {
    topics: CurriculumTopicRow[];
    subtopics: CurriculumSubtopicRow[];
    materials: CurriculumMaterialRow[];
    files: CurriculumMaterialFileRow[];
  };
  filters: { classGroup?: string; search?: string };
}) {
  const { subjectsList, availableGroups, allGroups, activeSubject, tree, filters } = params;

  const filesByMaterial: Record<string, FormattedMaterialFile[]> = {};
  tree.files.forEach((f) => {
    if (!filesByMaterial[f.material_id]) filesByMaterial[f.material_id] = [];
    const bytes = parseInt(String(f.file_size_bytes || 0), 10) || 0;
    filesByMaterial[f.material_id].push({
      id: f.id,
      fileName: f.file_name,
      fileUrl: f.file_url,
      fileSizeBytes: bytes,
      fileSizeFormatted: `${(bytes / (1024 * 1024)).toFixed(1)} MB`,
      mimeType: f.mime_type,
    });
  });

  const materialsBySubtopic: Record<string, FormattedMaterialItem[]> = {};
  tree.materials.forEach((m) => {
    if (!materialsBySubtopic[m.subtopic_id]) materialsBySubtopic[m.subtopic_id] = [];
    materialsBySubtopic[m.subtopic_id].push({
      id: m.id,
      title: m.title,
      description: m.description,
      created_at: m.created_at,
      files: filesByMaterial[m.id] || [],
    });
  });

  const subtopicsByTopic: Record<string, FormattedSubtopicItem[]> = {};
  tree.subtopics.forEach((st) => {
    if (!subtopicsByTopic[st.topic_id]) subtopicsByTopic[st.topic_id] = [];
    const mats = materialsBySubtopic[st.id] || [];
    subtopicsByTopic[st.topic_id].push({
      id: st.id,
      name: st.name,
      materials: mats,
      materialsCount: mats.length,
    });
  });

  let formattedTopics = tree.topics.map((topic) => {
    const sts = subtopicsByTopic[topic.id] || [];
    const totalFiles = sts.reduce(
      (sum, st) => sum + st.materials.reduce((fSum, m) => fSum + m.files.length, 0),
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
          (st) =>
            st.name.toLowerCase().includes(q) ||
            st.materials.some((m) => m.title.toLowerCase().includes(q))
        )
    );
  }

  const activeGroupName =
    (
      availableGroups.find(
        (g) => g.id === filters.classGroup || g.name === filters.classGroup
      ) || availableGroups[0]
    )?.name || '';

  return {
    subjects: subjectsList,
    academicGroups: availableGroups,
    allTeacherGroups: allGroups,
    selectedSubject: activeSubject,
    selectedGroup: activeGroupName,
    topics: formattedTopics,
  };
}
