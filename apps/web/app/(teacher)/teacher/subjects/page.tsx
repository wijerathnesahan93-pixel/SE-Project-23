'use client';

import React, { useState, useEffect, Suspense } from 'react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import {
  ChevronDown,
  Search,
  Plus,
  FileText,
  Download,
  Folder,
  BookOpen,
  AlertCircle,
  Pencil,
  Trash2,
  X,
  CheckCircle2,
  Image as ImageIcon,
  Camera,
  Upload,
} from 'lucide-react';
import { TeacherHeader, TeacherProfile, TopicItem, LearningMaterial, Subtopic } from '@/components/teacher';
import { fetchAPI } from '@/lib/api';
import { getStoredUser } from '@/lib/auth';

function TeacherSubjectsContent() {
  const searchParams = useSearchParams();
  const initialSubjectCode = searchParams.get('subjectCode') || '';

  const [teacher, setTeacher] = useState<TeacherProfile>({
    id: 'usr_teacher',
    firstName: 'Nuwan',
    lastName: 'Pradeep',
    fullName: 'Nuwan Pradeep',
    email: 'nuwan.pradeep@teacher.lpf.lk',
    initials: 'NP',
    roleTitle: 'Teacher Account',
  });

  const [subjects, setSubjects] = useState<{ id: string; name: string; code: string; coverImageUrl?: string | null }[]>([]);
  const [academicGroups, setAcademicGroups] = useState<{ id: string; name: string }[]>([]);
  const [selectedSubjectCode, setSelectedSubjectCode] = useState(initialSubjectCode);
  const [selectedGroup, setSelectedGroup] = useState('');
  const [searchQuery, setSearchQuery] = useState('');
  const [expandedTopicIds, setExpandedTopicIds] = useState<string[]>([]);
  const [topics, setTopics] = useState<TopicItem[]>([]);
  const [loading, setLoading] = useState(true);

  // Notifications
  const [toastMessage, setToastMessage] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  // Subject Cover Image Upload Modal state
  const [coverModal, setCoverModal] = useState<{
    isOpen: boolean;
    subjectId: string;
    subjectName: string;
    currentCoverUrl?: string | null;
  }>({
    isOpen: false,
    subjectId: '',
    subjectName: '',
    currentCoverUrl: null,
  });
  const [selectedCoverFile, setSelectedCoverFile] = useState<File | null>(null);
  const [coverPreview, setCoverPreview] = useState<string | null>(null);
  const [uploadingCover, setUploadingCover] = useState(false);

  // Modals state
  const [deleteModal, setDeleteModal] = useState<{
    isOpen: boolean;
    type: 'topic' | 'subtopic' | 'material' | 'file';
    id: string;
    title: string;
    name: string;
    parentId?: string;
  }>({
    isOpen: false,
    type: 'topic',
    id: '',
    title: '',
    name: '',
  });

  const [addTopicModal, setAddTopicModal] = useState<{
    isOpen: boolean;
    name: string;
    weekNumber: string;
  }>({
    isOpen: false,
    name: '',
    weekNumber: '',
  });

  const [addSubtopicModal, setAddSubtopicModal] = useState<{
    isOpen: boolean;
    topicId: string;
    topicName: string;
    name: string;
  }>({
    isOpen: false,
    topicId: '',
    topicName: '',
    name: '',
  });

  const [previewFile, setPreviewFile] = useState<{
    fileName: string;
    fileUrl: string;
    fileSizeFormatted?: string;
  } | null>(null);

  const [editTopicModal, setEditTopicModal] = useState<{
    isOpen: boolean;
    id: string;
    name: string;
  }>({
    isOpen: false,
    id: '',
    name: '',
  });

  const [editSubtopicModal, setEditSubtopicModal] = useState<{
    isOpen: boolean;
    id: string;
    name: string;
  }>({
    isOpen: false,
    id: '',
    name: '',
  });

  const [editMaterialModal, setEditMaterialModal] = useState<{
    isOpen: boolean;
    id: string;
    title: string;
    description: string;
  }>({
    isOpen: false,
    id: '',
    title: '',
    description: '',
  });

  const [actionLoading, setActionLoading] = useState(false);

  const showToast = (msg: string) => {
    setToastMessage(msg);
    setTimeout(() => setToastMessage(null), 3500);
  };

  const showError = (msg: string) => {
    setErrorMessage(msg);
    setTimeout(() => setErrorMessage(null), 4000);
  };

  const skipNextSubjectsEffectRef = React.useRef(false);

  // Load curriculum topics for the selected subject
  const loadSubjectsData = async () => {
    setLoading(true);
    try {
      const url = selectedSubjectCode
        ? `/teacher/subjects?subjectCode=${encodeURIComponent(selectedSubjectCode)}&classGroup=${encodeURIComponent(selectedGroup)}`
        : '/teacher/subjects';
      const res = await fetchAPI<any>(url);
      if (res.success && res.data) {
        const fetchedSubjects = (res.data.subjects || []).map((s: any) => ({
          ...s,
          coverImageUrl: s.coverImageUrl || s.cover_image_url || null,
        }));
        const fetchedGroups = res.data.academicGroups || [];
        setSubjects(fetchedSubjects);
        setAcademicGroups(fetchedGroups);
        const fetchedTopics = res.data.topics || [];
        setTopics(fetchedTopics);

        // Auto-expand all topics by default so teacher sees contents
        if (fetchedTopics.length > 0 && expandedTopicIds.length === 0) {
          setExpandedTopicIds(fetchedTopics.map((t: any) => t.id));
        }

        const needsSubjectDefault = !selectedSubjectCode && fetchedSubjects.length > 0;
        const isSelectedGroupValid = fetchedGroups.some((g: any) => g.name === selectedGroup || g.id === selectedGroup);
        const needsGroupDefault = (!selectedGroup || !isSelectedGroupValid) && fetchedGroups.length > 0;

        if (needsSubjectDefault || needsGroupDefault) {
          skipNextSubjectsEffectRef.current = true;
          if (needsSubjectDefault) {
            setSelectedSubjectCode(fetchedSubjects[0].code);
          }
          if (needsGroupDefault) {
            const defaultGroup = res.data?.selectedGroup || fetchedGroups[0].name;
            setSelectedGroup(defaultGroup);
          }
        }
      }
    } catch (err) {
      console.warn('Failed to load subjects curriculum:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (typeof window !== 'undefined') {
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
    }
  }, []);

  useEffect(() => {
    if (skipNextSubjectsEffectRef.current) {
      skipNextSubjectsEffectRef.current = false;
      return;
    }
    loadSubjectsData();
  }, [selectedSubjectCode, selectedGroup]);

  // Toggle accordion expand
  const toggleTopic = (topicId: string) => {
    setExpandedTopicIds((prev) =>
      prev.includes(topicId) ? prev.filter((id) => id !== topicId) : [...prev, topicId]
    );
  };

  // Filter topics based on search query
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

  // ==========================================
  // SUBJECT COVER IMAGE ACTIONS
  // ==========================================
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
      const res = await fetchAPI<any>(`/teacher/subjects/${coverModal.subjectId}/cover`, {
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
        setCoverModal({ isOpen: false, subjectId: '', subjectName: '', currentCoverUrl: null });
        setSelectedCoverFile(null);
        setCoverPreview(null);
      } else {
        showError(res.error?.message || 'Failed to update cover image.');
      }
    } catch (err: any) {
      showError(err.message || 'Error updating cover image.');
    } finally {
      setUploadingCover(false);
    }
  };

  // ==========================================
  // TOPIC ACTIONS
  // ==========================================
  const handleEditTopicSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editTopicModal.name.trim()) return;
    setActionLoading(true);
    try {
      const res = await fetchAPI<any>(`/teacher/topics/${editTopicModal.id}`, {
        method: 'PUT',
        body: JSON.stringify({ name: editTopicModal.name.trim() }),
      });
      if (res.success) {
        showToast('Topic name updated successfully.');
        setEditTopicModal({ isOpen: false, id: '', name: '' });
        loadSubjectsData();
      } else {
        showError(res.error?.message || 'Failed to update topic.');
      }
    } catch (err: any) {
      showError(err.message || 'Error updating topic.');
    } finally {
      setActionLoading(false);
    }
  };

  // ==========================================
  // SUBTOPIC ACTIONS
  // ==========================================
  const handleEditSubtopicSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editSubtopicModal.name.trim()) return;
    setActionLoading(true);
    try {
      const res = await fetchAPI<any>(`/teacher/subtopics/${editSubtopicModal.id}`, {
        method: 'PUT',
        body: JSON.stringify({ name: editSubtopicModal.name.trim() }),
      });
      if (res.success) {
        showToast('Subtopic updated successfully.');
        setEditSubtopicModal({ isOpen: false, id: '', name: '' });
        loadSubjectsData();
      } else {
        showError(res.error?.message || 'Failed to update subtopic.');
      }
    } catch (err: any) {
      showError(err.message || 'Error updating subtopic.');
    } finally {
      setActionLoading(false);
    }
  };

  // ==========================================
  // MATERIAL ACTIONS
  // ==========================================
  const handleEditMaterialSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editMaterialModal.title.trim()) return;
    setActionLoading(true);
    try {
      const res = await fetchAPI<any>(`/teacher/materials/${editMaterialModal.id}`, {
        method: 'PUT',
        body: JSON.stringify({
          title: editMaterialModal.title.trim(),
          description: editMaterialModal.description.trim(),
        }),
      });
      if (res.success) {
        showToast('Learning material updated successfully.');
        setEditMaterialModal({ isOpen: false, id: '', title: '', description: '' });
        loadSubjectsData();
      } else {
        showError(res.error?.message || 'Failed to update material.');
      }
    } catch (err: any) {
      showError(err.message || 'Error updating material.');
    } finally {
      setActionLoading(false);
    }
  };

  // ==========================================
  // CONFIRM DELETE DISPATCHER
  // ==========================================
  const handleConfirmDelete = async () => {
    setActionLoading(true);
    try {
      let endpoint = '';
      if (deleteModal.type === 'topic') {
        endpoint = `/teacher/topics/${deleteModal.id}`;
      } else if (deleteModal.type === 'subtopic') {
        endpoint = `/teacher/subtopics/${deleteModal.id}`;
      } else if (deleteModal.type === 'material') {
        endpoint = `/teacher/materials/${deleteModal.id}`;
      } else if (deleteModal.type === 'file') {
        endpoint = `/teacher/materials/files/${deleteModal.id}`;
      }

      const res = await fetchAPI<any>(endpoint, { method: 'DELETE' });
      if (res.success) {
        showToast(`${deleteModal.title} deleted successfully.`);
        setDeleteModal({ isOpen: false, type: 'topic', id: '', title: '', name: '' });
        loadSubjectsData();
      } else {
        showError(res.error?.message || 'Failed to delete.');
      }
    } catch (err: any) {
      showError(err.message || 'Error occurred during deletion.');
    } finally {
      setActionLoading(false);
    }
  };

  return (
    <div className="flex flex-col min-h-screen">
      {/* Top Header */}
      <TeacherHeader
        teacher={teacher}
        breadcrumbCurrent="My Subjects & Academic Groups"
      />

      <main className="flex-1 p-4 sm:p-6 lg:p-8 max-w-7xl mx-auto w-full space-y-6">
        {/* Toast / Notification Banners */}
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

        {/* Title & Description Banner */}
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

        {/* When teacher has NO subjects assigned yet */}
        {subjects.length === 0 && !loading && (
          <div className="bg-white rounded-2xl border border-dashed border-[#D1CADF] p-10 sm:p-14 text-center max-w-xl mx-auto shadow-xs">
            <div className="w-16 h-16 rounded-2xl bg-[#F0EBFA] text-[var(--brand-primary,#7655C9)] flex items-center justify-center mx-auto mb-4">
              <BookOpen size={32} />
            </div>
            <span className="inline-flex items-center gap-1 px-3 py-1 rounded-full text-xs font-bold bg-[#FEF3C7] text-[#D97706] mb-3">
              <AlertCircle size={13} />
              <span>No Subjects Allocated</span>
            </span>
            <h3 className="text-base sm:text-lg font-bold text-[#24212D]">
              No Assigned Subjects Found
            </h3>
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

        {/* Active Subject Banner with Square Cover Preview */}
        {activeSubjectObj && subjects.length > 0 && (
          <div className="bg-white rounded-2xl border border-[#EAE7F0] p-4 sm:p-5 shadow-2xs flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
            <div className="flex items-center gap-4 min-w-0">
              {/* Square Subject Cover Preview */}
              <div className="relative w-16 h-16 sm:w-20 sm:h-20 rounded-2xl overflow-hidden bg-[#F4F0FF] border border-[#EAE7F0] shrink-0 group shadow-2xs">
                {activeSubjectObj.coverImageUrl ? (
                  <img
                    src={activeSubjectObj.coverImageUrl}
                    alt={activeSubjectObj.name}
                    className="w-full h-full object-cover"
                  />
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
                <h2 className="text-base sm:text-lg font-bold text-[#24212D] truncate">
                  {activeSubjectObj.name}
                </h2>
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

        {/* Filter Toolbar & Add Topic Action */}
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <h3 className="text-sm font-bold text-[#24212D]">Curriculum Topics & Study Materials</h3>
            <span className="text-xs font-semibold text-gray-400">({filteredTopics.length} topics)</span>
          </div>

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
        </div>

        {/* Filter Toolbar Matching User Screenshot */}
        {subjects.length > 0 && (
          <>
            <div className="bg-white p-4 rounded-2xl border border-[#EAE7F0] shadow-xs flex flex-col md:flex-row items-stretch md:items-center justify-between gap-3">
              {/* Search Materials */}
              <div className="relative flex-1">
                <Search
                  size={16}
                  className="absolute left-3.5 top-1/2 -translate-y-1/2 text-[#777386]"
                />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Search materials..."
                  className="w-full pl-10 pr-4 py-2.5 bg-[#F7F6FA] border border-[#EAE7F0] rounded-xl text-xs sm:text-sm text-[#24212D] placeholder-[#777386] focus:outline-none focus:border-[var(--brand-primary,#7655C9)] focus:bg-white transition-all"
                />
              </div>

              {/* Filter Dropdowns */}
              <div className="flex flex-wrap sm:flex-nowrap items-center gap-2.5">
                {/* Subject Selector */}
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

                {/* Class Selector */}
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

            {/* Topics Accordion Section */}
            {filteredTopics.length > 0 ? (
              <div className="space-y-3">
                {filteredTopics.map((topic) => {
                  const isExpanded = expandedTopicIds.includes(topic.id);

                  return (
                    <div
                      key={topic.id}
                      className="bg-white rounded-2xl border border-[#EAE7F0] overflow-hidden shadow-xs transition-all hover:border-[#DDD4F4]"
                    >
                      {/* Accordion Header */}
                      <div
                        onClick={() => toggleTopic(topic.id)}
                        className="w-full px-5 py-4 flex items-center justify-between gap-3 text-left hover:bg-[#FAF9FD] transition-colors cursor-pointer select-none"
                      >
                        <div className="flex items-center gap-3.5 min-w-0">
                          <div
                            className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 transition-colors ${
                              isExpanded
                                ? 'bg-[var(--brand-primary,#7655C9)] text-white'
                                : 'bg-[#F0EBFA] text-[var(--brand-primary,#7655C9)]'
                            }`}
                          >
                            <Folder size={18} />
                          </div>

                          <div className="min-w-0">
                            <h3 className="text-sm font-bold text-[#24212D] truncate">
                              {topic.name}
                            </h3>
                            <div className="flex items-center gap-2 text-[11px] text-[#777386] mt-0.5">
                              <span>{topic.subtopics?.length || topic.subtopicsCount || 0} subtopics</span>
                              <span>•</span>
                              <span>{topic.filesCount || 0} attached files</span>
                            </div>
                          </div>
                        </div>

                        {/* Topic Controls: Edit, Delete, Unit Badge & Chevron */}
                        <div className="flex items-center gap-1.5 sm:gap-2.5 shrink-0">
                          {/* Edit Topic Button */}
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              setEditTopicModal({ isOpen: true, id: topic.id, name: topic.name });
                            }}
                            className="p-1.5 text-[#777386] hover:text-[var(--brand-primary,#7655C9)] hover:bg-[#F0EBFA] rounded-lg transition-colors"
                            title="Edit Topic Name"
                          >
                            <Pencil size={14} />
                          </button>

                          {/* Delete Topic Button */}
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              setDeleteModal({
                                isOpen: true,
                                type: 'topic',
                                id: topic.id,
                                title: 'Topic',
                                name: topic.name,
                              });
                            }}
                            className="p-1.5 text-[#777386] hover:text-[#DC2626] hover:bg-[#FEE2E2] rounded-lg transition-colors"
                            title="Delete Topic"
                          >
                            <Trash2 size={14} />
                          </button>

                          <span className="hidden sm:inline-flex px-2.5 py-1 text-[11px] font-semibold rounded-lg bg-[#F7F6FA] text-[#4D495A] border border-[#EAE7F0]">
                            Unit Curriculum
                          </span>

                          <div
                            className={`p-1.5 rounded-lg text-[#777386] transition-transform duration-200 ${
                              isExpanded ? 'rotate-180 bg-[#F0EBFA] text-[var(--brand-primary,#7655C9)]' : ''
                            }`}
                          >
                            <ChevronDown size={18} />
                          </div>
                        </div>
                      </div>

                      {/* Expanded Accordion Body */}
                      {isExpanded && (
                        <div className="px-5 pb-5 pt-2 border-t border-[#EAE7F0]/60 bg-[#FAFAFC] space-y-4 animate-in fade-in-50 duration-150">
                          {topic.subtopics && topic.subtopics.length > 0 ? (
                            topic.subtopics.map((subtopic) => (
                              <div
                                key={subtopic.id}
                                className="bg-white rounded-xl border border-[#EAE7F0] p-4 space-y-3 shadow-2xs"
                              >
                                <div className="flex items-center justify-between gap-3">
                                  <div className="flex items-center gap-2 min-w-0">
                                    <span className="w-2 h-2 rounded-full bg-[var(--brand-primary,#7655C9)] shrink-0" />
                                    <h4 className="text-xs sm:text-sm font-bold text-[#24212D] truncate">
                                      {subtopic.name}
                                    </h4>
                                  </div>

                                  <div className="flex items-center gap-2 shrink-0">
                                    <Link
                                      href={`/teacher/materials/upload?subjectId=${activeSubjectObj?.id}&topicName=${encodeURIComponent(
                                        topic.name
                                      )}&subtopicName=${encodeURIComponent(subtopic.name)}`}
                                      className="text-[11px] font-bold text-[var(--brand-primary,#7655C9)] hover:underline"
                                    >
                                      + Add File
                                    </Link>

                                    <button
                                      type="button"
                                      onClick={() =>
                                        setEditSubtopicModal({
                                          isOpen: true,
                                          id: subtopic.id,
                                          name: subtopic.name,
                                        })
                                      }
                                      className="p-1 text-[#777386] hover:text-[var(--brand-primary,#7655C9)] rounded-md hover:bg-[#F0EBFA] transition-colors"
                                      title="Edit Subtopic Name"
                                    >
                                      <Pencil size={13} />
                                    </button>

                                    <button
                                      type="button"
                                      onClick={() =>
                                        setDeleteModal({
                                          isOpen: true,
                                          type: 'subtopic',
                                          id: subtopic.id,
                                          title: 'Subtopic',
                                          name: subtopic.name,
                                        })
                                      }
                                      className="p-1 text-[#777386] hover:text-[#DC2626] rounded-md hover:bg-[#FEE2E2] transition-colors"
                                      title="Delete Subtopic"
                                    >
                                      <Trash2 size={13} />
                                    </button>
                                  </div>
                                </div>

                                {/* Attached Learning Materials */}
                                {subtopic.materials && subtopic.materials.length > 0 ? (
                                  subtopic.materials.map((material) => (
                                    <div
                                      key={material.id}
                                      className="bg-[#F8F9FD] rounded-xl border border-[#EAE7F0] p-3.5 space-y-2.5"
                                    >
                                      <div className="flex items-start justify-between gap-3">
                                        <div className="space-y-1 min-w-0">
                                          <h5 className="text-xs font-bold text-[#24212D] truncate">
                                            {material.title}
                                          </h5>
                                          {material.description && (
                                            <p className="text-[11px] text-[#777386] leading-relaxed whitespace-pre-line">
                                              {material.description}
                                            </p>
                                          )}
                                        </div>

                                        <div className="flex items-center gap-1 shrink-0">
                                          <button
                                            type="button"
                                            onClick={() =>
                                              setEditMaterialModal({
                                                isOpen: true,
                                                id: material.id,
                                                title: material.title,
                                                description: material.description || '',
                                              })
                                            }
                                            className="p-1.5 text-[#777386] hover:text-[var(--brand-primary,#7655C9)] hover:bg-[#F0EBFA] rounded-lg transition-colors"
                                            title="Edit Learning Material"
                                          >
                                            <Pencil size={13} />
                                          </button>

                                          <button
                                            type="button"
                                            onClick={() =>
                                              setDeleteModal({
                                                isOpen: true,
                                                type: 'material',
                                                id: material.id,
                                                title: 'Learning Material',
                                                name: material.title,
                                              })
                                            }
                                            className="p-1.5 text-[#777386] hover:text-[#DC2626] hover:bg-[#FEE2E2] rounded-lg transition-colors"
                                            title="Delete Learning Material"
                                          >
                                            <Trash2 size={13} />
                                          </button>
                                        </div>
                                      </div>

                                      {/* Attached Files List */}
                                      {material.files && material.files.length > 0 && (
                                        <div className="flex flex-col sm:flex-row flex-wrap gap-2 pt-1">
                                          {material.files.map((file) => {
                                            const isPdf = file.fileName.toLowerCase().endsWith('.pdf');

                                            return (
                                              <div
                                                key={file.id}
                                                className="inline-flex items-center justify-between gap-3 px-3 py-2 rounded-lg bg-white border border-[#EAE7F0] hover:border-[#DDD4F4] transition-colors text-xs flex-1 sm:flex-initial min-w-[240px]"
                                              >
                                                <div className="flex items-center gap-2.5 min-w-0">
                                                  <div
                                                    className={`w-7 h-7 rounded-lg flex items-center justify-center shrink-0 ${
                                                      isPdf
                                                        ? 'bg-[#FEE2E2] text-[#DC2626]'
                                                        : 'bg-[#EFF6FF] text-[#2563EB]'
                                                    }`}
                                                  >
                                                    <FileText size={15} />
                                                  </div>
                                                  <div className="flex flex-col min-w-0">
                                                    <span className="font-semibold text-[#24212D] text-xs truncate max-w-[180px]">
                                                      {file.fileName}
                                                    </span>
                                                    <span className="text-[10px] text-[#777386]">
                                                      {file.fileSizeFormatted}
                                                    </span>
                                                  </div>
                                                </div>

                                                <div className="flex items-center gap-1 shrink-0">
                                                  <a
                                                    href={file.fileUrl}
                                                    download={file.fileName}
                                                    className="p-1 text-[#777386] hover:text-[var(--brand-primary,#7655C9)] rounded-md hover:bg-[#F0EBFA] transition-colors"
                                                    title="Download file"
                                                  >
                                                    <Download size={14} />
                                                  </a>

                                                  <button
                                                    type="button"
                                                    onClick={() =>
                                                      setDeleteModal({
                                                        isOpen: true,
                                                        type: 'file',
                                                        id: file.id,
                                                        title: 'File',
                                                        name: file.fileName,
                                                      })
                                                    }
                                                    className="p-1 text-[#777386] hover:text-[#DC2626] rounded-md hover:bg-[#FEE2E2] transition-colors"
                                                    title="Delete file"
                                                  >
                                                    <Trash2 size={13} />
                                                  </button>
                                                </div>
                                              </div>
                                            );
                                          })}
                                        </div>
                                      )}
                                    </div>
                                  ))
                                ) : (
                                  <div className="text-[11px] text-[#777386] italic py-1">
                                    No learning materials attached to this subtopic yet.
                                  </div>
                                )}
                              </div>
                            ))
                          ) : (
                            <div className="bg-white rounded-xl border border-dashed border-[#EAE7F0] p-6 text-center">
                              <p className="text-xs text-[#777386]">
                                No subtopics defined yet for this syllabus unit.
                              </p>
                            </div>
                          )}

                          <div className="pt-2 flex justify-end">
                            <Link
                              href={`/teacher/materials/upload?subjectId=${activeSubjectObj?.id}&topicName=${encodeURIComponent(
                                topic.name
                              )}`}
                              className="inline-flex items-center gap-1.5 text-xs font-bold text-[var(--brand-primary,#7655C9)] hover:text-[#5B3BAE] transition-colors bg-white px-3.5 py-2 rounded-xl border border-[#DDD4F4] shadow-2xs hover:shadow-xs"
                            >
                              <Plus size={14} className="stroke-[2.5]" />
                              <span>Add Material to {topic.name}</span>
                            </Link>
                          </div>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            ) : (
              <div className="bg-white rounded-2xl border border-dashed border-[#EAE7F0] p-10 text-center max-w-md mx-auto">
                <Folder size={36} className="mx-auto text-[#777386] mb-3 opacity-60" />
                <h4 className="text-sm font-bold text-[#24212D]">No Topics Created Yet</h4>
                <p className="text-xs text-[#777386] mt-1 mb-4 leading-relaxed">
                  No syllabus units or study topics exist for <strong>{activeSubjectObj?.name}</strong> yet.
                </p>
                <Link
                  href={`/teacher/materials/upload?subjectId=${activeSubjectObj?.id}`}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[var(--brand-primary,#7655C9)] text-white text-xs font-bold hover:bg-[#6342B5] transition-all"
                >
                  <Plus size={14} />
                  <span>Create First Topic &amp; Upload</span>
                </Link>
              </div>
            )}
          </>
        )}

        {/* ========================================================= */}
        {/* MODAL 1: CONFIRM DELETE MODAL                             */}
        {/* ========================================================= */}
        {deleteModal.isOpen && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/40 backdrop-blur-xs animate-in fade-in duration-150">
            <div className="bg-white rounded-2xl w-full max-w-md shadow-xl border border-[#EAE7F0] p-6 space-y-4">
              <div className="flex items-center justify-between pb-3 border-b border-[#EAE7F0]">
                <div className="flex items-center gap-2.5 text-red-600">
                  <div className="w-9 h-9 rounded-xl bg-[#FEE2E2] flex items-center justify-center shrink-0">
                    <Trash2 size={18} />
                  </div>
                  <h3 className="text-base font-bold text-[#24212D]">
                    Delete {deleteModal.title}
                  </h3>
                </div>
                <button
                  onClick={() => setDeleteModal({ isOpen: false, type: 'topic', id: '', title: '', name: '' })}
                  className="p-1.5 rounded-lg text-[#777386] hover:bg-[#F7F6FA]"
                >
                  <X size={18} />
                </button>
              </div>

              <div className="space-y-2">
                <p className="text-xs sm:text-sm text-[#4D495A] leading-relaxed">
                  Are you sure you want to delete <strong className="text-[#24212D]">"{deleteModal.name}"</strong>?
                </p>
                {deleteModal.type === 'topic' && (
                  <p className="text-xs text-red-600 bg-[#FEF2F2] p-2.5 rounded-xl border border-[#FCA5A5]">
                    ⚠️ Warning: All subtopics, materials, and attached files under this topic will be permanently deleted.
                  </p>
                )}
                {deleteModal.type === 'material' && (
                  <p className="text-xs text-[#777386]">
                    This will delete this learning material and all its uploaded attachments.
                  </p>
                )}
              </div>

              <div className="flex items-center justify-end gap-3 pt-3 border-t border-[#EAE7F0]">
                <button
                  type="button"
                  disabled={actionLoading}
                  onClick={() => setDeleteModal({ isOpen: false, type: 'topic', id: '', title: '', name: '' })}
                  className="px-4 py-2 rounded-xl border border-[#EAE7F0] text-xs font-semibold text-[#777386] hover:bg-[#F7F6FA]"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  disabled={actionLoading}
                  onClick={handleConfirmDelete}
                  className="px-4 py-2 rounded-xl bg-[#DC2626] hover:bg-[#B91C1C] text-white text-xs font-bold transition-all shadow-xs disabled:opacity-50"
                >
                  {actionLoading ? 'Deleting...' : `Yes, Delete ${deleteModal.title}`}
                </button>
              </div>
            </div>
          </div>
        )}

        {/* ========================================================= */}
        {/* MODAL 2: EDIT TOPIC MODAL                                 */}
        {/* ========================================================= */}
        {editTopicModal.isOpen && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/40 backdrop-blur-xs animate-in fade-in duration-150">
            <form
              onSubmit={handleEditTopicSubmit}
              className="bg-white rounded-2xl w-full max-w-md shadow-xl border border-[#EAE7F0] p-6 space-y-4"
            >
              <div className="flex items-center justify-between pb-3 border-b border-[#EAE7F0]">
                <div className="flex items-center gap-2.5">
                  <div className="w-9 h-9 rounded-xl bg-[#F0EBFA] text-[var(--brand-primary,#7655C9)] flex items-center justify-center shrink-0">
                    <Pencil size={16} />
                  </div>
                  <h3 className="text-base font-bold text-[#24212D]">Edit Topic Name</h3>
                </div>
                <button
                  type="button"
                  onClick={() => setEditTopicModal({ isOpen: false, id: '', name: '' })}
                  className="p-1.5 rounded-lg text-[#777386] hover:bg-[#F7F6FA]"
                >
                  <X size={18} />
                </button>
              </div>

              <div className="space-y-1.5">
                <label className="text-xs font-bold text-[#24212D]">
                  Topic Name <span className="text-red-500">*</span>
                </label>
                <input
                  type="text"
                  value={editTopicModal.name}
                  onChange={(e) => setEditTopicModal((prev) => ({ ...prev, name: e.target.value }))}
                  required
                  className="w-full px-3.5 py-2.5 bg-[#F7F6FA] border border-[#EAE7F0] rounded-xl text-xs sm:text-sm text-[#24212D] focus:outline-none focus:border-[var(--brand-primary,#7655C9)] focus:bg-white transition-all"
                />
              </div>

              <div className="flex items-center justify-end gap-3 pt-3 border-t border-[#EAE7F0]">
                <button
                  type="button"
                  disabled={actionLoading}
                  onClick={() => setEditTopicModal({ isOpen: false, id: '', name: '' })}
                  className="px-4 py-2 rounded-xl border border-[#EAE7F0] text-xs font-semibold text-[#777386] hover:bg-[#F7F6FA]"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={actionLoading || !editTopicModal.name.trim()}
                  className="px-4 py-2 rounded-xl bg-[var(--brand-primary,#7655C9)] hover:bg-[#6342B5] text-white text-xs font-bold transition-all shadow-xs disabled:opacity-50"
                >
                  {actionLoading ? 'Saving...' : 'Save Changes'}
                </button>
              </div>
            </form>
          </div>
        )}

        {/* ========================================================= */}
        {/* MODAL 3: EDIT SUBTOPIC MODAL                              */}
        {/* ========================================================= */}
        {editSubtopicModal.isOpen && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/40 backdrop-blur-xs animate-in fade-in duration-150">
            <form
              onSubmit={handleEditSubtopicSubmit}
              className="bg-white rounded-2xl w-full max-w-md shadow-xl border border-[#EAE7F0] p-6 space-y-4"
            >
              <div className="flex items-center justify-between pb-3 border-b border-[#EAE7F0]">
                <div className="flex items-center gap-2.5">
                  <div className="w-9 h-9 rounded-xl bg-[#F0EBFA] text-[var(--brand-primary,#7655C9)] flex items-center justify-center shrink-0">
                    <Pencil size={16} />
                  </div>
                  <h3 className="text-base font-bold text-[#24212D]">Edit Subtopic Name</h3>
                </div>
                <button
                  type="button"
                  onClick={() => setEditSubtopicModal({ isOpen: false, id: '', name: '' })}
                  className="p-1.5 rounded-lg text-[#777386] hover:bg-[#F7F6FA]"
                >
                  <X size={18} />
                </button>
              </div>

              <div className="space-y-1.5">
                <label className="text-xs font-bold text-[#24212D]">
                  Subtopic Name <span className="text-red-500">*</span>
                </label>
                <input
                  type="text"
                  value={editSubtopicModal.name}
                  onChange={(e) => setEditSubtopicModal((prev) => ({ ...prev, name: e.target.value }))}
                  required
                  className="w-full px-3.5 py-2.5 bg-[#F7F6FA] border border-[#EAE7F0] rounded-xl text-xs sm:text-sm text-[#24212D] focus:outline-none focus:border-[var(--brand-primary,#7655C9)] focus:bg-white transition-all"
                />
              </div>

              <div className="flex items-center justify-end gap-3 pt-3 border-t border-[#EAE7F0]">
                <button
                  type="button"
                  disabled={actionLoading}
                  onClick={() => setEditSubtopicModal({ isOpen: false, id: '', name: '' })}
                  className="px-4 py-2 rounded-xl border border-[#EAE7F0] text-xs font-semibold text-[#777386] hover:bg-[#F7F6FA]"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={actionLoading || !editSubtopicModal.name.trim()}
                  className="px-4 py-2 rounded-xl bg-[var(--brand-primary,#7655C9)] hover:bg-[#6342B5] text-white text-xs font-bold transition-all shadow-xs disabled:opacity-50"
                >
                  {actionLoading ? 'Saving...' : 'Save Changes'}
                </button>
              </div>
            </form>
          </div>
        )}

        {/* ========================================================= */}
        {/* MODAL 4: EDIT MATERIAL MODAL                              */}
        {/* ========================================================= */}
        {editMaterialModal.isOpen && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/40 backdrop-blur-xs animate-in fade-in duration-150">
            <form
              onSubmit={handleEditMaterialSubmit}
              className="bg-white rounded-2xl w-full max-w-lg shadow-xl border border-[#EAE7F0] p-6 space-y-4"
            >
              <div className="flex items-center justify-between pb-3 border-b border-[#EAE7F0]">
                <div className="flex items-center gap-2.5">
                  <div className="w-9 h-9 rounded-xl bg-[#F0EBFA] text-[var(--brand-primary,#7655C9)] flex items-center justify-center shrink-0">
                    <Pencil size={16} />
                  </div>
                  <h3 className="text-base font-bold text-[#24212D]">Edit Learning Material</h3>
                </div>
                <button
                  type="button"
                  onClick={() => setEditMaterialModal({ isOpen: false, id: '', title: '', description: '' })}
                  className="p-1.5 rounded-lg text-[#777386] hover:bg-[#F7F6FA]"
                >
                  <X size={18} />
                </button>
              </div>

              <div className="space-y-1.5">
                <label className="text-xs font-bold text-[#24212D]">
                  Document / Material Title <span className="text-red-500">*</span>
                </label>
                <input
                  type="text"
                  value={editMaterialModal.title}
                  onChange={(e) => setEditMaterialModal((prev) => ({ ...prev, title: e.target.value }))}
                  required
                  className="w-full px-3.5 py-2.5 bg-[#F7F6FA] border border-[#EAE7F0] rounded-xl text-xs sm:text-sm text-[#24212D] focus:outline-none focus:border-[var(--brand-primary,#7655C9)] focus:bg-white transition-all"
                />
              </div>

              <div className="space-y-1.5">
                <label className="text-xs font-bold text-[#24212D]">
                  Description / Notes for Students
                </label>
                <textarea
                  rows={4}
                  value={editMaterialModal.description}
                  onChange={(e) => setEditMaterialModal((prev) => ({ ...prev, description: e.target.value }))}
                  className="w-full px-3.5 py-2.5 bg-[#F7F6FA] border border-[#EAE7F0] rounded-xl text-xs sm:text-sm text-[#24212D] focus:outline-none focus:border-[var(--brand-primary,#7655C9)] focus:bg-white transition-all resize-none"
                />
              </div>

              <div className="flex items-center justify-end gap-3 pt-3 border-t border-[#EAE7F0]">
                <button
                  type="button"
                  disabled={actionLoading}
                  onClick={() => setEditMaterialModal({ isOpen: false, id: '', title: '', description: '' })}
                  className="px-4 py-2 rounded-xl border border-[#EAE7F0] text-xs font-semibold text-[#777386] hover:bg-[#F7F6FA]"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={actionLoading || !editMaterialModal.title.trim()}
                  className="px-4 py-2 rounded-xl bg-[var(--brand-primary,#7655C9)] hover:bg-[#6342B5] text-white text-xs font-bold transition-all shadow-xs disabled:opacity-50"
                >
                  {actionLoading ? 'Saving...' : 'Save Changes'}
                </button>
              </div>
            </form>
          </div>
        )}
        {/* Subject Cover Image Upload Modal */}
        {coverModal.isOpen && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-xs p-4 animate-in fade-in duration-150">
            <div className="bg-white rounded-3xl max-w-md w-full p-6 shadow-2xl border border-gray-100 space-y-5 animate-in zoom-in-95 duration-150">
              <div className="flex items-center justify-between border-b border-gray-100 pb-3">
                <div>
                  <h3 className="text-base font-bold text-[#1F2937]">Upload Subject Cover Image</h3>
                  <p className="text-xs text-gray-500 mt-0.5 truncate max-w-xs">{coverModal.subjectName}</p>
                </div>
                <button
                  onClick={() => {
                    setCoverModal({ isOpen: false, subjectId: '', subjectName: '', currentCoverUrl: null });
                    setSelectedCoverFile(null);
                    setCoverPreview(null);
                  }}
                  className="w-8 h-8 rounded-full text-gray-400 hover:text-gray-600 hover:bg-gray-100 flex items-center justify-center transition-colors cursor-pointer"
                >
                  <X size={18} />
                </button>
              </div>

              {/* Preview Area */}
              <div className="space-y-3">
                <div className="flex items-center justify-between">
                  <label className="text-xs font-bold text-gray-700 block">Cover Preview (Square 1:1)</label>
                  <span className="text-[10px] text-gray-400">Visible to all enrolled students</span>
                </div>
                <div className="w-full aspect-square max-w-[220px] mx-auto rounded-2xl overflow-hidden bg-gray-50 border-2 border-dashed border-[#DDD6FE] flex items-center justify-center relative shadow-inner">
                  {coverPreview ? (
                    <img src={coverPreview} alt="Preview" className="w-full h-full object-cover" />
                  ) : coverModal.currentCoverUrl ? (
                    <img src={coverModal.currentCoverUrl} alt="Current Cover" className="w-full h-full object-cover" />
                  ) : (
                    <div className="text-center p-4">
                      <div className="w-12 h-12 rounded-xl bg-[#F4F0FF] text-[#7655C9] flex items-center justify-center mx-auto mb-2">
                        <ImageIcon size={24} />
                      </div>
                      <p className="text-xs font-semibold text-gray-600">No image selected</p>
                      <p className="text-[10px] text-gray-400 mt-0.5">PNG, JPG, or WebP</p>
                    </div>
                  )}
                </div>

                {/* File input button */}
                <div className="text-center pt-1">
                  <input
                    id="subject-cover-file-input"
                    type="file"
                    accept="image/png,image/jpeg,image/jpg,image/webp"
                    className="hidden"
                    onChange={handleCoverFileChange}
                  />
                  <label
                    htmlFor="subject-cover-file-input"
                    className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-[#F4F0FF] text-[#7655C9] hover:bg-[#EDE8FB] text-xs font-bold cursor-pointer transition-all border border-[#DDD6FE]"
                  >
                    <Upload size={14} />
                    <span>{coverPreview ? 'Choose Another Image' : 'Select Image File'}</span>
                  </label>
                  {selectedCoverFile && (
                    <p className="text-[11px] text-gray-500 mt-1.5 truncate max-w-xs mx-auto">
                      {selectedCoverFile.name} ({(selectedCoverFile.size / 1024).toFixed(0)} KB)
                    </p>
                  )}
                </div>
              </div>

              <div className="flex items-center justify-end gap-2.5 pt-3 border-t border-gray-100">
                <button
                  type="button"
                  disabled={uploadingCover}
                  onClick={() => {
                    setCoverModal({ isOpen: false, subjectId: '', subjectName: '', currentCoverUrl: null });
                    setSelectedCoverFile(null);
                    setCoverPreview(null);
                  }}
                  className="px-4 py-2 rounded-xl border border-gray-200 text-xs font-bold text-gray-600 hover:bg-gray-50 transition-all cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  disabled={!coverPreview || uploadingCover}
                  onClick={handleSaveCoverImage}
                  className="px-5 py-2 rounded-xl bg-[#7655C9] hover:bg-[#6442B5] text-white text-xs font-bold transition-all shadow-xs disabled:opacity-50 disabled:cursor-not-allowed flex items-center gap-1.5 cursor-pointer"
                >
                  {uploadingCover ? (
                    <span>Uploading...</span>
                  ) : (
                    <>
                      <CheckCircle2 size={14} />
                      <span>Save Cover Image</span>
                    </>
                  )}
                </button>
              </div>
            </div>
          </div>
        )}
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
