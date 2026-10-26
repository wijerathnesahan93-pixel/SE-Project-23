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
} from 'lucide-react';
import { TeacherHeader, TeacherProfile, TopicItem } from '@/components/teacher';
import { fetchAPI } from '@/lib/api';
import { getStoredUser } from '@/lib/auth';

function TeacherSubjectsContent() {
  const searchParams = useSearchParams();
  const initialSubjectCode = searchParams.get('subjectCode') || 'CM-01';

  const [teacher, setTeacher] = useState<TeacherProfile>({
    id: 'usr_teacher',
    firstName: 'Nuwan',
    lastName: 'Pradeep',
    fullName: 'Nuwan Pradeep',
    email: 'nuwan.pradeep@teacher.lpf.lk',
    initials: 'NP',
    roleTitle: 'Senior Mathematics & Physics Specialist',
  });

  const [subjects, setSubjects] = useState([
    { id: 'sbj_cm_01', name: 'Combined Mathematics', code: 'CM-01' },
    { id: 'sbj_hm_01', name: 'Higher Mathematics', code: 'DB-01' },
    { id: 'sbj_ict_01', name: 'Information & Communication Technology', code: 'ICT-01' },
  ]);

  const [academicGroups, setAcademicGroups] = useState([
    { id: 'grp_10_a', name: 'Year 10-A Cambridge IGCSE' },
    { id: 'grp_10_b', name: 'Year 10-B Cambridge IGCSE' },
    { id: 'grp_11_a', name: 'Year 11-A Cambridge IGCSE' },
  ]);

  const [selectedSubjectCode, setSelectedSubjectCode] = useState(initialSubjectCode);
  const [selectedGroup, setSelectedGroup] = useState('Year 10-A Cambridge IGCSE');
  const [searchQuery, setSearchQuery] = useState('');
  const [expandedTopicIds, setExpandedTopicIds] = useState<string[]>(['top_3']); // 'Calculus and Analysis' open by default

  const [topics, setTopics] = useState<TopicItem[]>([
    {
      id: 'top_1',
      name: 'Arithmetic',
      subtopicsCount: 4,
      filesCount: 8,
      subtopics: [
        {
          id: 'subtop_1_1',
          name: '1.1 Number Systems & Surds',
          materialsCount: 1,
          materials: [
            {
              id: 'mat_1_1',
              title: 'Irrational Numbers and Rationalization Revision Guide',
              description: 'Standard index laws, radical simplifying, and conjugates.',
              files: [
                {
                  id: 'f_1_1',
                  fileName: 'Surds_and_Indices_Comprehensive.pdf',
                  fileUrl: '#',
                  fileSizeBytes: 2450000,
                  fileSizeFormatted: '2.3 MB',
                  mimeType: 'application/pdf',
                },
              ],
            },
          ],
        },
      ],
    },
    {
      id: 'top_2',
      name: 'Algebra',
      subtopicsCount: 5,
      filesCount: 12,
      subtopics: [
        {
          id: 'subtop_2_1',
          name: '2.1 Quadratic Equations and Remainder Theorem',
          materialsCount: 1,
          materials: [
            {
              id: 'mat_2_1',
              title: 'Polynomial Division and Factor Theorem Worked Solutions',
              description: 'Synthetic division methods and roots classification.',
              files: [
                {
                  id: 'f_2_1',
                  fileName: 'Polynomials_Mastery_Worksheet.pdf',
                  fileUrl: '#',
                  fileSizeBytes: 3100000,
                  fileSizeFormatted: '3.0 MB',
                  mimeType: 'application/pdf',
                },
              ],
            },
          ],
        },
      ],
    },
    {
      id: 'top_3',
      name: 'Calculus and Analysis',
      subtopicsCount: 3,
      filesCount: 4,
      subtopics: [
        {
          id: 'subtop_3_1',
          name: '1.1 Introduction to Differential Calculus',
          materialsCount: 1,
          materials: [
            {
              id: 'mat_3_1',
              title: 'Lecture Notes - Limits, Tangents & First Principles',
              description: 'Introduction to limit notation, instantaneous rates of change, and chord gradients.',
              files: [
                {
                  id: 'f_3_1',
                  fileName: 'Pure_Math_Calculus_Unit_1_1.pdf',
                  fileUrl: '#',
                  fileSizeBytes: 2450000,
                  fileSizeFormatted: '2.4 MB',
                  mimeType: 'application/pdf',
                },
              ],
            },
          ],
        },
        {
          id: 'subtop_3_2',
          name: '1.2 Integration and Definite Integrals',
          materialsCount: 1,
          materials: [
            {
              id: 'mat_3_2',
              title: 'Definite Integrals - Standard Form & Trigonometric Substitution',
              description: 'Comprehensive theory notes, standard substitution rules, and worked Cambridge past paper questions.',
              files: [
                {
                  id: 'f_3_2_a',
                  fileName: 'Pure_Math_Calculus_Unit_1_2.pdf',
                  fileUrl: '#',
                  fileSizeBytes: 3879731,
                  fileSizeFormatted: '3.8 MB',
                  mimeType: 'application/pdf',
                },
                {
                  id: 'f_3_2_b',
                  fileName: 'Calculus_Worked_Examples_PastPapers.docx',
                  fileUrl: '#',
                  fileSizeBytes: 1845248,
                  fileSizeFormatted: '1.8 MB',
                  mimeType: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
                },
              ],
            },
          ],
        },
        {
          id: 'subtop_3_3',
          name: '1.3 Applications of Derivatives in Physics',
          materialsCount: 1,
          materials: [
            {
              id: 'mat_3_3',
              title: 'Kinematics & Rate of Change Problem Sets',
              description: 'Velocity, acceleration, stationary points, and optimization in real world scenarios.',
              files: [
                {
                  id: 'f_3_3',
                  fileName: 'Kinematics_Optimization_Worksheet.pdf',
                  fileUrl: '#',
                  fileSizeBytes: 1540000,
                  fileSizeFormatted: '1.5 MB',
                  mimeType: 'application/pdf',
                },
              ],
            },
          ],
        },
      ],
    },
    {
      id: 'top_4',
      name: 'Combinatorics and Logic',
      subtopicsCount: 3,
      filesCount: 5,
      subtopics: [],
    },
    {
      id: 'top_5',
      name: 'Statistics & Probability',
      subtopicsCount: 6,
      filesCount: 14,
      subtopics: [],
    },
    {
      id: 'top_6',
      name: 'Graph Theory & Numerical Analysis',
      subtopicsCount: 2,
      filesCount: 4,
      subtopics: [],
    },
  ]);

  // Load teacher info and live syllabus materials from backend
  useEffect(() => {
    if (typeof window !== 'undefined') {
      const u = getStoredUser();
      if (u) {
        const firstName = u.firstName || 'Nuwan';
        const lastName = u.lastName || 'Pradeep';
        setTeacher({
          id: u.id || 'usr_teacher',
          firstName,
          lastName,
          fullName: `${firstName} ${lastName}`.trim(),
          email: u.email || 'teacher@lpf.lk',
          initials: `${firstName[0] || 'T'}${lastName[0] || 'P'}`.toUpperCase(),
          roleTitle: 'Senior Specialist',
        });
      }
    }

    async function loadSubjectsData() {
      try {
        const res = await fetchAPI<any>(
          `/teacher/subjects?subjectCode=${encodeURIComponent(selectedSubjectCode)}&classGroup=${encodeURIComponent(selectedGroup)}`
        );
        if (res.success && res.data) {
          if (res.data.subjects) setSubjects(res.data.subjects);
          if (res.data.academicGroups) setAcademicGroups(res.data.academicGroups);
          if (res.data.topics && res.data.topics.length > 0) {
            setTopics(res.data.topics);
            const calc = res.data.topics.find((t: any) => t.name.toLowerCase().includes('calculus'));
            if (calc) {
              setExpandedTopicIds((prev) => Array.from(new Set([...prev, calc.id])));
            }
          }
        }
      } catch (err) {
        console.warn('Using seeded syllabus data:', err);
      }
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

  return (
    <div className="flex flex-col min-h-screen">
      {/* Top Header */}
      <TeacherHeader
        teacher={teacher}
        breadcrumbCurrent="My Subjects & Academic Groups"
        academicPeriodText="Term 1 - 2026"
      />

      <main className="flex-1 p-4 sm:p-6 lg:p-8 max-w-7xl mx-auto w-full space-y-6">
        {/* Title & Description Banner */}
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div>
            <div className="flex items-center gap-2 text-xs font-semibold text-[var(--brand-primary,#7655C9)] mb-1">
              <span>Teacher Portal</span>
              <span>/</span>
              <span className="text-[#24212D]">My Subjects & Academic Groups</span>
            </div>
            <h1 className="text-xl sm:text-2xl font-bold text-[#24212D] tracking-tight">
              My Subjects & Academic Groups
            </h1>
            <p className="text-xs sm:text-sm text-[#777386] mt-1">
              Manage curriculum topics, syllabi units, and attached learning materials.
            </p>
          </div>

          <Link
            href={`/teacher/materials/upload?subjectId=${activeSubjectObj?.id || 'sbj_cm_01'}`}
            className="inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl bg-[var(--brand-primary,#7655C9)] hover:bg-[#6342B5] text-white text-xs sm:text-sm font-semibold shadow-sm transition-all hover:shadow-md shrink-0 active:scale-[0.98]"
          >
            <Plus size={16} className="stroke-[2.5]" />
            <span>+ Upload Material</span>
          </Link>
        </div>

        {/* Filter Toolbar Matching Screenshot */}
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
                onChange={(e) => setSelectedSubjectCode(e.target.value)}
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
          </div>
        </div>

        {/* Topics Accordion Section */}
        <div className="space-y-3">
          {filteredTopics.map((topic) => {
            const isExpanded = expandedTopicIds.includes(topic.id);

            return (
              <div
                key={topic.id}
                className="bg-white rounded-2xl border border-[#EAE7F0] overflow-hidden shadow-xs transition-all hover:border-[#DDD4F4]"
              >
                {/* Accordion Header */}
                <button
                  type="button"
                  onClick={() => toggleTopic(topic.id)}
                  className="w-full px-5 py-4 flex items-center justify-between gap-3 text-left hover:bg-[#FAF9FD] transition-colors"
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

                  <div className="flex items-center gap-3 shrink-0">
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
                </button>

                {/* Expanded Accordion Body */}
                {isExpanded && (
                  <div className="px-5 pb-5 pt-2 border-t border-[#EAE7F0]/60 bg-[#FAFAFC] space-y-4 animate-in fade-in-50 duration-150">
                    {/* Subtopics List */}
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

                            <Link
                              href={`/teacher/materials/upload?subjectId=${activeSubjectObj?.id}&topicName=${encodeURIComponent(
                                topic.name
                              )}&subtopicName=${encodeURIComponent(subtopic.name)}`}
                              className="text-[11px] font-bold text-[var(--brand-primary,#7655C9)] hover:underline shrink-0"
                            >
                              + Add File
                            </Link>
                          </div>

                          {/* Attached Learning Materials */}
                          {subtopic.materials && subtopic.materials.length > 0 ? (
                            subtopic.materials.map((material) => (
                              <div
                                key={material.id}
                                className="bg-[#F8F9FD] rounded-xl border border-[#EAE7F0] p-3.5 space-y-2.5"
                              >
                                <div className="space-y-1">
                                  <h5 className="text-xs font-bold text-[#24212D]">
                                    {material.title}
                                  </h5>
                                  {material.description && (
                                    <p className="text-[11px] text-[#777386] leading-relaxed">
                                      {material.description}
                                    </p>
                                  )}
                                </div>

                                {/* Attached Files List */}
                                <div className="flex flex-col sm:flex-row flex-wrap gap-2 pt-1">
                                  {material.files && material.files.map((file) => {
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

                                        <a
                                          href={file.fileUrl}
                                          download={file.fileName}
                                          className="p-1 text-[#777386] hover:text-[var(--brand-primary,#7655C9)] rounded-md hover:bg-[#F0EBFA] transition-colors shrink-0"
                                          title="Download file"
                                        >
                                          <Download size={14} />
                                        </a>
                                      </div>
                                    );
                                  })}
                                </div>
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

                    {/* Quick Add Button inside Topic */}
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
