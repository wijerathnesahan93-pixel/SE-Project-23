'use client';

import React, { useState, useEffect } from 'react';
import Link from 'next/link';
import {
  BookOpen,
  FileText,
  Upload,
  Search,
  Download,
  Eye,
  Trash2,
  Pencil,
  AlertCircle,
  CheckCircle2,
  Plus,
  Layers,
  HardDrive,
  Calendar,
  X,
} from 'lucide-react';
import { TeacherHeader, TeacherProfile } from '@/components/teacher';
import { fetchAPI } from '@/lib/api';
import { getStoredUser } from '@/lib/auth';

interface MaterialFileItem {
  id: string;
  fileName: string;
  fileUrl: string;
  fileSizeBytes: number;
  fileSizeFormatted: string;
  mimeType: string;
  createdAt?: string;
}

interface MaterialHubItem {
  id: string;
  title: string;
  description: string;
  createdAt: string;
  subject: {
    id: string;
    name: string;
    code: string;
  };
  academicGroup?: {
    id: string;
    name: string;
    cambridgeStage?: string;
  } | null;
  topic: {
    id: string;
    name: string;
  };
  subtopic: {
    id: string;
    name: string;
  };
  files: MaterialFileItem[];
}

interface TeacherMaterialsResponse {
  materials?: MaterialHubItem[];
  stats?: {
    totalMaterials: number;
    totalFiles: number;
    totalSizeBytes: number;
    totalStorageFormatted: string;
  };
}

