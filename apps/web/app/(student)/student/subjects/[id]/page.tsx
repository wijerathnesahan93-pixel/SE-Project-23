'use client';

import React, { useState, useEffect } from 'react';
import Link from 'next/link';
import { useParams, useRouter } from 'next/navigation';
import {
  ChevronDown,
  ChevronRight,
  FileText,
  Download,
  ExternalLink,
  BookOpen,
  ArrowRight,
  Sparkles,
  Layers,
  GraduationCap
} from 'lucide-react';
import { StudentHeader, StudentProfile } from '@/components/student';
import { fetchAPI, getCachedApiResponse } from '@/lib/api';
import { getStoredUser } from '@/lib/auth';

interface MaterialFile {
  id: string;
  title: string;
  format: 'PDF' | 'PPTX' | 'DOCX';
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
  const router = useRouter();

  const [searchQuery, setSearchQuery] = useState('');

  const [student, setStudent] = useState<StudentProfile>({
    id: 'usr_student',
    firstName: 'Kavindi',
    lastName: 'Perera',
    fullName: 'Kavindi Perera',
    email: 'kavindi.perera@student.lpf.lk',
    initials: 'KP',
    studentCode: 'LPF-ST-0284',
  });

  const [subject, setSubject] = useState<SubjectDetail>({
    id: subjectId,
    name: 'Mathematics',
    code: '0580',
    description: 'Cambridge IGCSE Mathematics',
    assignedTeacher: 'Eng. D. Ranasinghe',
  });

  const [topics, setTopics] = useState<TopicItem[]>([]);
  const [expandedTopicIds, setExpandedTopicIds] = useState<Record<string, boolean>>({
    top_01_functions: true, // Topic 1 expanded by default as in Image 1
  });
  const [isLoading, setIsLoading] = useState(true);

  // Load subject materials from API
  useEffect(() => {
    let isMounted = true;

    if (typeof window !== 'undefined') {
      const stored = getStoredUser();
      if (stored) {
        setStudent({
          id: stored.id,
          firstName: stored.firstName || 'Kavindi',
          lastName: stored.lastName || 'Perera',
          fullName: `${stored.firstName || 'Kavindi'} ${stored.lastName || 'Perera'}`.trim(),
          email: stored.email || 'student@lpf.lk',
          initials: `${(stored.firstName || 'K')[0]}${(stored.lastName || 'P')[0]}`.toUpperCase(),
          studentCode: (stored as any).classCode ? (stored as any).classCode : `LPF-ST-${stored.id.substring(Math.max(0, stored.id.length - 4)).toUpperCase()}`,
        });
      }
    }

    async function loadMaterials() {
      try {
        const res = await fetchAPI<any>(`/student/subjects/${subjectId}/materials`);
        if (isMounted && res.success && res.data) {
          if (res.data.subject) setSubject(res.data.subject);
          if (Array.isArray(res.data.topics)) {
            setTopics(res.data.topics);
            // Default first topic expanded
            if (res.data.topics.length > 0) {
              setExpandedTopicIds((prev) => ({
                ...prev,
                [res.data.topics[0].id]: true,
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
  }, [subjectId]);

  // Toggle individual topic accordion
  const toggleTopic = (id: string) => {
    setExpandedTopicIds((prev) => ({
      ...prev,
      [id]: !prev[id],
    }));
  };

  // Expand / Collapse all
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
        rightBadge={
          <div className="hidden sm:flex items-center gap-1.5 px-3 py-1.5 bg-[#F4F0FF] border border-[#DDD6FE] rounded-xl text-xs font-bold text-[#7655C9]">
            <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse"></span>
            <span>2026 - Term 1</span>
          </div>
        }
      />

      <main className="p-4 sm:p-6 lg:p-8 max-w-7xl mx-auto w-full space-y-6">
          {/* Breadcrumb Title Matching Image 1 */}
          <div className="space-y-1">
            <div className="flex items-center gap-2 text-xs font-semibold text-gray-500">
              <Link href="/student/home" className="hover:text-[#7655C9]">Home</Link>
              <span>/</span>
              <Link href="/student/subjects" className="hover:text-[#7655C9]">My Subjects</Link>
            </div>
            <h1 className="text-2xl sm:text-3xl font-extrabold text-[#1F2937] tracking-tight">
              My Enrolled Subjects | {subject.name.replace('Cambridge IGCSE ', '')}
            </h1>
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
                {topics.map((topic, index) => {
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
                                      className={`px-2 py-1.5 rounded-lg text-[10px] font-black shrink-0 tracking-wider ${
                                        file.format === 'PDF'
                                          ? 'bg-rose-50 text-rose-600 border border-rose-200'
                                          : 'bg-amber-50 text-amber-700 border border-amber-200'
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
                                      onClick={() => alert(`Opening ${file.title}...`)}
                                      className="px-3.5 py-1.5 rounded-lg border border-gray-200 text-[#4B5563] text-xs font-bold hover:bg-gray-50 transition-all"
                                    >
                                      Open
                                    </button>
                                    <button
                                      type="button"
                                      onClick={() => alert(`Downloading ${file.title}...`)}
                                      className="px-3.5 py-1.5 rounded-lg border border-gray-200 text-[#4B5563] text-xs font-bold hover:bg-gray-50 transition-all"
                                    >
                                      Save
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
                              <span>Attempt MCQ</span>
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
    </>
  );
}
