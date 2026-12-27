'use client';

import React, { useState } from 'react';
import { Plus } from 'lucide-react';
import {
  ClassCohort,
  EnrolledStudent,
  ClassSubjectItem,
  ClassListSidebar,
  ClassDetailHeader,
  ClassTermsSection,
  ClassStudentsSection,
  ClassSubjectsSection,
  CreateClassModal,
  EditClassModal,
  DeleteClassModal,
  EnrolStudentModal,
  EditStudentModal,
  UnmapStudentModal,
  AddClassSubjectModal,
  AssignClassTeacherModal,
  ClassSubjectStudentsModal,
  ManageStudentSubjectsModal,
  CategoriesTab,
  SubjectsTab,
  CambridgeAssessmentTab,
} from '@/components/admin/classes';
import { useAdminClassesData } from '@/components/admin/classes/useAdminClassesData';
import { EmptyCohortsState } from '@/components/admin/classes/EmptyCohortsState';

export default function AdminClassesPage() {
  const [activeTab, setActiveTab] = useState<'cohorts' | 'categories' | 'subjects' | 'cambridge'>(
    'cohorts'
  );

  const {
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
  } = useAdminClassesData();

  const [isCreateClassOpen, setIsCreateClassOpen] = useState(false);
  const [editingCohort, setEditingCohort] = useState<ClassCohort | null>(null);
  const [isEditClassOpen, setIsEditClassOpen] = useState(false);
  const [deletingCohort, setDeletingCohort] = useState<ClassCohort | null>(null);
  const [isDeleteClassOpen, setIsDeleteClassOpen] = useState(false);

  const [isEnrolStudentOpen, setIsEnrolStudentOpen] = useState(false);
  const [editingStudent, setEditingStudent] = useState<EnrolledStudent | null>(null);
  const [isEditStudentOpen, setIsEditStudentOpen] = useState(false);
  const [unmappingStudent, setUnmappingStudent] = useState<EnrolledStudent | null>(null);
  const [isUnmapStudentOpen, setIsUnmapStudentOpen] = useState(false);

  const [isAddSubjectOpen, setIsAddSubjectOpen] = useState(false);
  const [selectedSubjectForTeacher, setSelectedSubjectForTeacher] =
    useState<ClassSubjectItem | null>(null);
  const [isAssignTeacherOpen, setIsAssignTeacherOpen] = useState(false);
  const [managingStudentsForSubject, setManagingStudentsForSubject] =
    useState<ClassSubjectItem | null>(null);
  const [managingSubjectsStudents, setManagingSubjectsStudents] = useState<EnrolledStudent[]>([]);

  return (
    <>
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

        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h1 className="text-2xl sm:text-3xl font-extrabold text-[#24212D] tracking-tight">
              Classes &amp; Enrolments
            </h1>
          </div>

          {activeTab === 'cohorts' && (
            <button
              type="button"
              onClick={() => setIsCreateClassOpen(true)}
              className="flex items-center justify-center gap-2 px-4 py-2.5 bg-[var(--brand-primary,#7655C9)] hover:bg-[var(--brand-strong,#6543B5)] text-white rounded-xl text-xs font-bold transition-all shadow-sm active:scale-95 w-full sm:w-auto shrink-0"
            >
              <Plus size={16} />
              <span>Create New Class</span>
            </button>
          )}
        </div>

        <div className="flex flex-wrap gap-2 bg-white p-1.5 rounded-2xl border border-[#EAE7F0] shadow-2xs">
          {[
            { id: 'cohorts', label: 'Classes & Students' },
            { id: 'subjects', label: 'Subject Catalog' },
            { id: 'cambridge', label: 'Exams, Grading & Reports' },
            { id: 'categories', label: 'Cambridge Stages (Setup)' },
          ].map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setActiveTab(tab.id as typeof activeTab)}
              className={`px-4 py-2 rounded-xl text-xs font-bold transition-all cursor-pointer ${
                activeTab === tab.id
                  ? 'bg-[var(--brand-primary,#7655C9)] text-white shadow-xs'
                  : 'text-[#6D677E] hover:bg-[#FAF9FD] hover:text-[#24212D]'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        {activeTab === 'categories' ? (
          <CategoriesTab />
        ) : activeTab === 'subjects' ? (
          <SubjectsTab />
        ) : activeTab === 'cambridge' ? (
          <CambridgeAssessmentTab cohorts={cohorts} subjects={allCambridgeSubjects} />
        ) : (
          <div className="flex flex-col lg:flex-row gap-6 items-start w-full max-w-full min-w-0">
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

            {selectedCohort ? (
              <section className="bg-white border border-[#EAE7F0] rounded-2xl p-4 sm:p-6 shadow-2xs flex-1 min-w-0 max-w-full w-full overflow-hidden">
                <ClassDetailHeader
                  cohort={selectedCohort}
                  onEnrolStudent={() => setIsEnrolStudentOpen(true)}
                />

                <ClassTermsSection terms={selectedCohort.terms} />

                <ClassSubjectsSection
                  subjects={selectedCohort.subjects || []}
                  classTitle={selectedCohort.name}
                  totalStudentsCount={selectedCohort.students.length}
                  onAddSubject={() => setIsAddSubjectOpen(true)}
                  onAssignTeacher={(sbj) => {
                    setSelectedSubjectForTeacher(sbj);
                    setIsAssignTeacherOpen(true);
                  }}
                  onManageStudents={(sbj) => setManagingStudentsForSubject(sbj)}
                  onRemoveSubject={(sbj) => handleRemoveSubjectFromCohort(sbj)}
                />

                <ClassStudentsSection
                  students={selectedCohort.students}
                  classTitle={selectedCohort.name}
                  totalEnrolledCount={selectedCohort.enrolledCount}
                  classSubjects={selectedCohort.subjects || []}
                  onManageStudentSubjects={(stList) => setManagingSubjectsStudents(stList)}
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
              <EmptyCohortsState
                hasAnyCohorts={cohorts.length > 0}
                onCreateClass={() => setIsCreateClassOpen(true)}
              />
            )}
          </div>
        )}
      </main>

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
        onSubmit={async (id, payload) => {
          await handleEditClass(id, payload);
          setEditingCohort(null);
        }}
      />

      <DeleteClassModal
        isOpen={isDeleteClassOpen}
        cohort={deletingCohort}
        onClose={() => {
          setIsDeleteClassOpen(false);
          setDeletingCohort(null);
        }}
        onConfirm={async () => {
          if (deletingCohort) {
            await handleDeleteClass(deletingCohort);
          }
          setDeletingCohort(null);
        }}
      />

      {selectedCohort && (
        <>
          <EnrolStudentModal
            isOpen={isEnrolStudentOpen}
            classCohortName={selectedCohort.name}
            availableStudents={systemStudents}
            alreadyEnrolledCodes={selectedCohort.students.map((s) => s.userCode)}
            classSubjects={selectedCohort.subjects || []}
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
            onConfirm={async () => {
              if (unmappingStudent) {
                await handleConfirmUnmap(unmappingStudent);
              }
              setUnmappingStudent(null);
            }}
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
            classStudents={selectedCohort.students}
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

          <ClassSubjectStudentsModal
            isOpen={Boolean(managingStudentsForSubject)}
            subject={managingStudentsForSubject}
            classCohortName={selectedCohort.name}
            students={selectedCohort.students}
            onClose={() => setManagingStudentsForSubject(null)}
            onSave={handleUpdateSubjectStudents}
          />

          <ManageStudentSubjectsModal
            isOpen={managingSubjectsStudents.length > 0}
            targetStudents={managingSubjectsStudents}
            classCohortName={selectedCohort.name}
            classSubjects={selectedCohort.subjects || []}
            onClose={() => setManagingSubjectsStudents([])}
            onSaveSingle={handleSaveSingleStudentSubjects}
            onSaveBulk={handleSaveBulkStudentsSubjects}
          />
        </>
      )}
    </>
  );
}
