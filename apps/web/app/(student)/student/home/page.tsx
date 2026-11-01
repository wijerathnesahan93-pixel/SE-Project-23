'use client';

import React, { useState, useEffect } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  BookOpen,
  FileText,
  Clock,
  Sparkles,
  ArrowRight,
  TrendingUp,
  AlertCircle,
  CheckCircle2,
  Calendar,
  Award,
  ChevronRight,
  ShieldCheck,
  Compass,
  GraduationCap
} from 'lucide-react';
import { StudentHeader, StudentSidebar, StudentProfile } from '@/components/student';
import { fetchAPI, getCachedApiResponse } from '@/lib/api';
import { getStoredUser, clearAuthSession } from '@/lib/auth';

interface EnrolledSubject {
  id: string;
  name: string;
  code: string;
  teacherName: string;
  topicsCount: number;
  completedTopicsCount: number;
  progressPercentage: number;
  color: string;
}

interface UpcomingAssignment {
  id: string;
  title: string;
  assignmentType: 'MCQ' | 'ESSAY';
  subjectName: string;
  topicName: string;
  deadline: string;
  deadlineFormatted: string;
  status: string;
  maxMark: number;
  actionUrl: string;
}

interface TopicPerformance {
  topicId: string;
  topicName: string;
  subjectName: string;
  percentage: number;
  diagnosticTier: string;
  tierColor: 'red' | 'amber' | 'green';
}

