'use client';

import React, { useState, useEffect } from 'react';
import Link from 'next/link';
import { useParams } from 'next/navigation';
import {
  ChevronDown,
  FileText,
  Download,
  ExternalLink,
  BookOpen,
  ArrowRight,
  GraduationCap,
  X,
  Eye
} from 'lucide-react';
import { StudentHeader, StudentProfile } from '@/components/student';
import { fetchAPI } from '@/lib/api';
import { AuthUser, getStoredUser } from '@/lib/auth';
import { useStudentAcademicYear } from '@/context/StudentAcademicYearContext';

interface MaterialFile {
  id: string;
  title: string;
  format: 'PDF' | 'PPTX' | 'DOCX' | 'PNG' | 'JPG' | string;
  uploadedBy: string;
  addedDate: string;
  fileSize: string;
  fileUrl: string;
}

interface Subtopic {
  id: string;
  name: string;
  materials: MaterialFile[];
}

interface TopicItem {
  id: string;
  topicNumber: string;
  title: string;
  subtopicsCount: number;
  filesCount: number;
  subtopics: Subtopic[];
  activeTask?: {
    id: string;
    title: string;
    assignmentType: string;
    deadlineFormatted: string;
    actionUrl: string;
  } | null;
}

interface SubjectDetail {
  id: string;
  name: string;
  code: string;
  description: string;
  assignedTeacher: string;
}

