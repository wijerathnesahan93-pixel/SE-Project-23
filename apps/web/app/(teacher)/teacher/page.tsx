'use client';

import React, { useState, useEffect } from 'react';
import Link from 'next/link';
import {
  Users,
  ClipboardList,
  Clock,
  Search,
  Plus,
  BookOpen,
  ArrowRight,
  GraduationCap,
  RefreshCw,
  AlertCircle,
} from 'lucide-react';
import { TeacherHeader, TeacherSubject, TeacherProfile } from '@/components/teacher';
import { fetchAPI } from '@/lib/api';
import { getStoredUser } from '@/lib/auth';

interface RawTeacherSubject extends TeacherSubject {
  cover_image_url?: string | null;
}

interface TeacherDashboardResponse {
  kpis?: {
    totalStudents: number;
    activeAssignments: number;
    pendingGrading: number;
  };
  subjects?: RawTeacherSubject[];
  teacher?: {
    id: string;
    firstName: string;
    lastName: string;
    fullName: string;
    email: string;
  };
}

export default function TeacherDashboardPage() {
  const [teacher, setTeacher] = useState<TeacherProfile>({
    id: 'usr_teacher',
    firstName: 'Teacher',
    lastName: '',
    fullName: 'Teacher Account',
    email: 'teacher@lpf.lk',
    initials: 'TC',
    roleTitle: 'Teacher Account',
  });

  const [kpis, setKpis] = useState({
    totalStudents: 0,
    activeAssignments: 0,
    pendingGrading: 0,
  });

  const [subjects, setSubjects] = useState<TeacherSubject[]>([]);
  const [searchQuery, setSearchQuery] = useState('');
  const [subjectAreaFilter, setSubjectAreaFilter] = useState('ALL');
  const [academicGroupFilter, setAcademicGroupFilter] = useState('ALL');
  const [sortBy, setSortBy] = useState('newest');
  const [loading, setLoading] = useState(true);

  const loadDashboardData = async () => {
    setLoading(true);
    try {
      const res = await fetchAPI<TeacherDashboardResponse>('/teacher/dashboard');
      if (res.success && res.data) {
        if (res.data.kpis) setKpis(res.data.kpis);
        if (res.data.subjects) {
          setSubjects(
            res.data.subjects.map((s) => ({
              ...s,
              coverImageUrl: s.coverImageUrl || s.cover_image_url || null,
            }))
          );
        }
        if (res.data.teacher) {
          setTeacher({
            id: res.data.teacher.id,
            firstName: res.data.teacher.firstName,
            lastName: res.data.teacher.lastName,
            fullName: res.data.teacher.fullName,
            email: res.data.teacher.email,
            initials: `${res.data.teacher.firstName[0] || 'T'}${res.data.teacher.lastName[0] || 'P'}`.toUpperCase(),
            roleTitle: 'Teacher Account',
          });
        }
      }
    } catch (err) {
      console.warn('Failed to load dashboard data:', err);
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

    loadDashboardData();
  }, []);

  // Filter and sort subjects
  const filteredSubjects = subjects
    .filter((s) => {
      // Search filter
      if (searchQuery.trim() !== '') {
        const q = searchQuery.toLowerCase();
        const matchesName = s.name.toLowerCase().includes(q);
        const matchesCode = s.code.toLowerCase().includes(q);
        const matchesGroup = s.assignedGroups?.some((g) => g.name.toLowerCase().includes(q));
        if (!matchesName && !matchesCode && !matchesGroup) return false;
      }
      // Subject Area filter
      if (subjectAreaFilter !== 'ALL') {
        if (s.pathway.toLowerCase() !== subjectAreaFilter.toLowerCase()) return false;
      }
      // Academic Group filter
      if (academicGroupFilter !== 'ALL') {
        if (!s.assignedGroups?.some((g) => g.id === academicGroupFilter || g.name === academicGroupFilter)) {
          return false;
        }
      }
      return true;
    })
    .sort((a, b) => {
      if (sortBy === 'name') return a.name.localeCompare(b.name);
      if (sortBy === 'students') return b.totalStudents - a.totalStudents;
      return 0;
    });

  // Unique groups for filter dropdown
  const allGroups = Array.from(
    new Map((subjects || []).flatMap((s) => s.assignedGroups || []).map((g) => [g.id, g])).values()
  );

  return (
    <div className="flex flex-col min-h-screen">
      {/* Top Header */}
      <TeacherHeader
        teacher={teacher}
        breadcrumbCurrent="Dashboard"
        onSearchChange={setSearchQuery}
      />

      <main className="flex-1 p-4 sm:p-6 lg:p-8 max-w-7xl mx-auto w-full space-y-6">
        {/* Welcome Greeting & Primary Action Row */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-white p-6 rounded-2xl border border-[#EAE7F0] shadow-xs">
          <div>
            <div className="flex items-center gap-2">
              <h1 className="text-xl sm:text-2xl font-bold text-[#24212D] tracking-tight">
                Good morning, {teacher.firstName}
              </h1>
              <span className="inline-flex items-center px-2 py-0.5 rounded-full text-xs font-semibold bg-[#F0EBFA] text-[var(--brand-primary,#7655C9)]">
                Active Term
              </span>
            </div>
            <p className="text-xs sm:text-sm text-[#777386] mt-1">
              Here is your teaching overview for today.
            </p>
          </div>

          <div className="flex items-center gap-2.5">
            <button
              onClick={loadDashboardData}
              title="Refresh overview data"
              className="p-2.5 rounded-xl border border-[#EAE7F0] text-[#777386] hover:text-[#24212D] hover:bg-[#F7F6FA] transition-colors"
            >
              <RefreshCw size={16} className={loading ? 'animate-spin' : ''} />
            </button>

            {subjects.length > 0 && (
              <Link
                href="/teacher/assignments/create"
                className="inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl bg-[var(--brand-primary,#7655C9)] hover:bg-[#6342B5] text-white text-xs sm:text-sm font-semibold shadow-sm transition-all hover:shadow-md shrink-0 active:scale-[0.98]"
              >
                <Plus size={16} className="stroke-[2.5]" />
                <span>Create Assignment</span>
              </Link>
            )}
          </div>
        </div>

        {/* Top 3 KPI Summary Cards */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          {/* KPI 1: Total Students */}
          <div className="bg-white p-5 rounded-2xl border border-[#EAE7F0] shadow-xs flex items-center justify-between gap-4 hover:border-[#DDD4F4] transition-all">
            <div className="space-y-1">
              <span className="text-xs font-semibold uppercase tracking-wider text-[#777386]">
                Total Students
              </span>
              <div className="text-2xl sm:text-3xl font-extrabold text-[#24212D]">
                {kpis.totalStudents}
              </div>
              <span className="text-[11px] text-[#777386]">
                {subjects.length > 0 ? 'Across assigned cohorts' : 'No classes assigned'}
              </span>
            </div>
            <div className="w-12 h-12 rounded-xl bg-[#F0EBFA] text-[var(--brand-primary,#7655C9)] flex items-center justify-center shrink-0">
              <Users size={24} />
            </div>
          </div>

          {/* KPI 2: Active Assignments */}
          <div className="bg-white p-5 rounded-2xl border border-[#EAE7F0] shadow-xs flex items-center justify-between gap-4 hover:border-[#DDD4F4] transition-all">
            <div className="space-y-1">
              <span className="text-xs font-semibold uppercase tracking-wider text-[#777386]">
                Active Assignments
              </span>
              <div className="text-2xl sm:text-3xl font-extrabold text-[#24212D]">
                {kpis.activeAssignments}
              </div>
              <span className="text-[11px] text-[#777386]">In progress this term</span>
            </div>
            <div className="w-12 h-12 rounded-xl bg-[#EFF6FF] text-[#2563EB] flex items-center justify-center shrink-0">
              <ClipboardList size={24} />
            </div>
          </div>

          {/* KPI 3: Pending Grading */}
          <div className="bg-white p-5 rounded-2xl border border-[#EAE7F0] shadow-xs flex items-center justify-between gap-4 hover:border-[#DDD4F4] transition-all">
            <div className="space-y-1">
              <span className="text-xs font-semibold uppercase tracking-wider text-[#777386]">
                Pending Grading
              </span>
              <div className="text-2xl sm:text-3xl font-extrabold text-[#24212D]">
                {kpis.pendingGrading}
              </div>
              <span className="text-[11px] text-[#777386]">Submissions awaiting review</span>
            </div>
            <div className="w-12 h-12 rounded-xl bg-[#FEF3C7] text-[#D97706] flex items-center justify-center shrink-0">
              <Clock size={24} />
            </div>
          </div>
        </div>

        {/* Filter and Search Bar (Visible when teacher has assigned subjects) */}
        {subjects.length > 0 && (
          <div className="bg-white p-4 rounded-2xl border border-[#EAE7F0] shadow-xs flex flex-col md:flex-row items-stretch md:items-center justify-between gap-3">
            {/* Search Input */}
            <div className="relative flex-1">
              <Search
                size={16}
                className="absolute left-3.5 top-1/2 -translate-y-1/2 text-[#777386]"
              />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search by subject or group name..."
                className="w-full pl-10 pr-4 py-2.5 bg-[#F7F6FA] border border-[#EAE7F0] rounded-xl text-xs sm:text-sm text-[#24212D] placeholder-[#777386] focus:outline-none focus:border-[var(--brand-primary,#7655C9)] focus:bg-white transition-all"
              />
            </div>

            {/* Filter Controls Row */}
            <div className="flex flex-wrap sm:flex-nowrap items-center gap-2.5">
              <select
                value={subjectAreaFilter}
                onChange={(e) => setSubjectAreaFilter(e.target.value)}
                className="px-3 py-2 bg-[#F7F6FA] border border-[#EAE7F0] rounded-xl text-xs text-[#24212D] font-medium focus:outline-none focus:border-[var(--brand-primary,#7655C9)] transition-all cursor-pointer"
              >
                <option value="ALL">All Subject Areas</option>
                <option value="Cambridge Secondary">Cambridge Secondary</option>
                <option value="Advanced Level">Advanced Level</option>
              </select>

              <select
                value={academicGroupFilter}
                onChange={(e) => setAcademicGroupFilter(e.target.value)}
                className="px-3 py-2 bg-[#F7F6FA] border border-[#EAE7F0] rounded-xl text-xs text-[#24212D] font-medium focus:outline-none focus:border-[var(--brand-primary,#7655C9)] transition-all cursor-pointer"
              >
                <option value="ALL">All Academic Groups</option>
                {allGroups.map((g) => (
                  <option key={g.id} value={g.id}>
                    {g.name}
                  </option>
                ))}
              </select>

              <select
                value={sortBy}
                onChange={(e) => setSortBy(e.target.value)}
                className="px-3 py-2 bg-[#F7F6FA] border border-[#EAE7F0] rounded-xl text-xs text-[#24212D] font-medium focus:outline-none focus:border-[var(--brand-primary,#7655C9)] transition-all cursor-pointer"
              >
                <option value="newest">Sort: Newest</option>
                <option value="name">Sort: Name (A-Z)</option>
                <option value="students">Sort: Student Count</option>
              </select>
            </div>
          </div>
        )}

        {/* Subject Cards Grid */}
        {filteredSubjects.length > 0 ? (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
            {filteredSubjects.map((subject, idx) => {
              const iconBgColors = [
                'bg-[#F0EBFA] text-[var(--brand-primary,#7655C9)] border-[#DDD4F4]',
                'bg-[#EFF6FF] text-[#2563EB] border-[#BFDBFE]',
                'bg-[#ECFDF5] text-[#059669] border-[#A7F3D0]',
              ];
              const colorClass = iconBgColors[idx % iconBgColors.length];

              return (
                <div
                  key={subject.id}
                  className="bg-white rounded-2xl border border-[#EAE7F0] hover:border-[var(--brand-primary,#7655C9)]/50 p-6 flex flex-col justify-between shadow-xs hover:shadow-md transition-all group"
                >
                  <div>
                    {/* Top Header: Icon + Code Badge + Pathway Badge */}
                    <div className="flex items-start justify-between gap-3 mb-4">
                      <div
                        className={`w-12 h-12 rounded-xl flex items-center justify-center border ${colorClass} shrink-0 group-hover:scale-105 transition-transform overflow-hidden`}
                      >
                        {subject.coverImageUrl ? (
                          <img src={subject.coverImageUrl} alt={subject.name} className="w-full h-full object-cover" />
                        ) : (
                          <BookOpen size={22} className="stroke-[2]" />
                        )}
                      </div>

                      <div className="flex items-center gap-1.5 flex-wrap justify-end">
                        <span className="px-2.5 py-1 text-[11px] font-bold rounded-lg bg-[#F7F6FA] text-[#4D495A] border border-[#EAE7F0]">
                          {subject.code}
                        </span>
                        <span className="px-2.5 py-1 text-[11px] font-semibold rounded-lg bg-[#F0EBFA] text-[var(--brand-primary,#7655C9)]">
                          {subject.pathway}
                        </span>
                      </div>
                    </div>

                    {/* Title & Description */}
                    <h3 className="text-base font-bold text-[#24212D] group-hover:text-[var(--brand-primary,#7655C9)] transition-colors mb-2">
                      {subject.name}
                    </h3>
                    <p className="text-xs text-[#777386] leading-relaxed line-clamp-3 mb-5">
                      {subject.description}
                    </p>

                    {/* Assigned Groups Section */}
                    <div className="space-y-2 mb-6">
                      <span className="text-[11px] font-bold text-[#777386] uppercase tracking-wider block">
                        Assigned Groups ({subject.assignedGroups?.length || 0})
                      </span>

                      <div className="flex flex-col gap-1.5">
                        {subject.assignedGroups?.map((group) => (
                          <div
                            key={group.id}
                            className="flex items-center justify-between px-3 py-2 rounded-xl bg-[#F7F6FA] border border-[#EAE7F0] text-xs"
                          >
                            <span className="font-semibold text-[#24212D] truncate pr-2">
                              {group.name}
                            </span>
                            <span className="text-[11px] font-bold text-[var(--brand-primary,#7655C9)] bg-white px-2 py-0.5 rounded-lg border border-[#EAE7F0] shrink-0">
                              {group.studentCount} Students
                            </span>
                          </div>
                        ))}
                      </div>
                    </div>
                  </div>

                  {/* Footer Link: View Groups */}
                  <div className="pt-4 border-t border-[#EAE7F0] flex items-center justify-between">
                    <Link
                      href={`/teacher/subjects?subjectCode=${subject.code}`}
                      className="inline-flex items-center gap-1.5 text-xs font-bold text-[var(--brand-primary,#7655C9)] hover:text-[#5B3BAE] transition-colors group/link"
                    >
                      <span>View groups & topics</span>
                      <ArrowRight
                        size={14}
                        className="group-hover/link:translate-x-1 transition-transform"
                      />
                    </Link>

                    <Link
                      href={`/teacher/materials/upload?subjectId=${subject.id}`}
                      className="text-xs font-semibold text-[#777386] hover:text-[#24212D] transition-colors"
                    >
                      + Add Material
                    </Link>
                  </div>
                </div>
              );
            })}
          </div>
        ) : (
          /* Clean Empty State when Admin hasn't assigned subjects yet */
          <div className="bg-white rounded-2xl border border-dashed border-[#D1CADF] p-10 sm:p-14 text-center max-w-xl mx-auto shadow-xs">
            <div className="w-16 h-16 rounded-2xl bg-[#F0EBFA] text-[var(--brand-primary,#7655C9)] flex items-center justify-center mx-auto mb-4">
              <GraduationCap size={32} />
            </div>
            <span className="inline-flex items-center gap-1 px-3 py-1 rounded-full text-xs font-bold bg-[#FEF3C7] text-[#D97706] mb-3">
              <AlertCircle size={13} />
              <span>Awaiting Administrator Allocation</span>
            </span>
            <h3 className="text-base sm:text-lg font-bold text-[#24212D] tracking-tight">
              No Subjects or Classes Allocated Yet
            </h3>
            <p className="text-xs sm:text-sm text-[#777386] mt-2 mb-6 leading-relaxed">
              Your teacher account has not been assigned to any Cambridge subjects or class cohorts yet.
              Once your academic administrator allocates subjects and classes to you in the{' '}
              <strong>Admin Dashboard &gt; Classes &amp; Enrolments</strong>, your teaching timetable, student counts, and curriculum units will automatically appear here.
            </p>
            <div className="flex flex-wrap items-center justify-center gap-3">
              <Link
                href="/admin/classes"
                className="px-4 py-2.5 rounded-xl bg-[var(--brand-primary,#7655C9)] text-white text-xs font-bold hover:bg-[#6342B5] transition-all shadow-sm"
              >
                Open Admin Classes &amp; Allocate Subjects
              </Link>
              <button
                onClick={loadDashboardData}
                className="px-4 py-2.5 rounded-xl border border-[#EAE7F0] text-xs font-semibold text-[#24212D] hover:bg-[#F7F6FA] transition-all"
              >
                Refresh Status
              </button>
            </div>
          </div>
        )}
      </main>
    </div>
  );
}
