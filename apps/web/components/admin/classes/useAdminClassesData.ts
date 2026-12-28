'use client';

import { useState, useEffect, useCallback } from 'react';
import type {
  ClassCohort,
  EnrolledStudent,
  ClassSubjectItem,
  CreateClassPayload,
  EnrolStudentPayload,
} from './types';
import { type TeacherOption, resolveCambridgeStage } from './teacher-suitability';
import { fetchAPI, getCachedApiResponse, setCachedApiResponse } from '@/lib/api';

const LOCAL_STORAGE_KEY = 'lms_classes_cohorts_v1';

export interface CambridgeSubjectOption {
  id: string;
  name: string;
  code: string;
  keyStage?: string;
  examBoard?: string;
  pathway?: string;
}

interface ApiStudentUser {
  id: string;
  userCode: string;
  firstName: string;
  lastName: string;
  email: string;
  allocationSecondary?: string | null;
  rfidUid?: string | null;
  status: string;
}

interface ApiSubjectRow {
  id: string;
  name: string;
  code: string;
  key_stage?: string;
  exam_board?: string;
  pathway?: string;
}

interface ApiTeacherUser {
  id: string;
  firstName: string;
  lastName: string;
  email: string;
  specializationSubjectId?: string | null;
  specializationName?: string | null;
  specializationCode?: string | null;
}

interface AddedClassSubjectResponse {
  id: string;
  name: string;
}

