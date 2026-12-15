'use client';

import React, { useState, useEffect, useMemo } from 'react';
import { BookOpen, Plus, Search, Users, GraduationCap, X, Eye } from 'lucide-react';
import { fetchAPI } from '@/lib/api';

interface SubjectItem {
  id: string;
  name: string;
  code: string;
  description?: string;
  exam_board?: string;
  key_stage?: string;
  pathway?: string;
  is_active: boolean;
  teacher_count?: number;
  teacher_names?: string;
  created_at?: string;
}

interface SubjectDetailModalData {
  subject: SubjectItem;
  students: {
    student_id: string;
    first_name: string;
    last_name: string;
    email: string;
    enrollment_status: string;
    enrolled_at: string;
    cohort_name: string;
    level_name: string;
  }[];
  teachers: {
    assignment_id: string;
    teacher_id: string;
    teacher_name: string;
    teacher_email: string;
    class_cohort_name: string;
  }[];
}

export const SubjectsTab: React.FC = () => {
  const [subjects, setSubjects] = useState<SubjectItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [stageFilter, setStageFilter] = useState('ALL');
  const [statusFilter, setStatusFilter] = useState<'ALL' | 'ACTIVE' | 'INACTIVE'>('ALL');

  // Create subject modal
  const [isCreateOpen, setIsCreateOpen] = useState(false);
  const [name, setName] = useState('');
  const [code, setCode] = useState('');
  const [keyStage, setKeyStage] = useState('KS4');
  const [examBoard, setExamBoard] = useState('CAIE');
  const [pathway, setPathway] = useState('');
  const [description, setDescription] = useState('');
  const [createError, setCreateError] = useState('');
  const [saving, setSaving] = useState(false);

  // Subject enrollment/detail modal
  const [detailModalData, setDetailModalData] = useState<SubjectDetailModalData | null>(null);
  const [, setLoadingDetails] = useState(false);

  const loadSubjects = async () => {
    setLoading(true);
    try {
      const res = await fetchAPI<{ subjects: SubjectItem[] }>('/admin/subjects');
      if (res.success && Array.isArray(res.data?.subjects)) {
        setSubjects(res.data.subjects);
      }
    } catch (err) {
      console.warn('Could not load subjects:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadSubjects();
  }, []);

  const handleToggleStatus = async (sbj: SubjectItem) => {
    const nextStatus = !sbj.is_active;
    try {
      await fetchAPI(`/admin/subjects/${sbj.id}/status`, {
        method: 'PATCH',
        body: JSON.stringify({ isActive: nextStatus }),
      });
      setSubjects((prev) =>
        prev.map((s) => (s.id === sbj.id ? { ...s, is_active: nextStatus } : s))
      );
    } catch (err: unknown) {
      alert(err instanceof Error ? err.message : 'Failed to toggle status.');
    }
  };

  const handleViewDetails = async (sbj: SubjectItem) => {
    setLoadingDetails(true);
    try {
      const res = await fetchAPI<SubjectDetailModalData>(`/admin/subjects/${sbj.id}/enrollments`);
      if (res.success && res.data) {
        setDetailModalData(res.data);
      }
    } catch (err) {
      console.warn('Failed to load subject details:', err);
    } finally {
      setLoadingDetails(false);
    }
  };

  const handleCreateSubject = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim() || !code.trim()) {
      setCreateError('Subject name and code are required.');
      return;
    }
    setSaving(true);
    setCreateError('');

    try {
      const res = await fetchAPI<unknown>('/admin/subjects', {
        method: 'POST',
        body: JSON.stringify({
          name: name.trim(),
          code: code.trim().toUpperCase(),
          keyStage,
          examBoard,
          pathway: pathway.trim() || null,
          description: description.trim() || null,
        }),
      });

      if (res.success) {
        setIsCreateOpen(false);
        setName('');
        setCode('');
        setPathway('');
        setDescription('');
        loadSubjects();
      } else {
        setCreateError(res.error?.message || 'Failed to create subject.');
      }
    } catch (err: unknown) {
      setCreateError(err instanceof Error ? err.message : 'Request failed.');
    } finally {
      setSaving(false);
    }
  };

  const filteredSubjects = useMemo(() => {
    return subjects.filter((s) => {
      const q = search.toLowerCase().trim();
      const matchSearch =
        !q ||
        s.name.toLowerCase().includes(q) ||
        s.code.toLowerCase().includes(q) ||
        (s.pathway && s.pathway.toLowerCase().includes(q));

      const matchStage = stageFilter === 'ALL' || s.key_stage === stageFilter;
      const matchStatus =
        statusFilter === 'ALL' ||
        (statusFilter === 'ACTIVE' && s.is_active) ||
        (statusFilter === 'INACTIVE' && !s.is_active);

      return matchSearch && matchStage && matchStatus;
    });
  }, [subjects, search, stageFilter, statusFilter]);

  return (
    <div className="space-y-6 animate-in fade-in duration-200">
      {/* Top Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-white p-6 rounded-2xl border border-[#EAE7F0] shadow-2xs">
        <div>
          <div className="flex items-center gap-2">
            <span className="w-8 h-8 rounded-xl bg-[var(--brand-soft,#F0EBFA)] text-[var(--brand-primary,#7655C9)] flex items-center justify-center font-bold">
              <BookOpen size={18} />
            </span>
            <h2 className="text-lg font-bold text-[#24212D]">
              Cambridge & Academy Subjects Catalog
            </h2>
          </div>
          <p className="text-xs text-[#777386] mt-1">
            Manage reusable Cambridge &amp; academy subjects (codes, key stages, active status) and inspect rosters. Assign subjects to classes &amp; students inside the Classes, Terms &amp; Students tab.
          </p>
        </div>

        <button
          type="button"
          onClick={() => setIsCreateOpen(true)}
          className="flex items-center gap-1.5 px-4 py-2.5 bg-[var(--brand-primary,#7655C9)] hover:bg-[var(--brand-strong,#6543B5)] text-white text-xs font-bold rounded-xl transition-all shadow-2xs shrink-0 cursor-pointer"
        >
          <Plus size={16} />
          <span>Add New Subject</span>
        </button>
      </div>

      {/* Filters Bar */}
      <div className="flex flex-col sm:flex-row items-center gap-3 bg-white p-4 rounded-2xl border border-[#EAE7F0] shadow-2xs">
        <div className="w-full sm:flex-1 flex items-center gap-2 px-3.5 py-2 bg-[#F7F6FA] border border-[#EAE7F0] rounded-xl focus-within:bg-white focus-within:border-[var(--brand-primary,#7655C9)] transition-all">
          <Search size={15} className="text-[#777386]" />
          <input
            type="text"
            placeholder="Search subject name, code, or pathway..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="w-full bg-transparent border-none outline-none text-xs text-[#24212D] placeholder-[#777386]"
          />
        </div>

        <div className="flex items-center gap-2 w-full sm:w-auto">
          <select
            value={stageFilter}
            onChange={(e) => setStageFilter(e.target.value)}
            className="px-3 py-2 bg-[#F7F6FA] border border-[#EAE7F0] rounded-xl text-xs font-semibold text-[#24212D] outline-none"
          >
            <option value="ALL">All Key Stages</option>
            <option value="KS1_KS2">Cambridge Primary (KS1–2)</option>
            <option value="KS3">Lower Secondary (KS3)</option>
            <option value="KS4">Upper Secondary / IGCSE (KS4)</option>
            <option value="KS5">Advanced / AS & A Level (KS5)</option>
          </select>

          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value as 'ALL' | 'ACTIVE' | 'INACTIVE')}
            className="px-3 py-2 bg-[#F7F6FA] border border-[#EAE7F0] rounded-xl text-xs font-semibold text-[#24212D] outline-none"
          >
            <option value="ALL">All Status</option>
            <option value="ACTIVE">Active Only</option>
            <option value="INACTIVE">Inactive Only</option>
          </select>
        </div>
      </div>

      {/* Subjects Table */}
      <div className="bg-white rounded-2xl border border-[#EAE7F0] overflow-hidden shadow-2xs">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-[#FAF9FD] border-b border-[#EAE7F0] text-[11px] font-bold uppercase tracking-wider text-[#777386]">
                <th className="py-3 px-4">Syllabus Code</th>
                <th className="py-3 px-4">Subject Name</th>
                <th className="py-3 px-4">Key Stage & Pathway</th>
                <th className="py-3 px-4">Exam Board</th>
                <th className="py-3 px-4">Status</th>
                <th className="py-3 px-4 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#F0EDF5] text-xs">
              {loading ? (
                <tr>
                  <td colSpan={6} className="text-center py-10 text-[#777386]">
                    Loading subjects...
                  </td>
                </tr>
              ) : filteredSubjects.length === 0 ? (
                <tr>
                  <td colSpan={6} className="text-center py-10 text-[#777386]">
                    No subjects match your filter criteria.
                  </td>
                </tr>
              ) : (
                filteredSubjects.map((sbj) => (
                  <tr key={sbj.id} className="hover:bg-[#FAF9FD] transition-colors">
                    <td className="py-3 px-4">
                      <span className="font-mono text-xs font-extrabold px-2 py-1 rounded-lg bg-[var(--brand-soft,#F0EBFA)] text-[var(--brand-primary,#7655C9)]">
                        {sbj.code}
                      </span>
                    </td>
                    <td className="py-3 px-4">
                      <p className="font-bold text-[#24212D]">{sbj.name}</p>
                      {sbj.description && (
                        <p className="text-[11px] text-[#777386] truncate max-w-xs">{sbj.description}</p>
                      )}
                    </td>
                    <td className="py-3 px-4">
                      <div className="flex items-center gap-1.5 flex-wrap">
                        <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-[#F7F6FA] text-[var(--brand-primary,#7655C9)] border border-[#EAE7F0]">
                          {sbj.key_stage || 'KS4'}
                        </span>
                        {sbj.pathway && (
                          <span className="text-[11px] text-[#777386]">{sbj.pathway}</span>
                        )}
                      </div>
                    </td>
                    <td className="py-3 px-4">
                      <span className="text-xs font-semibold text-[#24212D]">
                        {sbj.exam_board || 'CAIE'}
                      </span>
                    </td>
                    <td className="py-3 px-4">
                      <button
                        type="button"
                        onClick={() => handleToggleStatus(sbj)}
                        className={`text-[10px] font-bold px-2 py-0.5 rounded-full border transition-colors cursor-pointer ${
                          sbj.is_active
                            ? 'bg-emerald-50 text-emerald-700 border-emerald-200 hover:bg-emerald-100'
                            : 'bg-gray-100 text-gray-600 border-gray-300 hover:bg-gray-200'
                        }`}
                      >
                        {sbj.is_active ? 'Active' : 'Inactive'}
                      </button>
                    </td>
                    <td className="py-3 px-4 text-right">
                      <button
                        type="button"
                        onClick={() => handleViewDetails(sbj)}
                        className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-semibold text-[var(--brand-primary,#7655C9)] hover:bg-[var(--brand-soft,#F0EBFA)] rounded-lg transition-colors cursor-pointer"
                        title="View Roster & Faculty"
                      >
                        <Eye size={13} />
                        <span>Roster</span>
                      </button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Roster & Details Modal */}
      {detailModalData && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/40 backdrop-blur-xs animate-in fade-in duration-200">
          <div className="bg-white rounded-2xl w-full max-w-2xl shadow-2xl border border-[#EAE7F0] overflow-hidden max-h-[85vh] flex flex-col">
            <div className="flex items-center justify-between px-6 py-4 border-b border-[#EAE7F0]">
              <div className="flex items-center gap-2.5">
                <span className="font-mono text-xs font-extrabold px-2 py-1 rounded-lg bg-[var(--brand-soft,#F0EBFA)] text-[var(--brand-primary,#7655C9)]">
                  {detailModalData.subject.code}
                </span>
                <div>
                  <h3 className="text-sm font-bold text-[#24212D]">{detailModalData.subject.name}</h3>
                  <p className="text-[11px] text-[#777386]">Enrolled Students & Faculty Allocations</p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setDetailModalData(null)}
                className="p-1.5 text-[#777386] hover:text-[#24212D] rounded-lg"
              >
                <X size={16} />
              </button>
            </div>

            <div className="p-6 overflow-y-auto space-y-6">
              {/* Teachers Section */}
              <div>
                <h4 className="text-xs font-bold uppercase tracking-wider text-[#24212D] mb-2 flex items-center gap-1.5">
                  <Users size={14} className="text-[var(--brand-primary,#7655C9)]" />
                  Assigned Faculty ({detailModalData.teachers.length})
                </h4>
                {detailModalData.teachers.length === 0 ? (
                  <p className="text-xs text-[#777386] p-3 bg-[#FAF9FD] rounded-xl border border-dashed border-[#EAE7F0]">
                    No faculty allocated to this subject yet.
                  </p>
                ) : (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    {detailModalData.teachers.map((t) => (
                      <div key={t.assignment_id} className="p-3 bg-[#F7F6FA] border border-[#EAE7F0] rounded-xl">
                        <p className="text-xs font-bold text-[#24212D]">{t.teacher_name || 'Assigned Teacher'}</p>
                        <p className="text-[10px] text-[#777386]">{t.teacher_email || 'Faculty'}</p>
                        <p className="text-[10px] font-semibold text-[var(--brand-primary,#7655C9)] mt-1">
                          Cohort: {t.class_cohort_name}
                        </p>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {/* Students Section */}
              <div>
                <h4 className="text-xs font-bold uppercase tracking-wider text-[#24212D] mb-2 flex items-center gap-1.5">
                  <GraduationCap size={14} className="text-[var(--brand-primary,#7655C9)]" />
                  Enrolled Students ({detailModalData.students.length})
                </h4>
                {detailModalData.students.length === 0 ? (
                  <p className="text-xs text-[#777386] p-3 bg-[#FAF9FD] rounded-xl border border-dashed border-[#EAE7F0]">
                    No students currently enrolled in this subject.
                  </p>
                ) : (
                  <div className="max-h-60 overflow-y-auto border border-[#EAE7F0] rounded-xl divide-y divide-[#F0EDF5]">
                    {detailModalData.students.map((st) => (
                      <div key={st.student_id} className="p-3 flex items-center justify-between text-xs">
                        <div>
                          <p className="font-bold text-[#24212D]">{st.first_name} {st.last_name}</p>
                          <p className="text-[10px] text-[#777386]">{st.email} • {st.cohort_name}</p>
                        </div>
                        <span
                          className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${
                            st.enrollment_status === 'ACTIVE'
                              ? 'bg-emerald-50 text-emerald-700'
                              : 'bg-rose-50 text-rose-700'
                          }`}
                        >
                          {st.enrollment_status}
                        </span>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Create Subject Modal */}
      {isCreateOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/40 backdrop-blur-xs animate-in fade-in duration-200">
          <div className="bg-white rounded-2xl w-full max-w-lg shadow-2xl border border-[#EAE7F0] overflow-hidden">
            <div className="flex items-center justify-between px-6 py-4 border-b border-[#EAE7F0]">
              <div className="flex items-center gap-2.5">
                <div className="w-8 h-8 rounded-xl bg-[var(--brand-soft,#F0EBFA)] text-[var(--brand-primary,#7655C9)] flex items-center justify-center font-bold">
                  <BookOpen size={16} />
                </div>
                <h3 className="text-sm font-bold text-[#24212D]">Add New Curriculum Subject</h3>
              </div>
              <button
                type="button"
                onClick={() => setIsCreateOpen(false)}
                className="p-1.5 text-[#777386] hover:text-[#24212D] rounded-lg"
              >
                <X size={16} />
              </button>
            </div>

            <form onSubmit={handleCreateSubject} className="p-6 space-y-4">
              {createError && (
                <div className="p-3 bg-red-50 border border-red-200 rounded-xl text-xs text-red-600 font-medium">
                  {createError}
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold text-[#24212D] mb-1.5 uppercase tracking-wider">
                    Syllabus Code *
                  </label>
                  <input
                    type="text"
                    required
                    value={code}
                    onChange={(e) => setCode(e.target.value)}
                    placeholder="e.g. 0580 or 9709"
                    className="w-full px-3.5 py-2 text-xs font-mono text-[#24212D] bg-[#F7F6FA] border border-[#EAE7F0] rounded-xl outline-none focus:bg-white focus:border-[var(--brand-primary,#7655C9)]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-[#24212D] mb-1.5 uppercase tracking-wider">
                    Key Stage *
                  </label>
                  <select
                    value={keyStage}
                    onChange={(e) => setKeyStage(e.target.value)}
                    className="w-full px-3.5 py-2 text-xs font-semibold text-[#24212D] bg-[#F7F6FA] border border-[#EAE7F0] rounded-xl outline-none focus:bg-white focus:border-[var(--brand-primary,#7655C9)]"
                  >
                    <option value="KS1_KS2">Cambridge Primary (KS1 & KS2)</option>
                    <option value="KS3">Cambridge Lower Secondary (KS3)</option>
                    <option value="KS4">Cambridge Upper Secondary / IGCSE (KS4)</option>
                    <option value="KS5">Cambridge Advanced / AS & A Level (KS5)</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-[#24212D] mb-1.5 uppercase tracking-wider">
                  Subject Name *
                </label>
                <input
                  type="text"
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="e.g. Cambridge IGCSE Mathematics"
                  className="w-full px-3.5 py-2 text-xs text-[#24212D] bg-[#F7F6FA] border border-[#EAE7F0] rounded-xl outline-none focus:bg-white focus:border-[var(--brand-primary,#7655C9)]"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold text-[#24212D] mb-1.5 uppercase tracking-wider">
                    Exam Board
                  </label>
                  <input
                    type="text"
                    value={examBoard}
                    onChange={(e) => setExamBoard(e.target.value)}
                    placeholder="e.g. CAIE"
                    className="w-full px-3.5 py-2 text-xs text-[#24212D] bg-[#F7F6FA] border border-[#EAE7F0] rounded-xl outline-none focus:bg-white focus:border-[var(--brand-primary,#7655C9)]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-[#24212D] mb-1.5 uppercase tracking-wider">
                    Curriculum Pathway / Stream
                  </label>
                  <input
                    type="text"
                    value={pathway}
                    onChange={(e) => setPathway(e.target.value)}
                    placeholder="e.g. STEM / Physical Sciences"
                    className="w-full px-3.5 py-2 text-xs text-[#24212D] bg-[#F7F6FA] border border-[#EAE7F0] rounded-xl outline-none focus:bg-white focus:border-[var(--brand-primary,#7655C9)]"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-[#24212D] mb-1.5 uppercase tracking-wider">
                  Description
                </label>
                <textarea
                  rows={2}
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder="Official syllabus aim and course overview..."
                  className="w-full px-3.5 py-2 text-xs text-[#24212D] bg-[#F7F6FA] border border-[#EAE7F0] rounded-xl outline-none focus:bg-white focus:border-[var(--brand-primary,#7655C9)] resize-none"
                />
              </div>

              <div className="flex items-center justify-end gap-3 pt-3 border-t border-[#EAE7F0]">
                <button
                  type="button"
                  onClick={() => setIsCreateOpen(false)}
                  className="px-4 py-2 text-xs font-semibold text-[#777386] hover:bg-[#F7F6FA] rounded-xl transition-colors cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="px-5 py-2 bg-[var(--brand-primary,#7655C9)] hover:bg-[var(--brand-strong,#6543B5)] text-white text-xs font-bold rounded-xl transition-all shadow-xs cursor-pointer disabled:opacity-50"
                >
                  {saving ? 'Saving...' : 'Create Subject'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};

export default SubjectsTab;