export default function StudentHomePage() {
  const router = useRouter();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');

  // Student Profile state
  const [student, setStudent] = useState<StudentProfile>({
    id: 'usr_student',
    firstName: 'Kavindi',
    lastName: 'Perera',
    fullName: 'Kavindi Perera',
    email: 'kavindi.perera@student.lpf.lk',
    initials: 'KP',
    studentCode: 'LPF-ST-0284',
  });

  // Overview data states
  const [academicGroup, setAcademicGroup] = useState('Cambridge Upper Secondary / Year 10-A');
  const [academicLevel, setAcademicLevel] = useState('Cambridge IGCSE');
  const [attendanceRate, setAttendanceRate] = useState(94);
  const [attendanceStatus, setAttendanceStatus] = useState('CAIE Qualified (≥80%)');
  
  const [subjects, setSubjects] = useState<EnrolledSubject[]>([]);
  const [assignments, setAssignments] = useState<UpcomingAssignment[]>([]);
  const [topicPerformance, setTopicPerformance] = useState<TopicPerformance[]>([]);
  const [isLoading, setIsLoading] = useState(true);

  // Load Dashboard Overview from API
  useEffect(() => {
    let isMounted = true;

    // 1. Check local session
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

    // 2. Immediate SWR cache read
    const cached = getCachedApiResponse<any>('/student/dashboard-overview', { allowLocalStorage: true });
    if (cached?.data) {
      const d = cached.data;
      if (d.enrolledSubjects) setSubjects(d.enrolledSubjects);
      if (d.upcomingAssignments) setAssignments(d.upcomingAssignments);
      if (d.topicPerformance) setTopicPerformance(d.topicPerformance);
      if (d.attendanceSummary) {
        setAttendanceRate(d.attendanceSummary.turnoutRate);
        setAttendanceStatus(d.attendanceSummary.statusLabel);
      }
      if (d.studentProfile?.academicGroup) setAcademicGroup(d.studentProfile.academicGroup);
      if (d.studentProfile?.academicLevel) setAcademicLevel(d.studentProfile.academicLevel);
      setIsLoading(false);
    }

    // 3. Fresh fetch
    async function fetchOverview() {
      try {
        const res = await fetchAPI<any>('/student/dashboard-overview');
        if (isMounted && res.success && res.data) {
          const d = res.data;
          setSubjects(d.enrolledSubjects || []);
          setAssignments(d.upcomingAssignments || []);
          setTopicPerformance(d.topicPerformance || []);
          if (d.attendanceSummary) {
            setAttendanceRate(d.attendanceSummary.turnoutRate);
            setAttendanceStatus(d.attendanceSummary.statusLabel);
          }
          if (d.studentProfile) {
            setStudent({
              id: d.studentProfile.id,
              firstName: d.studentProfile.firstName,
              lastName: d.studentProfile.lastName,
              fullName: d.studentProfile.fullName,
              email: d.studentProfile.email,
              initials: d.studentProfile.initials,
              studentCode: d.studentProfile.studentCode,
            });
            if (d.studentProfile.academicGroup) setAcademicGroup(d.studentProfile.academicGroup);
            if (d.studentProfile.academicLevel) setAcademicLevel(d.studentProfile.academicLevel);
          }
        }
      } catch (err) {
        console.error('Failed to load student overview:', err);
      } finally {
        if (isMounted) setIsLoading(false);
      }
    }

    fetchOverview();

    return () => {
      isMounted = false;
    };
  }, []);

  return (
    <div className="flex h-screen bg-[#F8F9FC] overflow-hidden select-none">
      {/* 1. Student Navigation Sidebar */}
      <StudentSidebar
        student={student}
        mobileOpen={mobileMenuOpen}
        onCloseMobile={() => setMobileMenuOpen(false)}
        pendingAssignmentsCount={assignments.length}
      />

      {/* 2. Main Scrollable Container */}
      <div className="flex-1 flex flex-col min-w-0 overflow-y-auto">
        <StudentHeader
          student={student}
          breadcrumbCurrent="Dashboard"
          breadcrumbParent={{ label: 'Home', href: '/student/home' }}
          searchPlaceholder="Search subjects, materials, topics..."
          searchValue={searchQuery}
          onSearchChange={setSearchQuery}
          onToggleMobileMenu={() => setMobileMenuOpen(true)}
          rightBadge={
            <div className="hidden sm:flex items-center gap-1.5 px-3 py-1.5 bg-[#F0EBFA] border border-[#DDD6FE] rounded-xl text-xs font-bold text-[#6C5CE7]">
              <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse"></span>
              <span>2026 - Term 1 Active</span>
            </div>
          }
        />

        <main className="p-4 sm:p-6 lg:p-8 max-w-7xl mx-auto w-full space-y-6">
          {/* Welcome Greeting Banner */}
          <div className="bg-gradient-to-r from-[#6C5CE7] to-[#8072ED] rounded-2xl p-6 sm:p-7 text-white shadow-sm relative overflow-hidden">
            <div className="absolute right-0 top-0 bottom-0 w-1/3 bg-white/5 transform skew-x-12 pointer-events-none"></div>
            <div className="relative z-10 flex flex-col md:flex-row md:items-center justify-between gap-4">
              <div className="space-y-1.5">
                <div className="inline-flex items-center gap-2 px-2.5 py-1 rounded-lg bg-white/15 text-white text-[11px] font-semibold backdrop-blur-xs">
                  <GraduationCap size={13} />
                  <span>{academicGroup}</span>
                </div>
                <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight">
                  Good afternoon, {student.firstName}! 👋
                </h1>
                <p className="text-white/85 text-xs sm:text-sm font-medium">
                  Welcome to your Centralized Academic Portal. You have {assignments.length} assignments due this week.
                </p>
              </div>

              {/* Attendance Pill */}
              <div className="bg-white/10 backdrop-blur-md border border-white/20 rounded-xl p-3 sm:p-4 flex items-center gap-3.5 shrink-0">
                <div className="w-10 h-10 rounded-xl bg-white/20 flex items-center justify-center font-black text-sm">
                  {attendanceRate}%
                </div>
                <div>
                  <p className="text-[11px] text-white/70 font-semibold uppercase tracking-wider">Attendance Rate</p>
                  <p className="text-xs font-bold text-white flex items-center gap-1">
                    <span className="w-2 h-2 rounded-full bg-emerald-300"></span>
                    {attendanceStatus}
                  </p>
                </div>
              </div>
            </div>
          </div>

          {/* Top Section: Enrolled Subjects Grid (Matching Image 3) */}
          <div className="bg-white border border-[#EAE7F0] rounded-2xl p-5 sm:p-6 shadow-2xs space-y-4">
            <div className="flex items-center justify-between">
              <div>
                <h2 className="text-lg font-bold text-[#1F2937] tracking-tight">My Enrolled Subjects</h2>
                <p className="text-xs text-[#6B7280]">Key Stage 4 / Cambridge IGCSE Curriculum Strands</p>
              </div>
              <Link
                href="/student/subjects"
                className="text-xs font-bold text-[#6C5CE7] hover:underline inline-flex items-center gap-1"
              >
                <span>View All Subjects</span>
                <ChevronRight size={14} />
              </Link>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
              {subjects.slice(0, 3).map((subj) => (
                <Link
                  key={subj.id}
                  href={`/student/subjects/${subj.id}`}
                  className="group relative bg-[#F8F9FC] hover:bg-[#F3E8FF] border border-[#EAE7F0] hover:border-[#DDD6FE] rounded-2xl p-5 transition-all shadow-2xs hover:shadow-xs flex flex-col justify-between"
                >
                  {/* Top Header Card */}
                  <div>
                    <div className="h-28 bg-[#6C5CE7] rounded-xl flex items-center justify-center text-white mb-4 group-hover:scale-[1.02] transition-transform shadow-xs relative overflow-hidden">
                      <div className="absolute inset-0 bg-gradient-to-tr from-purple-700 to-indigo-500 opacity-90"></div>
                      <span className="relative z-10 text-xl font-black tracking-wide">
                        {subj.name.replace('Cambridge IGCSE ', '')}
                      </span>
                    </div>

                    <div className="flex items-center justify-between mb-1">
                      <span className="text-[11px] font-bold text-[#6C5CE7] bg-[#F0EBFA] px-2 py-0.5 rounded-md">
                        Code: {subj.code}
                      </span>
                      <span className="text-xs text-gray-400 font-medium">{subj.topicsCount} Topics</span>
                    </div>

                    <h3 className="text-sm font-bold text-[#1F2937] group-hover:text-[#6C5CE7] transition-colors line-clamp-1">
                      {subj.name}
                    </h3>
                    <p className="text-xs text-gray-500 mt-0.5 truncate">
                      Teacher: {subj.teacherName}
                    </p>
                  </div>

                  {/* Progress Indicator */}
                  <div className="mt-4 pt-3 border-t border-gray-200/60">
                    <div className="flex items-center justify-between text-[11px] font-semibold text-gray-500 mb-1">
                      <span>Curriculum Covered</span>
                      <span className="text-[#6C5CE7] font-bold">{subj.progressPercentage}%</span>
                    </div>
                    <div className="w-full bg-gray-200 h-1.5 rounded-full overflow-hidden">
                      <div
                        className="bg-[#6C5CE7] h-full rounded-full transition-all duration-500"
                        style={{ width: `${subj.progressPercentage}%` }}
                      ></div>
                    </div>
                  </div>
                </Link>
              ))}
            </div>
          </div>

          {/* Bottom Grid: Upcoming Assignments (Left) & Topic Performance (Right) */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            {/* Left: Upcoming Assignments (7 Cols) */}
            <div className="lg:col-span-7 bg-white border border-[#EAE7F0] rounded-2xl p-5 sm:p-6 shadow-2xs space-y-4">
              <div className="flex items-center justify-between">
                <div>
                  <h2 className="text-base font-bold text-[#1F2937]">Upcoming Assignments</h2>
                  <p className="text-xs text-[#6B7280]">Complete online MCQ assessments or upload Essay/File coursework before the deadline</p>
                </div>
                <Link
                  href="/student/assignments"
                  className="text-xs font-bold text-[#6C5CE7] hover:underline shrink-0"
                >
                  View All Assignments
                </Link>
              </div>

              <div className="space-y-3.5">
                {assignments.map((asg) => (
                  <div
                    key={asg.id}
                    className="p-4 rounded-xl border border-gray-100 bg-[#FBFBFE] hover:bg-white hover:border-[#DDD6FE] transition-all border-l-4 border-l-[#6C5CE7] flex flex-col sm:flex-row sm:items-center justify-between gap-4"
                  >
                    <div className="space-y-1.5 min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <h4 className="text-sm font-bold text-[#1F2937] truncate">{asg.title}</h4>
                        <span className="px-2 py-0.5 rounded-md text-[10px] font-bold bg-[#F0EBFA] text-[#6C5CE7]">
                          {asg.assignmentType === 'MCQ' ? 'MCQ Assignment' : 'Essay / File Submission'}
                        </span>
                        <span className="px-2 py-0.5 rounded-md text-[10px] font-bold bg-amber-50 text-amber-700 border border-amber-200">
                          {asg.status}
                        </span>
                      </div>

                      <p className="text-xs text-gray-500 truncate">
                        Subject: <span className="font-semibold text-gray-700">{asg.subjectName}</span> | Topic: {asg.topicName}
                      </p>

                      <div className="flex items-center gap-2 text-[11px] font-semibold text-amber-600">
                        <Clock size={12} className="shrink-0" />
                        <span>{asg.deadlineFormatted}</span>
                      </div>
                    </div>

                    <div className="shrink-0">
                      {asg.assignmentType === 'MCQ' ? (
                        <Link
                          href={asg.actionUrl}
                          className="inline-flex items-center justify-center px-4 py-2 rounded-xl bg-[#6C5CE7] text-white text-xs font-bold hover:bg-[#5b4cc4] transition-all shadow-xs active:scale-95"
                        >
                          Attempt MCQ
                        </Link>
                      ) : (
                        <Link
                          href="/student/assignments"
                          className="inline-flex items-center justify-center px-4 py-2 rounded-xl bg-white border border-[#6C5CE7] text-[#6C5CE7] text-xs font-bold hover:bg-[#F0EBFA] transition-all active:scale-95"
                        >
                          Upload Work
                        </Link>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            </div>

            {/* Right: My Topic Performance with AI Assistant Trigger (5 Cols) */}
            <div className="lg:col-span-5 bg-white border border-[#EAE7F0] rounded-2xl p-5 sm:p-6 shadow-2xs space-y-4">
              <div className="flex items-center justify-between">
                <div>
                  <h2 className="text-base font-bold text-[#1F2937]">My Topic Performance</h2>
                  <p className="text-xs text-[#6B7280]">Diagnostic topic mastery and revision alerts</p>
                </div>
                <Link
                  href="/student/performance"
                  className="text-xs font-bold text-[#6C5CE7] hover:underline shrink-0"
                >
                  View Detailed
                </Link>
              </div>

              <div className="space-y-4 pt-1">
                {topicPerformance.map((perf) => (
                  <div key={perf.topicId} className="space-y-1.5 p-3 rounded-xl bg-[#F8F9FC] border border-gray-100">
                    <div className="flex items-center justify-between">
                      <div className="min-w-0">
                        <span className="text-xs font-bold text-[#1F2937]">{perf.topicName}</span>
                        <span className="text-[11px] text-gray-400 font-normal ml-1.5">| {perf.subjectName}</span>
                      </div>
                      <div className="flex items-center gap-2 shrink-0">
                        <span className="text-xs font-black text-gray-700">{perf.percentage}%</span>
                        <span
                          className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                            perf.tierColor === 'red'
                              ? 'bg-rose-100 text-rose-700 border border-rose-200'
                              : perf.tierColor === 'amber'
                              ? 'bg-amber-100 text-amber-700 border border-amber-200'
                              : 'bg-emerald-100 text-emerald-700 border border-emerald-200'
                          }`}
                        >
                          {perf.diagnosticTier}
                        </span>
                      </div>
                    </div>

                    {/* Progress Bar */}
                    <div className="w-full bg-gray-200 h-2 rounded-full overflow-hidden">
                      <div
                        className={`h-full rounded-full transition-all duration-500 ${
                          perf.tierColor === 'red'
                            ? 'bg-rose-500'
                            : perf.tierColor === 'amber'
                            ? 'bg-amber-500'
                            : 'bg-emerald-500'
                        }`}
                        style={{ width: `${perf.percentage}%` }}
                      ></div>
                    </div>

                    {/* AI Assistant Callout for Weak Topics */}
                    {perf.tierColor === 'red' && (
                      <div className="pt-1.5 flex items-center justify-between">
                        <span className="text-[11px] text-rose-600 font-medium flex items-center gap-1">
                          <AlertCircle size={12} />
                          <span>Requires diagnostic revision</span>
                        </span>
                        <Link
                          href={`/student/ai-assistant?topic=${perf.topicId}&topicName=${encodeURIComponent(perf.topicName)}`}
                          className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-[#6C5CE7] text-white text-[10px] font-bold hover:bg-[#5b4cc4] transition-all shadow-2xs"
                        >
                          <Sparkles size={11} />
                          <span>Revise with AI</span>
                        </Link>
                      </div>
                    )}
                  </div>
                ))}
              </div>

              {/* Bottom Quick AI Assistant Card */}
              <div className="p-4 rounded-xl bg-gradient-to-r from-purple-50 to-indigo-50 border border-purple-100 flex items-center justify-between gap-3 mt-4">
                <div className="space-y-0.5">
                  <p className="text-xs font-bold text-[#6C5CE7] flex items-center gap-1.5">
                    <Sparkles size={14} />
                    <span>AI Learning Assistant</span>
                  </p>
                  <p className="text-[11px] text-gray-600">
                    Ask questions, solve past paper doubts, or practice weak topics.
                  </p>
                </div>
                <Link
                  href="/student/ai-assistant"
                  className="px-3 py-1.5 rounded-lg bg-[#6C5CE7] text-white text-xs font-bold hover:bg-[#5b4cc4] shrink-0"
                >
                  Open AI
                </Link>
              </div>
            </div>
          </div>
        </main>
      </div>
    </div>
  );
}
