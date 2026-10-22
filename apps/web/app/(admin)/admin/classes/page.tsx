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
  CreateClassPayload,
  AddTermPayload,
  EnrolStudentPayload,
  INITIAL_CLASS_COHORTS,
  ClassListSidebar,
  ClassDetailHeader,
  ClassTermsSection,
  ClassStudentsSection,
  CreateClassModal,
  EditClassModal,
  DeleteClassModal,
  AddTermModal,
  EnrolStudentModal,
  EditStudentModal,
  EditTermModal,
  UnmapStudentModal,
} from '@/components/admin/classes';
import { fetchAPI } from '@/lib/api';

const LOCAL_STORAGE_KEY = 'lms_classes_cohorts_v1';

export default function AdminClassesPage() {
  const router = useRouter();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [cohorts, setCohorts] = useState<ClassCohort[]>(INITIAL_CLASS_COHORTS);
  const [selectedCohortId, setSelectedCohortId] = useState<string>('');

  const handleLogout = async () => {
    try {
      await fetchAPI('/auth/logout', { method: 'POST' });
    } catch {
      // Ignore network errors on signout
    }
    clearAuthSession();
    router.replace('/login');
  };

  // System students fetched from Users module (role = STUDENT)
  const [systemStudents, setSystemStudents] = useState<EnrolledStudent[]>([]);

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
  const [isUnmapStudentOpen, setIsUnmapStudentOpen] = useState(false);

  const [editingTerm, setEditingTerm] = useState<AcademicTermItem | null>(null);
  const [isEditTermOpen, setIsEditTermOpen] = useState(false);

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
  }, []);

  // Hydrate on mount: from localStorage first, then sync with PostgreSQL API
  useEffect(() => {
    if (typeof window !== 'undefined') {
      const token = getStoredToken();
      const parsed = getStoredUser();
      if (!token || parsed?.role !== 'ADMIN') {
        clearAuthSession();
        router.replace('/login');
        return;
      }
    }

    // 1. Immediately hydrate from localStorage to prevent data loss on refresh
    if (typeof window !== 'undefined') {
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
          if (res.data.cohorts.length > 0) {
            updateCohortsState(res.data.cohorts);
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

    loadFromDB();
    loadRegisteredStudents();
  }, [updateCohortsState]);

  // Active selected cohort (null when list is empty or nothing selected)
  const selectedCohort = cohorts.find((c) => c.id === selectedCohortId) ?? cohorts[0] ?? null;

  // Handler: Create New Class Cohort (DB + LocalStorage)
  const handleCreateClass = async (payload: CreateClassPayload) => {
    const nextIndex = cohorts.length + 1;
    const badgeColors: ClassCohort['badgeColor'][] = ['purple', 'amber', 'indigo', 'green', 'blue'];
    const badgeText = `C${nextIndex}`;
    const badgeColor = badgeColors[(nextIndex - 1) % badgeColors.length] ?? 'purple';

    const tempId = `cls-${Date.now()}`;
    const newCohort: ClassCohort = {
      id: tempId,
      classCode: payload.classCode,
      name: payload.name,
      stream: payload.stream,
      levelName: payload.levelName || 'Senior Secondary',
      enrolledCount: 0,
      termsSummary: 'No Terms Yet',
      badgeText,
      badgeColor,
      terms: [],
      students: [],
    };

    const nextList = [...cohorts, newCohort];
    updateCohortsState(nextList);
    setSelectedCohortId(tempId);

    // Sync to PostgreSQL DB API in background
    try {
      const res = await fetchAPI<{ id: string; badgeText: string; badgeColor: any }>('/admin/classes', {
        method: 'POST',
        body: JSON.stringify(payload),
      });
      if (res.success && res.data?.id) {
        // Update temporary ID with real DB ID
        const realId = res.data.id;
        const finalized = nextList.map((c) =>
          c.id === tempId ? { ...c, id: realId, badgeText: res.data?.badgeText || c.badgeText } : c
        );
        updateCohortsState(finalized);
        setSelectedCohortId(realId);
      }
    } catch (err) {
      console.warn('Background sync for create class failed:', err);
    }
  };

  // Handler: Edit Class Cohort (DB + LocalStorage)
  const handleEditClass = async (id: string, payload: CreateClassPayload) => {
    const nextList = cohorts.map((c) => {
      if (c.id === id) {
        return {
          ...c,
          name: payload.name,
          classCode: payload.classCode,
          stream: payload.stream,
          levelName: payload.levelName || c.levelName,
        };
      }
      return c;
    });

    updateCohortsState(nextList);
    setEditingCohort(null);

    // Sync to PostgreSQL API
    try {
      await fetchAPI(`/admin/classes/${id}`, {
        method: 'PUT',
        body: JSON.stringify(payload),
      });
    } catch (err) {
      console.warn('Background sync for edit class failed:', err);
    }
  };

  // Handler: Delete Class Cohort (DB + LocalStorage)
  const handleDeleteClass = async (id: string) => {
    const nextList = cohorts.filter((c) => c.id !== id);
    if (selectedCohortId === id) {
      setSelectedCohortId(nextList[0]?.id || '');
    }
    updateCohortsState(nextList);
    setDeletingCohort(null);

    // Sync to PostgreSQL API
    try {
      await fetchAPI(`/admin/classes/${id}`, {
        method: 'DELETE',
      });
    } catch (err) {
      console.warn('Background sync for delete class failed:', err);
    }
  };

  // Handler: Add Term to Current Class (DB + LocalStorage)
  const handleAddTerm = async (payload: AddTermPayload) => {
    if (!selectedCohort) return;

    const nextTermNum = selectedCohort.terms.length + 1;
    const termId = `term-${Date.now()}`;
    const newTerm: AcademicTermItem = {
      id: termId,
      termNumber: nextTermNum,
      termName: payload.termName,
      cycleCode: payload.cycleCode,
      dateRange: `${payload.startDate} - ${payload.endDate}`,
      dateNote: payload.dateNote || 'Term Opening to Vacation',
      status: payload.status,
      isCurrentSession: payload.isCurrentSession,
    };

    const nextList = cohorts.map((c) => {
      if (c.id === selectedCohort.id) {
        const updatedTerms = payload.isCurrentSession
          ? c.terms.map((t) => ({ ...t, isCurrentSession: false }))
          : [...c.terms];
        return {
          ...c,
          terms: [...updatedTerms, newTerm],
          termsSummary: `Term 1, ${nextTermNum}`,
        };
      }
      return c;
    });

    updateCohortsState(nextList);

    // Sync to PostgreSQL API
    try {
      await fetchAPI(`/admin/classes/${selectedCohort.id}/terms`, {
        method: 'POST',
        body: JSON.stringify(payload),
      });
    } catch (err) {
      console.warn('Background sync for add term failed:', err);
    }
  };

  // Handler: Edit Term (LocalStorage)
  const handleUpdateTerm = (updated: AcademicTermItem) => {
    if (!selectedCohort) return;
    const nextList = cohorts.map((c) => {
      if (c.id === selectedCohort.id) {
        return {
          ...c,
          terms: c.terms.map((t) => (t.id === updated.id ? updated : t)),
        };
      }
      return c;
    });
    updateCohortsState(nextList);
  };

  // Handler: Close Term
  const handleCloseTerm = (termId: string) => {
    if (!selectedCohort) return;
    const nextList = cohorts.map((c) => {
      if (c.id === selectedCohort.id) {
        return {
          ...c,
          terms: c.terms.map((t) => {
            if (t.id === termId) {
              return {
                ...t,
                status: 'completed' as const,
                isCurrentSession: false,
                cycleCode: 'Session Closed',
              };
            }
            return t;
          }),
        };
      }
      return c;
    });
    updateCohortsState(nextList);
  };

  // Handler: Enrol Student (DB + LocalStorage)
  const handleEnrolStudent = async (payload: EnrolStudentPayload) => {
    if (!selectedCohort) return;

    const colorOptions: ('purple' | 'indigo' | 'pink' | 'blue')[] = [
      'purple',
      'indigo',
      'pink',
      'blue',
    ];
    const randomColor =
      colorOptions[Math.floor(Math.random() * colorOptions.length)] || 'purple';

    const newStudent: EnrolledStudent = {
      id: `stu-${Date.now()}`,
      userCode: payload.userCode,
      firstName: payload.firstName,
      lastName: payload.lastName,
      email: payload.email,
      rfidUid: payload.rfidUid,
      status: 'enrolled',
      initials: `${payload.firstName[0] || ''}${payload.lastName[0] || ''}`.toUpperCase(),
      avatarBg: randomColor,
    };

    const nextList = cohorts.map((c) => {
      if (c.id === selectedCohort.id) {
        return {
          ...c,
          enrolledCount: c.enrolledCount + 1,
          students: [newStudent, ...c.students],
        };
      }
      return c;
    });

    updateCohortsState(nextList);

    // Sync to PostgreSQL API
    try {
      await fetchAPI(`/admin/classes/${selectedCohort.id}/enrol`, {
        method: 'POST',
        body: JSON.stringify(payload),
      });
    } catch (err) {
      console.warn('Background sync for enrol student failed:', err);
    }
  };

  // Handler: Edit Student
  const handleUpdateStudent = (updated: EnrolledStudent) => {
    if (!selectedCohort) return;
    const nextList = cohorts.map((c) => {
      if (c.id === selectedCohort.id) {
        return {
          ...c,
          students: c.students.map((s) => (s.id === updated.id ? updated : s)),
        };
      }
      return c;
    });
    updateCohortsState(nextList);
  };

  // Handler: Unmap Student (DB + LocalStorage)
  const handleConfirmUnmap = async () => {
    if (!selectedCohort || !unmappingStudent) return;
    const studentToRemove = unmappingStudent;
    const targetCohortId = selectedCohort.id;

    const nextList = cohorts.map((c) => {
      if (c.id === targetCohortId) {
        return {
          ...c,
          enrolledCount: Math.max(0, c.enrolledCount - 1),
          students: c.students.filter((s) => s.id !== studentToRemove.id),
        };
      }
      return c;
    });

    updateCohortsState(nextList);
    setUnmappingStudent(null);

    // Sync to PostgreSQL API
    try {
      await fetchAPI(`/admin/classes/${targetCohortId}/unmap/${studentToRemove.id}`, {
        method: 'DELETE',
      });
    } catch (err) {
      console.warn('Background sync for unmap student failed:', err);
    }
  };

  return (
    <div className="flex min-h-screen bg-[#F7F6FA] text-[#24212D] font-sans antialiased">
      {/* 1. Left Fixed Sidebar */}
      <AdminSidebar
        activeRoute="/admin/classes"
        mobileOpen={mobileMenuOpen}
        onCloseMobile={() => setMobileMenuOpen(false)}
        onLogout={handleLogout}
      />

      {/* 2. Main Layout Area (Offset by 240px for fixed desktop sidebar) */}
      <div className="flex-1 min-w-0 flex flex-col lg:pl-[240px]">
        {/* Top Header */}
        <AdminHeader
          breadcrumbCurrent="Classes, Terms and Enrolments"
          academicPeriodText="2026 - Term 2"
          searchPlaceholder="Search classes, terms, students..."
          onOpenMobileMenu={() => setMobileMenuOpen(true)}
        />

        {/* Page Content Canvas */}
        <main className="p-4 sm:p-6 flex-1 flex flex-col gap-6 w-full max-w-[1540px] mx-auto">
          {/* Top Title & Action Button Row */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div>
              <h1 className="text-2xl font-bold text-[#24212D] tracking-tight">
                Academic Classes, Terms and Enrolments
              </h1>
              <p className="text-xs sm:text-sm text-[#777386] mt-1">
                Select any class cohort on the left to configure its academic terms (Term 1, Term 2) and manage enrolled students.
              </p>
            </div>

            <button
              type="button"
              onClick={() => setIsCreateClassOpen(true)}
              className="flex items-center justify-center gap-2 px-5 py-2.5 bg-[#7655C9] text-white hover:bg-[#6543B5] rounded-xl text-xs sm:text-sm font-bold transition-all duration-150 shadow-xs shrink-0"
            >
              <Plus size={18} className="stroke-[2.2]" />
              <span>Create New Class</span>
            </button>
          </div>

          {/* 2-Column Master-Detail Layout */}
          <div className="flex flex-col lg:flex-row items-start gap-6 w-full">
            {/* Left: Class Cohorts List */}
            <ClassListSidebar
              cohorts={cohorts}
              selectedCohortId={selectedCohortId}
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

            {/* Right: Selected Cohort Detail Pane */}
            {selectedCohort ? (
              <section className="bg-white border border-[#EAE7F0] rounded-2xl p-5 sm:p-6 shadow-2xs flex-1 min-w-0 w-full">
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

                {/* Section 2: Enrolled Students */}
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
                <div className="w-16 h-16 rounded-2xl bg-[#F0EBFA] flex items-center justify-center mb-4">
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
                      Click <strong className="text-[#7655C9]">+ Create New Class</strong> to create your first LMS class cohort, then configure academic terms and enrol students.
                    </p>
                    <button
                      type="button"
                      onClick={() => setIsCreateClassOpen(true)}
                      className="mt-5 flex items-center gap-2 px-5 py-2.5 bg-[#7655C9] text-white hover:bg-[#6543B5] rounded-xl text-sm font-bold transition-all shadow-xs"
                    >
                      <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><line x1="12" y1="5" x2="12" y2="19"/><line x1="5" y1="12" x2="19" y2="12"/></svg>
                      Create First Class
                    </button>
                  </>
                ) : (
                  <>
                    <h3 className="text-base font-bold text-[#24212D]">No Class Selected</h3>
                    <p className="text-xs text-[#777386] mt-1.5">
                      Select a class cohort from the list on the left to view its terms and enrolled students.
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
        </>
      )}
    </div>
  );
}