export default function TeacherMaterialsHubPage() {
  const [teacher, setTeacher] = useState<TeacherProfile>({
    id: 'usr_teacher',
    firstName: 'Teacher',
    lastName: '',
    fullName: 'Teacher Account',
    email: 'teacher@lpf.lk',
    initials: 'TC',
    roleTitle: 'Teacher Account',
  });

  const [materials, setMaterials] = useState<MaterialHubItem[]>([]);
  const [stats, setStats] = useState({
    totalMaterials: 0,
    totalFiles: 0,
    totalSizeBytes: 0,
    totalStorageFormatted: '0 MB',
  });
  const [loading, setLoading] = useState(true);

  // Filters
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedSubjectId, setSelectedSubjectId] = useState('ALL');
  const [selectedGroupId, setSelectedGroupId] = useState('ALL');

  // Modals & transient alerts
  const [toastMessage, setToastMessage] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  // Preview Modal
  const [previewFile, setPreviewFile] = useState<MaterialFileItem | null>(null);

  // Edit Material Metadata Modal
  const [editModal, setEditModal] = useState<{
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

  // Delete Material Modal
  const [deleteModal, setDeleteModal] = useState<{
    isOpen: boolean;
    id: string;
    title: string;
  }>({
    isOpen: false,
    id: '',
    title: '',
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

  const loadMaterials = async () => {
    setLoading(true);
    try {
      const res = await fetchAPI<TeacherMaterialsResponse>('/teacher/materials');
      if (res.success && res.data) {
        setMaterials(res.data.materials || []);
        if (res.data.stats) {
          setStats(res.data.stats);
        }
      }
    } catch (err: unknown) {
      console.warn('Could not load teacher materials:', err);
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
    loadMaterials();
  }, []);

  // Distinct subjects and groups for filter dropdowns
  const availableSubjects = Array.from(
    new Map(materials.map((m) => [m.subject.id, m.subject])).values()
  );
  const availableGroups = Array.from(
    new Map(
      materials
        .filter((m) => m.academicGroup)
        .map((m) => [m.academicGroup!.id, m.academicGroup!])
    ).values()
  );

  // Filtered materials
  const filteredMaterials = materials.filter((m) => {
    if (selectedSubjectId !== 'ALL' && m.subject.id !== selectedSubjectId) return false;
    if (selectedGroupId !== 'ALL' && m.academicGroup?.id !== selectedGroupId) return false;
    if (searchQuery.trim() !== '') {
      const q = searchQuery.toLowerCase();
      const matchTitle = m.title.toLowerCase().includes(q);
      const matchTopic = m.topic.name.toLowerCase().includes(q);
      const matchSubtopic = m.subtopic.name.toLowerCase().includes(q);
      const matchFiles = m.files.some((f) => f.fileName.toLowerCase().includes(q));
      if (!matchTitle && !matchTopic && !matchSubtopic && !matchFiles) return false;
    }
    return true;
  });

  // Handle Edit Metadata Submit
  const handleEditSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editModal.title.trim()) return;
    setActionLoading(true);
    try {
      const res = await fetchAPI<unknown>(`/teacher/materials/${editModal.id}`, {
        method: 'PUT',
        body: JSON.stringify({
          title: editModal.title.trim(),
          description: editModal.description.trim(),
        }),
      });
      if (res.success) {
        showToast('Learning material metadata updated successfully.');
        setEditModal({ isOpen: false, id: '', title: '', description: '' });
        loadMaterials();
      } else {
        showError(res.error?.message || 'Failed to update material.');
      }
    } catch (err: unknown) {
      showError(err instanceof Error ? err.message : 'Error updating material.');
    } finally {
      setActionLoading(false);
    }
  };

  // Handle Delete Submit
  const handleDeleteSubmit = async () => {
    setActionLoading(true);
    try {
      const res = await fetchAPI<unknown>(`/teacher/materials/${deleteModal.id}`, {
        method: 'DELETE',
      });
      if (res.success) {
        showToast('Learning material removed successfully.');
        setDeleteModal({ isOpen: false, id: '', title: '' });
        loadMaterials();
      } else {
        showError(res.error?.message || 'Failed to remove material.');
      }
    } catch (err: unknown) {
      showError(err instanceof Error ? err.message : 'Error deleting material.');
    } finally {
      setActionLoading(false);
    }
  };

  const getFileBadge = (fileName: string) => {
    const ext = fileName.split('.').pop()?.toUpperCase() || 'FILE';
    if (ext === 'PDF') {
      return { bg: 'bg-red-50 text-red-600 border-red-200', label: 'PDF' };
    }
    if (ext === 'DOC' || ext === 'DOCX') {
      return { bg: 'bg-blue-50 text-blue-600 border-blue-200', label: 'DOC' };
    }
    if (ext === 'PPT' || ext === 'PPTX') {
      return { bg: 'bg-amber-50 text-amber-600 border-amber-200', label: 'PPT' };
    }
    if (['PNG', 'JPG', 'JPEG', 'WEBP'].includes(ext)) {
      return { bg: 'bg-emerald-50 text-emerald-600 border-emerald-200', label: ext };
    }
    return { bg: 'bg-purple-50 text-purple-600 border-purple-200', label: ext };
  };

  return (
    <div className="flex flex-col min-h-screen bg-[#F7F6FA]">
      <TeacherHeader teacher={teacher} breadcrumbCurrent="Learning Materials" />

      <main className="flex-1 p-4 sm:p-6 lg:p-8 max-w-7xl mx-auto w-full space-y-6">
        {/* Toast Alerts */}
        {toastMessage && (
          <div className="p-3.5 rounded-xl bg-[#ECFDF5] border border-[#A7F3D0] text-[#065F46] text-xs font-semibold flex items-center gap-2.5 animate-in fade-in duration-200 shadow-2xs">
            <CheckCircle2 size={16} className="shrink-0 text-[#059669]" />
            <span>{toastMessage}</span>
          </div>
        )}

        {errorMessage && (
          <div className="p-3.5 rounded-xl bg-[#FEF2F2] border border-[#FCA5A5] text-[#991B1B] text-xs font-semibold flex items-center gap-2.5 animate-in fade-in duration-200 shadow-2xs">
            <AlertCircle size={16} className="shrink-0 text-[#DC2626]" />
            <span>{errorMessage}</span>
          </div>
        )}

        {/* Header Hero Banner */}
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div>
            <div className="flex items-center gap-2 text-xs font-semibold text-[var(--brand-primary,#7655C9)] mb-1">
              <Link href="/teacher" className="hover:underline">
                Teacher Portal
              </Link>
              <span>/</span>
              <span className="text-[#24212D]">Learning Materials Hub</span>
            </div>
            <h1 className="text-2xl sm:text-3xl font-extrabold text-[#24212D] tracking-tight">
              Learning Materials Hub
            </h1>
            <p className="text-xs sm:text-sm text-[#777386] mt-1">
              Manage, preview, and organize instructional study resources across all your assigned Cambridge subjects.
            </p>
          </div>

          <div className="flex items-center gap-3">
            <Link
              href="/teacher/subjects"
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl border border-[#EAE7F0] bg-white text-xs font-bold text-[#24212D] hover:bg-[#F7F6FA] transition-all shadow-2xs"
            >
              <BookOpen size={15} className="text-[#7655C9]" />
              <span>Browse by Subject</span>
            </Link>

            <Link
              href="/teacher/materials/upload"
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[var(--brand-primary,#7655C9)] hover:bg-[#6342B5] text-white text-xs font-bold shadow-xs hover:shadow-md transition-all active:scale-[0.98]"
            >
              <Plus size={16} className="stroke-[2.5]" />
              <span>Upload New Material</span>
            </Link>
          </div>
        </div>

        {/* KPI Summary Cards */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          <div className="bg-white border border-[#EAE7F0] rounded-2xl p-4 sm:p-5 shadow-2xs">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold text-[#777386] uppercase tracking-wider">Materials</span>
              <div className="w-8 h-8 rounded-xl bg-[#F0EBFA] text-[var(--brand-primary,#7655C9)] flex items-center justify-center">
                <FileText size={16} />
              </div>
            </div>
            <p className="text-2xl sm:text-3xl font-extrabold text-[#24212D] mt-2">
              {stats.totalMaterials}
            </p>
            <span className="text-[11px] text-[#059669] font-semibold mt-0.5 inline-block">
              Across all assigned subjects
            </span>
          </div>

          <div className="bg-white border border-[#EAE7F0] rounded-2xl p-4 sm:p-5 shadow-2xs">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold text-[#777386] uppercase tracking-wider">Attached Files</span>
              <div className="w-8 h-8 rounded-xl bg-[#EFF6FF] text-[#2563EB] flex items-center justify-center">
                <Layers size={16} />
              </div>
            </div>
            <p className="text-2xl sm:text-3xl font-extrabold text-[#24212D] mt-2">
              {stats.totalFiles}
            </p>
            <span className="text-[11px] text-[#777386] font-semibold mt-0.5 inline-block">
              Documents & Slide Decks
            </span>
          </div>

          <div className="bg-white border border-[#EAE7F0] rounded-2xl p-4 sm:p-5 shadow-2xs">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold text-[#777386] uppercase tracking-wider">Storage Used</span>
              <div className="w-8 h-8 rounded-xl bg-[#ECFDF5] text-[#059669] flex items-center justify-center">
                <HardDrive size={16} />
              </div>
            </div>
            <p className="text-2xl sm:text-3xl font-extrabold text-[#24212D] mt-2">
              {stats.totalStorageFormatted}
            </p>
            <span className="text-[11px] text-[#777386] font-semibold mt-0.5 inline-block">
              50 MB per file limit
            </span>
          </div>

          <div className="bg-white border border-[#EAE7F0] rounded-2xl p-4 sm:p-5 shadow-2xs">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold text-[#777386] uppercase tracking-wider">Syllabus Topics</span>
              <div className="w-8 h-8 rounded-xl bg-[#FFFBEB] text-[#D97706] flex items-center justify-center">
                <BookOpen size={16} />
              </div>
            </div>
            <p className="text-2xl sm:text-3xl font-extrabold text-[#24212D] mt-2">
              {new Set(materials.map((m) => m.topic.id)).size}
            </p>
            <span className="text-[11px] text-[#777386] font-semibold mt-0.5 inline-block">
              Active Curriculum Units
            </span>
          </div>
        </div>

        {/* Filter and Search Bar */}
        <div className="bg-white border border-[#EAE7F0] rounded-2xl p-4 shadow-2xs flex flex-col md:flex-row items-stretch md:items-center justify-between gap-3">
          <div className="relative flex-1">
            <Search size={16} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-[#777386]" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search by material title, topic, subtopic or file name..."
              className="w-full pl-10 pr-4 py-2.5 bg-[#F7F6FA] border border-[#EAE7F0] rounded-xl text-xs sm:text-sm text-[#24212D] placeholder-[#777386] focus:outline-none focus:border-[var(--brand-primary,#7655C9)] focus:bg-white transition-all"
            />
          </div>

          <div className="flex items-center gap-2.5 flex-wrap sm:flex-nowrap">
            {/* Subject Selector */}
            <select
              value={selectedSubjectId}
              onChange={(e) => setSelectedSubjectId(e.target.value)}
              className="px-3.5 py-2.5 bg-[#F7F6FA] border border-[#EAE7F0] rounded-xl text-xs text-[#24212D] font-bold focus:outline-none focus:border-[var(--brand-primary,#7655C9)] transition-all cursor-pointer"
            >
              <option value="ALL">All Assigned Subjects</option>
              {availableSubjects.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.name} ({s.code})
                </option>
              ))}
            </select>

            {/* Class Group Selector */}
            {availableGroups.length > 0 && (
              <select
                value={selectedGroupId}
                onChange={(e) => setSelectedGroupId(e.target.value)}
                className="px-3.5 py-2.5 bg-[#F7F6FA] border border-[#EAE7F0] rounded-xl text-xs text-[#24212D] font-bold focus:outline-none focus:border-[var(--brand-primary,#7655C9)] transition-all cursor-pointer"
              >
                <option value="ALL">All Class Cohorts</option>
                {availableGroups.map((g) => (
                  <option key={g.id} value={g.id}>
                    {g.name}
                  </option>
                ))}
              </select>
            )}
          </div>
        </div>

        {/* Materials List */}
        {loading ? (
          <div className="p-12 text-center text-xs font-bold text-[#777386]">
            Loading learning materials...
          </div>
        ) : filteredMaterials.length === 0 ? (
          <div className="bg-white rounded-2xl border border-dashed border-[#D1CADF] p-12 text-center max-w-xl mx-auto shadow-2xs space-y-3">
            <div className="w-14 h-14 rounded-2xl bg-[#F0EBFA] text-[var(--brand-primary,#7655C9)] flex items-center justify-center mx-auto">
              <FileText size={26} />
            </div>
            <h3 className="text-base font-bold text-[#24212D]">No Learning Materials Found</h3>
            <p className="text-xs text-[#777386] max-w-md mx-auto">
              {searchQuery || selectedSubjectId !== 'ALL'
                ? 'No learning materials match your current search and filter criteria.'
                : 'You have not uploaded any study guides or lecture materials yet. Click below to add your first resource.'}
            </p>
            <Link
              href="/teacher/materials/upload"
              className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-[var(--brand-primary,#7655C9)] text-white text-xs font-bold hover:bg-[#6342B5] transition-all shadow-xs"
            >
              <Upload size={14} />
              <span>Upload Learning Material</span>
            </Link>
          </div>
        ) : (
          <div className="space-y-4">
            {filteredMaterials.map((item) => (
              <div
                key={item.id}
                className="bg-white border border-[#EAE7F0] rounded-2xl p-5 shadow-2xs hover:border-[#DDD4F4] transition-all space-y-4"
              >
                {/* Card Top: Subject, Group, Topic path, Date */}
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-gray-100 pb-3">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="text-[11px] font-bold text-[#7655C9] bg-[#F4F0FF] px-2.5 py-0.5 rounded-md">
                      {item.subject.code} • {item.subject.name}
                    </span>
                    {item.academicGroup && (
                      <span className="text-[11px] font-semibold text-gray-600 bg-gray-100 px-2 py-0.5 rounded-md">
                        Class: {item.academicGroup.name}
                      </span>
                    )}
                    <span className="text-xs text-gray-400">•</span>
                    <span className="text-xs font-semibold text-gray-600">
                      {item.topic.name} &gt; {item.subtopic.name}
                    </span>
                  </div>

                  <div className="flex items-center gap-2 text-xs text-gray-400">
                    <Calendar size={13} />
                    <span>Added {new Date(item.createdAt).toLocaleDateString()}</span>
                  </div>
                </div>

                {/* Card Middle: Title, Description & Action Buttons */}
                <div className="flex items-start justify-between gap-4">
                  <div className="space-y-1 min-w-0">
                    <h3 className="text-sm sm:text-base font-bold text-[#24212D]">
                      {item.title}
                    </h3>
                    {item.description && (
                      <p className="text-xs text-[#6B7280] leading-relaxed whitespace-pre-line">
                        {item.description}
                      </p>
                    )}
                  </div>

                  <div className="flex items-center gap-1.5 shrink-0">
                    <button
                      type="button"
                      onClick={() =>
                        setEditModal({
                          isOpen: true,
                          id: item.id,
                          title: item.title,
                          description: item.description || '',
                        })
                      }
                      className="p-1.5 text-gray-400 hover:text-[#7655C9] hover:bg-[#F4F0FF] rounded-lg transition-colors cursor-pointer"
                      title="Edit Metadata"
                    >
                      <Pencil size={15} />
                    </button>

                    <button
                      type="button"
                      onClick={() =>
                        setDeleteModal({
                          isOpen: true,
                          id: item.id,
                          title: item.title,
                        })
                      }
                      className="p-1.5 text-gray-400 hover:text-red-600 hover:bg-red-50 rounded-lg transition-colors cursor-pointer"
                      title="Delete Material"
                    >
                      <Trash2 size={15} />
                    </button>
                  </div>
                </div>

                {/* Card Bottom: Attached Files */}
                {item.files && item.files.length > 0 && (
                  <div className="pt-2">
                    <p className="text-[11px] font-bold uppercase tracking-wider text-gray-400 mb-2">
                      Attached Files ({item.files.length})
                    </p>
                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
                      {item.files.map((file) => {
                        const badge = getFileBadge(file.fileName);
                        return (
                          <div
                            key={file.id}
                            className="flex items-center justify-between gap-3 p-2.5 rounded-xl border border-[#EAE7F0] bg-[#FAF9FD] hover:bg-white transition-colors text-xs"
                          >
                            <div className="flex items-center gap-2.5 min-w-0">
                              <span
                                className={`text-[10px] font-bold px-1.5 py-0.5 rounded-md border shrink-0 ${badge.bg}`}
                              >
                                {badge.label}
                              </span>
                              <div className="flex flex-col min-w-0">
                                <span className="font-semibold text-[#24212D] truncate" title={file.fileName}>
                                  {file.fileName}
                                </span>
                                <span className="text-[10px] text-gray-400">
                                  {file.fileSizeFormatted}
                                </span>
                              </div>
                            </div>

                            <div className="flex items-center gap-1 shrink-0">
                              <button
                                type="button"
                                onClick={() => setPreviewFile(file)}
                                className="p-1 text-gray-400 hover:text-[#7655C9] rounded-md hover:bg-[#F4F0FF] transition-colors"
                                title="Preview file"
                              >
                                <Eye size={14} />
                              </button>
                              <a
                                href={file.fileUrl}
                                download={file.fileName}
                                target="_blank"
                                rel="noreferrer"
                                className="p-1 text-gray-400 hover:text-[#7655C9] rounded-md hover:bg-[#F4F0FF] transition-colors"
                                title="Download file"
                              >
                                <Download size={14} />
                              </a>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                )}
              </div>
            ))}
          </div>
        )}
      </main>

      {/* Preview Modal */}
      {previewFile && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs animate-in fade-in duration-200">
          <div className="bg-white rounded-2xl w-full max-w-4xl max-h-[90vh] shadow-2xl flex flex-col overflow-hidden">
            <div className="flex items-center justify-between px-6 py-4 border-b border-[#EAE7F0]">
              <div className="flex items-center gap-3 min-w-0">
                <FileText size={18} className="text-[#7655C9] shrink-0" />
                <h3 className="text-sm font-bold text-[#24212D] truncate">
                  {previewFile.fileName}
                </h3>
              </div>
              <div className="flex items-center gap-2">
                <a
                  href={previewFile.fileUrl}
                  download={previewFile.fileName}
                  className="px-3 py-1.5 bg-[#F4F0FF] text-[#7655C9] hover:bg-[#EDE8FB] rounded-lg text-xs font-bold inline-flex items-center gap-1.5"
                >
                  <Download size={14} />
                  <span>Download</span>
                </a>
                <button
                  type="button"
                  onClick={() => setPreviewFile(null)}
                  className="p-1.5 text-gray-400 hover:text-gray-700 rounded-lg hover:bg-gray-100"
                >
                  <X size={18} />
                </button>
              </div>
            </div>

            <div className="flex-1 p-4 overflow-y-auto bg-gray-50 flex items-center justify-center min-h-[400px]">
              {previewFile.fileName.toLowerCase().endsWith('.pdf') ? (
                <iframe
                  src={previewFile.fileUrl}
                  className="w-full h-[650px] rounded-xl border border-gray-200 bg-white"
                  title={previewFile.fileName}
                />
              ) : /\.(png|jpe?g|webp|gif|svg)$/i.test(previewFile.fileName) ? (
                <img
                  src={previewFile.fileUrl}
                  alt={previewFile.fileName}
                  className="max-h-[600px] max-w-full object-contain rounded-xl shadow-xs"
                />
              ) : (
                <div className="text-center p-8 space-y-3">
                  <FileText size={48} className="text-[#7655C9] mx-auto opacity-40" />
                  <p className="text-sm font-bold text-[#24212D]">Direct preview not supported for this file type</p>
                  <p className="text-xs text-gray-500 max-w-sm mx-auto">
                    Please download the document to view it in Microsoft Word, PowerPoint, or your local application.
                  </p>
                  <a
                    href={previewFile.fileUrl}
                    download={previewFile.fileName}
                    className="inline-flex items-center gap-2 px-4 py-2 bg-[#7655C9] text-white rounded-xl text-xs font-bold hover:bg-[#6342B5]"
                  >
                    <Download size={14} />
                    <span>Download File ({previewFile.fileSizeFormatted})</span>
                  </a>
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Edit Metadata Modal */}
      {editModal.isOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/40 backdrop-blur-xs animate-in fade-in duration-200">
          <div className="bg-white rounded-2xl w-full max-w-md shadow-2xl border border-[#EAE7F0] overflow-hidden">
            <div className="flex items-center justify-between px-6 py-4 border-b border-[#EAE7F0]">
              <h3 className="text-sm font-bold text-[#24212D]">Edit Material Metadata</h3>
              <button
                type="button"
                onClick={() => setEditModal({ isOpen: false, id: '', title: '', description: '' })}
                className="p-1.5 text-gray-400 hover:text-gray-700 rounded-lg hover:bg-gray-100"
              >
                <X size={16} />
              </button>
            </div>

            <form onSubmit={handleEditSubmit} className="p-6 space-y-4">
              <div>
                <label className="block text-xs font-bold text-[#24212D] uppercase tracking-wider mb-1.5">
                  Material Title *
                </label>
                <input
                  type="text"
                  value={editModal.title}
                  onChange={(e) => setEditModal((prev) => ({ ...prev, title: e.target.value }))}
                  required
                  className="w-full px-3.5 py-2.5 bg-[#F7F6FA] border border-[#EAE7F0] rounded-xl text-xs sm:text-sm text-[#24212D] focus:outline-none focus:border-[#7655C9] focus:bg-white"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-[#24212D] uppercase tracking-wider mb-1.5">
                  Description / Study Guidance
                </label>
                <textarea
                  value={editModal.description}
                  onChange={(e) => setEditModal((prev) => ({ ...prev, description: e.target.value }))}
                  rows={3}
                  className="w-full px-3.5 py-2.5 bg-[#F7F6FA] border border-[#EAE7F0] rounded-xl text-xs sm:text-sm text-[#24212D] focus:outline-none focus:border-[#7655C9] focus:bg-white resize-none"
                />
              </div>

              <div className="flex items-center justify-end gap-2.5 pt-2">
                <button
                  type="button"
                  onClick={() => setEditModal({ isOpen: false, id: '', title: '', description: '' })}
                  className="px-4 py-2 rounded-xl border border-gray-200 text-xs font-bold text-gray-600 hover:bg-gray-50"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={actionLoading}
                  className="px-4 py-2 rounded-xl bg-[#7655C9] hover:bg-[#6342B5] text-white text-xs font-bold disabled:opacity-50"
                >
                  {actionLoading ? 'Saving...' : 'Save Changes'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Delete Confirmation Modal */}
      {deleteModal.isOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/40 backdrop-blur-xs animate-in fade-in duration-200">
          <div className="bg-white rounded-2xl w-full max-w-sm shadow-2xl border border-[#EAE7F0] p-6 space-y-4">
            <div className="w-12 h-12 rounded-2xl bg-red-50 text-red-600 flex items-center justify-center mx-auto">
              <Trash2 size={22} />
            </div>
            <div className="text-center space-y-1">
              <h3 className="text-base font-bold text-[#24212D]">Delete Learning Material?</h3>
              <p className="text-xs text-gray-500 leading-relaxed">
                Are you sure you want to delete <strong>"{deleteModal.title}"</strong> and all its attached files? This action cannot be undone.
              </p>
            </div>
            <div className="flex items-center justify-center gap-3 pt-2">
              <button
                type="button"
                onClick={() => setDeleteModal({ isOpen: false, id: '', title: '' })}
                className="px-4 py-2 rounded-xl border border-gray-200 text-xs font-bold text-gray-600 hover:bg-gray-50"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={actionLoading}
                onClick={handleDeleteSubmit}
                className="px-4 py-2 rounded-xl bg-red-600 hover:bg-red-700 text-white text-xs font-bold disabled:opacity-50"
              >
                {actionLoading ? 'Deleting...' : 'Yes, Delete'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
