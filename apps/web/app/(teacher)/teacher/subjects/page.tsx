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
  GraduationCap,
} from 'lucide-react';
import { TeacherHeader, TeacherProfile, TopicItem } from '@/components/teacher';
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

  const [subjects, setSubjects] = useState<{ id: string; name: string; code: string }[]>([]);
  const [academicGroups, setAcademicGroups] = useState<{ id: string; name: string }[]>([]);
  const [selectedSubjectCode, setSelectedSubjectCode] = useState(initialSubjectCode);
  const [selectedGroup, setSelectedGroup] = useState('');
  const [searchQuery, setSearchQuery] = useState('');
  const [expandedTopicIds, setExpandedTopicIds] = useState<string[]>([]);
  const [topics, setTopics] = useState<TopicItem[]>([]);
  const [loading, setLoading] = useState(true);

  // Load teacher info and live syllabus materials from backend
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

    async function loadSubjectsData() {
      setLoading(true);
      try {
        const url = selectedSubjectCode
          ? `/teacher/subjects?subjectCode=${encodeURIComponent(selectedSubjectCode)}&classGroup=${encodeURIComponent(selectedGroup)}`
          : '/teacher/subjects';
        const res = await fetchAPI<any>(url);
        if (res.success && res.data) {
          const fetchedSubjects = res.data.subjects || [];
          const fetchedGroups = res.data.academicGroups || [];
          setSubjects(fetchedSubjects);
          setAcademicGroups(fetchedGroups);
          setTopics(res.data.topics || []);

          if (!selectedSubjectCode && fetchedSubjects.length > 0) {
            setSelectedSubjectCode(fetchedSubjects[0].code);
          }
          if (!selectedGroup && fetchedGroups.length > 0) {
            setSelectedGroup(fetchedGroups[0].name);
          }
        }
      } catch (err) {
        console.warn('Failed to load subjects curriculum:', err);
      } finally {
        setLoading(false);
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
            <Link
              href={`/teacher/materials/upload?subjectId=${activeSubjectObj?.id || ''}`}
              className="inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl bg-[var(--brand-primary,#7655C9)] hover:bg-[#6342B5] text-white text-xs sm:text-sm font-semibold shadow-sm transition-all hover:shadow-md shrink-0 active:scale-[0.98]"
            >
              <Plus size={16} className="stroke-[2.5]" />
              <span>+ Upload Material</span>
            </Link>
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

        {/* Filter Toolbar Matching Screenshot */}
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