export function useAdminClassesData() {
  const [cohorts, setCohorts] = useState<ClassCohort[]>([]);
  const [selectedCohortId, setSelectedCohortId] = useState<string>('');
  const [systemStudents, setSystemStudents] = useState<EnrolledStudent[]>([]);
  const [allCambridgeSubjects, setAllCambridgeSubjects] = useState<CambridgeSubjectOption[]>([]);
  const [allTeachers, setAllTeachers] = useState<TeacherOption[]>([]);
  const [feedback, setFeedback] = useState<{ type: 'success' | 'error'; message: string } | null>(
    null
  );

  const showFeedback = useCallback((message: string, type: 'success' | 'error' = 'success') => {
    setFeedback({ type, message });
    setTimeout(() => setFeedback(null), 5000);
  }, []);

  const updateCohortsState = useCallback((newCohorts: ClassCohort[]) => {
    setCohorts(newCohorts);
    if (typeof window !== 'undefined') {
      try {
        localStorage.setItem(LOCAL_STORAGE_KEY, JSON.stringify(newCohorts));
      } catch (err) {
        console.warn('localStorage save error:', err);
      }
    }
    setCachedApiResponse('/admin/classes', { success: true, data: { cohorts: newCohorts } });
  }, []);

  const refreshCohortsFromDb = useCallback(async () => {
    try {
      const res = await fetchAPI<{ cohorts: ClassCohort[] }>('/admin/classes');
      if (res.success && Array.isArray(res.data?.cohorts)) {
        const sanitized = res.data.cohorts.map((coh: ClassCohort) => ({
          ...coh,
          cambridgeStage: resolveCambridgeStage(
            coh.cambridgeStage,
            coh.name,
            coh.classCode,
            coh.yearGroup
          ),
        }));
        if (sanitized.length > 0) {
          updateCohortsState(sanitized);
          setSelectedCohortId((prev) => {
            const exists = res.data?.cohorts.some((c) => c.id === prev);
            return exists ? prev : res.data?.cohorts[0]?.id || '';
          });
        } else {
          updateCohortsState([]);
          setSelectedCohortId('');
        }
      }
    } catch (err) {
      console.warn('Could not sync with /admin/classes API:', err);
    }
  }, [updateCohortsState]);

  useEffect(() => {
    const apiCached = getCachedApiResponse<{ cohorts: ClassCohort[] }>('/admin/classes');
    const cachedCohorts = apiCached?.data?.cohorts;
    if (Array.isArray(cachedCohorts) && cachedCohorts.length > 0) {
      setCohorts(cachedCohorts);
      setSelectedCohortId((prev) => prev || cachedCohorts[0]?.id || '');
    } else if (typeof window !== 'undefined') {
      try {
        const cached = localStorage.getItem(LOCAL_STORAGE_KEY);
        if (cached) {
          const parsed = JSON.parse(cached);
          if (Array.isArray(parsed) && parsed.length > 0) {
            setCohorts(parsed);
            setSelectedCohortId((prev) => prev || parsed[0]?.id || '');
          }
        }
      } catch (err) {
        console.warn('Failed to parse cached cohorts:', err);
      }
    }

    async function loadRegisteredStudents() {
      try {
        const res = await fetchAPI<{ users: ApiStudentUser[] }>('/admin/users?role=STUDENT');
        if (res.success && Array.isArray(res.data?.users)) {
          const mapped: EnrolledStudent[] = res.data.users.map((u) => ({
            id: u.id,
            userCode: u.userCode,
            firstName: u.firstName,
            lastName: u.lastName,
            email: u.email,
            rfidUid:
              u.allocationSecondary?.replace('RFID UID: ', '') ||
              u.rfidUid ||
              `8849-${Math.floor(2000 + Math.random() * 900)}-${String.fromCharCode(65 + Math.floor(Math.random() * 26))}`,
            status: u.status === 'ACTIVE' ? 'enrolled' : 'inactive',
            initials: `${u.firstName?.[0] || ''}${u.lastName?.[0] || ''}`.toUpperCase(),
            avatarBg: 'purple',
          }));
          setSystemStudents(mapped);
        }
      } catch (err) {
        console.warn('Could not load registered students from API:', err);
      }
    }

    async function loadAcademicMeta() {
      try {
        const [subRes, teachRes] = await Promise.all([
          fetchAPI<{ subjects: ApiSubjectRow[] }>('/admin/subjects'),
          fetchAPI<{ users: ApiTeacherUser[] }>('/admin/users?role=TEACHER'),
        ]);
        if (subRes.success && Array.isArray(subRes.data?.subjects)) {
          setAllCambridgeSubjects(
            subRes.data.subjects.map((s) => ({
              id: s.id,
              name: s.name,
              code: s.code,
              keyStage: s.key_stage,
              examBoard: s.exam_board,
              pathway: s.pathway,
            }))
          );
        }
        if (teachRes.success && Array.isArray(teachRes.data?.users)) {
          setAllTeachers(
            teachRes.data.users.map((u) => ({
              id: u.id,
              name: `${u.firstName} ${u.lastName}`.trim(),
              email: u.email,
              specializationSubjectId: u.specializationSubjectId ?? null,
              specializationName: u.specializationName ?? null,
              specializationCode: u.specializationCode ?? null,
            }))
          );
        }
      } catch (err) {
        console.warn('Could not load academic meta:', err);
      }
    }

    refreshCohortsFromDb();
    loadRegisteredStudents();
    loadAcademicMeta();
  }, [refreshCohortsFromDb]);

  const selectedCohort = cohorts.find((c) => c.id === selectedCohortId) ?? cohorts[0] ?? null;

  const handleCreateClass = async (payload: CreateClassPayload) => {
    const res = await fetchAPI<Partial<ClassCohort> & { id: string }>('/admin/classes', {
      method: 'POST',
      body: JSON.stringify(payload),
    });

    if (!res.success || !res.data?.id) {
      const msg = res.error?.message || 'Failed to create class cohort in PostgreSQL.';
      showFeedback(msg, 'error');
      throw new Error(msg);
    }

    const created = res.data;
    const newCohort: ClassCohort = {
      id: created.id,
      classCode: created.classCode || payload.classCode,
      name: created.name || payload.name,
      stream: created.stream || payload.stream,
      levelName:
        created.levelName ||
        payload.levelName ||
        'Cambridge Upper Secondary / IGCSE (Years 10–11)',
      cambridgeStage:
        created.cambridgeStage ||
        payload.cambridgeStage ||
        resolveCambridgeStage(null, payload.name, payload.classCode, payload.yearGroup),
      yearGroup: created.yearGroup || payload.yearGroup || 'Year 10',
      enrolledCount: 0,
      termsSummary: created.termsSummary || 'No Terms Yet',
      badgeText: created.badgeText || `C${cohorts.length + 1}`,
      badgeColor: created.badgeColor || 'purple',
      terms: created.terms || [],
      students: created.students || [],
      subjects: created.subjects || [],
    };

    const nextList = [...cohorts, newCohort];
    updateCohortsState(nextList);
    setSelectedCohortId(created.id);
    showFeedback(`Class cohort "${newCohort.name}" saved to database.`);
  };

  const handleEditClass = async (id: string, payload: CreateClassPayload) => {
    const res = await fetchAPI(`/admin/classes/${id}`, {
      method: 'PUT',
      body: JSON.stringify(payload),
    });
    if (!res.success) {
      showFeedback(res.error?.message || 'Failed to update class cohort in database.', 'error');
      return;
    }

    const nextList = cohorts.map((c) =>
      c.id === id
        ? {
            ...c,
            name: payload.name,
            classCode: payload.classCode,
            stream: payload.stream,
            cambridgeStage: payload.cambridgeStage || c.cambridgeStage,
            yearGroup: payload.yearGroup || c.yearGroup,
            levelName: payload.levelName || c.levelName,
          }
        : c
    );
    updateCohortsState(nextList);
    showFeedback('Class cohort updated in database.');
  };

  const handleDeleteClass = async (deletingCohort: ClassCohort) => {
    const res = await fetchAPI(`/admin/classes/${deletingCohort.id}`, {
      method: 'DELETE',
    });
    if (!res.success) {
      showFeedback(res.error?.message || 'Failed to delete class cohort.', 'error');
      return;
    }

    const nextList = cohorts.filter((c) => c.id !== deletingCohort.id);
    updateCohortsState(nextList);
    setSelectedCohortId(nextList[0]?.id || '');
    showFeedback('Class cohort deleted from database.');
  };

  const handleEnrolStudent = async (payload: EnrolStudentPayload) => {
    if (!selectedCohort) return;
    const res = await fetchAPI<{ id?: string; enrolledSubjectIds?: string[] }>(
      `/admin/classes/${selectedCohort.id}/enrol`,
      {
        method: 'POST',
        body: JSON.stringify(payload),
      }
    );
    if (!res.success) {
      showFeedback(res.error?.message || 'Failed to enrol student in database.', 'error');
      return;
    }

    await refreshCohortsFromDb();
    showFeedback(`Enrolled ${payload.firstName} ${payload.lastName} in ${selectedCohort.name}.`);
  };

  const handleUpdateStudent = async (updatedStudent: EnrolledStudent) => {
    if (!selectedCohort) return;
    const res = await fetchAPI(`/admin/users/${updatedStudent.id}`, {
      method: 'PUT',
      body: JSON.stringify({
        firstName: updatedStudent.firstName,
        lastName: updatedStudent.lastName,
        email: updatedStudent.email,
        allocationSecondary: updatedStudent.rfidUid
          ? `RFID UID: ${updatedStudent.rfidUid}`
          : undefined,
      }),
    });
    if (!res.success) {
      showFeedback(res.error?.message || 'Failed to update student in database.', 'error');
      return;
    }

    const updatedStudents = selectedCohort.students.map((s) =>
      s.id === updatedStudent.id ? updatedStudent : s
    );
    const nextList = cohorts.map((c) =>
      c.id === selectedCohort.id ? { ...c, students: updatedStudents } : c
    );
    updateCohortsState(nextList);
    showFeedback('Student details updated in database.');
  };

  const handleConfirmUnmap = async (unmappingStudent: EnrolledStudent) => {
    if (!selectedCohort) return;
    const res = await fetchAPI(
      `/admin/classes/${selectedCohort.id}/enrol/${unmappingStudent.id}`,
      { method: 'DELETE' }
    );
    if (!res.success) {
      showFeedback(res.error?.message || 'Failed to remove student from class.', 'error');
      return;
    }

    const updatedStudents = selectedCohort.students.filter((s) => s.id !== unmappingStudent.id);
    const nextList = cohorts.map((c) =>
      c.id === selectedCohort.id
        ? { ...c, students: updatedStudents, enrolledCount: updatedStudents.length }
        : c
    );
    updateCohortsState(nextList);
    showFeedback('Student removed from class cohort.');
  };

  const handleAddSubjectToCohort = async (payload: {
    subjectId: string;
    teacherId?: string;
    studentIds?: string[];
  }) => {
    if (!selectedCohort) return;
    const res = await fetchAPI<AddedClassSubjectResponse>(
      `/admin/classes/${selectedCohort.id}/subjects`,
      {
        method: 'POST',
        body: JSON.stringify(payload),
      }
    );

    if (res.success && res.data) {
      const addedName = res.data.name;
      await refreshCohortsFromDb();
      showFeedback(`Subject "${addedName}" added to ${selectedCohort.name}.`);
    } else {
      const msg = res.error?.message || 'Failed to add subject to class.';
      showFeedback(msg, 'error');
      throw new Error(msg);
    }
  };

  const handleUpdateSubjectStudents = async (subjectId: string, studentIds: string[]) => {
    if (!selectedCohort) return;
    const res = await fetchAPI<unknown>(
      `/admin/classes/${selectedCohort.id}/subjects/${subjectId}/students`,
      {
        method: 'PUT',
        body: JSON.stringify({ studentIds }),
      }
    );
    if (!res.success) {
      const msg = res.error?.message || 'Failed to update class subject students.';
      showFeedback(msg, 'error');
      throw new Error(msg);
    }
    await refreshCohortsFromDb();
    showFeedback(`Updated student subject roster for ${selectedCohort.name}.`);
  };

  const handleSaveSingleStudentSubjects = async (studentId: string, exactSubjectIds: string[]) => {
    if (!selectedCohort) return;
    const res = await fetchAPI<unknown>(`/admin/classes/${selectedCohort.id}/students/subjects`, {
      method: 'PUT',
      body: JSON.stringify({ studentIds: [studentId], exactSubjectIds }),
    });
    if (!res.success) {
      const msg = res.error?.message || 'Failed to update student subjects.';
      showFeedback(msg, 'error');
      throw new Error(msg);
    }
    await refreshCohortsFromDb();
    showFeedback('Student class subject choices updated.');
  };

  const handleSaveBulkStudentsSubjects = async (payload: {
    studentIds: string[];
    addSubjectIds: string[];
    removeSubjectIds: string[];
  }) => {
    if (!selectedCohort) return;
    const res = await fetchAPI<unknown>(`/admin/classes/${selectedCohort.id}/students/subjects`, {
      method: 'PUT',
      body: JSON.stringify(payload),
    });
    if (!res.success) {
      const msg = res.error?.message || 'Failed to update selected students subjects.';
      showFeedback(msg, 'error');
      throw new Error(msg);
    }
    await refreshCohortsFromDb();
    showFeedback(`Updated class subject selections for ${payload.studentIds.length} students.`);
  };

  const handleAssignTeacherToSubject = async (subjectId: string, teacherId: string | null) => {
    if (!selectedCohort) return;
    try {
      const res = await fetchAPI<unknown>(
        `/admin/classes/${selectedCohort.id}/subjects/${subjectId}/teacher`,
        {
          method: 'PUT',
          body: JSON.stringify({ teacherId }),
        }
      );

      if (res.success) {
        const teacherObj = allTeachers.find((t) => t.id === teacherId);
        const updatedCohorts = cohorts.map((c) => {
          if (c.id === selectedCohort.id) {
            const updatedSubjects = (c.subjects || []).map((s) =>
              s.id === subjectId
                ? {
                    ...s,
                    teacherId,
                    teacherName: teacherObj ? teacherObj.name : null,
                    teacherEmail: teacherObj ? teacherObj.email : null,
                  }
                : s
            );
            return { ...c, subjects: updatedSubjects };
          }
          return c;
        });

        updateCohortsState(updatedCohorts);
      }
    } catch (err) {
      console.error('Error updating teacher assignment:', err);
    }
  };

  const handleRemoveSubjectFromCohort = async (subject: ClassSubjectItem) => {
    if (!selectedCohort) return;
    if (
      typeof window !== 'undefined' &&
      !window.confirm(
        `Are you sure you want to remove "${subject.name}" from ${selectedCohort.name}?`
      )
    ) {
      return;
    }
    try {
      const res = await fetchAPI<unknown>(
        `/admin/classes/${selectedCohort.id}/subjects/${subject.id}`,
        { method: 'DELETE' }
      );

      if (res.success) {
        const updatedCohorts = cohorts.map((c) =>
          c.id === selectedCohort.id
            ? { ...c, subjects: (c.subjects || []).filter((s) => s.id !== subject.id) }
            : c
        );
        updateCohortsState(updatedCohorts);
      }
    } catch (err) {
      console.error('Error removing subject:', err);
    }
  };

  return {
    cohorts,
    selectedCohort,
    setSelectedCohortId,
    systemStudents,
    allCambridgeSubjects,
    allTeachers,
    feedback,
    handleCreateClass,
    handleEditClass,
    handleDeleteClass,
    handleEnrolStudent,
    handleUpdateStudent,
    handleConfirmUnmap,
    handleAddSubjectToCohort,
    handleUpdateSubjectStudents,
    handleSaveSingleStudentSubjects,
    handleSaveBulkStudentsSubjects,
    handleAssignTeacherToSubject,
    handleRemoveSubjectFromCohort,
  };
}
