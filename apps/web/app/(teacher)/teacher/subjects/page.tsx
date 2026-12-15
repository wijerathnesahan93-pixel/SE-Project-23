'use client';

import React, { useState, useEffect, useRef, Suspense } from 'react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { Search, Plus, BookOpen, AlertCircle, CheckCircle2, Camera } from 'lucide-react';
import { TeacherHeader, TeacherProfile, TopicItem } from '@/components/teacher';
import { AddTopicModal, AddTopicModalState } from '@/components/teacher/subjects/AddTopicModal';
import { DeleteConfirmModal, DeleteModalState } from '@/components/teacher/subjects/DeleteConfirmModal';
import { EditMaterialModal, EditMaterialModalState } from '@/components/teacher/subjects/EditMaterialModal';
import { EditNameModal, EditNameModalState } from '@/components/teacher/subjects/EditNameModal';
import { CoverModalState, SubjectCoverModal } from '@/components/teacher/subjects/SubjectCoverModal';
import { TopicAccordionList } from '@/components/teacher/subjects/TopicAccordionList';
import { fetchAPI } from '@/lib/api';
import { getStoredUser } from '@/lib/auth';

interface SubjectSummary {
  id: string;
  name: string;
  code: string;
  coverImageUrl?: string | null;
  cover_image_url?: string | null;
}

interface AcademicGroupOption {
  id: string;
  name: string;
}

interface SubjectsCurriculumResponse {
  subjects?: SubjectSummary[];
  academicGroups?: AcademicGroupOption[];
  selectedGroup?: string;
  topics?: TopicItem[];
}

function getErrorMessage(err: unknown, fallback: string): string {
  return err instanceof Error && err.message ? err.message : fallback;
}

const INITIAL_DELETE_MODAL: DeleteModalState = {
  isOpen: false,
  type: 'topic',
  id: '',
  title: '',
  name: '',
};

const INITIAL_EDIT_NAME_MODAL: EditNameModalState = {
  isOpen: false,
  entityType: 'topic',
  id: '',
  name: '',
};

const INITIAL_EDIT_MATERIAL_MODAL: EditMaterialModalState = {
  isOpen: false,
  id: '',
  title: '',
  description: '',
};

const INITIAL_ADD_TOPIC_MODAL: AddTopicModalState = {
  isOpen: false,
  name: '',
  weekNumber: '',
};

const INITIAL_COVER_MODAL: CoverModalState = {
  isOpen: false,
  subjectId: '',
  subjectName: '',
  currentCoverUrl: null,
};

