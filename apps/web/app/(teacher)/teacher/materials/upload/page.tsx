'use client';

import React, { useState, useEffect, useRef, Suspense } from 'react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import {
  UploadCloud,
  FileText,
  Trash2,
  CheckCircle2,
  AlertCircle,
  ArrowLeft,
} from 'lucide-react';
import { TeacherHeader, TeacherProfile } from '@/components/teacher';
import { fetchAPI } from '@/lib/api';
import { getStoredUser } from '@/lib/auth';

interface UploadFileItem {
  id: string;
  file: File;
  name: string;
  sizeFormatted: string;
  sizeBytes: number;
  mimeType: string;
  status: 'READY' | 'UPLOADING' | 'DONE';
}

interface SubjectOption {
  id: string;
  name: string;
  code: string;
}

interface AcademicGroupOption {
  id: string;
  name: string;
  subject_id?: string;
}

interface RawTopicOption {
  id?: string;
  name: string;
  subject_id?: string;
}

interface MaterialsMetaResponse {
  subjects?: SubjectOption[];
  academicGroups?: AcademicGroupOption[];
  topics?: RawTopicOption[];
}

function UploadMaterialsContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const initialSubjectId = searchParams.get('subjectId') || '';
  const initialTopicName = searchParams.get('topicName') || '';
  const initialSubtopicName = searchParams.get('subtopicName') || '';

  const [teacher, setTeacher] = useState<TeacherProfile>({
    id: 'usr_teacher',
    firstName: 'Teacher',
    lastName: '',
    fullName: 'Teacher Account',
    email: 'teacher@lpf.lk',
    initials: 'TC',
    roleTitle: 'Teacher Account',
  });

  // Dropdown options
  const [subjects, setSubjects] = useState<SubjectOption[]>([]);
  const [academicGroups, setAcademicGroups] = useState<AcademicGroupOption[]>([]);
  const [rawTopics, setRawTopics] = useState<RawTopicOption[]>([]);
  const [existingTopics, setExistingTopics] = useState<string[]>([]);

  // Form states - strictly empty clean initial data
  const [selectedSubjectId, setSelectedSubjectId] = useState(initialSubjectId);
  const [selectedGroupId, setSelectedGroupId] = useState('');
  const [topicName, setTopicName] = useState(initialTopicName);
  const [isCustomTopic, setIsCustomTopic] = useState(false);
  const [subtopicName, setSubtopicName] = useState(initialSubtopicName);
  const [materialTitle, setMaterialTitle] = useState('');
  const [description, setDescription] = useState('');

  // File Upload states - strictly empty
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [isDragging, setIsDragging] = useState(false);
  const [files, setFiles] = useState<UploadFileItem[]>([]);

  const [submitting, setSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState('');
  const [successMessage, setSuccessMessage] = useState('');

  // Load teacher & meta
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

    async function loadMeta() {
      try {
        const res = await fetchAPI<MaterialsMetaResponse>('/teacher/materials/meta');
        if (res.success && res.data) {
          const fetchedSubjects = res.data.subjects || [];
          const fetchedGroups = res.data.academicGroups || [];
          setSubjects(fetchedSubjects);
          setAcademicGroups(fetchedGroups);

          if (!selectedSubjectId && fetchedSubjects.length > 0) {
            setSelectedSubjectId(fetchedSubjects[0].id);
          }
          if (!selectedGroupId && fetchedGroups.length > 0) {
            setSelectedGroupId(fetchedGroups[0].id);
          }

          if (res.data.topics && res.data.topics.length > 0) {
            setRawTopics(res.data.topics);
            const topicNames = res.data.topics.map((t) => t.name);
            setExistingTopics(topicNames);
            if (!topicName && topicNames.length > 0) {
              setTopicName(topicNames[0]);
            }
          } else {
            setIsCustomTopic(true);
          }
        }
      } catch (err) {
        console.warn('Failed to load materials meta:', err);
      }
    }

    loadMeta();
  }, []);

  // Re-filter academic groups and topics when subject changes
  useEffect(() => {
    if (!selectedSubjectId) return;

    // Filter available groups for this subject
    const filteredGroups = academicGroups.filter((g) => !g.subject_id || g.subject_id === selectedSubjectId);
    if (filteredGroups.length > 0) {
      const stillValid = filteredGroups.some((g) => g.id === selectedGroupId);
      if (!stillValid) {
        setSelectedGroupId(filteredGroups[0].id);
      }
    } else {
      setSelectedGroupId('');
    }

    // Filter available topics for this subject
    if (rawTopics.length > 0) {
      const filteredTopics = rawTopics
        .filter((t) => !t.subject_id || t.subject_id === selectedSubjectId)
        .map((t) => t.name);
      setExistingTopics(filteredTopics);
      if (!isCustomTopic && filteredTopics.length > 0 && !filteredTopics.includes(topicName)) {
        setTopicName(filteredTopics[0]);
      } else if (filteredTopics.length === 0) {
        setIsCustomTopic(true);
      }
    }
  }, [selectedSubjectId, academicGroups, rawTopics]);

  // Format file size
  const formatFileSize = (bytes: number): string => {
    if (bytes === 0) return '0 B';
    const mb = bytes / (1024 * 1024);
    if (mb >= 1) return `${mb.toFixed(1)} MB`;
    return `${(bytes / 1024).toFixed(0)} KB`;
  };

  // Handle files selected
  const handleFilesAdded = (newFileList: FileList | null) => {
    if (!newFileList) return;
    const addedItems: UploadFileItem[] = [];

    for (let i = 0; i < newFileList.length; i++) {
      const file = newFileList[i];
      if (file.size > 52428800) {
        setErrorMessage(`File "${file.name}" exceeds the maximum 50 MB limit.`);
        continue;
      }

      addedItems.push({
        id: `file_${Date.now()}_${i}_${Math.random().toString(36).substring(2, 6)}`,
        file,
        name: file.name,
        sizeFormatted: formatFileSize(file.size),
        sizeBytes: file.size,
        mimeType: file.type || 'application/octet-stream',
        status: 'READY',
      });
    }

    if (addedItems.length > 0) {
      setFiles((prev) => [...prev, ...addedItems]);
      setErrorMessage('');
      if (!materialTitle.trim()) {
        const cleanName = addedItems[0].name.replace(/\.[^/.]+$/, '');
        setMaterialTitle(cleanName);
      }
    }
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(false);
    handleFilesAdded(e.dataTransfer.files);
  };

  const handleRemoveFile = (fileId: string) => {
    setFiles((prev) => prev.filter((f) => f.id !== fileId));
  };

  // Submit Handler
  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMessage('');
    setSuccessMessage('');

    if (!selectedSubjectId) {
      setErrorMessage('Please select an assigned Cambridge subject.');
      return;
    }

    if (!topicName.trim()) {
      setErrorMessage('Please enter or select a Topic name.');
      return;
    }

    if (!subtopicName.trim()) {
      setErrorMessage('Please enter at least one Subtopic name.');
      return;
    }

    if (files.length === 0) {
      setErrorMessage('Please attach at least one learning document or file.');
      return;
    }

    if (files.length > 20) {
      setErrorMessage('Maximum 20 files allowed per upload batch.');
      return;
    }

    const resolvedTopicName = topicName.trim();
    const resolvedSubtopicName = subtopicName.trim();
    const resolvedTitle = materialTitle.trim() || (files.length > 0 ? files[0].name.replace(/\.[^/.]+$/, '') : resolvedTopicName);

    setSubmitting(true);

    try {
      const filesWithData = await Promise.all(
        files.map(async (f) => {
          let base64Data = '';
          if (f.file) {
            base64Data = await new Promise<string>((resolve) => {
              const reader = new FileReader();
              reader.onloadend = () => resolve(reader.result as string);
              reader.onerror = () => resolve('');
              reader.readAsDataURL(f.file!);
            });
          }
          return {
            fileName: f.name,
            fileSizeBytes: f.sizeBytes,
            mimeType: f.mimeType,
            fileUrl: `/uploads/materials/${f.name.replace(/[^a-zA-Z0-9._\-]/g, '_')}`,
            base64Data,
          };
        })
      );

      const payload = {
        subjectId: selectedSubjectId,
        academicGroupId: selectedGroupId || null,
        topicName: resolvedTopicName,
        subtopicName: resolvedSubtopicName,
        title: resolvedTitle,
        description: description.trim(),
        files: filesWithData,
      };

      const res = await fetchAPI<unknown>('/teacher/materials', {
        method: 'POST',
        body: JSON.stringify(payload),
      });

      if (res.success) {
        setSuccessMessage('Learning material and documents published successfully!');
        setTimeout(() => {
          router.push('/teacher/materials');
        }, 1200);
      } else {
        setErrorMessage(res.error?.message || 'Failed to publish learning material.');
      }
    } catch (err: unknown) {
      setErrorMessage(err instanceof Error ? err.message : 'Failed to connect to server.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="flex flex-col min-h-screen">
      {/* Top Header */}
      <TeacherHeader
        teacher={teacher}
        breadcrumbCurrent="Upload Material"
      />

      <main className="flex-1 p-4 sm:p-6 lg:p-8 max-w-7xl mx-auto w-full space-y-6">
        {/* Banner with Breadcrumb & Back Link */}
        <div className="space-y-1">
          <div className="flex items-center gap-2 text-xs font-semibold text-[var(--brand-primary,#7655C9)]">
            <Link href="/teacher" className="hover:underline">
              Teacher Portal
            </Link>
            <span>/</span>
            <Link href="/teacher/subjects" className="hover:underline">
              Learning Materials
            </Link>
            <span>/</span>
            <span className="text-[#24212D]">Upload Material</span>
          </div>

          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-1">
            <div>
              <h1 className="text-xl sm:text-2xl font-bold text-[#24212D] tracking-tight">
                Upload and Organize Learning Materials
              </h1>
              <p className="text-xs sm:text-sm text-[#777386] mt-0.5">
                Distribute course syllabi, lecture slides, past papers, and study notes to assigned student cohorts.
              </p>
            </div>

            <Link
              href="/teacher/subjects"
              className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl border border-[#EAE7F0] text-xs font-semibold text-[#777386] hover:bg-white hover:text-[#24212D] transition-all self-start sm:self-auto"
            >
              <ArrowLeft size={14} />
              <span>Back to Subjects</span>
            </Link>
          </div>
        </div>

        {/* When teacher has NO subjects assigned */}
        {subjects.length === 0 && (
          <div className="p-4 rounded-xl bg-[#FEF2F2] border border-[#FCA5A5] text-[#991B1B] text-xs font-semibold flex items-center justify-between gap-3">
            <div className="flex items-center gap-2.5">
              <AlertCircle size={18} className="shrink-0" />
              <span>
                No assigned subjects found. An administrator must allocate a subject to your teacher account in the Admin Dashboard before you can upload materials.
              </span>
            </div>
            <Link
              href="/admin/classes"
              className="px-3 py-1.5 bg-[#DC2626] text-white rounded-lg text-xs font-bold hover:bg-[#B91C1C] shrink-0"
            >
              Assign in Admin
            </Link>
          </div>
        )}

        {/* Alert Notifications */}
        {errorMessage && (
          <div className="p-4 rounded-xl bg-[#FEF2F2] border border-[#FCA5A5] text-[#991B1B] text-xs font-semibold flex items-center gap-3">
            <AlertCircle size={18} className="shrink-0" />
            <span>{errorMessage}</span>
          </div>
        )}

        {successMessage && (
          <div className="p-4 rounded-xl bg-[#ECFDF5] border border-[#A7F3D0] text-[#065F46] text-xs font-semibold flex items-center gap-3">
            <CheckCircle2 size={18} className="shrink-0" />
            <span>{successMessage}</span>
          </div>
        )}

        {/* Form Grid: 2 Columns */}
        <form onSubmit={handleSubmit} className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          {/* Column 1: Step 1 - Select Subject and Define Hierarchy */}
          <div className="lg:col-span-6 bg-white rounded-2xl border border-[#EAE7F0] p-6 shadow-xs space-y-5">
            <div className="flex items-center gap-2.5 pb-4 border-b border-[#EAE7F0]">
              <div className="w-8 h-8 rounded-lg bg-[#F0EBFA] text-[var(--brand-primary,#7655C9)] font-bold text-xs flex items-center justify-center">
                1
              </div>
              <div>
                <h2 className="text-sm font-bold text-[#24212D]">
                  Select Subject and Define Hierarchy
                </h2>
                <p className="text-[11px] text-[#777386]">
                  Specify target Cambridge stage, syllabus topic, and title
                </p>
              </div>
            </div>

            {/* Field: Assigned Subject */}
            <div className="space-y-1.5">
              <label className="text-xs font-bold text-[#24212D]">
                Assigned Subject <span className="text-red-500">*</span>
              </label>
              <select
                value={selectedSubjectId}
                onChange={(e) => setSelectedSubjectId(e.target.value)}
                disabled={subjects.length === 0}
                className="w-full px-3.5 py-2.5 bg-[#F7F6FA] border border-[#EAE7F0] rounded-xl text-xs sm:text-sm text-[#24212D] font-medium focus:outline-none focus:border-[var(--brand-primary,#7655C9)] focus:bg-white transition-all cursor-pointer disabled:opacity-50"
                required
              >
                {subjects.length === 0 ? (
                  <option value="">No subjects assigned yet</option>
                ) : (
                  subjects.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.name} ({s.code})
                    </option>
                  ))
                )}
              </select>
            </div>

            {/* Field: Target Academic Level / Group */}
            <div className="space-y-1.5">
              <label className="text-xs font-bold text-[#24212D]">
                Target Academic Level / Group
              </label>
              <select
                value={selectedGroupId}
                onChange={(e) => setSelectedGroupId(e.target.value)}
                disabled={academicGroups.length === 0}
                className="w-full px-3.5 py-2.5 bg-[#F7F6FA] border border-[#EAE7F0] rounded-xl text-xs sm:text-sm text-[#24212D] font-medium focus:outline-none focus:border-[var(--brand-primary,#7655C9)] focus:bg-white transition-all cursor-pointer disabled:opacity-50"
              >
                {academicGroups.length === 0 ? (
                  <option value="">No groups allocated</option>
                ) : (
                  academicGroups.map((g) => (
                    <option key={g.id} value={g.id}>
                      {g.name}
                    </option>
                  ))
                )}
              </select>
            </div>

            {/* Field: Topic Name */}
            <div className="space-y-1.5">
              <div className="flex items-center justify-between">
                <label className="text-xs font-bold text-[#24212D]">
                  Topic Name <span className="text-[11px] font-normal text-[#777386]">(Optional - defaults to General)</span>
                </label>
                {existingTopics.length > 0 && (
                  <button
                    type="button"
                    onClick={() => setIsCustomTopic(!isCustomTopic)}
                    className="text-[11px] font-semibold text-[var(--brand-primary,#7655C9)] hover:underline"
                  >
                    {isCustomTopic ? 'Select existing topic' : '+ Add custom topic'}
                  </button>
                )}
              </div>

              {isCustomTopic || existingTopics.length === 0 ? (
                <input
                  type="text"
                  value={topicName}
                  onChange={(e) => setTopicName(e.target.value)}
                  placeholder="e.g. Vectors & Matrices (Optional - defaults to General)"
                  className="w-full px-3.5 py-2.5 bg-[#F7F6FA] border border-[#EAE7F0] rounded-xl text-xs sm:text-sm text-[#24212D] focus:outline-none focus:border-[var(--brand-primary,#7655C9)] focus:bg-white transition-all"
                />
              ) : (
                <select
                  value={topicName}
                  onChange={(e) => setTopicName(e.target.value)}
                  className="w-full px-3.5 py-2.5 bg-[#F7F6FA] border border-[#EAE7F0] rounded-xl text-xs sm:text-sm text-[#24212D] font-medium focus:outline-none focus:border-[var(--brand-primary,#7655C9)] focus:bg-white transition-all cursor-pointer"
                  required
                >
                  {existingTopics.map((top) => (
                    <option key={top} value={top}>
                      {top}
                    </option>
                  ))}
                </select>
              )}
            </div>

            {/* Field: Subtopic / Unit Name */}
            <div className="space-y-1.5">
              <label className="text-xs font-bold text-[#24212D]">
                Subtopic / Unit Name
              </label>
              <input
                type="text"
                value={subtopicName}
                onChange={(e) => setSubtopicName(e.target.value)}
                placeholder="e.g. 1.2 Integration and Definite Integrals"
                className="w-full px-3.5 py-2.5 bg-[#F7F6FA] border border-[#EAE7F0] rounded-xl text-xs sm:text-sm text-[#24212D] focus:outline-none focus:border-[var(--brand-primary,#7655C9)] focus:bg-white transition-all"
              />
            </div>

            {/* Field: Material / Document Title */}
            <div className="space-y-1.5">
              <label className="text-xs font-bold text-[#24212D]">
                Material / Document Title <span className="text-[11px] font-normal text-[#777386]">(Optional - defaults to file name)</span>
              </label>
              <input
                type="text"
                value={materialTitle}
                onChange={(e) => setMaterialTitle(e.target.value)}
                placeholder="e.g. Theory Notes (Optional - defaults to file name)"
                className="w-full px-3.5 py-2.5 bg-[#F7F6FA] border border-[#EAE7F0] rounded-xl text-xs sm:text-sm text-[#24212D] focus:outline-none focus:border-[var(--brand-primary,#7655C9)] focus:bg-white transition-all"
              />
            </div>

            {/* Field: Description / Note for Students */}
            <div className="space-y-1.5">
              <label className="text-xs font-bold text-[#24212D]">
                Description / Note for Students
              </label>
              <textarea
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                rows={3}
                placeholder="Add instructions, chapter references, or recommended practice problems..."
                className="w-full px-3.5 py-2.5 bg-[#F7F6FA] border border-[#EAE7F0] rounded-xl text-xs sm:text-sm text-[#24212D] focus:outline-none focus:border-[var(--brand-primary,#7655C9)] focus:bg-white transition-all resize-none"
              />
            </div>
          </div>

          {/* Column 2: Step 2 - Attach File(s) to this Topic */}
          <div className="lg:col-span-6 bg-white rounded-2xl border border-[#EAE7F0] p-6 shadow-xs flex flex-col justify-between space-y-6">
            <div className="space-y-5">
              <div className="flex items-center gap-2.5 pb-4 border-b border-[#EAE7F0]">
                <div className="w-8 h-8 rounded-lg bg-[#F0EBFA] text-[var(--brand-primary,#7655C9)] font-bold text-xs flex items-center justify-center">
                  2
                </div>
                <div>
                  <h2 className="text-sm font-bold text-[#24212D]">
                    Attach File(s) to this Topic
                  </h2>
                  <p className="text-[11px] text-[#777386]">
                    Upload notes, slides, revision materials, or worksheets
                  </p>
                </div>
              </div>

              {/* Drag and Drop Zone */}
              <div
                onDragOver={(e) => {
                  e.preventDefault();
                  setIsDragging(true);
                }}
                onDragLeave={() => setIsDragging(false)}
                onDrop={handleDrop}
                onClick={() => fileInputRef.current?.click()}
                className={`border-2 border-dashed rounded-2xl p-6 sm:p-8 text-center cursor-pointer transition-all flex flex-col items-center justify-center gap-3 ${
                  isDragging
                    ? 'border-[var(--brand-primary,#7655C9)] bg-[#F0EBFA]/50 scale-[1.01]'
                    : 'border-[#DDD4F4] bg-[#FAF8FF] hover:bg-[#F5F1FD] hover:border-[var(--brand-primary,#7655C9)]'
                }`}
              >
                <input
                  ref={fileInputRef}
                  type="file"
                  multiple
                  accept=".pdf,.docx,.doc,.pptx,.ppt,.xlsx,.xls,.png,.jpg"
                  onChange={(e) => handleFilesAdded(e.target.files)}
                  className="hidden"
                />

                <div className="w-14 h-14 rounded-2xl bg-[#EDE7F9] text-[var(--brand-primary,#7655C9)] flex items-center justify-center shadow-xs">
                  <UploadCloud size={28} />
                </div>

                <div className="space-y-1">
                  <p className="text-xs sm:text-sm font-bold text-[#24212D]">
                    Drag and drop learning materials here, or{' '}
                    <span className="text-[var(--brand-primary,#7655C9)] underline">
                      browse files
                    </span>
                  </p>
                  <p className="text-[11px] text-[#777386]">
                    Supports PDF, DOCX, PPTX, XLSX (Max file size: 50 MB)
                  </p>
                </div>
              </div>

              {/* Uploaded Files Preview List */}
              <div className="space-y-2.5">
                <div className="flex items-center justify-between text-xs font-bold text-[#24212D]">
                  <span>Attached Files ({files.length})</span>
                  {files.length > 0 && (
                    <button
                      type="button"
                      onClick={() => setFiles([])}
                      className="text-[11px] text-red-600 hover:underline font-normal"
                    >
                      Clear all
                    </button>
                  )}
                </div>

                <div className="space-y-2 max-h-[260px] overflow-y-auto pr-1">
                  {files.map((file) => {
                    const isPdf = file.name.toLowerCase().endsWith('.pdf');

                    return (
                      <div
                        key={file.id}
                        className="flex items-center justify-between gap-3 p-3 rounded-xl bg-[#F8F9FD] border border-[#EAE7F0] hover:border-[#DDD4F4] transition-all"
                      >
                        <div className="flex items-center gap-3 min-w-0">
                          <div
                            className={`w-9 h-9 rounded-lg flex items-center justify-center shrink-0 ${
                              isPdf
                                ? 'bg-[#FEE2E2] text-[#DC2626]'
                                : 'bg-[#EFF6FF] text-[#2563EB]'
                            }`}
                          >
                            <FileText size={18} />
                          </div>

                          <div className="flex flex-col min-w-0">
                            <span className="text-xs font-bold text-[#24212D] truncate max-w-[200px] sm:max-w-xs">
                              {file.name}
                            </span>
                            <span className="text-[10px] text-[#777386]">
                              {file.sizeFormatted}
                            </span>
                          </div>
                        </div>

                        <div className="flex items-center gap-2.5 shrink-0">
                          <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[10px] font-bold bg-[#ECFDF5] text-[#059669] border border-[#A7F3D0]">
                            <CheckCircle2 size={11} />
                            <span>Ready ✓</span>
                          </span>

                          <button
                            type="button"
                            onClick={() => handleRemoveFile(file.id)}
                            className="p-1.5 text-[#777386] hover:text-[#DC2626] hover:bg-[#FEE2E2] rounded-lg transition-colors"
                            title="Remove file"
                          >
                            <Trash2 size={15} />
                          </button>
                        </div>
                      </div>
                    );
                  })}

                  {files.length === 0 && (
                    <div className="p-4 rounded-xl border border-dashed border-[#EAE7F0] text-center text-xs text-[#777386]">
                      No files attached yet. Drag and drop files above.
                    </div>
                  )}
                </div>
              </div>
            </div>

            {/* Bottom Action Buttons */}
            <div className="pt-4 border-t border-[#EAE7F0] flex items-center justify-end gap-3">
              <Link
                href="/teacher/subjects"
                className="px-5 py-2.5 rounded-xl border border-[#EAE7F0] text-xs sm:text-sm font-semibold text-[#777386] hover:bg-[#F7F6FA] hover:text-[#24212D] transition-colors"
              >
                Cancel
              </Link>

              <button
                type="submit"
                disabled={submitting || subjects.length === 0 || files.length === 0}
                className="inline-flex items-center justify-center gap-2 px-6 py-2.5 rounded-xl bg-[var(--brand-primary,#7655C9)] hover:bg-[#6342B5] text-white text-xs sm:text-sm font-semibold shadow-sm transition-all hover:shadow-md disabled:opacity-50 disabled:cursor-not-allowed active:scale-[0.98]"
              >
                {submitting ? (
                  <span>Publishing...</span>
                ) : (
                  <>
                    <CheckCircle2 size={16} />
                    <span>Save &amp; Publish</span>
                  </>
                )}
              </button>
            </div>
          </div>
        </form>
      </main>
    </div>
  );
}

export default function UploadMaterialsPage() {
  return (
    <Suspense fallback={<div className="p-8 text-center text-xs text-[#777386]">Loading upload form...</div>}>
      <UploadMaterialsContent />
    </Suspense>
  );
}
