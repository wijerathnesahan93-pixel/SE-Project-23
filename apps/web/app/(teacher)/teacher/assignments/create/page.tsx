'use client';

import React, { useState, useEffect, Suspense, useRef } from 'react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import {
  ArrowLeft,
  Calendar,
  Clock,
  UploadCloud,
  FileText,
  AlertCircle,
  CheckCircle2,
  Sparkles,
  BookOpen,
  Users,
  X,
  ChevronRight,
  Info,
} from 'lucide-react';
import { TeacherHeader, TeacherProfile } from '@/components/teacher';
import { fetchAPI } from '@/lib/api';
import { getStoredUser } from '@/lib/auth';

interface SubjectOption {
  id: string;
  name: string;
  code: string;
  assignedGroups: { id: string; name: string; studentCount: number }[];
}

interface TopicOption {
  id: string;
  name: string;
}

function TeacherCreateAssignmentContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const initialType = searchParams.get('type') === 'ESSAY' ? 'ESSAY' : 'MCQ';

  const [teacher, setTeacher] = useState<TeacherProfile>({
    id: 'usr_teacher',
    firstName: 'Nuwan',
    lastName: 'Pradeep',
    fullName: 'Nuwan Pradeep',
    email: 'nuwan.pradeep@teacher.lpf.lk',
    initials: 'NP',
    roleTitle: 'Teacher Account',
  });

  // Form State
  const [assignmentType, setAssignmentType] = useState<'MCQ' | 'ESSAY'>(initialType);
  const [title, setTitle] = useState('');
  const [subjectId, setSubjectId] = useState('');
  const [academicGroupId, setAcademicGroupId] = useState('');
  const [topicSelection, setTopicSelection] = useState('');
  const [customTopicName, setCustomTopicName] = useState('');
  const [instructions, setInstructions] = useState('');

  // Deadlines & Marks
  const [deadlineDate, setDeadlineDate] = useState(() => {
    const d = new Date();
    d.setDate(d.getDate() + 7);
    return d.toISOString().split('T')[0];
  });
  const [deadlineTime, setDeadlineTime] = useState('23:59');
  const [maxMark, setMaxMark] = useState('100.00');

  // File Attachment
  const [attachedFile, setAttachedFile] = useState<{
    fileName: string;
    fileUrl: string;
    fileSizeBytes: number;
    fileSizeFormatted: string;
  } | null>(null);

  // Dynamic Options
  const [subjects, setSubjects] = useState<SubjectOption[]>([]);
  const [availableGroups, setAvailableGroups] = useState<{ id: string; name: string }[]>([]);
  const [availableTopics, setAvailableTopics] = useState<TopicOption[]>([]);
  const [loadingInitial, setLoadingInitial] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const fileInputRef = useRef<HTMLInputElement>(null);

  // Load teacher profile
  useEffect(() => {
    const user = getStoredUser();
    if (user) {
      const firstName = user.firstName || 'Nuwan';
      const lastName = user.lastName || 'Pradeep';
      setTeacher({
        id: user.id || 'usr_teacher',
        firstName,
        lastName,
        fullName: `${firstName} ${lastName}`.trim(),
        email: user.email || 'nuwan.pradeep@teacher.lpf.lk',
        initials: `${firstName[0] || 'N'}${lastName[0] || 'P'}`.toUpperCase(),
        roleTitle: user.role === 'ADMIN' ? 'Administrator' : 'Teacher Account',
      });
    }
  }, []);

  // Fetch teacher's subjects and academic groups
  useEffect(() => {
    const loadData = async () => {
      try {
        setLoadingInitial(true);
        const res = await fetchAPI<any>('/teacher/subjects');
        if (res.success && Array.isArray(res.data?.subjects)) {
          const subs: SubjectOption[] = res.data.subjects;
          setSubjects(subs);
          if (subs.length > 0) {
            setSubjectId(subs[0].id);
            setAvailableGroups(subs[0].assignedGroups || []);
            if (subs[0].assignedGroups && subs[0].assignedGroups.length > 0) {
              setAcademicGroupId(subs[0].assignedGroups[0].id);
            }
          }
        }
      } catch (err: any) {
        console.error('Failed to load subjects:', err);
        setErrorMessage('Failed to load assigned subjects. Please try again.');
      } finally {
        setLoadingInitial(false);
      }
    };

    loadData();
  }, []);

  // When subject changes, update groups and topics
  useEffect(() => {
    if (!subjectId) return;
    const selectedSub = subjects.find((s) => s.id === subjectId);
    if (selectedSub) {
      const groups = selectedSub.assignedGroups || [];
      setAvailableGroups(groups);
      if (groups.length > 0 && !groups.some((g) => g.id === academicGroupId)) {
        setAcademicGroupId(groups[0].id);
      }
    }

    // Fetch topics for this subject
    const loadTopics = async () => {
      try {
        const res = await fetchAPI<any>(`/teacher/subjects/${subjectId}/topics`);
        if (res.success && Array.isArray(res.data?.topics)) {
          setAvailableTopics(res.data.topics);
          if (res.data.topics.length > 0) {
            setTopicSelection(res.data.topics[0].id);
          } else {
            setTopicSelection('CUSTOM');
          }
        } else {
          setAvailableTopics([]);
          setTopicSelection('CUSTOM');
        }
      } catch {
        setAvailableTopics([]);
        setTopicSelection('CUSTOM');
      }
    };

    loadTopics();
  }, [subjectId, subjects]);

  // Handle mock file selection
  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      const sizeMB = (file.size / (1024 * 1024)).toFixed(1);
      setAttachedFile({
        fileName: file.name,
        fileUrl: URL.createObjectURL(file),
        fileSizeBytes: file.size,
        fileSizeFormatted: `${sizeMB} MB`,
      });
    }
  };

  // Submit Handler
  const handleSubmit = async (isDraft: boolean) => {
    setErrorMessage(null);

    if (!title.trim()) {
      setErrorMessage('Please enter an assignment title.');
      return;
    }
    if (!subjectId) {
      setErrorMessage('Please select a subject.');
      return;
    }
    if (!academicGroupId) {
      setErrorMessage('Please select a target academic class/cohort.');
      return;
    }

    let finalTopicId = topicSelection !== 'CUSTOM' ? topicSelection : undefined;
    let finalTopicName = topicSelection === 'CUSTOM' ? (customTopicName.trim() || 'General Curriculum') : undefined;

    const fullDeadline = `${deadlineDate}T${deadlineTime}:00`;

    try {
      setSubmitting(true);
      const payload = {
        title: title.trim(),
        subjectId,
        academicGroupId,
        topicId: finalTopicId,
        topicName: finalTopicName,
        instructions: instructions.trim(),
        assignmentType,
        deadline: fullDeadline,
        maxMark: parseFloat(maxMark) || 100.0,
        isPublished: !isDraft,
        questionPaperFile: attachedFile
          ? {
              fileName: attachedFile.fileName,
              fileUrl: attachedFile.fileUrl,
              fileSizeBytes: attachedFile.fileSizeBytes,
            }
          : null,
      };

      const res = await fetchAPI<any>('/teacher/assignments', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });

      if (res.success && res.data?.id) {
        const createdId = res.data.id;
        // If MCQ, route straight to builder
        if (assignmentType === 'MCQ') {
          router.push(`/teacher/assignments/${createdId}/builder`);
        } else {
          router.push('/teacher/assignments');
        }
      } else {
        setErrorMessage(res.error?.message || 'Failed to create assignment.');
      }
    } catch (err: any) {
      console.error('Error creating assignment:', err);
      setErrorMessage(err.message || 'An error occurred while creating assignment.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <>
      <TeacherHeader
        teacher={teacher}
        breadcrumbCurrent="Create Assignment"
        searchPlaceholder="Search in assignments..."
      />

      <main className="p-4 sm:p-6 lg:p-8 space-y-6 max-w-6xl w-full mx-auto">
        {/* Back Link */}
        <div>
          <Link
            href="/teacher/assignments"
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#777386] hover:text-[#24212D] transition-colors"
          >
            <ArrowLeft size={14} />
            <span>Back to Assignments Hub</span>
          </Link>
        </div>

        {/* Page Heading & Type Switcher */}
        <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4 pb-2">
          <div>
            <h1 className="text-2xl sm:text-3xl font-bold text-[#24212D] tracking-tight">
              Create New Assignment
            </h1>
            <p className="text-sm text-[#777386] mt-1">
              Configure curriculum targeting, evaluation model, and student submission brief.
            </p>
          </div>

          {/* Type Toggle Tabs */}
          <div className="inline-flex p-1 rounded-xl bg-white border border-[#EAE7F0] shadow-2xs shrink-0 self-start md:self-auto">
            <button
              type="button"
              onClick={() => setAssignmentType('MCQ')}
              className={`flex items-center gap-2 px-4 py-2 rounded-lg text-xs font-semibold transition-all ${
                assignmentType === 'MCQ'
                  ? 'bg-[#7655C9] text-white shadow-xs'
                  : 'text-[#777386] hover:text-[#24212D]'
              }`}
            >
              <Sparkles size={14} />
              <span>MCQ Assessment (Auto-evaluated)</span>
            </button>

            <button
              type="button"
              onClick={() => setAssignmentType('ESSAY')}
              className={`flex items-center gap-2 px-4 py-2 rounded-lg text-xs font-semibold transition-all ${
                assignmentType === 'ESSAY'
                  ? 'bg-[#7655C9] text-white shadow-xs'
                  : 'text-[#777386] hover:text-[#24212D]'
              }`}
            >
              <FileText size={14} />
              <span>Essay / File Work (Teacher Graded)</span>
            </button>
          </div>
        </div>

        {/* Error message */}
        {errorMessage && (
          <div className="p-4 rounded-xl bg-rose-50 border border-rose-200 text-rose-800 text-sm flex items-center justify-between">
            <div className="flex items-center gap-2">
              <AlertCircle size={18} className="shrink-0 text-rose-600" />
              <span>{errorMessage}</span>
            </div>
            <button
              onClick={() => setErrorMessage(null)}
              className="text-xs font-semibold uppercase hover:underline ml-4"
            >
              Dismiss
            </button>
          </div>
        )}

        {/* 2-Column Grid Split */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Left Column: Pedagogical Details & Brief (7 cols) */}
          <div className="lg:col-span-7 bg-white border border-[#EAE7F0] rounded-2xl p-6 sm:p-7 shadow-xs space-y-5">
            <div className="border-b border-[#EAE7F0] pb-4">
              <h2 className="text-base font-bold text-[#24212D]">
                Curriculum Alignment & Student Brief
              </h2>
              <p className="text-xs text-[#777386] mt-0.5">
                Specify title, learning syllabus objectives, and clear instructions.
              </p>
            </div>

            {/* Assignment Title */}
            <div className="space-y-1.5">
              <label className="block text-xs font-semibold text-[#24212D]">
                Assignment Title <span className="text-rose-500">*</span>
              </label>
              <input
                type="text"
                placeholder={
                  assignmentType === 'MCQ'
                    ? 'e.g. Term 1 Chemistry Summative MCQ Paper 1'
                    : 'e.g. Calculus Optimization & Modelling Coursework'
                }
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                className="w-full px-4 py-2.5 rounded-xl border border-[#EAE7F0] text-sm text-[#24212D] placeholder-[#777386]/60 focus:outline-none focus:border-[#7655C9] focus:ring-1 focus:ring-[#7655C9] transition-all"
              />
            </div>

            {/* Subject and Target Group Grid */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              {/* Assigned Subject */}
              <div className="space-y-1.5">
                <label className="block text-xs font-semibold text-[#24212D]">
                  Assigned Subject <span className="text-rose-500">*</span>
                </label>
                <select
                  value={subjectId}
                  onChange={(e) => setSubjectId(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-[#EAE7F0] text-xs font-medium text-[#24212D] focus:outline-none focus:border-[#7655C9] bg-white"
                >
                  {subjects.length === 0 ? (
                    <option value="">No subjects assigned</option>
                  ) : (
                    subjects.map((sub) => (
                      <option key={sub.id} value={sub.id}>
                        {sub.name} ({sub.code})
                      </option>
                    ))
                  )}
                </select>
              </div>

              {/* Target Academic Group */}
              <div className="space-y-1.5">
                <label className="block text-xs font-semibold text-[#24212D]">
                  Target Cohort / Class <span className="text-rose-500">*</span>
                </label>
                <select
                  value={academicGroupId}
                  onChange={(e) => setAcademicGroupId(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-[#EAE7F0] text-xs font-medium text-[#24212D] focus:outline-none focus:border-[#7655C9] bg-white"
                >
                  {availableGroups.length === 0 ? (
                    <option value="">No classes enrolled</option>
                  ) : (
                    availableGroups.map((grp) => (
                      <option key={grp.id} value={grp.id}>
                        {grp.name}
                      </option>
                    ))
                  )}
                </select>
              </div>
            </div>

            {/* Associated Syllabus Topic */}
            <div className="space-y-1.5">
              <label className="block text-xs font-semibold text-[#24212D]">
                Associated Syllabus Topic <span className="text-rose-500">*</span>
              </label>
              <select
                value={topicSelection}
                onChange={(e) => setTopicSelection(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl border border-[#EAE7F0] text-xs font-medium text-[#24212D] focus:outline-none focus:border-[#7655C9] bg-white"
              >
                {availableTopics.map((top) => (
                  <option key={top.id} value={top.id}>
                    {top.name}
                  </option>
                ))}
                <option value="CUSTOM">+ Add / Type Custom Topic Name</option>
              </select>

              {topicSelection === 'CUSTOM' && (
                <div className="pt-1.5">
                  <input
                    type="text"
                    placeholder="Enter custom syllabus topic name (e.g. Topic 02 - Differential Equations)..."
                    value={customTopicName}
                    onChange={(e) => setCustomTopicName(e.target.value)}
                    className="w-full px-3.5 py-2 rounded-xl border border-[#EAE7F0] text-xs text-[#24212D] focus:outline-none focus:border-[#7655C9] transition-all bg-[#FAF9FD]"
                  />
                </div>
              )}
            </div>

            {/* Student Instructions & Assessment Brief */}
            <div className="space-y-1.5">
              <label className="block text-xs font-semibold text-[#24212D]">
                Student Instructions & Assessment Brief
              </label>
              <textarea
                rows={5}
                placeholder="Specify detailed assessment guidelines, permitted materials (e.g. scientific calculator allowed), page limits, or key formatting requirements..."
                value={instructions}
                onChange={(e) => setInstructions(e.target.value)}
                className="w-full p-3.5 rounded-xl border border-[#EAE7F0] text-xs text-[#24212D] placeholder-[#777386]/60 focus:outline-none focus:border-[#7655C9] focus:ring-1 focus:ring-[#7655C9] transition-all leading-relaxed"
              />
              <p className="text-[11px] text-[#777386] flex items-center gap-1">
                <Info size={12} className="shrink-0 text-[#7655C9]" />
                These instructions will be displayed prominently to students before starting.
              </p>
            </div>
          </div>

          {/* Right Column: Deadlines, Weights & Materials (5 cols) */}
          <div className="lg:col-span-5 space-y-6">
            {/* Card 1: Deadlines & Grading Weights */}
            <div className="bg-white border border-[#EAE7F0] rounded-2xl p-6 shadow-xs space-y-5">
              <div className="border-b border-[#EAE7F0] pb-3">
                <h3 className="text-sm font-bold text-[#24212D]">
                  Deadlines & Evaluation Weights
                </h3>
                <p className="text-xs text-[#777386] mt-0.5">
                  Set closing date and total possible marks.
                </p>
              </div>

              {/* Deadline Date and Time */}
              <div className="space-y-3">
                <label className="block text-xs font-semibold text-[#24212D]">
                  Submission Deadline <span className="text-rose-500">*</span>
                </label>
                <div className="grid grid-cols-2 gap-2.5">
                  <div className="relative">
                    <Calendar
                      size={14}
                      className="absolute left-3 top-1/2 -translate-y-1/2 text-[#777386]"
                    />
                    <input
                      type="date"
                      value={deadlineDate}
                      onChange={(e) => setDeadlineDate(e.target.value)}
                      className="w-full pl-9 pr-3 py-2 rounded-xl border border-[#EAE7F0] text-xs font-medium text-[#24212D] focus:outline-none focus:border-[#7655C9]"
                    />
                  </div>

                  <div className="relative">
                    <Clock
                      size={14}
                      className="absolute left-3 top-1/2 -translate-y-1/2 text-[#777386]"
                    />
                    <input
                      type="time"
                      value={deadlineTime}
                      onChange={(e) => setDeadlineTime(e.target.value)}
                      className="w-full pl-9 pr-3 py-2 rounded-xl border border-[#EAE7F0] text-xs font-medium text-[#24212D] focus:outline-none focus:border-[#7655C9]"
                    />
                  </div>
                </div>
              </div>

              {/* Maximum Mark */}
              <div className="space-y-1.5">
                <label className="block text-xs font-semibold text-[#24212D]">
                  Maximum Score / Total Marks
                </label>
                <div className="relative">
                  <input
                    type="number"
                    min="1"
                    max="1000"
                    step="1"
                    value={maxMark}
                    onChange={(e) => setMaxMark(e.target.value)}
                    className="w-full px-4 py-2 rounded-xl border border-[#EAE7F0] text-xs font-bold text-[#24212D] focus:outline-none focus:border-[#7655C9]"
                  />
                  <span className="absolute right-3.5 top-1/2 -translate-y-1/2 text-xs font-semibold text-[#777386]">
                    Marks
                  </span>
                </div>
              </div>
            </div>

            {/* Card 2: Question Paper Attachment */}
            <div className="bg-white border border-[#EAE7F0] rounded-2xl p-6 shadow-xs space-y-4">
              <div className="border-b border-[#EAE7F0] pb-3">
                <h3 className="text-sm font-bold text-[#24212D]">
                  Question Paper / Reference Materials
                </h3>
                <p className="text-xs text-[#777386] mt-0.5">
                  Attach question paper PDF, formula sheet, or rubrics.
                </p>
              </div>

              <input
                type="file"
                ref={fileInputRef}
                onChange={handleFileChange}
                accept=".pdf,.doc,.docx,.png,.jpg"
                className="hidden"
              />

              {attachedFile ? (
                <div className="p-3.5 rounded-xl border border-[#EAE7F0] bg-[#FAF9FD] flex items-center justify-between gap-3">
                  <div className="flex items-center gap-2.5 min-w-0">
                    <div className="w-9 h-9 rounded-lg bg-[#F0EBFA] text-[#7655C9] flex items-center justify-center shrink-0">
                      <FileText size={18} />
                    </div>
                    <div className="min-w-0">
                      <p className="text-xs font-semibold text-[#24212D] truncate">
                        {attachedFile.fileName}
                      </p>
                      <p className="text-[11px] text-[#777386]">
                        {attachedFile.fileSizeFormatted} • Ready to attach
                      </p>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => setAttachedFile(null)}
                    className="p-1 rounded-lg text-[#777386] hover:text-rose-600 hover:bg-rose-50 transition-colors"
                  >
                    <X size={15} />
                  </button>
                </div>
              ) : (
                <div
                  onClick={() => fileInputRef.current?.click()}
                  className="border-2 border-dashed border-[#EAE7F0] hover:border-[#7655C9] rounded-xl p-6 text-center cursor-pointer transition-colors bg-[#FAF9FC] group"
                >
                  <UploadCloud
                    size={28}
                    className="mx-auto text-[#777386] group-hover:text-[#7655C9] transition-colors"
                  />
                  <p className="text-xs font-semibold text-[#24212D] mt-2 group-hover:text-[#7655C9] transition-colors">
                    Click to browse or drop file here
                  </p>
                  <p className="text-[11px] text-[#777386] mt-0.5">
                    PDF, DOCX, or ZIP (Max 25MB)
                  </p>
                </div>
              )}
            </div>

            {/* Bottom Actions Card */}
            <div className="bg-white border border-[#EAE7F0] rounded-2xl p-4.5 shadow-xs flex items-center justify-between gap-3">
              <Link
                href="/teacher/assignments"
                className="px-4 py-2 text-xs font-semibold text-[#777386] hover:text-[#24212D] hover:bg-[#F7F6FA] rounded-xl transition-colors"
              >
                Cancel
              </Link>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  disabled={submitting}
                  onClick={() => handleSubmit(true)}
                  className="px-3.5 py-2 text-xs font-semibold text-[#7655C9] hover:bg-[#F0EBFA] border border-[#7655C9]/30 rounded-xl transition-colors"
                >
                  Save Draft
                </button>

                <button
                  type="button"
                  disabled={submitting}
                  onClick={() => handleSubmit(false)}
                  className="inline-flex items-center gap-1.5 px-4.5 py-2 rounded-xl bg-[#7655C9] text-white text-xs font-semibold hover:bg-[#6042A8] transition-colors shadow-xs"
                >
                  {submitting ? (
                    <span>Saving...</span>
                  ) : assignmentType === 'MCQ' ? (
                    <>
                      <span>Proceed to Question Builder</span>
                      <ChevronRight size={14} />
                    </>
                  ) : (
                    <span>Publish Assignment</span>
                  )}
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
          <div className="w-8 h-8 border-2 border-[#7655C9] border-t-transparent rounded-full animate-spin" />
        </div>
      }
    >
      <TeacherCreateAssignmentContent />
    </Suspense>
  );
}
