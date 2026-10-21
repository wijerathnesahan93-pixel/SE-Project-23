'use client';

import React, { useState, useEffect } from 'react';
import { Plus } from 'lucide-react';
import { AdminSidebar } from '@/components/admin/AdminSidebar';
import { AdminHeader } from '@/components/admin/AdminHeader';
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

export default function AdminClassesPage() {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [cohorts, setCohorts] = useState<ClassCohort[]>(INITIAL_CLASS_COHORTS);
  const [selectedCohortId, setSelectedCohortId] = useState<string>(
    INITIAL_CLASS_COHORTS[0]?.id || ''
  );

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

  // Fetch registered students from user management API on mount
  useEffect(() => {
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
    loadRegisteredStudents();
  }, []);

  // Active selected cohort (null when list is empty or nothing selected)
  const selectedCohort = cohorts.find((c) => c.id === selectedCohortId) ?? null;

  // Handler: Create New Class Cohort
  const handleCreateClass = (payload: CreateClassPayload) => {
    const nextIndex = cohorts.length + 1;
    const badgeColors: ClassCohort['badgeColor'][] = ['purple', 'amber', 'indigo', 'green', 'blue'];
    const badgeText = `C${nextIndex}`;
    const badgeColor = badgeColors[(nextIndex - 1) % badgeColors.length] ?? 'purple';

    const newCohort: ClassCohort = {
      id: `cls-${Date.now()}`,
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

    setCohorts((prev) => [...prev, newCohort]);
    setSelectedCohortId(newCohort.id);
  };

  // Handler: Edit Class Cohort
  const handleEditClass = (id: string, payload: CreateClassPayload) => {
    setCohorts((prev) =>
      prev.map((c) => {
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
      })
    );
    setEditingCohort(null);
  };

  // Handler: Delete Class Cohort
  const handleDeleteClass = (id: string) => {
    setCohorts((prev) => {
      const remaining = prev.filter((c) => c.id !== id);
      if (selectedCohortId === id) {
        setSelectedCohortId(remaining[0]?.id || '');
      }
      return remaining;
    });
    setDeletingCohort(null);
  };

  // Handler: Add Term to Current Class
  const handleAddTerm = (payload: AddTermPayload) => {
    if (!selectedCohort) return;

    const nextTermNum = selectedCohort.terms.length + 1;
    const newTerm: AcademicTermItem = {
      id: `term-${Date.now()}`,
      termNumber: nextTermNum,
      termName: payload.termName,
      cycleCode: payload.cycleCode,
      dateRange: `${payload.startDate} - ${payload.endDate}`,
      dateNote: payload.dateNote || 'Term Opening to Vacation',
      status: payload.status,
      isCurrentSession: payload.isCurrentSession,
    };

    setCohorts((prev) =>
      prev.map((c) => {
        if (c.id === selectedCohort.id) {
          // If this term is current session, reset other terms' current session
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
      })
    );
  };

  // Handler: Edit Term
  const handleUpdateTerm = (updated: AcademicTermItem) => {
    if (!selectedCohort) return;
    setCohorts((prev) =>
      prev.map((c) => {
        if (c.id === selectedCohort.id) {
          return {
            ...c,
            terms: c.terms.map((t) => (t.id === updated.id ? updated : t)),
          };
        }
        return c;
      })
    );
  };

  // Handler: Close Term
  const handleCloseTerm = (termId: string) => {
    if (!selectedCohort) return;
    setCohorts((prev) =>
      prev.map((c) => {
        if (c.id === selectedCohort.id) {
          return {
            ...c,
            terms: c.terms.map((t) => {
              if (t.id === termId) {
                return {
                  ...t,
                  status: 'completed',
                  isCurrentSession: false,
                  cycleCode: 'Session Closed',
                };
              }
              return t;
            }),
          };
        }
        return c;
      })
    );
  };

  // Handler: Enrol Student
  const handleEnrolStudent = (payload: EnrolStudentPayload) => {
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

    setCohorts((prev) =>
      prev.map((c) => {
        if (c.id === selectedCohort.id) {
          return {
            ...c,
            enrolledCount: c.enrolledCount + 1,
            students: [newStudent, ...c.students],
          };
        }
        return c;
      })
    );
  };

  // Handler: Edit Student
  const handleUpdateStudent = (updated: EnrolledStudent) => {
    if (!selectedCohort) return;
    setCohorts((prev) =>
      prev.map((c) => {
        if (c.id === selectedCohort.id) {
          return {
            ...c,
            students: c.students.map((s) => (s.id === updated.id ? updated : s)),
          };
        }
        return c;
      })
    );
  };

  // Handler: Unmap Student
  const handleConfirmUnmap = () => {
    if (!selectedCohort || !unmappingStudent) return;
    setCohorts((prev) =>
      prev.map((c) => {
        if (c.id === selectedCohort.id) {
          return {
            ...c,
            enrolledCount: Math.max(0, c.enrolledCount - 1),
            students: c.students.filter((s) => s.id !== unmappingStudent.id),
          };
        }
        return c;
      })
    );
    setUnmappingStudent(null);
  };

  return (
    <div className="flex min-h-screen bg-[#F7F6FA] text-[#24212D] font-sans antialiased">
      {/* 1. Left Fixed Sidebar */}
      <AdminSidebar
        activeRoute="/admin/classes"
        mobileOpen={mobileMenuOpen}
        onCloseMobile={() => setMobileMenuOpen(false)}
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
