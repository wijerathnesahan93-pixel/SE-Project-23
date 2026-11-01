'use client';

import React, { useState, useEffect, useMemo } from 'react';
import Link from 'next/link';
import {
  BookOpen,
  Plus,
  Search,
  UserCheck,
  GraduationCap,
  Sparkles,
  Layers,
  Image as ImageIcon,
  CheckCircle2,
  AlertCircle,
  X,
  ExternalLink,
  ChevronRight,
  Filter,
} from 'lucide-react';
import { AdminSidebar } from '@/components/admin/AdminSidebar';
import { AdminHeader } from '@/components/admin/AdminHeader';
import { fetchAPI } from '@/lib/api';

interface SubjectItem {
  id: string;
  name: string;
  code: string;
  description: string | null;
  exam_board: string;
  key_stage: string;
  pathway: string | null;
  cover_image_url: string | null;
  teacher_count: number;
  teacher_names: string;
}

interface TeacherOption {
  id: string;
  name: string;
  email: string;
}

interface ClassOption {
  id: string;
  name: string;
}

const KEY_STAGE_LABELS: Record<string, string> = {
  ALL: 'All Key Stages',
  KS1_KS2: 'Primary (KS1 & KS2)',
  KS3: 'Lower Secondary (KS3)',
  KS4: 'Upper Secondary / IGCSE (KS4)',
  KS5: 'Advanced Level (KS5)',
};

