'use client';

import React, { useState, useEffect, useCallback } from 'react';
import { useRouter } from 'next/navigation';
import { Plus } from 'lucide-react';
import { AdminSidebar } from '@/components/admin/AdminSidebar';
import { AdminHeader } from '@/components/admin/AdminHeader';
import { getStoredToken, getStoredUser, clearAuthSession } from '@/lib/auth';
import {
  ClassCohort,
  AcademicTermItem,
  EnrolledStudent,
  ClassSubjectItem,
  CreateClassPayload,
  AddTermPayload,
  EnrolStudentPayload,
  INITIAL_CLASS_COHORTS,
  ClassListSidebar,
  ClassDetailHeader,
  ClassTermsSection,
  ClassStudentsSection,
  ClassSubjectsSection,
  CreateClassModal,
  EditClassModal,
  DeleteClassModal,
  AddTermModal,
  EnrolStudentModal,
  EditStudentModal,
  EditTermModal,
  UnmapStudentModal,
  AddClassSubjectModal,
  AssignClassTeacherModal,
} from '@/components/admin/classes';
import { TeacherOption, resolveCambridgeStage } from '@/components/admin/classes/teacher-suitability';
import { fetchAPI, getCachedApiResponse, setCachedApiResponse } from '@/lib/api';

const LOCAL_STORAGE_KEY = 'lms_classes_cohorts_v1';