export default function StudentSubjectMaterialsPage() {
  const params = useParams();
  const subjectId = params.id as string;

  const { yearQueryParam, selectedYearId } = useStudentAcademicYear();
  const [searchQuery, setSearchQuery] = useState('');

  const [student, setStudent] = useState<StudentProfile>({
    id: 'usr_student',
    firstName: 'Student',
    lastName: '',
    fullName: 'Student Account',
    email: 'student@lpf.lk',
    initials: 'ST',
    studentCode: 'LPF-ST',
  });

  const [subject, setSubject] = useState<SubjectDetail>({
    id: subjectId,
    name: 'Loading Subject...',
    code: '...',
    description: '',
    assignedTeacher: 'Unassigned',
  });

  const [topics, setTopics] = useState<TopicItem[]>([]);
  const [expandedTopicIds, setExpandedTopicIds] = useState<Record<string, boolean>>({});
  const [, setIsLoading] = useState(true);
  const [previewFile, setPreviewFile] = useState<MaterialFile | null>(null);

  const toSafeFileUrl = (file: MaterialFile): string => {
    const candidate =
      file.fileUrl && file.fileUrl !== '#'
        ? file.fileUrl.trim()
        : `/uploads/materials/${encodeURIComponent(file.title)}`;
    if (
      candidate.startsWith('/uploads/') &&
      !candidate.includes('..') &&
      !candidate.includes('\\')
    ) {
      return candidate;
    }
    try {
      const parsed = new URL(candidate);
      if (parsed.protocol === 'https:' || parsed.protocol === 'http:') {
        return candidate;
      }
    } catch {
      // Fall back to safe local path below
    }
    return `/uploads/materials/${encodeURIComponent(file.title)}`;
  };

  const handleOpenFile = (file: MaterialFile) => {
    const isImage = file.format === 'PNG' || file.format === 'JPG' || /\.(png|jpe?g|webp|gif)$/i.test(file.title);
    const isPdf = file.format === 'PDF' || /\.pdf$/i.test(file.title);
    if (isImage || isPdf) {
      setPreviewFile(file);
    } else {
      window.open(toSafeFileUrl(file), '_blank', 'noopener,noreferrer');
    }
  };

  const handleDownload = (file: MaterialFile) => {
    const link = document.createElement('a');
    link.href = toSafeFileUrl(file);
    link.download = file.title;
    link.target = '_blank';
    link.rel = 'noopener noreferrer';
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  // Load subject materials from API
  useEffect(() => {
    let isMounted = true;

    if (typeof window !== 'undefined') {
      const stored = getStoredUser();
      if (stored) {
        const firstName = stored.firstName || 'Student';
        const lastName = stored.lastName || '';
        const classCode = (stored as AuthUser & { classCode?: string }).classCode;
        setStudent({
          id: stored.id,
          firstName,
          lastName,
          fullName: `${firstName} ${lastName}`.trim(),
          email: stored.email || 'student@lpf.lk',
          initials: `${firstName[0] || 'S'}${lastName[0] || firstName[1] || 'T'}`.toUpperCase(),
          studentCode: classCode ? classCode : `LPF-ST-${stored.id.substring(Math.max(0, stored.id.length - 4)).toUpperCase()}`,
        });
      }
    }

    async function loadMaterials() {
      try {
        const qs = yearQueryParam ? `?${yearQueryParam}` : '';
        const res = await fetchAPI<{ subject?: SubjectDetail; topics?: TopicItem[] }>(`/student/subjects/${subjectId}/materials${qs}`);
        if (isMounted && res.success && res.data) {
          if (res.data.subject) setSubject(res.data.subject);
          if (Array.isArray(res.data.topics)) {
            const topicsList = res.data.topics;
            setTopics(topicsList);
            // Default first topic expanded
            if (topicsList.length > 0) {
              const firstTopicId = topicsList[0].id;
              setExpandedTopicIds((prev) => ({
                ...prev,
                [firstTopicId]: true,
              }));
            }
          }
        }
      } catch (err) {
        console.error('Failed to load subject materials:', err);
      } finally {
        if (isMounted) setIsLoading(false);
      }
    }

    loadMaterials();

    return () => {
      isMounted = false;
    };
  }, [subjectId, yearQueryParam, selectedYearId]);

  // Toggle individual topic accordion
  const toggleTopic = (id: string) => {
    setExpandedTopicIds((prev) => ({
      ...prev,
      [id]: !prev[id],
    }));
  };

  // Expand / Collapse all
    const filteredTopics = topics.filter((t) => {
    if (!searchQuery.trim()) return true;
    const q = searchQuery.toLowerCase();
    const matchTopic = t.title.toLowerCase().includes(q) || t.topicNumber.toLowerCase().includes(q);
    const matchSubtopics = t.subtopics.some(
      (st) => st.name.toLowerCase().includes(q) || st.materials.some((m) => m.title.toLowerCase().includes(q))
    );
    return matchTopic || matchSubtopics;
  });

  const allExpanded = topics.length > 0 && topics.every((t) => expandedTopicIds[t.id]);
  const handleToggleAll = () => {
    const nextState = !allExpanded;
    const newExpanded: Record<string, boolean> = {};
    topics.forEach((t) => {
      newExpanded[t.id] = nextState;
    });
    setExpandedTopicIds(newExpanded);
  };

  return (
    <>
      <StudentHeader
        student={student}
        breadcrumbCurrent={subject.name}
        breadcrumbParent={{ label: 'My Subjects', href: '/student/subjects' }}
        searchPlaceholder="Search topics, subtopics, materials..."
        searchValue={searchQuery}
        onSearchChange={setSearchQuery}
      />

      <main className="p-4 sm:p-6 lg:p-8 max-w-7xl mx-auto w-full space-y-6">
          {/* Subject Breadcrumb and Title Header */}
          <div className="space-y-1.5">
            <div className="flex items-center gap-2 text-xs font-semibold text-gray-500">
              <Link href="/student/home" className="hover:text-[#7655C9] transition-colors">Home</Link>
              <span>/</span>
              <Link href="/student/subjects" className="hover:text-[#7655C9] transition-colors">My Subjects</Link>
              <span>/</span>
              <span className="text-[#7655C9] font-bold">{subject.code}</span>
            </div>
            <h1 className="text-2xl sm:text-3xl font-extrabold text-[#1F2937] tracking-tight">
              {subject.name}
            </h1>
            <p className="text-xs sm:text-sm text-[#6B7280]">
              Curriculum syllabus units, weekly lecture handouts, study notes, and active coursework.
            </p>
          </div>

          {/* Assigned Teacher Card Matching Image 1 */}
          <div className="bg-white border border-[#EAE7F0] rounded-2xl p-4 sm:p-5 shadow-2xs flex items-center justify-between">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-[#F4F0FF] text-[#7655C9] flex items-center justify-center font-bold">
                <GraduationCap size={20} />
              </div>
              <div>
                <p className="text-xs text-gray-400 font-semibold uppercase tracking-wider">Assigned Teacher</p>
                <p className="text-sm font-bold text-[#1F2937]">{subject.assignedTeacher}</p>
              </div>
            </div>

            <div className="text-right">
              <span className="text-xs font-bold text-[#7655C9] bg-[#F4F0FF] px-2.5 py-1 rounded-lg">
                Syllabus Code: {subject.code}
              </span>
            </div>
          </div>

          {/* Learning Materials by Topic Section Matching Image 1 */}
          <div className="bg-white border border-[#EAE7F0] rounded-2xl p-5 sm:p-6 shadow-2xs space-y-5">
            <div className="flex items-center justify-between border-b border-gray-100 pb-4">
              <div>
                <h2 className="text-lg font-bold text-[#1F2937] tracking-tight">
                  Learning Materials by Topic
                </h2>
                <p className="text-xs text-[#6B7280]">
                  Official lecture handouts, study notes, and slide decks
                </p>
              </div>

              <button
                type="button"
                onClick={handleToggleAll}
                className="text-xs font-bold text-[#7655C9] hover:underline cursor-pointer"
              >
                {allExpanded ? 'Collapse All Topics' : 'Expand All Topics'}
              </button>
            </div>

            {/* Topics Accordion List */}
            {topics.length === 0 ? (
              <div className="bg-white border border-[#EAE7F0] rounded-2xl p-12 text-center space-y-3 shadow-2xs">
                <div className="w-14 h-14 rounded-2xl bg-[#F4F0FF] text-[#7655C9] flex items-center justify-center mx-auto">
                  <BookOpen size={28} />
                </div>
                <h3 className="text-base font-bold text-[#1F2937]">No Topics Available Yet</h3>
                <p className="text-xs sm:text-sm text-gray-500 max-w-md mx-auto">
                  Your assigned faculty teacher has not published study materials or topic modules for this subject yet.
                </p>
              </div>
            ) : (
              <div className="space-y-4">
                {filteredTopics.map((topic, index) => {
                const isExpanded = !!expandedTopicIds[topic.id];

                return (
                  <div
                    key={topic.id}
                    className={`rounded-2xl transition-all border ${
                      isExpanded
                        ? 'border-[#DDD6FE] bg-white shadow-2xs'
                        : 'border-[#EAE7F0] bg-[#FBFBFE] hover:bg-white'
                    }`}
                  >
                    {/* Topic Accordion Header */}
                    <div
                      onClick={() => toggleTopic(topic.id)}
                      className="p-4 sm:p-5 flex items-center justify-between cursor-pointer select-none"
                    >
                      <div className="flex items-center gap-3.5 min-w-0">
                        <button
                          type="button"
                          className={`w-7 h-7 rounded-lg flex items-center justify-center transition-colors ${
                            isExpanded ? 'bg-[#F4F0FF] text-[#7655C9]' : 'bg-gray-100 text-gray-500'
                          }`}
                        >
                          <ChevronDown
                            size={16}
                            className={`transform transition-transform duration-200 ${
                              isExpanded ? 'rotate-0' : '-rotate-90'
                            }`}
                          />
                        </button>

                        <div className="flex flex-wrap items-center gap-2">
                          <h3 className="text-sm sm:text-base font-bold text-[#1F2937]">
                            {topic.topicNumber}: {topic.title}
                          </h3>
                          <span className="text-xs text-gray-400 font-medium">
                            • {topic.subtopicsCount} Subtopics • {topic.filesCount} Learning Files
                          </span>
                        </div>
                      </div>

                      {/* Collapsed Pill */}
                      {!isExpanded && (
                        <span className="text-xs font-semibold text-gray-500 px-3 py-1 rounded-xl bg-gray-100/80 border border-gray-200 shrink-0">
                          View ({topic.filesCount})
                        </span>
                      )}
                    </div>

                    {/* Topic Accordion Body (When Expanded - Exact Match to Image 1) */}
                    {isExpanded && (
                      <div className="px-5 pb-6 pt-1 space-y-6 border-t border-purple-50">
                        {topic.subtopics.map((subtopic, sIdx) => (
                          <div key={subtopic.id} className="space-y-3 pl-3 sm:pl-5 border-l-2 border-[#7655C9]">
                            {/* Subtopic Header */}
                            <p className="text-xs font-bold text-[#7655C9] uppercase tracking-wide">
                              SUBTOPIC {index + 1}.{sIdx + 1}: {subtopic.name}
                            </p>

                            {/* Learning Materials File Cards */}
                            <div className="space-y-2.5">
                              {subtopic.materials.map((file) => (
                                <div
                                  key={file.id}
                                  className="p-3.5 sm:p-4 rounded-xl border border-gray-200/80 bg-white hover:border-[#7655C9] transition-all flex flex-col sm:flex-row sm:items-center justify-between gap-3 shadow-2xs"
                                >
                                  <div className="flex items-center gap-3.5 min-w-0">
                                    <span
                                      className={`px-2 py-1.5 rounded-lg text-[10px] font-black shrink-0 tracking-wider border ${
                                        file.format === 'PDF'
                                          ? 'bg-rose-50 text-rose-600 border-rose-200'
                                          : file.format === 'PPTX'
                                          ? 'bg-amber-50 text-amber-700 border-amber-200'
                                          : file.format === 'PNG' || file.format === 'JPG'
                                          ? 'bg-purple-50 text-[#7655C9] border-[#DDD6FE]'
                                          : 'bg-blue-50 text-blue-600 border-blue-200'
                                      }`}
                                    >
                                      {file.format}
                                    </span>

                                    <div className="space-y-0.5 min-w-0">
                                      <h4 className="text-xs sm:text-sm font-bold text-[#1F2937] truncate">
                                        {file.title}
                                      </h4>
                                      <p className="text-[11px] text-gray-400 font-medium truncate">
                                        Added: {file.addedDate} • {file.fileSize} • Uploaded by {file.uploadedBy}
                                      </p>
                                    </div>
                                  </div>

                                  {/* Action Buttons: [Open] [Save] */}
                                  <div className="flex items-center gap-2 shrink-0 self-end sm:self-center">
                                    <button
                                      type="button"
                                      onClick={() => handleOpenFile(file)}
                                      className="px-3.5 py-1.5 rounded-lg border border-gray-200 text-[#4B5563] text-xs font-bold hover:bg-[#F4F0FF] hover:text-[#7655C9] hover:border-[#DDD6FE] transition-all cursor-pointer flex items-center gap-1.5"
                                    >
                                      <Eye size={13} />
                                      <span>Open</span>
                                    </button>
                                    <button
                                      type="button"
                                      onClick={() => handleDownload(file)}
                                      className="px-3.5 py-1.5 rounded-lg border border-gray-200 text-[#4B5563] text-xs font-bold hover:bg-[#F4F0FF] hover:text-[#7655C9] hover:border-[#DDD6FE] transition-all cursor-pointer flex items-center gap-1.5"
                                    >
                                      <Download size={13} />
                                      <span>Save</span>
                                    </button>
                                  </div>
                                </div>
                              ))}
                            </div>
                          </div>
                        ))}

                        {/* Active Task Banner Matching Image 1 */}
                        {topic.activeTask && (
                          <div className="p-3.5 sm:p-4 rounded-xl bg-[#F4F0FF] border border-[#DDD6FE] text-[#7655C9] text-xs sm:text-sm font-bold flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                            <span>
                              Active Task: {topic.activeTask.title} {topic.activeTask.deadlineFormatted}
                            </span>
                            <Link
                              href={topic.activeTask.actionUrl}
                              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#7655C9] text-white text-xs font-bold hover:bg-[#6442B5] transition-all shrink-0 self-start sm:self-center"
                            >
                              <span>{topic.activeTask.assignmentType === 'ESSAY' ? 'Submit Work' : 'Attempt MCQ'}</span>
                              <ArrowRight size={13} />
                            </Link>
                          </div>
                        )}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </main>

      {/* File Interactive Preview Modal */}
      {previewFile && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-3 sm:p-5 animate-in fade-in duration-200">
          <div className="bg-white rounded-2xl max-w-4xl w-full max-h-[92vh] flex flex-col shadow-2xl overflow-hidden border border-gray-100">
            {/* Modal Header */}
            <div className="p-4 sm:px-6 flex items-center justify-between border-b border-gray-100 bg-[#FAF9FD]">
              <div className="flex items-center gap-3 min-w-0">
                <span className={`px-2 py-1 rounded-md text-[10px] font-black uppercase tracking-wider ${
                  previewFile.format === 'PDF' ? 'bg-rose-100 text-rose-700'
                  : previewFile.format === 'PNG' || previewFile.format === 'JPG' ? 'bg-purple-100 text-[#7655C9]'
                  : 'bg-blue-100 text-blue-700'
                }`}>
                  {previewFile.format}
                </span>
                <div className="min-w-0">
                  <h3 className="text-sm sm:text-base font-bold text-[#1F2937] truncate">
                    {previewFile.title}
                  </h3>
                  <p className="text-[11px] text-gray-400">
                    {previewFile.fileSize} • Uploaded by {previewFile.uploadedBy}
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-2 shrink-0">
                <a
                  href={previewFile.fileUrl && previewFile.fileUrl !== '#' ? previewFile.fileUrl : `/uploads/materials/${encodeURIComponent(previewFile.title)}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="p-2 text-gray-500 hover:text-[#7655C9] hover:bg-purple-50 rounded-lg transition-colors border border-transparent hover:border-purple-200"
                  title="Open in new tab"
                >
                  <ExternalLink size={16} />
                </a>
                <button
                  type="button"
                  onClick={() => handleDownload(previewFile)}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#7655C9] text-white text-xs font-bold hover:bg-[#6442B5] transition-all shadow-xs"
                >
                  <Download size={13} />
                  <span>Download</span>
                </button>
                <button
                  type="button"
                  onClick={() => setPreviewFile(null)}
                  className="p-2 text-gray-400 hover:text-gray-700 hover:bg-gray-100 rounded-lg transition-colors ml-1"
                >
                  <X size={18} />
                </button>
              </div>
            </div>

            {/* Modal Body */}
            <div className="p-4 sm:p-6 overflow-y-auto flex-1 flex items-center justify-center bg-gray-50/50 min-h-[340px]">
              {(previewFile.format === 'PNG' || previewFile.format === 'JPG' || /\.(png|jpe?g|webp|gif|svg)$/i.test(previewFile.title)) ? (
                <div className="flex flex-col items-center justify-center w-full">
                  <img
                    src={previewFile.fileUrl && previewFile.fileUrl !== '#' ? previewFile.fileUrl : `/uploads/materials/${encodeURIComponent(previewFile.title)}`}
                    alt={previewFile.title}
                    className="max-h-[68vh] w-auto max-w-full rounded-xl object-contain shadow-sm border border-gray-200 bg-white"
                  />
                </div>
              ) : (previewFile.format === 'PDF' || /\.pdf$/i.test(previewFile.title)) ? (
                <iframe
                  src={previewFile.fileUrl && previewFile.fileUrl !== '#' ? previewFile.fileUrl : `/uploads/materials/${encodeURIComponent(previewFile.title)}`}
                  className="w-full h-[68vh] rounded-xl border border-gray-200 bg-white"
                  title={previewFile.title}
                />
              ) : (
                <div className="text-center py-12 space-y-3">
                  <FileText size={48} className="mx-auto text-gray-300" />
                  <p className="text-sm font-bold text-gray-700">Preview not supported directly in browser</p>
                  <p className="text-xs text-gray-400">Please download the document to open it with your local reader.</p>
                  <button
                    type="button"
                    onClick={() => handleDownload(previewFile)}
                    className="mt-2 inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-[#7655C9] text-white text-xs font-bold hover:bg-[#6442B5] transition-all"
                  >
                    <Download size={14} />
                    <span>Download File</span>
                  </button>
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </>
  );
}