export default function AdminSubjectsPage() {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [subjects, setSubjects] = useState<SubjectItem[]>([]);
  const [teachers, setTeachers] = useState<TeacherOption[]>([]);
  const [classes, setClasses] = useState<ClassOption[]>([]);
  const [loading, setLoading] = useState(true);

  // Filters
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedKeyStage, setSelectedKeyStage] = useState('ALL');

  // Modals
  const [isCreateOpen, setIsCreateOpen] = useState(false);
  const [isAssignOpen, setIsAssignOpen] = useState(false);
  const [isCoverModalOpen, setIsCoverModalOpen] = useState(false);
  const [targetSubject, setTargetSubject] = useState<SubjectItem | null>(null);

  // Form states
  const [formName, setFormName] = useState('');
  const [formCode, setFormCode] = useState('');
  const [formDescription, setFormDescription] = useState('');
  const [formKeyStage, setFormKeyStage] = useState('KS4');
  const [formExamBoard, setFormExamBoard] = useState('Cambridge CAIE');
  const [formCoverUrl, setFormCoverUrl] = useState('');
  const [selectedTeacherId, setSelectedTeacherId] = useState('');
  const [selectedClassId, setSelectedClassId] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  const showToast = (msg: string) => {
    setToastMessage(msg);
    setTimeout(() => setToastMessage(null), 4000);
  };

  const loadData = async () => {
    setLoading(true);
    try {
      const [subjRes, teachRes, classRes] = await Promise.all([
        fetchAPI<any>('/admin/subjects'),
        fetchAPI<any>('/admin/users?role=TEACHER'),
        fetchAPI<any>('/admin/classes-init-data'),
      ]);

      if (subjRes.success && Array.isArray(subjRes.data?.subjects)) {
        setSubjects(subjRes.data.subjects);
      }
      if (teachRes.success && Array.isArray(teachRes.data?.users)) {
        setTeachers(
          teachRes.data.users.map((u: any) => ({
            id: u.id,
            name: `${u.firstName || ''} ${u.lastName || ''}`.trim() || u.email,
            email: u.email,
          }))
        );
      }
      if (classRes.success && Array.isArray(classRes.data?.classes)) {
        setClasses(
          classRes.data.classes.map((c: any) => ({
            id: c.id,
            name: c.customName || c.name,
          }))
        );
      }
    } catch (err) {
      console.error('Failed to load admin subjects data:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  // Filtered list
  const filteredSubjects = useMemo(() => {
    return subjects.filter((s) => {
      const matchesSearch =
        s.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
        s.code.toLowerCase().includes(searchQuery.toLowerCase()) ||
        (s.teacher_names && s.teacher_names.toLowerCase().includes(searchQuery.toLowerCase()));

      const matchesKS = selectedKeyStage === 'ALL' || s.key_stage === selectedKeyStage;
      return matchesSearch && matchesKS;
    });
  }, [subjects, searchQuery, selectedKeyStage]);

  // Handle Create Subject
  const handleCreateSubject = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!formName.trim() || !formCode.trim()) return;

    setSubmitting(true);
    try {
      const res = await fetchAPI<any>('/admin/subjects', {
        method: 'POST',
        body: JSON.stringify({
          name: formName.trim(),
          code: formCode.trim().toUpperCase(),
          description: formDescription.trim(),
          keyStage: formKeyStage,
          examBoard: formExamBoard,
          coverImageUrl: formCoverUrl.trim() || null,
        }),
      });

      if (res.success && res.data) {
        showToast(`Subject "${formName}" created successfully!`);
        setIsCreateOpen(false);
        setFormName('');
        setFormCode('');
        setFormDescription('');
        setFormCoverUrl('');
        loadData();
      } else {
        alert(res.error?.message || 'Failed to create subject.');
      }
    } catch (err: any) {
      alert(err?.message || 'Error creating subject');
    } finally {
      setSubmitting(false);
    }
  };

  // Handle Assign Teacher
  const handleAssignTeacher = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!targetSubject || !selectedTeacherId) return;

    setSubmitting(true);
    try {
      const res = await fetchAPI<any>(`/admin/subjects/${targetSubject.id}/assign-teacher`, {
        method: 'POST',
        body: JSON.stringify({
          teacherId: selectedTeacherId,
          classId: selectedClassId || undefined,
        }),
      });

      if (res.success) {
        showToast(`Teacher assigned to "${targetSubject.name}" successfully!`);
        setIsAssignOpen(false);
        setSelectedTeacherId('');
        setSelectedClassId('');
        loadData();
      } else {
        alert(res.error?.message || 'Failed to assign teacher.');
      }
    } catch (err: any) {
      alert(err?.message || 'Error assigning teacher');
    } finally {
      setSubmitting(false);
    }
  };

  // Handle Update Cover Image
  const handleUpdateCover = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!targetSubject) return;

    setSubmitting(true);
    try {
      const res = await fetchAPI<any>(`/admin/subjects/${targetSubject.id}`, {
        method: 'PATCH',
        body: JSON.stringify({
          coverImageUrl: formCoverUrl.trim() || null,
        }),
      });

      if (res.success) {
        showToast(`Cover image updated for "${targetSubject.name}"!`);
        setIsCoverModalOpen(false);
        setFormCoverUrl('');
        loadData();
      } else {
        alert(res.error?.message || 'Failed to update cover image.');
      }
    } catch (err: any) {
      alert(err?.message || 'Error updating cover image');
    } finally {
      setSubmitting(false);
    }
  };

  const totalTeachersAllocated = subjects.reduce((sum, s) => sum + (s.teacher_count > 0 ? 1 : 0), 0);

  return (
    <div className="min-h-screen bg-[#F8F9FC] flex overflow-x-clip select-none">
      <AdminSidebar
        mobileOpen={mobileMenuOpen}
        onCloseMobile={() => setMobileMenuOpen(false)}
        activeRoute="/admin/subjects"
      />

      <div className="flex-1 lg:pl-[240px] flex flex-col min-w-0">
        <AdminHeader
          onOpenMobileMenu={() => setMobileMenuOpen(true)}
          breadcrumbCurrent="Subjects & Curriculum"
        />

        {/* Toast Alert */}
        {toastMessage && (
          <div className="fixed bottom-6 right-6 z-50 bg-[#1F2937] text-white text-xs font-bold px-4 py-3 rounded-xl shadow-xl flex items-center gap-2 border border-purple-500/30 animate-bounce">
            <CheckCircle2 size={16} className="text-emerald-400" />
            <span>{toastMessage}</span>
          </div>
        )}

        <main className="p-4 sm:p-6 lg:p-8 max-w-7xl mx-auto w-full space-y-6">
          {/* Header & Main CTA */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div>
              <h1 className="text-2xl sm:text-3xl font-extrabold text-[#1F2937] tracking-tight">
                Subjects & Curriculum
              </h1>
              <p className="text-xs sm:text-sm text-[#6B7280] mt-1">
                Create curriculum strands, customize subject cover images, and assign qualified teachers
              </p>
            </div>

            <button
              type="button"
              onClick={() => {
                setFormName('');
                setFormCode('');
                setFormDescription('');
                setFormCoverUrl('');
                setIsCreateOpen(true);
              }}
              className="inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl bg-[var(--brand-primary,#7655C9)] text-white text-xs font-bold hover:opacity-90 transition-all shadow-xs active:scale-95 shrink-0"
            >
              <Plus size={16} />
              <span>Create New Subject</span>
            </button>
          </div>

          {/* Top KPI Cards */}
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="bg-white border border-[#EAE7F0] rounded-2xl p-4 shadow-2xs">
              <p className="text-[11px] font-semibold text-gray-500">Total Curriculum Strands</p>
              <p className="text-2xl font-black text-[#1F2937] mt-1">{subjects.length}</p>
              <p className="text-[10px] text-gray-400 mt-0.5">Active across all school pathways</p>
            </div>
            <div className="bg-white border border-[#EAE7F0] rounded-2xl p-4 shadow-2xs">
              <p className="text-[11px] font-semibold text-gray-500">Subjects with Teachers</p>
              <p className="text-2xl font-black text-[#7655C9] mt-1">{totalTeachersAllocated}</p>
              <p className="text-[10px] text-emerald-600 font-semibold mt-0.5">
                {Math.round((totalTeachersAllocated / (subjects.length || 1)) * 100)}% Faculty Allocated
              </p>
            </div>
            <div className="bg-white border border-[#EAE7F0] rounded-2xl p-4 shadow-2xs">
              <p className="text-[11px] font-semibold text-gray-500">Available Faculty</p>
              <p className="text-2xl font-black text-[#1F2937] mt-1">{teachers.length}</p>
              <p className="text-[10px] text-gray-400 mt-0.5">Registered teacher accounts</p>
            </div>
            <div className="bg-white border border-[#EAE7F0] rounded-2xl p-4 shadow-2xs">
              <p className="text-[11px] font-semibold text-gray-500">Class Cohorts</p>
              <p className="text-2xl font-black text-[#1F2937] mt-1">{classes.length}</p>
              <p className="text-[10px] text-gray-400 mt-0.5">Active academic groups</p>
            </div>
          </div>

          {/* Search Bar & Key Stage Filter Tabs */}
          <div className="bg-white border border-[#EAE7F0] rounded-2xl p-4 shadow-2xs space-y-3">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              {/* Search input */}
              <div className="relative flex-1 max-w-md">
                <Search size={16} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-gray-400" />
                <input
                  type="text"
                  placeholder="Search by subject name, code, or teacher..."
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  className="w-full pl-9 pr-4 py-2 bg-[#F8F9FC] border border-[#EAE7F0] rounded-xl text-xs text-gray-800 placeholder-gray-400 focus:outline-none focus:ring-1 focus:ring-[var(--brand-primary,#7655C9)]"
                />
              </div>

              {/* Counter */}
              <p className="text-xs font-semibold text-gray-500 shrink-0">
                Showing <strong className="text-gray-800">{filteredSubjects.length}</strong> of {subjects.length} subjects
              </p>
            </div>

            {/* Key Stage Filter Tabs */}
            <div className="flex items-center gap-2 overflow-x-auto pt-1 pb-0.5">
              {Object.entries(KEY_STAGE_LABELS).map(([k, label]) => (
                <button
                  key={k}
                  type="button"
                  onClick={() => setSelectedKeyStage(k)}
                  className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all whitespace-nowrap shrink-0 ${
                    selectedKeyStage === k
                      ? 'bg-[var(--brand-primary,#7655C9)] text-white shadow-2xs'
                      : 'bg-[#F8F9FC] border border-[#EAE7F0] text-gray-600 hover:bg-gray-100'
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>
          </div>

          {/* Subjects Grid */}
          {loading ? (
            <div className="p-16 text-center bg-white rounded-2xl border border-gray-100">
              <div className="w-8 h-8 border-2 border-[#7655C9] border-t-transparent rounded-full animate-spin mx-auto" />
              <p className="text-xs font-semibold text-gray-500 mt-3">Loading curriculum subjects...</p>
            </div>
          ) : filteredSubjects.length === 0 ? (
            <div className="p-16 text-center bg-white rounded-2xl border border-dashed border-gray-200 space-y-3">
              <BookOpen size={32} className="mx-auto text-gray-400" />
              <h3 className="text-sm font-bold text-gray-800">No Subjects Found</h3>
              <p className="text-xs text-gray-500">
                {searchQuery || selectedKeyStage !== 'ALL'
                  ? 'No subjects match your selected filters. Try searching for another term.'
                  : 'Get started by creating your first curriculum subject.'}
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
              {filteredSubjects.map((subj) => (
                <div
                  key={subj.id}
                  className="group bg-white rounded-2xl sm:rounded-3xl border border-[#EAE7F0] hover:border-[#DDD6FE] transition-all hover:shadow-md flex flex-col justify-between overflow-hidden"
                >
                  <div>
                    {/* Cover Image Banner */}
                    <div className="relative h-36 bg-[#7655C9] overflow-hidden flex items-center justify-center">
                      {subj.cover_image_url ? (
                        <>
                          <img
                            src={subj.cover_image_url}
                            alt={subj.name}
                            className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-105"
                            loading="lazy"
                          />
                          <div className="absolute inset-0 bg-gradient-to-t from-black/60 via-[#7655C9]/20 to-transparent pointer-events-none" />
                        </>
                      ) : (
                        <div className="w-full h-full bg-gradient-to-tr from-[#7655C9] to-[#9B82DB]" />
                      )}

                      {/* Top Chips */}
                      <div className="absolute top-3 left-3 right-3 flex items-center justify-between">
                        <span className="px-2.5 py-1 rounded-lg text-[10px] font-black bg-white/95 text-[#7655C9] shadow-xs backdrop-blur-xs">
                          CODE: {subj.code}
                        </span>

                        <button
                          type="button"
                          onClick={() => {
                            setTargetSubject(subj);
                            setFormCoverUrl(subj.cover_image_url || '');
                            setIsCoverModalOpen(true);
                          }}
                          className="px-2 py-1 rounded-lg bg-black/40 hover:bg-black/60 text-white text-[10px] font-bold backdrop-blur-xs flex items-center gap-1 transition-colors"
                          title="Change Cover Image"
                        >
                          <ImageIcon size={11} />
                          <span>Cover</span>
                        </button>
                      </div>

                      {/* Key Stage Badge on bottom left */}
                      <div className="absolute bottom-2.5 left-3">
                        <span className="px-2 py-0.5 rounded-md text-[9px] font-extrabold uppercase bg-black/40 text-white backdrop-blur-xs">
                          {subj.key_stage || 'KS4'} • {subj.exam_board || 'CAIE'}
                        </span>
                      </div>
                    </div>

                    {/* Content Details */}
                    <div className="p-5 space-y-3">
                      <div>
                        <h3 className="text-base font-bold text-[#1F2937] line-clamp-1 group-hover:text-[#7655C9] transition-colors">
                          {subj.name}
                        </h3>
                        <p className="text-xs text-gray-500 mt-1 line-clamp-2 leading-relaxed">
                          {subj.description || 'Official curriculum syllabus and learning materials.'}
                        </p>
                      </div>

                      {/* Faculty Allocation Status */}
                      <div className="pt-2 border-t border-gray-100 flex items-center justify-between text-xs">
                        <div className="min-w-0 pr-2">
                          <p className="text-[10px] font-bold text-gray-400 uppercase">Assigned Faculty</p>
                          <p className="text-xs font-bold text-gray-800 truncate mt-0.5">
                            {subj.teacher_names || 'No teacher allocated'}
                          </p>
                        </div>

                        {subj.teacher_count > 0 ? (
                          <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-50 text-emerald-700 border border-emerald-200 shrink-0">
                            {subj.teacher_count} Teacher{subj.teacher_count > 1 ? 's' : ''}
                          </span>
                        ) : (
                          <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-amber-50 text-amber-700 border border-amber-200 shrink-0">
                            Unallocated
                          </span>
                        )}
                      </div>
                    </div>
                  </div>

                  {/* Footer Actions */}
                  <div className="p-4 bg-gray-50/70 border-t border-gray-100 flex items-center justify-between gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        setTargetSubject(subj);
                        setSelectedTeacherId('');
                        setSelectedClassId('');
                        setIsAssignOpen(true);
                      }}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-white border border-[#EAE7F0] hover:border-[#7655C9] text-xs font-bold text-gray-700 hover:text-[#7655C9] transition-all shadow-2xs active:scale-95"
                    >
                      <UserCheck size={13} />
                      <span>Assign Teacher</span>
                    </button>

                    <Link
                      href={`/admin/classes`}
                      className="text-[11px] font-bold text-[#7655C9] hover:underline inline-flex items-center gap-1"
                    >
                      <span>Classes</span>
                      <ChevronRight size={12} />
                    </Link>
                  </div>
                </div>
              ))}
            </div>
          )}
        </main>
      </div>

      {/* MODAL 1: Create New Subject */}
      {isCreateOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/40 backdrop-blur-xs">
          <div className="bg-white rounded-3xl max-w-lg w-full p-6 sm:p-7 shadow-2xl border border-gray-200 space-y-5">
            <div className="flex items-start justify-between border-b border-gray-100 pb-3">
              <div>
                <h3 className="text-lg font-bold text-[#1F2937]">Create New Subject</h3>
                <p className="text-xs text-gray-500">Define a new syllabus strand and curriculum code</p>
              </div>
              <button
                type="button"
                onClick={() => setIsCreateOpen(false)}
                className="text-gray-400 hover:text-gray-700 p-1"
              >
                <X size={18} />
              </button>
            </div>

            <form onSubmit={handleCreateSubject} className="space-y-4">
              <div>
                <label className="text-xs font-bold text-gray-700 block mb-1">
                  Subject Full Name *
                </label>
                <input
                  type="text"
                  required
                  placeholder="e.g. Cambridge IGCSE Environmental Management"
                  value={formName}
                  onChange={(e) => setFormName(e.target.value)}
                  className="w-full text-xs p-3 rounded-xl border border-gray-200 focus:outline-none focus:ring-1 focus:ring-[var(--brand-primary,#7655C9)] font-medium text-gray-800"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="text-xs font-bold text-gray-700 block mb-1">
                    Subject Code *
                  </label>
                  <input
                    type="text"
                    required
                    placeholder="e.g. 0680"
                    value={formCode}
                    onChange={(e) => setFormCode(e.target.value)}
                    className="w-full text-xs p-3 rounded-xl border border-gray-200 focus:outline-none focus:ring-1 focus:ring-[var(--brand-primary,#7655C9)] font-bold uppercase text-gray-800"
                  />
                </div>

                <div>
                  <label className="text-xs font-bold text-gray-700 block mb-1">
                    Key Stage
                  </label>
                  <select
                    value={formKeyStage}
                    onChange={(e) => setFormKeyStage(e.target.value)}
                    className="w-full text-xs p-3 rounded-xl border border-gray-200 focus:outline-none focus:ring-1 focus:ring-[var(--brand-primary,#7655C9)] font-medium text-gray-800"
                  >
                    <option value="KS1_KS2">Primary (KS1 & KS2)</option>
                    <option value="KS3">Lower Secondary (KS3)</option>
                    <option value="KS4">Upper Secondary / IGCSE (KS4)</option>
                    <option value="KS5">Advanced Level (KS5)</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="text-xs font-bold text-gray-700 block mb-1">
                  Exam Board / Accreditation
                </label>
                <input
                  type="text"
                  placeholder="e.g. Cambridge CAIE, Edexcel, National"
                  value={formExamBoard}
                  onChange={(e) => setFormExamBoard(e.target.value)}
                  className="w-full text-xs p-3 rounded-xl border border-gray-200 focus:outline-none focus:ring-1 focus:ring-[var(--brand-primary,#7655C9)] font-medium text-gray-800"
                />
              </div>

              <div>
                <label className="text-xs font-bold text-gray-700 block mb-1">
                  Cover Image URL (Optional)
                </label>
                <input
                  type="url"
                  placeholder="https://images.unsplash.com/photo-..."
                  value={formCoverUrl}
                  onChange={(e) => setFormCoverUrl(e.target.value)}
                  className="w-full text-xs p-3 rounded-xl border border-gray-200 focus:outline-none focus:ring-1 focus:ring-[var(--brand-primary,#7655C9)] font-medium text-gray-800"
                />
                <p className="text-[10px] text-gray-400 mt-1">
                  Leave blank to auto-use our curated educational banner with brand overlay
                </p>
              </div>

              <div>
                <label className="text-xs font-bold text-gray-700 block mb-1">
                  Syllabus Description
                </label>
                <textarea
                  rows={2}
                  placeholder="Brief curriculum overview or objectives..."
                  value={formDescription}
                  onChange={(e) => setFormDescription(e.target.value)}
                  className="w-full text-xs p-3 rounded-xl border border-gray-200 focus:outline-none focus:ring-1 focus:ring-[var(--brand-primary,#7655C9)] font-medium text-gray-800"
                />
              </div>

              <div className="flex items-center justify-end gap-3 pt-3 border-t border-gray-100">
                <button
                  type="button"
                  onClick={() => setIsCreateOpen(false)}
                  className="px-4 py-2 text-xs font-semibold text-gray-600 hover:bg-gray-100 rounded-xl"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="px-5 py-2 rounded-xl bg-[var(--brand-primary,#7655C9)] text-white text-xs font-bold hover:opacity-90 disabled:opacity-50"
                >
                  {submitting ? 'Creating...' : 'Create Subject'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL 2: Assign Teacher to Subject */}
      {isAssignOpen && targetSubject && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/40 backdrop-blur-xs">
          <div className="bg-white rounded-3xl max-w-md w-full p-6 sm:p-7 shadow-2xl border border-gray-200 space-y-5">
            <div className="flex items-start justify-between border-b border-gray-100 pb-3">
              <div>
                <h3 className="text-lg font-bold text-[#1F2937]">Assign Faculty Teacher</h3>
                <p className="text-xs text-gray-500">{targetSubject.name} ({targetSubject.code})</p>
              </div>
              <button
                type="button"
                onClick={() => setIsAssignOpen(false)}
                className="text-gray-400 hover:text-gray-700 p-1"
              >
                <X size={18} />
              </button>
            </div>

            <form onSubmit={handleAssignTeacher} className="space-y-4">
              <div>
                <label className="text-xs font-bold text-gray-700 block mb-1">
                  Select Qualified Teacher *
                </label>
                <select
                  required
                  value={selectedTeacherId}
                  onChange={(e) => setSelectedTeacherId(e.target.value)}
                  className="w-full text-xs p-3 rounded-xl border border-gray-200 focus:outline-none focus:ring-1 focus:ring-[var(--brand-primary,#7655C9)] font-bold text-gray-800"
                >
                  <option value="">-- Choose a teacher from faculty --</option>
                  {teachers.map((t) => (
                    <option key={t.id} value={t.id}>
                      {t.name} ({t.email})
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="text-xs font-bold text-gray-700 block mb-1">
                  Target Academic Class Cohort (Optional)
                </label>
                <select
                  value={selectedClassId}
                  onChange={(e) => setSelectedClassId(e.target.value)}
                  className="w-full text-xs p-3 rounded-xl border border-gray-200 focus:outline-none focus:ring-1 focus:ring-[var(--brand-primary,#7655C9)] font-medium text-gray-800"
                >
                  <option value="">-- All Classes / General Faculty Allocation --</option>
                  {classes.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name}
                    </option>
                  ))}
                </select>
                <p className="text-[10px] text-gray-400 mt-1">
                  Selecting a class auto-enrolls all students of that cohort into this subject.
                </p>
              </div>

              <div className="flex items-center justify-end gap-3 pt-3 border-t border-gray-100">
                <button
                  type="button"
                  onClick={() => setIsAssignOpen(false)}
                  className="px-4 py-2 text-xs font-semibold text-gray-600 hover:bg-gray-100 rounded-xl"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submitting || !selectedTeacherId}
                  className="px-5 py-2 rounded-xl bg-[var(--brand-primary,#7655C9)] text-white text-xs font-bold hover:opacity-90 disabled:opacity-50"
                >
                  {submitting ? 'Assigning...' : 'Assign Teacher'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL 3: Update Cover Image */}
      {isCoverModalOpen && targetSubject && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/40 backdrop-blur-xs">
          <div className="bg-white rounded-3xl max-w-md w-full p-6 sm:p-7 shadow-2xl border border-gray-200 space-y-5">
            <div className="flex items-start justify-between border-b border-gray-100 pb-3">
              <div>
                <h3 className="text-lg font-bold text-[#1F2937]">Subject Cover Image</h3>
                <p className="text-xs text-gray-500">{targetSubject.name}</p>
              </div>
              <button
                type="button"
                onClick={() => setIsCoverModalOpen(false)}
                className="text-gray-400 hover:text-gray-700 p-1"
              >
                <X size={18} />
              </button>
            </div>

            <form onSubmit={handleUpdateCover} className="space-y-4">
              <div>
                <label className="text-xs font-bold text-gray-700 block mb-1">
                  Cover Image URL
                </label>
                <input
                  type="url"
                  placeholder="https://images.unsplash.com/..."
                  value={formCoverUrl}
                  onChange={(e) => setFormCoverUrl(e.target.value)}
                  className="w-full text-xs p-3 rounded-xl border border-gray-200 focus:outline-none focus:ring-1 focus:ring-[var(--brand-primary,#7655C9)] font-medium text-gray-800"
                />
              </div>

              {formCoverUrl && (
                <div className="h-32 rounded-xl overflow-hidden border border-gray-200 relative">
                  <img
                    src={formCoverUrl}
                    alt="Preview"
                    className="w-full h-full object-cover"
                    onError={(e) => {
                      (e.currentTarget as HTMLImageElement).src = 'https://images.unsplash.com/photo-1635070041078-e363dbe005cb?w=600';
                    }}
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-black/40 to-transparent flex items-end p-2 text-white text-[10px] font-bold">
                    Live Preview
                  </div>
                </div>
              )}

              <div className="flex items-center justify-end gap-3 pt-3 border-t border-gray-100">
                <button
                  type="button"
                  onClick={() => setIsCoverModalOpen(false)}
                  className="px-4 py-2 text-xs font-semibold text-gray-600 hover:bg-gray-100 rounded-xl"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="px-5 py-2 rounded-xl bg-[var(--brand-primary,#7655C9)] text-white text-xs font-bold hover:opacity-90 disabled:opacity-50"
                >
                  {submitting ? 'Saving...' : 'Save Cover Image'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
