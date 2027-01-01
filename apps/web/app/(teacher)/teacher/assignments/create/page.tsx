'use client';

import React, { useState, useEffect, Suspense, useRef, useMemo } from 'react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import {
  ChevronLeft,
  FileText,
  UploadCloud,
  AlertCircle,
  Sparkles,
  BookOpen,
  Users,
} from 'lucide-react';
import { TeacherHeader, TeacherProfile } from '@/components/teacher';
import { fetchAPI } from '@/lib/api';
import { getStoredUser } from '@/lib/auth';
import { useUnsavedChangesGuard } from '@/hooks/useUnsavedChangesGuard';

interface SubjectOption {
  id: string;
  name: string;
  code: string;
  description?: string;
}

interface AssignedClassOption {
  id: string;
  name: string;
  subject_id?: string;
}

interface TopicOption {
  id: string;
  subjectId: string;
  name: string;
  code: string;
}

interface AssignmentMetaResponse {
  subjects?: SubjectOption[];
  assignedClasses?: AssignedClassOption[];
  topics?: TopicOption[];
}

function TeacherCreateAssignmentContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const initialType = searchParams.get('type') === 'MCQ' ? 'MCQ' : 'ESSAY';

  const [teacher, setTeacher] = useState<TeacherProfile>({
    id: 'usr_teacher',
    firstName: 'Faculty',
    lastName: 'Member',
    fullName: 'Faculty Member',
    email: 'teacher@lpf.lk',
    initials: 'FM',
    roleTitle: 'Teacher Account',
  });

  // Form State
  const [assignmentType, setAssignmentType] = useState<'MCQ' | 'ESSAY'>(initialType);
  const [title, setTitle] = useState('');
  const [subjectId, setSubjectId] = useState('');
  const [academicGroupId, setAcademicGroupId] = useState('');

  // Teacher-created topic state
  const [selectedTopicId, setSelectedTopicId] = useState('');
  const [customTopicName, setCustomTopicName] = useState('');
  const [isCustomTopic, setIsCustomTopic] = useState(false);

  const [instructions, setInstructions] = useState('');

  // Deadlines & Marks
  const [deadlineDate, setDeadlineDate] = useState(() => {
    const d = new Date();
    d.setDate(d.getDate() + 7);
    const year = d.getFullYear();
    const month = String(d.getMonth() + 1).padStart(2, '0');
    const day = String(d.getDate()).padStart(2, '0');
    return `${year}-${month}-${day}`;
  });
  const [deadlineTime, setDeadlineTime] = useState('17:00');
  const [maxMark, setMaxMark] = useState(initialType === 'MCQ' ? '20' : '100');

  // Attached Reference File (Only relevant for Essay coursework)
  const [attachedFile, setAttachedFile] = useState<{
    fileName: string;
    base64Data: string;
    fileSizeBytes: number;
    fileSizeFormatted: string;
  } | null>(null);

  // Dynamic Options from API
  const [subjects, setSubjects] = useState<SubjectOption[]>([]);
  const [assignedClasses, setAssignedClasses] = useState<AssignedClassOption[]>([]);
  const [topics, setTopics] = useState<TopicOption[]>([]);
  const [submitting, setSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const fileInputRef = useRef<HTMLInputElement>(null);

  const hasUnsavedChanges =
    !submitting &&
    (title.trim().length > 0 ||
      instructions.trim().length > 0 ||
      customTopicName.trim().length > 0 ||
      attachedFile !== null);

  useUnsavedChangesGuard(hasUnsavedChanges, {
    message: 'You have unsaved assignment draft changes. Are you sure you want to leave and discard them?',
  });

  // Load teacher
  useEffect(() => {
    const user = getStoredUser();
    if (user) {
      const firstName = user.firstName || 'Faculty';
      const lastName = user.lastName || 'Member';
      setTeacher({
        id: user.id || 'usr_teacher',
        firstName,
        lastName,
        fullName: `${firstName} ${lastName}`.trim(),
        email: user.email || 'teacher@lpf.lk',
        initials: `${firstName[0] || 'F'}${lastName[0] || 'M'}`.toUpperCase(),
        roleTitle: user.role === 'ADMIN' ? 'Administrator' : 'Teacher Account',
      });
    }
  }, []);

  // Fetch teacher's assigned subjects, admin-assigned classes, and teacher-created topics
  useEffect(() => {
    const loadMetadata = async () => {
      try {
        const res = await fetchAPI<AssignmentMetaResponse>('/teacher/assignments/meta');
        if (res.success && res.data) {
          const subs: SubjectOption[] = res.data.subjects || [];
          const classes: AssignedClassOption[] = res.data.assignedClasses || [];
          const topList: TopicOption[] = res.data.topics || [];

          setSubjects(subs);
          setAssignedClasses(classes);
          setTopics(topList);

          if (subs.length > 0) {
            const firstSubId = subs[0].id;
            setSubjectId(firstSubId);

            // Filter classes for first subject or use first class
            const subClasses = classes.filter((c) => !c.subject_id || c.subject_id === firstSubId);
            if (subClasses.length > 0) {
              setAcademicGroupId(subClasses[0].id);
            } else if (classes.length > 0) {
              setAcademicGroupId(classes[0].id);
            }

            // Filter topics for first subject
            const subTopics = topList.filter((t) => t.subjectId === firstSubId);
            if (subTopics.length > 0) {
              setSelectedTopicId(subTopics[0].id);
              setIsCustomTopic(false);
            } else {
              setIsCustomTopic(true);
              setCustomTopicName('Atomic Structure & Bonding');
            }
          }
        }
      } catch (err) {
        console.error('Failed to load assignment metadata:', err);
      }
    };
    loadMetadata();
  }, []);

  // When subject changes, re-filter assigned classes and topics
  useEffect(() => {
    if (!subjectId) return;

    // Filter admin-assigned classes for this subject
    const filteredClasses = assignedClasses.filter(
      (c) => !c.subject_id || c.subject_id === subjectId
    );
    if (filteredClasses.length > 0) {
      setAcademicGroupId(filteredClasses[0].id);
    } else if (assignedClasses.length > 0) {
      setAcademicGroupId(assignedClasses[0].id);
    } else {
      setAcademicGroupId('');
    }

    // Filter teacher-created topics for this subject
    const filteredTopics = topics.filter((t) => t.subjectId === subjectId);
    if (filteredTopics.length > 0) {
      setSelectedTopicId(filteredTopics[0].id);
      setIsCustomTopic(false);
    } else {
      setIsCustomTopic(true);
      setCustomTopicName('Atomic Structure & Bonding');
    }
  }, [subjectId, subjects, assignedClasses, topics]);

  // Active topic code
  const activeTopicCode = useMemo(() => {
    if (isCustomTopic) {
      const idx = topics.filter((t) => t.subjectId === subjectId).length + 1;
      return `TOP-${String(idx).padStart(2, '0')}`;
    }
    const current = topics.find((t) => t.id === selectedTopicId);
    return current?.code || 'TOP-01';
  }, [isCustomTopic, selectedTopicId, topics, subjectId]);

  // Active topic name
  const activeTopicName = useMemo(() => {
    if (isCustomTopic) {
      return customTopicName.trim() || 'New Topic';
    }
    const current = topics.find((t) => t.id === selectedTopicId);
    return current?.name || (topics[0]?.name || 'Select Topic');
  }, [isCustomTopic, customTopicName, selectedTopicId, topics]);

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 15 * 1024 * 1024) {
      setErrorMessage('Question paper attachment exceeds 15 MB maximum limit.');
      return;
    }
    const sizeMB = (file.size / (1024 * 1024)).toFixed(2);
    const reader = new FileReader();
    reader.onload = () => {
      const dataUrl = typeof reader.result === 'string' ? reader.result : '';
      if (!dataUrl) return;
      setAttachedFile({
        fileName: file.name,
        base64Data: dataUrl,
        fileSizeBytes: file.size,
        fileSizeFormatted: `${sizeMB} MB • Ready for student download`,
      });
    };
    reader.readAsDataURL(file);
  };

  const handleSubmit = async (isDraft: boolean) => {
    setErrorMessage(null);

    if (!title.trim()) {
      setErrorMessage('Please enter an assignment title.');
      return;
    }
    if (!subjectId) {
      setErrorMessage('Please select an assigned subject.');
      return;
    }
    if (!academicGroupId) {
      setErrorMessage('Please select an admin-assigned class.');
      return;
    }

    const finalTopicName = isCustomTopic
      ? customTopicName.trim() || 'General Topic'
      : activeTopicName;

    try {
      setSubmitting(true);
      const parsedLocalDeadline = new Date(`${deadlineDate}T${deadlineTime}:00`);
      const fullDeadline = Number.isNaN(parsedLocalDeadline.getTime())
        ? `${deadlineDate}T${deadlineTime}:00`
        : parsedLocalDeadline.toISOString();
      const payload = {
        title: title.trim(),
        subjectId,
        academicGroupId,
        topicId: isCustomTopic ? undefined : selectedTopicId,
        topicName: finalTopicName,
        instructions: instructions.trim(),
        assignmentType,
        deadline: fullDeadline,
        maxMark: parseFloat(maxMark) || 100.0,
        isPublished: !isDraft && assignmentType === 'ESSAY',
        questionPaperFile: attachedFile
          ? {
              fileName: attachedFile.fileName,
              base64Data: attachedFile.base64Data,
              fileSizeBytes: attachedFile.fileSizeBytes,
            }
          : null,
      };

      const res = await fetchAPI<{ id?: string }>('/teacher/assignments', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });

      if (res.success && res.data?.id) {
        const createdId = res.data.id;
        if (assignmentType === 'MCQ') {
          router.push(`/teacher/assignments/${createdId}/builder`);
        } else {
          router.push('/teacher/assignments');
        }
      } else {
        setErrorMessage(res.error?.message || 'Failed to create assignment.');
      }
    } catch (err: unknown) {
      setErrorMessage(err instanceof Error ? err.message : 'Error occurred while creating assignment.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <>
      <TeacherHeader
        teacher={teacher}
        breadcrumbCurrent="Create Assignment"
        searchPlaceholder="Search assignments..."
      />

      <main className="p-6 sm:p-8 max-w-[1400px] w-full mx-auto space-y-5 select-none">
        {/* Back Link Button - Matching media_1793030333194_4e712d21.png */}
        <div>
          <Link
            href="/teacher/assignments"
            className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-white border border-gray-200 text-xs font-semibold text-[#374151] hover:bg-gray-50 shadow-2xs transition-colors"
          >
            <ChevronLeft size={14} />
            <span>Back to Assignments</span>
          </Link>
        </div>

        {/* Error notification */}
        {errorMessage && (
          <div className="p-3.5 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs flex items-center justify-between">
            <div className="flex items-center gap-2">
              <AlertCircle size={15} />
              <span>{errorMessage}</span>
            </div>
            <button onClick={() => setErrorMessage(null)} className="font-bold uppercase text-[10px]">
              Dismiss
            </button>
          </div>
        )}

        {/* Main Card Container */}
        <div className="bg-white rounded-2xl border border-gray-200 p-8 shadow-2xs">
          {/* Top Assignment Type Bar (MCQ vs Essay) */}
          <div className="flex items-center justify-between pb-6 mb-6 border-b border-gray-100">
            <div>
              <span className="text-xs font-bold uppercase tracking-wider text-gray-400">
                Evaluation Format
              </span>
              <div className="flex items-center gap-2 mt-1">
                <button
                  type="button"
                  onClick={() => setAssignmentType('MCQ')}
                  className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all flex items-center gap-1.5 ${
                    assignmentType === 'MCQ'
                      ? 'bg-[#F0EBFA] text-[#6C5CE7] border border-[#6C5CE7]/30'
                      : 'text-gray-500 hover:text-gray-800'
                  }`}
                >
                  <Sparkles size={13} />
                  <span>MCQ Assessment (Auto-evaluated)</span>
                </button>
                <button
                  type="button"
                  onClick={() => setAssignmentType('ESSAY')}
                  className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all flex items-center gap-1.5 ${
                    assignmentType === 'ESSAY'
                      ? 'bg-[#FEF3C7] text-[#D97706] border border-amber-300'
                      : 'text-gray-500 hover:text-gray-800'
                  }`}
                >
                  <FileText size={13} />
                  <span>Essay / File Work (Teacher Graded)</span>
                </button>
              </div>
            </div>

            {assignmentType === 'MCQ' && (
              <span className="text-xs text-[#6C5CE7] font-semibold bg-[#F0EBFA] px-3 py-1 rounded-full">
                Step 1 of 2: Setup General Info & Proceed to Question Builder
              </span>
            )}
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
            {/* Left Column: 1. Assignment General Information (7 cols) */}
            <div className="lg:col-span-7 space-y-5">
              <div>
                <h2 className="text-base font-bold text-[#1F2937]">
                  1. Assignment General Information
                </h2>
                <p className="text-xs text-[#6B7280] mt-0.5">
                  Specify assignment title, student instructions, and syllabus topic
                </p>
              </div>

              {/* Assignment Title */}
              <div className="space-y-1.5">
                <label className="block text-xs font-bold text-[#1F2937]">
                  Assignment Title *
                </label>
                <input
                  type="text"
                  placeholder={
                    assignmentType === 'MCQ'
                      ? 'e.g. Cambridge IGCSE Chemistry Revision MCQ Quiz 1'
                      : 'e.g. End of Term Chemistry Coursework'
                  }
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  className="w-full px-4 py-2.5 rounded-xl border border-gray-200 text-xs text-[#1F2937] focus:outline-none focus:border-[#6C5CE7] transition-all"
                />
              </div>

              {/* Assigned Subject */}
              <div className="space-y-1.5">
                <label className="block text-xs font-bold text-[#1F2937]">
                  Assigned Subject *
                </label>
                <select
                  value={subjectId}
                  onChange={(e) => setSubjectId(e.target.value)}
                  className="w-full px-4 py-2.5 rounded-xl border border-gray-200 text-xs text-[#1F2937] font-medium bg-white focus:outline-none focus:border-[#6C5CE7] cursor-pointer"
                >
                  {subjects.length === 0 ? (
                    <option value="">No subjects assigned by Admin</option>
                  ) : (
                    subjects.map((s) => (
                      <option key={s.id} value={s.id}>
                        {s.name} ({s.code})
                      </option>
                    ))
                  )}
                </select>
              </div>

              {/* Assigned Class / Cohort (Admin-Created & Assigned ONLY) */}
              <div className="space-y-1.5">
                <div className="flex items-center justify-between">
                  <label className="block text-xs font-bold text-[#1F2937]">
                    Assigned Class / Cohort (Admin Assigned) *
                  </label>
                  <span className="text-[11px] text-[#6C5CE7] font-semibold flex items-center gap-1">
                    <Users size={11} /> Admin-Created Only
                  </span>
                </div>
                <select
                  value={academicGroupId}
                  onChange={(e) => setAcademicGroupId(e.target.value)}
                  className="w-full px-4 py-2.5 rounded-xl border border-gray-200 text-xs text-[#1F2937] font-medium bg-white focus:outline-none focus:border-[#6C5CE7] cursor-pointer"
                >
                  {assignedClasses.length === 0 ? (
                    <option value="">No classes assigned to this teacher by Admin yet</option>
                  ) : (
                    assignedClasses.map((g) => (
                      <option key={g.id} value={g.id}>
                        {g.name}
                      </option>
                    ))
                  )}
                </select>
                {assignedClasses.length === 0 && (
                  <p className="text-[11px] text-rose-500">
                    An administrator must assign a class to you in the Admin Portal (/admin/classes) before you can publish assignments.
                  </p>
                )}
              </div>

              {/* Teacher-Created Topic with Topic ID */}
              <div className="space-y-1.5">
                <div className="flex items-center justify-between">
                  <label className="block text-xs font-bold text-[#1F2937]">
                    Teacher-Created Topic * (Feeds performance evidence)
                  </label>
                  <span className="text-[11px] text-[#6C5CE7] font-semibold flex items-center gap-1">
                    <BookOpen size={11} /> With Topic ID
                  </span>
                </div>

                <div className="space-y-2">
                  <select
                    value={isCustomTopic ? 'CUSTOM' : selectedTopicId}
                    onChange={(e) => {
                      if (e.target.value === 'CUSTOM') {
                        setIsCustomTopic(true);
                      } else {
                        setIsCustomTopic(false);
                        setSelectedTopicId(e.target.value);
                      }
                    }}
                    className="w-full px-4 py-2.5 rounded-xl border border-gray-200 text-xs text-[#1F2937] font-medium bg-white focus:outline-none focus:border-[#6C5CE7] cursor-pointer"
                  >
                    {topics
                      .filter((t) => t.subjectId === subjectId)
                      .map((t) => (
                        <option key={t.id} value={t.id}>
                          {t.name} (Topic ID: {t.code || 'TOP-01'})
                        </option>
                      ))}
                    <option value="CUSTOM">+ Add / Type New Topic Name</option>
                  </select>

                  {/* Topic Box with Purple Border and Topic ID Badge matching screenshot */}
                  <div className="flex items-center justify-between px-4 py-2.5 rounded-xl border-2 border-[#6C5CE7] bg-white">
                    {isCustomTopic ? (
                      <input
                        type="text"
                        value={customTopicName}
                        onChange={(e) => setCustomTopicName(e.target.value)}
                        placeholder="Type new topic name (e.g. Chemical Reactions & Energetics)..."
                        className="flex-1 text-xs font-bold text-[#1F2937] focus:outline-none bg-transparent"
                      />
                    ) : (
                      <span className="text-xs font-bold text-[#1F2937]">
                        {activeTopicName}
                      </span>
                    )}

                    <span className="text-[11px] font-bold px-2.5 py-0.5 rounded-md bg-[#F0EBFA] text-[#6C5CE7] shrink-0 font-mono">
                      {activeTopicCode}
                    </span>
                  </div>
                </div>
              </div>

              {/* Student Instructions / Questions Brief */}
              <div className="space-y-1.5">
                <label className="block text-xs font-bold text-[#1F2937]">
                  Student Instructions / Questions Brief *
                </label>
                <div className="rounded-xl border border-gray-200 p-3.5 space-y-2 bg-white">
                  <textarea
                    rows={5}
                    value={instructions}
                    onChange={(e) => setInstructions(e.target.value)}
                    placeholder={
                      assignmentType === 'MCQ'
                        ? '1. Attempt all multiple choice questions within the specified time window.\n2. Each question has four possible options with exactly one correct key.\n3. Automatic marking is calculated immediately upon submission.'
                        : '1. Complete all problem statements shown in the coursework sheet.\n2. Submit your handwritten or typed solutions in PDF or DOCX format.\n3. Show all working steps clearly.'
                    }
                    className="w-full text-xs text-[#374151] leading-relaxed focus:outline-none resize-none placeholder:text-gray-400"
                  />
                  <div className="pt-2 border-t border-gray-100 text-[11px] text-[#9CA3AF]">
                    {assignmentType === 'MCQ'
                      ? 'Questions will be authored in Step 2: MCQ Question Builder.'
                      : 'Maximum file size: 50 MB. Marks will be normalized out of 100.'}
                  </div>
                </div>
              </div>
            </div>

            {/* Right Column: Deadlines, Weights & Materials (5 cols) */}
            <div className="lg:col-span-5 space-y-5">
              {/* Submission Deadline */}
              <div className="space-y-1.5">
                <label className="block text-xs font-bold text-[#1F2937]">
                  Submission Deadline *
                </label>
                <div className="grid grid-cols-2 gap-3">
                  <input
                    type="date"
                    value={deadlineDate}
                    onChange={(e) => setDeadlineDate(e.target.value)}
                    className="w-full px-3.5 py-2.5 rounded-xl border border-gray-200 text-xs font-semibold text-[#1F2937] focus:outline-none focus:border-[#6C5CE7]"
                  />
                  <input
                    type="time"
                    value={deadlineTime}
                    onChange={(e) => setDeadlineTime(e.target.value)}
                    className="w-full px-3.5 py-2.5 rounded-xl border border-gray-200 text-xs font-semibold text-[#1F2937] focus:outline-none focus:border-[#6C5CE7]"
                  />
                </div>
              </div>

              {/* Maximum Mark (Converted to % by backend) */}
              <div className="space-y-1.5">
                <label className="block text-xs font-bold text-[#1F2937]">
                  Maximum Mark * (Converted to % by backend)
                </label>
                <div className="relative">
                  <input
                    type="number"
                    value={maxMark}
                    onChange={(e) => setMaxMark(e.target.value)}
                    placeholder={assignmentType === 'MCQ' ? 'e.g. 20' : 'e.g. 100'}
                    className="w-full px-4 py-2.5 rounded-xl border border-gray-200 text-xs font-bold text-[#1F2937] focus:outline-none focus:border-[#6C5CE7]"
                  />
                  <span className="absolute right-3.5 top-1/2 -translate-y-1/2 text-xs font-semibold text-[#9CA3AF] bg-gray-100 px-2 py-0.5 rounded">
                    Max Score
                  </span>
                </div>
              </div>

              {/* Attach Question Paper / Reference Guide (Only for Essay Coursework) */}
              {assignmentType === 'ESSAY' && (
                <div className="space-y-1.5">
                  <label className="block text-xs font-bold text-[#1F2937]">
                    Attach Question Paper / Reference Guide (Optional)
                  </label>

                  <input
                    type="file"
                    ref={fileInputRef}
                    onChange={handleFileChange}
                    accept=".pdf,.doc,.docx"
                    className="hidden"
                  />

                  {attachedFile ? (
                    <div className="bg-[#FAF9FC] border border-gray-200 rounded-xl p-3.5 flex items-center justify-between gap-3">
                      <div className="flex items-center gap-3 min-w-0">
                        <span className="w-8 h-8 rounded-lg bg-rose-100 text-rose-600 font-bold text-[10px] flex items-center justify-center shrink-0">
                          PDF
                        </span>
                        <div className="min-w-0">
                          <p className="text-xs font-bold text-[#1F2937] truncate">
                            {attachedFile.fileName}
                          </p>
                          <p className="text-[11px] text-[#6B7280]">
                            {attachedFile.fileSizeFormatted}
                          </p>
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => setAttachedFile(null)}
                        className="text-xs font-bold text-rose-600 hover:text-rose-700 px-2 py-1 rounded transition-colors"
                      >
                        Remove
                      </button>
                    </div>
                  ) : (
                    <div
                      onClick={() => fileInputRef.current?.click()}
                      className="border-2 border-dashed border-gray-200 hover:border-[#6C5CE7] rounded-xl p-5 text-center cursor-pointer transition-colors bg-[#FAF9FD]"
                    >
                      <UploadCloud size={24} className="mx-auto text-gray-400" />
                      <p className="text-xs font-semibold text-gray-700 mt-1.5">
                        Click to upload question paper or reference sheet
                      </p>
                      <p className="text-[10px] text-gray-400">PDF, DOCX up to 50MB</p>
                    </div>
                  )}
                </div>
              )}

              {/* Divider */}
              <div className="border-t border-gray-200 pt-5" />

              {/* Bottom Action Buttons */}
              <div className="flex items-center justify-end gap-3 pt-2">
                <Link
                  href="/teacher/assignments"
                  className="px-5 py-2.5 rounded-xl border border-gray-200 text-xs font-semibold text-gray-700 hover:bg-gray-50 transition-colors"
                >
                  Cancel
                </Link>

                <button
                  type="button"
                  disabled={submitting}
                  onClick={() => handleSubmit(true)}
                  className="px-5 py-2.5 rounded-xl border border-gray-200 text-xs font-bold text-gray-800 hover:bg-gray-50 transition-colors"
                >
                  Save Draft
                </button>

                <button
                  type="button"
                  disabled={submitting}
                  onClick={() => handleSubmit(false)}
                  className="px-6 py-2.5 rounded-xl bg-[#6C5CE7] hover:bg-[#5B4CD9] text-white text-xs font-bold shadow-xs transition-colors"
                >
                  {submitting
                    ? 'Saving...'
                    : assignmentType === 'MCQ'
                    ? 'Proceed to Question Builder →'
                    : 'Publish Assignment'}
                </button>
              </div>
            </div>
          </div>
        </div>
      </main>
    </>
  );
}

export default function TeacherCreateAssignmentPage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen bg-[#F8F9FC] flex items-center justify-center">
          <div className="w-8 h-8 border-2 border-[#6C5CE7] border-t-transparent rounded-full animate-spin" />
        </div>
      }
    >
      <TeacherCreateAssignmentContent />
    </Suspense>
  );
}