function TeacherSubjectsContent() {
  const searchParams = useSearchParams();
  const initialSubjectCode = searchParams.get('subjectCode') || '';

  const [teacher, setTeacher] = useState<TeacherProfile>({
    id: 'usr_teacher',
    firstName: 'Teacher',
    lastName: '',
    fullName: 'Teacher Account',
    email: 'teacher@lpf.lk',
    initials: 'TC',
    roleTitle: 'Teacher Account',
  });

  const [subjects, setSubjects] = useState<{ id: string; name: string; code: string; coverImageUrl?: string | null }[]>([]);
  const [academicGroups, setAcademicGroups] = useState<AcademicGroupOption[]>([]);
  const [selectedSubjectCode, setSelectedSubjectCode] = useState(initialSubjectCode);
  const [selectedGroup, setSelectedGroup] = useState('');
  const [searchQuery, setSearchQuery] = useState('');
  const [expandedTopicIds, setExpandedTopicIds] = useState<string[]>([]);
  const [topics, setTopics] = useState<TopicItem[]>([]);
  const [loading, setLoading] = useState(true);

  const [toastMessage, setToastMessage] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const [coverModal, setCoverModal] = useState<CoverModalState>(INITIAL_COVER_MODAL);
  const [selectedCoverFile, setSelectedCoverFile] = useState<File | null>(null);
  const [coverPreview, setCoverPreview] = useState<string | null>(null);
  const [uploadingCover, setUploadingCover] = useState(false);

  const [deleteModal, setDeleteModal] = useState<DeleteModalState>(INITIAL_DELETE_MODAL);
  const [addTopicModal, setAddTopicModal] = useState<AddTopicModalState>(INITIAL_ADD_TOPIC_MODAL);
  const [editNameModal, setEditNameModal] = useState<EditNameModalState>(INITIAL_EDIT_NAME_MODAL);
  const [editMaterialModal, setEditMaterialModal] = useState<EditMaterialModalState>(INITIAL_EDIT_MATERIAL_MODAL);
  const [actionLoading, setActionLoading] = useState(false);

  const showToast = (msg: string) => {
    setToastMessage(msg);
    setTimeout(() => setToastMessage(null), 3500);
  };

  const showError = (msg: string) => {
    setErrorMessage(msg);
    setTimeout(() => setErrorMessage(null), 4000);
  };

  const skipNextSubjectsEffectRef = useRef(false);
  const subjectsReqSeqRef = useRef(0);

  const loadSubjectsData = async (signal?: AbortSignal) => {
    const requestSeq = ++subjectsReqSeqRef.current;
    setLoading(true);
    try {
      const url = selectedSubjectCode
        ? `/teacher/subjects?subjectCode=${encodeURIComponent(selectedSubjectCode)}&classGroup=${encodeURIComponent(selectedGroup)}`
        : '/teacher/subjects';
      const res = await fetchAPI<SubjectsCurriculumResponse>(url, signal ? { signal } : {});
      if (signal?.aborted || requestSeq !== subjectsReqSeqRef.current) return;
      if (res.success && res.data) {
        const fetchedSubjects = (res.data.subjects || []).map((s) => ({
          ...s,
          coverImageUrl: s.coverImageUrl || s.cover_image_url || null,
        }));
        const fetchedGroups = res.data.academicGroups || [];
        const fetchedTopics = res.data.topics || [];
        setSubjects(fetchedSubjects);
        setAcademicGroups(fetchedGroups);
        setTopics(fetchedTopics);

        if (fetchedTopics.length > 0 && expandedTopicIds.length === 0) {
          setExpandedTopicIds(fetchedTopics.map((t) => t.id));
        }

        const needsSubjectDefault = !selectedSubjectCode && fetchedSubjects.length > 0;
        const isSelectedGroupValid = fetchedGroups.some(
          (g) => g.name === selectedGroup || g.id === selectedGroup
        );
        const needsGroupDefault = (!selectedGroup || !isSelectedGroupValid) && fetchedGroups.length > 0;

        if (needsSubjectDefault || needsGroupDefault) {
          skipNextSubjectsEffectRef.current = true;
          if (needsSubjectDefault) {
            setSelectedSubjectCode(fetchedSubjects[0].code);
          }
          if (needsGroupDefault) {
            setSelectedGroup(res.data?.selectedGroup || fetchedGroups[0].name);
          }
        }
      }
    } catch (err) {
      if (!signal?.aborted) {
        console.warn('Failed to load subjects curriculum:', err);
      }
    } finally {
      if (!signal?.aborted && requestSeq === subjectsReqSeqRef.current) {
        setLoading(false);
      }
    }
  };

  useEffect(() => {
    const u = getStoredUser();
    if (u) {
      const firstName = u.firstName || 'Teacher';
      const lastName = u.lastName || 'User';
      setTeacher({
        id: u.id || 'usr_teacher',
        firstName,
        lastName,
        fullName: `${firstName} ${lastName}`.trim(),
        email: u.email || 'teacher@lpf.lk',
        initials: `${firstName[0] || 'T'}${lastName[0] || 'U'}`.toUpperCase(),
        roleTitle: u.role === 'ADMIN' ? 'Administrator (Preview)' : 'Teacher Account',
      });
    }
  }, []);

  useEffect(() => {
    if (skipNextSubjectsEffectRef.current) {
      skipNextSubjectsEffectRef.current = false;
      return;
    }
    const controller = new AbortController();
    loadSubjectsData(controller.signal);
    return () => controller.abort();
  }, [selectedSubjectCode, selectedGroup]);

  const toggleTopic = (topicId: string) => {
    setExpandedTopicIds((prev) =>
      prev.includes(topicId) ? prev.filter((id) => id !== topicId) : [...prev, topicId]
    );
  };

  const filteredTopics = topics.filter((t) => {
    if (searchQuery.trim() === '') return true;
    const q = searchQuery.toLowerCase();
    const matchesTopic = t.name.toLowerCase().includes(q);
    const matchesSubtopics = t.subtopics?.some(
      (st) =>
        st.name.toLowerCase().includes(q) ||
        st.materials?.some((m) => m.title.toLowerCase().includes(q))
    );
    return matchesTopic || matchesSubtopics;
  });

  const activeSubjectObj =
    subjects.find((s) => s.code === selectedSubjectCode || s.id === selectedSubjectCode) || subjects[0];

  const handleOpenCoverModal = (subj: { id: string; name: string; coverImageUrl?: string | null }) => {
    setCoverModal({
      isOpen: true,
      subjectId: subj.id,
      subjectName: subj.name,
      currentCoverUrl: subj.coverImageUrl || null,
    });
    setSelectedCoverFile(null);
    setCoverPreview(null);
  };

  const handleCoverFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      showError('Please select a valid image file (PNG, JPG, WebP).');
      return;
    }
    setSelectedCoverFile(file);
    const reader = new FileReader();
    reader.onload = (loadEvent) => {
      setCoverPreview(loadEvent.target?.result as string);
    };
    reader.readAsDataURL(file);
  };

  const handleSaveCoverImage = async () => {
    if (!coverModal.subjectId || !coverPreview) return;
    setUploadingCover(true);
    try {
      const res = await fetchAPI<{ coverImageUrl?: string }>(`/teacher/subjects/${coverModal.subjectId}/cover`, {
        method: 'POST',
        body: JSON.stringify({
          imageBase64: coverPreview,
          fileName: selectedCoverFile?.name || 'cover.png',
        }),
      });

      if (res.success && res.data?.coverImageUrl) {
        const newCoverUrl = res.data.coverImageUrl;
        setSubjects((prev) =>
          prev.map((s) => (s.id === coverModal.subjectId ? { ...s, coverImageUrl: newCoverUrl } : s))
        );
        showToast('Subject cover image updated successfully!');
        setCoverModal(INITIAL_COVER_MODAL);
        setSelectedCoverFile(null);
        setCoverPreview(null);
      } else {
        showError(res.error?.message || 'Failed to update cover image.');
      }
    } catch (err: unknown) {
      showError(getErrorMessage(err, 'Error updating cover image.'));
    } finally {
      setUploadingCover(false);
    }
  };

  const handleAddTopicSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeSubjectObj?.id || !addTopicModal.name.trim()) return;
    setActionLoading(true);
    try {
      const parsedWeek = addTopicModal.weekNumber.trim()
        ? Number.parseInt(addTopicModal.weekNumber.trim(), 10)
        : undefined;
      const res = await fetchAPI<unknown>('/teacher/topics', {
        method: 'POST',
        body: JSON.stringify({
          subjectId: activeSubjectObj.id,
          name: addTopicModal.name.trim(),
          ...(parsedWeek && !Number.isNaN(parsedWeek) ? { weekNumber: parsedWeek } : {}),
        }),
      });
      if (res.success) {
        showToast('Syllabus topic created successfully.');
        setAddTopicModal(INITIAL_ADD_TOPIC_MODAL);
        loadSubjectsData();
      } else {
        showError(res.error?.message || 'Failed to create topic.');
      }
    } catch (err: unknown) {
      showError(getErrorMessage(err, 'Error creating topic.'));
    } finally {
      setActionLoading(false);
    }
  };

  const handleEditNameSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editNameModal.name.trim()) return;
    setActionLoading(true);
    const isTopic = editNameModal.entityType === 'topic';
    const endpoint = isTopic
      ? `/teacher/topics/${editNameModal.id}`
      : `/teacher/subtopics/${editNameModal.id}`;
    try {
      const res = await fetchAPI<unknown>(endpoint, {
        method: 'PUT',
        body: JSON.stringify({ name: editNameModal.name.trim() }),
      });
      if (res.success) {
        showToast(isTopic ? 'Topic name updated successfully.' : 'Subtopic updated successfully.');
        setEditNameModal(INITIAL_EDIT_NAME_MODAL);
        loadSubjectsData();
      } else {
        showError(res.error?.message || `Failed to update ${editNameModal.entityType}.`);
      }
    } catch (err: unknown) {
      showError(getErrorMessage(err, `Error updating ${editNameModal.entityType}.`));
    } finally {
      setActionLoading(false);
    }
  };

  const handleEditMaterialSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editMaterialModal.title.trim()) return;
    setActionLoading(true);
    try {
      const res = await fetchAPI<unknown>(`/teacher/materials/${editMaterialModal.id}`, {
        method: 'PUT',
        body: JSON.stringify({
          title: editMaterialModal.title.trim(),
          description: editMaterialModal.description.trim(),
        }),
      });
      if (res.success) {
        showToast('Learning material updated successfully.');
        setEditMaterialModal(INITIAL_EDIT_MATERIAL_MODAL);
        loadSubjectsData();
      } else {
        showError(res.error?.message || 'Failed to update material.');
      }
    } catch (err: unknown) {
      showError(getErrorMessage(err, 'Error updating material.'));
    } finally {
      setActionLoading(false);
    }
  };

  const handleConfirmDelete = async () => {
    setActionLoading(true);
    const deletePaths: Record<DeleteModalState['type'], string> = {
      topic: `/teacher/topics/${deleteModal.id}`,
      subtopic: `/teacher/subtopics/${deleteModal.id}`,
      material: `/teacher/materials/${deleteModal.id}`,
      file: `/teacher/materials/files/${deleteModal.id}`,
    };
    try {
      const res = await fetchAPI<unknown>(deletePaths[deleteModal.type], { method: 'DELETE' });
      if (res.success) {
        showToast(`${deleteModal.title} deleted successfully.`);
        setDeleteModal(INITIAL_DELETE_MODAL);
        loadSubjectsData();
      } else {
        showError(res.error?.message || 'Failed to delete.');
      }
    } catch (err: unknown) {
      showError(getErrorMessage(err, 'Error occurred during deletion.'));
    } finally {
      setActionLoading(false);
    }
  };

  return (
    <div className="flex flex-col min-h-screen">
      <TeacherHeader teacher={teacher} breadcrumbCurrent="My Subjects & Academic Groups" />

      <main className="flex-1 p-4 sm:p-6 lg:p-8 max-w-7xl mx-auto w-full space-y-6">
        {toastMessage && (
          <div className="p-3.5 rounded-xl bg-[#ECFDF5] border border-[#A7F3D0] text-[#065F46] text-xs font-semibold flex items-center gap-2.5 animate-in fade-in duration-200">
            <CheckCircle2 size={16} className="shrink-0 text-[#059669]" />
            <span>{toastMessage}</span>
          </div>
        )}

        {errorMessage && (
          <div className="p-3.5 rounded-xl bg-[#FEF2F2] border border-[#FCA5A5] text-[#991B1B] text-xs font-semibold flex items-center gap-2.5 animate-in fade-in duration-200">
            <AlertCircle size={16} className="shrink-0 text-[#DC2626]" />
            <span>{errorMessage}</span>
          </div>
        )}

        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div>
            <div className="flex items-center gap-2 text-xs font-semibold text-[var(--brand-primary,#7655C9)] mb-1">
              <Link href="/teacher" className="hover:underline">Teacher Portal</Link>
              <span>/</span>
              <span className="text-[#24212D]">My Subjects &amp; Academic Groups</span>
            </div>
            <h1 className="text-xl sm:text-2xl font-bold text-[#24212D] tracking-tight">
              My Subjects &amp; Academic Groups
            </h1>
            <p className="text-xs sm:text-sm text-[#777386] mt-1">
              Manage curriculum topics, syllabi units, and attached learning materials.
            </p>
          </div>

          {subjects.length > 0 && (
            <div className="flex items-center gap-2.5 flex-wrap">
              {activeSubjectObj && (
                <button
                  type="button"
                  onClick={() => handleOpenCoverModal(activeSubjectObj)}
                  className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl border border-[#DDD6FE] bg-[#F4F0FF] hover:bg-[#EDE8FB] text-[#7655C9] text-xs sm:text-sm font-semibold shadow-2xs transition-all shrink-0 active:scale-[0.98] cursor-pointer"
                >
                  <Camera size={16} />
                  <span>{activeSubjectObj.coverImageUrl ? 'Change Subject Cover' : 'Upload Subject Cover'}</span>
                </button>
              )}
              <Link
                href={`/teacher/materials/upload?subjectId=${activeSubjectObj?.id || ''}`}
                className="inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl bg-[var(--brand-primary,#7655C9)] hover:bg-[#6342B5] text-white text-xs sm:text-sm font-semibold shadow-sm transition-all hover:shadow-md shrink-0 active:scale-[0.98]"
              >
                <Plus size={16} className="stroke-[2.5]" />
                <span>Upload Material</span>
              </Link>
            </div>
          )}
        </div>

        {subjects.length === 0 && !loading && (
          <div className="bg-white rounded-2xl border border-dashed border-[#D1CADF] p-10 sm:p-14 text-center max-w-xl mx-auto shadow-xs">
            <div className="w-16 h-16 rounded-2xl bg-[#F0EBFA] text-[var(--brand-primary,#7655C9)] flex items-center justify-center mx-auto mb-4">
              <BookOpen size={32} />
            </div>
            <span className="inline-flex items-center gap-1 px-3 py-1 rounded-full text-xs font-bold bg-[#FEF3C7] text-[#D97706] mb-3">
              <AlertCircle size={13} />
              <span>No Subjects Allocated</span>
            </span>
            <h3 className="text-base sm:text-lg font-bold text-[#24212D]">No Assigned Subjects Found</h3>
            <p className="text-xs sm:text-sm text-[#777386] mt-2 mb-6 leading-relaxed">
              Your profile currently does not have any assigned subjects or classes.
              Please allocate a subject to this teacher via the <strong>Admin Dashboard &gt; Classes &amp; Enrolments</strong>.
            </p>
            <Link
              href="/admin/classes"
              className="inline-block px-4 py-2.5 rounded-xl bg-[var(--brand-primary,#7655C9)] text-white text-xs font-bold hover:bg-[#6342B5] transition-all shadow-sm"
            >
              Open Admin Classes &amp; Allocate Subject
            </Link>
          </div>
        )}

        {activeSubjectObj && subjects.length > 0 && (
          <div className="bg-white rounded-2xl border border-[#EAE7F0] p-4 sm:p-5 shadow-2xs flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
            <div className="flex items-center gap-4 min-w-0">
              <div className="relative w-16 h-16 sm:w-20 sm:h-20 rounded-2xl overflow-hidden bg-[#F4F0FF] border border-[#EAE7F0] shrink-0 group shadow-2xs">
                {activeSubjectObj.coverImageUrl ? (
                  <img src={activeSubjectObj.coverImageUrl} alt={activeSubjectObj.name} className="w-full h-full object-cover" />
                ) : (
                  <div className="w-full h-full flex items-center justify-center bg-gradient-to-br from-[#7655C9] to-[#5A3DA0] text-white">
                    <BookOpen size={24} />
                  </div>
                )}
                <button
                  type="button"
                  onClick={() => handleOpenCoverModal(activeSubjectObj)}
                  className="absolute inset-0 bg-black/60 text-white flex flex-col items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity text-[10px] font-bold cursor-pointer"
                  title="Upload / Change Cover Image"
                >
                  <Camera size={16} className="mb-0.5" />
                  <span>Change</span>
                </button>
              </div>

              <div className="min-w-0">
                <div className="flex items-center gap-2 flex-wrap mb-1">
                  <span className="text-[11px] font-bold text-[#7655C9] bg-[#F4F0FF] px-2.5 py-0.5 rounded-md">
                    Code: {activeSubjectObj.code}
                  </span>
                  {selectedGroup && (
                    <span className="text-[11px] font-semibold text-gray-500 bg-gray-100 px-2 py-0.5 rounded-md">
                      Class: {selectedGroup}
                    </span>
                  )}
                </div>
                <h2 className="text-base sm:text-lg font-bold text-[#24212D] truncate">{activeSubjectObj.name}</h2>
                <p className="text-xs text-gray-400 mt-0.5">
                  {activeSubjectObj.coverImageUrl
                    ? 'Cover image active for student and teacher portals'
                    : 'Click "Upload Subject Cover" to add a custom cover image'}
                </p>
              </div>
            </div>

            <button
              type="button"
              onClick={() => handleOpenCoverModal(activeSubjectObj)}
              className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl border border-[#DDD6FE] bg-[#F4F0FF] hover:bg-[#EDE8FB] text-[#7655C9] text-xs font-bold transition-all shadow-2xs shrink-0 self-end sm:self-center cursor-pointer"
            >
              <Camera size={14} />
              <span>{activeSubjectObj.coverImageUrl ? 'Change Cover' : 'Upload Cover'}</span>
            </button>
          </div>
        )}

        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <h3 className="text-sm font-bold text-[#24212D]">Curriculum Topics &amp; Study Materials</h3>
            <span className="text-xs font-semibold text-gray-400">({filteredTopics.length} topics)</span>
          </div>

          {activeSubjectObj && (
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setAddTopicModal({ isOpen: true, name: '', weekNumber: '' })}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-white border border-[#EAE7F0] text-xs font-bold text-[#24212D] hover:bg-[#F7F6FA] hover:text-[#7655C9] transition-all shadow-2xs"
              >
                <Plus size={14} className="text-[#7655C9]" />
                <span>Add Topic</span>
              </button>
            </div>
          )}
        </div>

        {subjects.length > 0 && (
          <>
            <div className="bg-white p-4 rounded-2xl border border-[#EAE7F0] shadow-xs flex flex-col md:flex-row items-stretch md:items-center justify-between gap-3">
              <div className="relative flex-1">
                <Search size={16} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-[#777386]" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Search materials..."
                  className="w-full pl-10 pr-4 py-2.5 bg-[#F7F6FA] border border-[#EAE7F0] rounded-xl text-xs sm:text-sm text-[#24212D] placeholder-[#777386] focus:outline-none focus:border-[var(--brand-primary,#7655C9)] focus:bg-white transition-all"
                />
              </div>

              <div className="flex flex-wrap sm:flex-nowrap items-center gap-2.5">
                <div className="flex items-center gap-2">
                  <select
                    value={selectedSubjectCode}
                    onChange={(e) => {
                      setSelectedSubjectCode(e.target.value);
                      setSelectedGroup('');
                    }}
                    className="px-3.5 py-2.5 bg-[#F7F6FA] border border-[#EAE7F0] rounded-xl text-xs text-[#24212D] font-bold focus:outline-none focus:border-[var(--brand-primary,#7655C9)] transition-all cursor-pointer"
                  >
                    {subjects.map((s) => (
                      <option key={s.id} value={s.code}>
                        Subject: {s.name} ({s.code})
                      </option>
                    ))}
                  </select>
                </div>

                {academicGroups.length > 0 && (
                  <div className="flex items-center gap-2">
                    <select
                      value={selectedGroup}
                      onChange={(e) => setSelectedGroup(e.target.value)}
                      className="px-3.5 py-2.5 bg-[#F7F6FA] border border-[#EAE7F0] rounded-xl text-xs text-[#24212D] font-bold focus:outline-none focus:border-[var(--brand-primary,#7655C9)] transition-all cursor-pointer"
                    >
                      {academicGroups.map((g) => (
                        <option key={g.id} value={g.name}>
                          Class: {g.name}
                        </option>
                      ))}
                    </select>
                  </div>
                )}
              </div>
            </div>

            <TopicAccordionList
              topics={filteredTopics}
              expandedTopicIds={expandedTopicIds}
              activeSubjectId={activeSubjectObj?.id}
              activeSubjectName={activeSubjectObj?.name}
              onToggleTopic={toggleTopic}
              onRequestEditName={setEditNameModal}
              onRequestEditMaterial={setEditMaterialModal}
              onRequestDelete={setDeleteModal}
            />
          </>
        )}

        <AddTopicModal
          modal={addTopicModal}
          subjectName={activeSubjectObj?.name || ''}
          actionLoading={actionLoading}
          onChange={(patch) => setAddTopicModal((prev) => ({ ...prev, ...patch }))}
          onClose={() => setAddTopicModal(INITIAL_ADD_TOPIC_MODAL)}
          onSubmit={handleAddTopicSubmit}
        />

        <DeleteConfirmModal
          modal={deleteModal}
          actionLoading={actionLoading}
          onClose={() => setDeleteModal(INITIAL_DELETE_MODAL)}
          onConfirm={handleConfirmDelete}
        />

        <EditNameModal
          modal={editNameModal}
          actionLoading={actionLoading}
          onChangeName={(name) => setEditNameModal((prev) => ({ ...prev, name }))}
          onClose={() => setEditNameModal(INITIAL_EDIT_NAME_MODAL)}
          onSubmit={handleEditNameSubmit}
        />

        <EditMaterialModal
          modal={editMaterialModal}
          actionLoading={actionLoading}
          onChange={(patch) => setEditMaterialModal((prev) => ({ ...prev, ...patch }))}
          onClose={() => setEditMaterialModal(INITIAL_EDIT_MATERIAL_MODAL)}
          onSubmit={handleEditMaterialSubmit}
        />

        <SubjectCoverModal
          modal={coverModal}
          coverPreview={coverPreview}
          selectedCoverFile={selectedCoverFile}
          uploadingCover={uploadingCover}
          onClose={() => {
            setCoverModal(INITIAL_COVER_MODAL);
            setSelectedCoverFile(null);
            setCoverPreview(null);
          }}
          onCoverFileChange={handleCoverFileChange}
          onSaveCoverImage={handleSaveCoverImage}
        />
      </main>
    </div>
  );
}

export default function TeacherSubjectsPage() {
  return (
    <Suspense fallback={<div className="p-8 text-center text-xs text-[#777386]">Loading curriculum...</div>}>
      <TeacherSubjectsContent />
    </Suspense>
  );
}