export default function AdminClassesPage() {
  const router = useRouter();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [cohorts, setCohorts] = useState<ClassCohort[]>([]);
  const [selectedCohortId, setSelectedCohortId] = useState<string>('');
  const [academicTab, setAcademicTab] = useState<'cohorts' | 'categories' | 'subjects' | 'enrollments' | 'calendar'>('cohorts');

  const handleLogout = async () => {
    try {
      await fetchAPI('/auth/logout', { method: 'POST' });
    } catch {
      // Ignore network errors on signout
    }
    clearAuthSession();
    router.replace('/login');
  };

  // Auxiliary data
  const [systemStudents, setSystemStudents] = useState<EnrolledStudent[]>([]);
  const [allCambridgeSubjects, setAllCambridgeSubjects] = useState<any[]>([]);
  const [allTeachers, setAllTeachers] = useState<TeacherOption[]>([]);

  // Class modals state
  const [isCreateClassOpen, setIsCreateClassOpen] = useState(false);
  const [editingCohort, setEditingCohort] = useState<ClassCohort | null>(null);
  const [isEditClassOpen, setIsEditClassOpen] = useState(false);
  const [deletingCohort, setDeletingCohort] = useState<ClassCohort | null>(null);
  const [isDeleteClassOpen, setIsDeleteClassOpen] = useState(false);

  // Term and Student modals state
  const [isAddTermOpen, setIsAddTermOpen] = useState(false);
  const [isEnrolStudentOpen, setIsEnrolStudentOpen] = useState(false);
  const [editingStudent, setEditingStudent] = useState<EnrolledStudent | null>(null);
  const [isEditStudentOpen, setIsEditStudentOpen] = useState(false);
  const [unmappingStudent, setUnmappingStudent] = useState<EnrolledStudent | null>(null);
  const [feedback, setFeedback] = useState<{ type: 'success' | 'error'; message: string } | null>(null);
  const showFeedback = (message: string, type: 'success' | 'error' = 'success') => {
    setFeedback({ type, message });
    setTimeout(() => setFeedback(null), 5000);
  };
  const [isUnmapStudentOpen, setIsUnmapStudentOpen] = useState(false);
  const [editingTerm, setEditingTerm] = useState<AcademicTermItem | null>(null);
  const [isEditTermOpen, setIsEditTermOpen] = useState(false);

  // Subject and Teacher assignment modal state
  const [isAddSubjectOpen, setIsAddSubjectOpen] = useState(false);
  const [selectedSubjectForTeacher, setSelectedSubjectForTeacher] = useState<ClassSubjectItem | null>(null);
  const [isAssignTeacherOpen, setIsAssignTeacherOpen] = useState(false);

  // Helper to persist cohorts to both React state and localStorage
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

  // Hydrate on mount: from localStorage first, then sync with PostgreSQL API
  useEffect(() => {
    if (typeof window !== 'undefined') {
      const token = getStoredToken();
      const parsed = getStoredUser();
      const isPreview = window.location.search.includes('preview=true');
      if (!isPreview && (!token || parsed?.role !== 'ADMIN')) {
        clearAuthSession();
        router.replace('/login');
        return;
      }
    }

    // 1. Immediately hydrate from persistent SWR cache and localStorage
    const apiCached = getCachedApiResponse<any>('/admin/classes');
    if (Array.isArray(apiCached?.data?.cohorts) && apiCached.data.cohorts.length > 0) {
      setCohorts(apiCached.data.cohorts);
      setSelectedCohortId((prev) => prev || apiCached.data.cohorts[0]?.id || '');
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

    // 2. Fetch fresh classes from PostgreSQL database API
    async function loadFromDB() {
      try {
        const res = await fetchAPI<{ cohorts: ClassCohort[] }>('/admin/classes');
        if (res.success && Array.isArray(res.data?.cohorts)) {
          const sanitized = res.data.cohorts.map((coh: any) => ({
            ...coh,
            cambridgeStage: resolveCambridgeStage(coh.cambridgeStage, coh.name, coh.classCode, coh.yearGroup),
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
    }

    // 3. Load registered students for Enrol student modal
    async function loadRegisteredStudents() {
      try {
        const res = await fetchAPI<{ users: any[] }>('/admin/users?role=STUDENT');
        if (res.success && Array.isArray(res.data?.users)) {
          const mapped: EnrolledStudent[] = res.data.users.map((u: any) => ({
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

    // 4. Load Cambridge subjects and Active teachers
    async function loadAcademicMeta() {
      try {
        const [subRes, teachRes] = await Promise.all([
          fetchAPI<any>('/admin/subjects'),
          fetchAPI<any>('/admin/users?role=TEACHER'),
        ]);
        if (subRes.success && Array.isArray(subRes.data?.subjects)) {
          setAllCambridgeSubjects(
            subRes.data.subjects.map((s: any) => ({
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
            teachRes.data.users.map((u: any) => ({
              id: u.id,
              name: `${u.firstName} ${u.lastName}`.trim(),
              email: u.email,
            }))
          );
        }
      } catch (err) {
        console.warn('Could not load academic meta:', err);
      }
    }

    loadFromDB();
    loadRegisteredStudents();
    loadAcademicMeta();
  }, [updateCohortsState]);

  // Active selected cohort (null when list is empty or nothing selected)
  const selectedCohort = cohorts.find((c) => c.id === selectedCohortId) ?? cohorts[0] ?? null;

  // Handler: Create New Cambridge Class Cohort
  const handleCreateClass = async (payload: CreateClassPayload) => {
    const res = await fetchAPI<any>('/admin/classes', {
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
      levelName: created.levelName || payload.levelName || 'Cambridge Upper Secondary / IGCSE (Years 10–11)',
      cambridgeStage: created.cambridgeStage || payload.cambridgeStage || resolveCambridgeStage(null, payload.name, payload.classCode, payload.yearGroup),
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

  // Handler: Edit Class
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
    setEditingCohort(null);
    showFeedback('Class cohort updated in database.');
  };

  // Handler: Delete Class
  const handleDeleteClass = async () => {
    if (!deletingCohort) return;
    const res = await fetchAPI(`/admin/classes/${deletingCohort.id}`, {
      method: 'DELETE',
    });
    if (!res.success) {
      showFeedback(res.error?.message || 'Failed to delete class cohort.', 'error');
      setDeletingCohort(null);
      return;
    }

    const nextList = cohorts.filter((c) => c.id !== deletingCohort.id);
    updateCohortsState(nextList);
    setSelectedCohortId(nextList[0]?.id || '');
    setDeletingCohort(null);
    showFeedback('Class cohort deleted from database.');
  };

  // Handler: Add Academic Term
  const handleAddTerm = async (payload: AddTermPayload) => {
    if (!selectedCohort) return;
    const termNum = selectedCohort.terms.length + 1;
    const tempTermId = `trm-${Date.now()}`;
    const newTerm: AcademicTermItem = {
      id: tempTermId,
      termNumber: termNum,
      termName: payload.termName,
      cycleCode: payload.cycleCode,
      dateRange: `${payload.startDate} - ${payload.endDate}`,
      dateNote: payload.dateNote || 'Academic Session Period',
      status: payload.status,
      isCurrentSession: payload.isCurrentSession,
    };

    const updatedTerms = [
      ...selectedCohort.terms.map((term) =>
        payload.isCurrentSession ? { ...term, isCurrentSession: false } : term
      ),
      newTerm,
    ];
    const termsSummary = `Term ${updatedTerms.map((_, i) => i + 1).join(', ')}`;
    const nextList = cohorts.map((c) =>
      c.id === selectedCohort.id ? { ...c, terms: updatedTerms, termsSummary } : c
    );
    updateCohortsState(nextList);

    try {
      const res = await fetchAPI<any>(`/admin/classes/${selectedCohort.id}/terms`, {
        method: 'POST',
        body: JSON.stringify(payload),
      });
      if (res.success && res.data?.id) {
        const syncedList = nextList.map((c) => {
          if (c.id === selectedCohort.id) {
            return { ...c, terms: c.terms.map((t) => (t.id === tempTermId ? { ...t, id: res.data.id } : t)) };
          }
          return c;
        });
        updateCohortsState(syncedList);
        window.dispatchEvent(new Event('lpf:academic-term-updated'));
      } else {
        updateCohortsState(cohorts);
        console.error('Failed to save academic term:', res.error?.message);
      }
    } catch (err) {
      updateCohortsState(cohorts);
      console.error('Failed to save academic term to DB API:', err);
    }
  };

  // Handler: Update Term
  const handleUpdateTerm = async (updatedTerm: AcademicTermItem) => {
    if (!selectedCohort) return;
    const res = await fetchAPI<any>(`/admin/classes/${selectedCohort.id}/terms/${updatedTerm.id}`, {
      method: 'PATCH',
      body: JSON.stringify({
        termName: updatedTerm.termName,
        cycleCode: updatedTerm.cycleCode,
        dateNote: updatedTerm.dateNote,
        status: updatedTerm.status,
        isCurrentSession: updatedTerm.status === 'in-progress' && updatedTerm.isCurrentSession,
      }),
    });
    if (!res.success) {
      console.error('Failed to update academic term:', res.error?.message);
      return;
    }

    const persistedTerm = {
      ...updatedTerm,
      isCurrentSession: updatedTerm.status === 'in-progress' && updatedTerm.isCurrentSession,
    };
    const updatedTerms = selectedCohort.terms.map((term) => {
      if (term.id === persistedTerm.id) return persistedTerm;
      return persistedTerm.isCurrentSession ? { ...term, isCurrentSession: false } : term;
    });
    const nextList = cohorts.map((c) =>
      c.id === selectedCohort.id ? { ...c, terms: updatedTerms } : c
    );
    updateCohortsState(nextList);
    window.dispatchEvent(new Event('lpf:academic-term-updated'));
  };

  // Handler: Close Term
  const handleCloseTerm = async (termId: string) => {
    if (!selectedCohort) return;
    const term = selectedCohort.terms.find((item) => item.id === termId);
    if (!term) return;
    const res = await fetchAPI<any>(`/admin/classes/${selectedCohort.id}/terms/${termId}`, {
      method: 'PATCH',
      body: JSON.stringify({ status: 'completed', isCurrentSession: false }),
    });
    if (!res.success) {
      console.error('Failed to close academic term:', res.error?.message);
      return;
    }

    const updatedTerms = selectedCohort.terms.map((t) =>
      t.id === termId ? { ...t, status: 'completed' as const, isCurrentSession: false } : t
    );
    const nextList = cohorts.map((c) =>
      c.id === selectedCohort.id ? { ...c, terms: updatedTerms } : c
    );
    updateCohortsState(nextList);
    window.dispatchEvent(new Event('lpf:academic-term-updated'));
  };

  // Handler: Enrol Student
  const handleEnrolStudent = async (payload: EnrolStudentPayload) => {
    if (!selectedCohort) return;
    const res = await fetchAPI<any>(`/admin/classes/${selectedCohort.id}/enrol`, {
      method: 'POST',
      body: JSON.stringify(payload),
    });
    if (!res.success) {
      showFeedback(res.error?.message || 'Failed to enrol student in database.', 'error');
      return;
    }

    const colors: EnrolledStudent['avatarBg'][] = ['purple', 'indigo', 'pink', 'blue'];
    const newStudent: EnrolledStudent = {
      id: res.data?.id || `stu-${Date.now()}`,
      userCode: payload.userCode,
      firstName: payload.firstName,
      lastName: payload.lastName,
      email: payload.email,
      rfidUid: payload.rfidUid,
      status: 'enrolled',
      initials: `${payload.firstName?.[0] || ''}${payload.lastName?.[0] || ''}`.toUpperCase(),
      avatarBg: colors[selectedCohort.students.length % colors.length] ?? 'purple',
    };

    const updatedStudents = [newStudent, ...selectedCohort.students];
    const nextList = cohorts.map((c) =>
      c.id === selectedCohort.id
        ? { ...c, students: updatedStudents, enrolledCount: updatedStudents.length }
        : c
    );
    updateCohortsState(nextList);
    showFeedback(`Enrolled ${payload.firstName} ${payload.lastName} in ${selectedCohort.name}.`);
  };

  // Handler: Update Student
  const handleUpdateStudent = async (updatedStudent: EnrolledStudent) => {
    if (!selectedCohort) return;
    const res = await fetchAPI(`/admin/users/${updatedStudent.id}`, {
      method: 'PUT',
      body: JSON.stringify({
        firstName: updatedStudent.firstName,
        lastName: updatedStudent.lastName,
        email: updatedStudent.email,
        allocationSecondary: updatedStudent.rfidUid ? `RFID UID: ${updatedStudent.rfidUid}` : undefined,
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

  // Handler: Unmap Student
  const handleConfirmUnmap = async () => {
    if (!selectedCohort || !unmappingStudent) return;
    const res = await fetchAPI(`/admin/classes/${selectedCohort.id}/enrol/${unmappingStudent.id}`, {
      method: 'DELETE',
    });
    if (!res.success) {
      showFeedback(res.error?.message || 'Failed to remove student from class.', 'error');
      setUnmappingStudent(null);
      return;
    }

    const updatedStudents = selectedCohort.students.filter((s) => s.id !== unmappingStudent.id);
    const nextList = cohorts.map((c) =>
      c.id === selectedCohort.id
        ? { ...c, students: updatedStudents, enrolledCount: updatedStudents.length }
        : c
    );
    updateCohortsState(nextList);
    setUnmappingStudent(null);
    showFeedback('Student removed from class cohort.');
  };

  // ==========================================================================
  // Class Subjects & Teacher Allocation Handlers
  // ==========================================================================
  const handleAddSubjectToCohort = async (payload: { subjectId: string; teacherId?: string }) => {
    if (!selectedCohort) return;
    try {
      const res = await fetchAPI<any>(`/admin/classes/${selectedCohort.id}/subjects`, {
        method: 'POST',
        body: JSON.stringify(payload),
      });

      if (res.success && res.data) {
        const newSbj: ClassSubjectItem = {
          id: res.data.id,
          name: res.data.name,
          code: res.data.code,
          keyStage: res.data.key_stage,
          examBoard: res.data.exam_board,
          pathway: res.data.pathway,
          assignmentId: res.data.assignment_id,
          teacherId: res.data.teacher_id,
          teacherName: res.data.teacher_name,
          teacherEmail: res.data.teacher_email,
        };

        const updatedCohorts = cohorts.map((c) => {
          if (c.id === selectedCohort.id) {
            const existing = c.subjects || [];
            return {
              ...c,
              subjects: [...existing.filter((s) => s.id !== newSbj.id), newSbj],
            };
          }
          return c;
        });

        updateCohortsState(updatedCohorts);
        showFeedback(`Subject "${newSbj.name}" added to ${selectedCohort.name}.`);
      } else {
        const msg = res.error?.message || 'Failed to add subject to class.';
        showFeedback(msg, 'error');
        throw new Error(msg);
      }
    } catch (err: any) {
      console.error('Error adding subject to class:', err);
      throw err;
    }
  };

  const handleAssignTeacherToSubject = async (subjectId: string, teacherId: string | null) => {
    if (!selectedCohort) return;
    try {
      const res = await fetchAPI<any>(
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
            const updatedSubjects = (c.subjects || []).map((s) => {
              if (s.id === subjectId) {
                return {
                  ...s,
                  teacherId,
                  teacherName: teacherObj ? teacherObj.name : null,
                  teacherEmail: teacherObj ? teacherObj.email : null,
                };
              }
              return s;
            });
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
      !window.confirm(`Are you sure you want to remove "${subject.name}" from ${selectedCohort.name}?`)
    ) {
      return;
    }
    try {
      const res = await fetchAPI<any>(`/admin/classes/${selectedCohort.id}/subjects/${subject.id}`, {
        method: 'DELETE',
      });

      if (res.success) {
        const updatedCohorts = cohorts.map((c) => {
          if (c.id === selectedCohort.id) {
            return {
              ...c,
              subjects: (c.subjects || []).filter((s) => s.id !== subject.id),
            };
          }
          return c;
        });
        updateCohortsState(updatedCohorts);
      }
    } catch (err) {
      console.error('Error removing subject:', err);
    }
  };

  return (
    <div className="min-h-screen bg-[#F7F6FA] w-full max-w-full overflow-x-clip">
      {/* 1. Global Navigation Sidebar */}
      <AdminSidebar
        mobileOpen={mobileMenuOpen}
        onCloseMobile={() => setMobileMenuOpen(false)}
        activeRoute="/admin/classes"
        onLogout={handleLogout}
      />

      <div className="lg:pl-[240px] flex flex-col min-h-screen w-full max-w-full min-w-0">
        {/* 2. Global Header */}
        <AdminHeader
          user={{
            initials: 'AD',
            fullName: 'A. Dharmasiri',
            roleTitle: 'System Administrator',
            portalRole: 'Admin',
          }}
          onOpenMobileMenu={() => setMobileMenuOpen(true)}
        />

        <main className="flex-1 p-4 sm:p-7 max-w-7xl w-full mx-auto flex flex-col gap-6 min-w-0">
          {feedback && (
            <div
              className={`rounded-xl px-4 py-3 text-sm font-medium border ${
                feedback.type === 'error'
                  ? 'bg-red-50 border-red-200 text-red-700'
                  : 'bg-emerald-50 border-emerald-200 text-emerald-700'
              }`}
            >
              {feedback.message}
            </div>
          )}
          {/* Page Title & Create Class Action */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div>
              <h1 className="text-2xl sm:text-3xl font-extrabold text-[#24212D] tracking-tight">
                Classes, Terms and Enrolments
              </h1>
            </div>

            <button
              type="button"
              onClick={() => setIsCreateClassOpen(true)}
              className="flex items-center justify-center gap-2 px-4 py-2.5 bg-[var(--brand-primary,#7655C9)] hover:bg-[var(--brand-strong,#6543B5)] text-white rounded-xl text-xs font-bold transition-all shadow-sm active:scale-95 w-full sm:w-auto shrink-0"
            >
              <Plus size={16} />
              <span>Create New Class</span>
            </button>
          </div>

          {/* Master-Detail Split Layout */}
          <div className="flex flex-col lg:flex-row gap-6 items-start w-full max-w-full min-w-0">
            {/* Left Column: Class Cohorts List */}
            <ClassListSidebar
              cohorts={cohorts}
              selectedCohortId={selectedCohort?.id || ''}
              onSelectCohort={(id) => setSelectedCohortId(id)}
              onEditCohort={(cohort) => {
                setEditingCohort(cohort);
                setIsEditClassOpen(true);
              }}
              onDeleteCohort={(cohort) => {
                setDeletingCohort(cohort);
                setIsDeleteClassOpen(true);
              }}
            />

            {/* Right Column: Selected Class Cohort Details */}
            {selectedCohort ? (
              <section className="bg-white border border-[#EAE7F0] rounded-2xl p-4 sm:p-6 shadow-2xs flex-1 min-w-0 max-w-full w-full overflow-hidden">
                {/* Cohort Header */}
                <ClassDetailHeader
                  cohort={selectedCohort}
                  onAddTerm={() => setIsAddTermOpen(true)}
                  onEnrolStudent={() => setIsEnrolStudentOpen(true)}
                />

                {/* Section 1: Academic Terms */}
                <ClassTermsSection
                  terms={selectedCohort.terms}
                  onEditTerm={(term) => {
                    setEditingTerm(term);
                    setIsEditTermOpen(true);
                  }}
                  onViewTerm={(term) => {
                    setEditingTerm(term);
                    setIsEditTermOpen(true);
                  }}
                  onCloseTerm={(termId) => handleCloseTerm(termId)}
                />

                {/* Section 2: Class Subjects & Assigned Teachers */}
                <ClassSubjectsSection
                  subjects={selectedCohort.subjects || []}
                  classTitle={selectedCohort.name}
                  onAddSubject={() => setIsAddSubjectOpen(true)}
                  onAssignTeacher={(sbj) => {
                    setSelectedSubjectForTeacher(sbj);
                    setIsAssignTeacherOpen(true);
                  }}
                  onRemoveSubject={(sbj) => handleRemoveSubjectFromCohort(sbj)}
                />

                {/* Section 3: Enrolled Students */}
                <ClassStudentsSection
                  students={selectedCohort.students}
                  classTitle={selectedCohort.name}
                  totalEnrolledCount={selectedCohort.enrolledCount}
                  onEditStudent={(student) => {
                    setEditingStudent(student);
                    setIsEditStudentOpen(true);
                  }}
                  onUnmapStudent={(student) => {
                    setUnmappingStudent(student);
                    setIsUnmapStudentOpen(true);
                  }}
                />
              </section>
            ) : (
              <div className="bg-white border border-[#EAE7F0] rounded-2xl flex-1 flex flex-col items-center justify-center p-12 text-center shadow-2xs min-h-[420px]">
                {/* Empty State Illustration */}
                <div className="w-16 h-16 rounded-2xl bg-[var(--brand-soft,#F0EBFA)] flex items-center justify-center mb-4">
                  <svg width="32" height="32" viewBox="0 0 24 24" fill="none" stroke="#7655C9" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
                    <path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"/>
                    <circle cx="9" cy="7" r="4"/>
                    <path d="M23 21v-2a4 4 0 0 0-3-3.87"/>
                    <path d="M16 3.13a4 4 0 0 1 0 7.75"/>
                  </svg>
                </div>
                {cohorts.length === 0 ? (
                  <>
                    <h3 className="text-base font-bold text-[#24212D]">No Classes Created Yet</h3>
                    <p className="text-xs text-[#777386] mt-1.5 max-w-xs">
                      Click <strong className="text-[var(--brand-primary,#7655C9)]">+ Create New Class</strong> to create your first Cambridge class cohort, then configure terms, subjects and students.
                    </p>
                    <button
                      type="button"
                      onClick={() => setIsCreateClassOpen(true)}
                      className="mt-5 flex items-center gap-2 px-5 py-2.5 bg-[var(--brand-primary,#7655C9)] text-white hover:bg-[var(--brand-strong,#6543B5)] rounded-xl text-sm font-bold transition-all shadow-xs"
                    >
                      <Plus size={16} />
                      <span>Create First Cambridge Class</span>
                    </button>
                  </>
                ) : (
                  <>
                    <h3 className="text-base font-bold text-[#24212D]">No Class Selected</h3>
                    <p className="text-xs text-[#777386] mt-1.5">
                      Select a class cohort to view terms, subjects, and students.
                    </p>
                  </>
                )}
              </div>
            )}
          </div>
        </main>
      </div>

      {/* Interactive Modals */}
      <CreateClassModal
        isOpen={isCreateClassOpen}
        onClose={() => setIsCreateClassOpen(false)}
        onSubmit={handleCreateClass}
      />

      <EditClassModal
        isOpen={isEditClassOpen}
        cohort={editingCohort}
        onClose={() => {
          setIsEditClassOpen(false);
          setEditingCohort(null);
        }}
        onSubmit={handleEditClass}
      />

      <DeleteClassModal
        isOpen={isDeleteClassOpen}
        cohort={deletingCohort}
        onClose={() => {
          setIsDeleteClassOpen(false);
          setDeletingCohort(null);
        }}
        onConfirm={handleDeleteClass}
      />

      {selectedCohort && (
        <>
          <AddTermModal
            isOpen={isAddTermOpen}
            classCohortName={selectedCohort.name}
            onClose={() => setIsAddTermOpen(false)}
            onSubmit={handleAddTerm}
          />

          <EnrolStudentModal
            isOpen={isEnrolStudentOpen}
            classCohortName={selectedCohort.name}
            availableStudents={systemStudents}
            alreadyEnrolledCodes={selectedCohort.students.map((s) => s.userCode)}
            onClose={() => setIsEnrolStudentOpen(false)}
            onSubmit={handleEnrolStudent}
          />

          <EditStudentModal
            isOpen={isEditStudentOpen}
            student={editingStudent}
            onClose={() => {
              setIsEditStudentOpen(false);
              setEditingStudent(null);
            }}
            onSubmit={handleUpdateStudent}
          />

          <UnmapStudentModal
            isOpen={isUnmapStudentOpen}
            student={unmappingStudent}
            classCohortName={selectedCohort.name}
            onClose={() => {
              setIsUnmapStudentOpen(false);
              setUnmappingStudent(null);
            }}
            onConfirm={handleConfirmUnmap}
          />

          <EditTermModal
            isOpen={isEditTermOpen}
            term={editingTerm}
            onClose={() => {
              setIsEditTermOpen(false);
              setEditingTerm(null);
            }}
            onSubmit={handleUpdateTerm}
          />

          <AddClassSubjectModal
            isOpen={isAddSubjectOpen}
            classCohortName={selectedCohort.name}
            cohortStage={selectedCohort.cambridgeStage}
            cohortClassCode={selectedCohort.classCode}
            cohortYearGroup={selectedCohort.yearGroup}
            allSubjects={allCambridgeSubjects}
            alreadyAssignedIds={(selectedCohort.subjects || []).map((s) => s.id)}
            teachers={allTeachers}
            onClose={() => setIsAddSubjectOpen(false)}
            onSubmit={handleAddSubjectToCohort}
          />

          <AssignClassTeacherModal
            isOpen={isAssignTeacherOpen}
            subject={selectedSubjectForTeacher}
            classCohortName={selectedCohort.name}
            teachers={allTeachers}
            onClose={() => {
              setIsAssignTeacherOpen(false);
              setSelectedSubjectForTeacher(null);
            }}
            onAssign={handleAssignTeacherToSubject}
          />
        </>
      )}
    </div>
  );
}
