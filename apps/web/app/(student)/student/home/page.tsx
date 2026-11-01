'use client';

import React, { useState, useEffect } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  Clock,
  Sparkles,
  ChevronRight,
  BookOpen,
  CheckCircle2,
  AlertCircle,
  FileText,
} from 'lucide-react';
import { StudentHeader, StudentProfile } from '@/components/student';
import { fetchAPI, getCachedApiResponse } from '@/lib/api';
import { getStoredUser } from '@/lib/auth';

interface EnrolledSubject {
  id: string;
  name: string;
  code?: string;
  teacherName?: string;
  topicsCount?: number;
  coverImageUrl?: string | null;
}

function getSubjectCover(subj: EnrolledSubject): string | null {
  if (subj.coverImageUrl) return subj.coverImageUrl;
  const lower = (subj.name || '').toLowerCase();
  if (lower.includes('math')) return 'https://images.unsplash.com/photo-1635070041078-e363dbe005cb?w=600&auto=format&fit=crop&q=80';
  if (lower.includes('bio')) return 'https://images.unsplash.com/photo-1530497610245-94d3c16cda28?w=600&auto=format&fit=crop&q=80';
  if (lower.includes('business')) return 'https://images.unsplash.com/photo-1460925895917-afdab827c52f?w=600&auto=format&fit=crop&q=80';
  if (lower.includes('chem')) return 'https://images.unsplash.com/photo-1603126857599-f6e157fa2fe6?w=600&auto=format&fit=crop&q=80';
  if (lower.includes('comput') || lower.includes('cs')) return 'https://images.unsplash.com/photo-1555066931-4365d14bab8c?w=600&auto=format&fit=crop&q=80';
  if (lower.includes('econ')) return 'https://images.unsplash.com/photo-1611974789855-9c2a0a7236a3?w=600&auto=format&fit=crop&q=80';
  if (lower.includes('phys')) return 'https://images.unsplash.com/photo-1636466497217-26a8cbeaf0aa?w=600&auto=format&fit=crop&q=80';
  if (lower.includes('eng')) return 'https://images.unsplash.com/photo-1456513080510-7bf3a84b82f8?w=600&auto=format&fit=crop&q=80';
  if (lower.includes('sci')) return 'https://images.unsplash.com/photo-1532094349884-543bc11b234d?w=600&auto=format&fit=crop&q=80';
  if (lower.includes('hist')) return 'https://images.unsplash.com/photo-1461360370896-922624d12aa1?w=600&auto=format&fit=crop&q=80';
  if (lower.includes('sin')) return 'https://images.unsplash.com/photo-1544716278-ca5e3f4abd8c?w=600&auto=format&fit=crop&q=80';
  if (lower.includes('tam')) return 'https://images.unsplash.com/photo-1512820790803-83ca734da794?w=600&auto=format&fit=crop&q=80';
  return null;
}

interface UpcomingAssignment {
  id: string;
  title: string;
  assignmentType: 'MCQ' | 'ESSAY';
  subjectName: string;
  topicName: string;
  deadlineFormatted: string;
  status: string;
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
  const [searchQuery, setSearchQuery] = useState('');
  const [isLoading, setIsLoading] = useState(true);

  const [student, setStudent] = useState<StudentProfile>({
    id: 'usr_student',
    firstName: 'Student',
    lastName: '',
    fullName: 'Student',
    email: 'student@lpf.lk',
    initials: 'ST',
    studentCode: 'LPF-ST',
  });

  const [subjects, setSubjects] = useState<EnrolledSubject[]>([]);
  const [assignments, setAssignments] = useState<UpcomingAssignment[]>([]);
  const [topicPerformance, setTopicPerformance] = useState<TopicPerformance[]>([]);

  useEffect(() => {
    let isMounted = true;

    if (typeof window !== 'undefined') {
      const stored = getStoredUser();
      if (stored) {
        setStudent({
          id: stored.id,
          firstName: stored.firstName || 'Student',
          lastName: stored.lastName || '',
          fullName: `${stored.firstName || 'Student'} ${stored.lastName || ''}`.trim(),
          email: stored.email || 'student@lpf.lk',
          initials: `${(stored.firstName || 'S')[0]}${(stored.lastName || 'T')[0] || ''}`.toUpperCase(),
          studentCode: (stored as any).classCode || `LPF-ST-${stored.id.substring(Math.max(0, stored.id.length - 4)).toUpperCase()}`,
        });
      }
    }

    const cached = getCachedApiResponse<any>('/student/dashboard-overview', { allowLocalStorage: true });
    if (cached?.data) {
      const d = cached.data;
      if (Array.isArray(d.enrolledSubjects)) setSubjects(d.enrolledSubjects);
      if (Array.isArray(d.upcomingAssignments)) setAssignments(d.upcomingAssignments);
      if (Array.isArray(d.topicPerformance)) setTopicPerformance(d.topicPerformance);
      setIsLoading(false);
    }

    async function fetchOverview() {
      try {
        const res = await fetchAPI<any>('/student/dashboard-overview');
        if (isMounted && res.success && res.data) {
          const d = res.data;
          setSubjects(Array.isArray(d.enrolledSubjects) ? d.enrolledSubjects : []);
          setAssignments(Array.isArray(d.upcomingAssignments) ? d.upcomingAssignments : []);
          setTopicPerformance(Array.isArray(d.topicPerformance) ? d.topicPerformance : []);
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
    <>
      <StudentHeader
        student={student}
        breadcrumbCurrent="Dashboard"
        breadcrumbParent={{ label: 'Home', href: '/student/home' }}
        searchPlaceholder="Search subjects, materials..."
        searchValue={searchQuery}
        onSearchChange={setSearchQuery}
        rightBadge={
          <div className="hidden sm:flex items-center gap-1.5 px-3 py-1.5 bg-[#F4F0FF] border border-[#DDD6FE] rounded-xl text-xs font-bold text-[#7655C9]">
            <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse"></span>
            <span>2026 Academic Session</span>
          </div>
        }
      />

      <main className="p-4 sm:p-6 lg:p-8 max-w-7xl mx-auto w-full space-y-6">
        {/* Main Clean Subjects Card Container - 1:1 Figma Design */}
        <div className="bg-white border border-[#EAE7F0] rounded-3xl p-6 sm:p-8 shadow-2xs">
          {isLoading ? (
            <div className="py-16 text-center">
              <div className="w-8 h-8 border-2 border-[#7655C9] border-t-transparent rounded-full animate-spin mx-auto" />
              <p className="text-xs font-semibold text-gray-500 mt-3">Loading enrolled subjects...</p>
            </div>
          ) : subjects.length === 0 ? (
            <div className="py-16 text-center space-y-2">
              <BookOpen size={36} className="mx-auto text-gray-300" />
              <h3 className="text-sm font-bold text-gray-800">No Enrolled Subjects</h3>
              <p className="text-xs text-gray-500 max-w-md mx-auto">
                Your school administrator has not assigned you to any academic subjects yet. Once enrolled, your curriculum strands will appear here.
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
              {subjects.map((subj) => {
                const coverUrl = getSubjectCover(subj);

                return (
                  <Link
                    key={subj.id}
                    href={`/student/subjects/${subj.id}`}
                    className="group flex flex-col rounded-2xl sm:rounded-3xl overflow-hidden border border-[#EAE7F0] hover:border-[#DDD6FE] transition-all hover:shadow-md"
                  >
                    {/* Top: Teacher-Uploaded Cover Image / Subject Illustration with subtle #7655C9 brand tint */}
                    <div className="relative h-36 sm:h-44 bg-[#7655C9] overflow-hidden flex items-center justify-center">
                      {coverUrl ? (
                        <>
                          <img
                            src={coverUrl}
                            alt={subj.name}
                            className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-105"
                            loading="lazy"
                          />
                          {/* Soft Brand Overlay ensuring cohesive visual unity */}
                          <div className="absolute inset-0 bg-gradient-to-t from-black/45 via-[#7655C9]/15 to-transparent pointer-events-none" />
                        </>
                      ) : (
                        <div className="w-full h-full bg-[#7655C9] transition-transform duration-300 group-hover:scale-[1.02]" />
                      )}
                    </div>

                    {/* Bottom: Clean White Pill / Card Label */}
                    <div className="bg-white py-3.5 sm:py-4 px-4 text-center">
                      <h3 className="text-base sm:text-lg font-bold text-[#1F2937] group-hover:text-[#7655C9] transition-colors">
                        {subj.name.replace('Cambridge IGCSE ', '')}
                      </h3>
                      {subj.teacherName && (
                        <p className="text-[11px] text-gray-400 font-medium truncate mt-0.5">
                          Teacher: {subj.teacherName}
                        </p>
                      )}
                    </div>
                  </Link>
                );
              })}
            </div>
          )}
        </div>

        {/* Bottom Section: Upcoming Assignments (Left) & My Topic Performance (Right) */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          {/* Left: Upcoming Assignments (7 Cols) */}
          <div className="lg:col-span-7 bg-white border border-[#EAE7F0] rounded-2xl p-5 sm:p-6 shadow-2xs space-y-4">
            <div className="flex items-center justify-between">
              <div>
                <h2 className="text-base font-bold text-[#1F2937]">Upcoming Assignments</h2>
                <p className="text-xs text-[#6B7280]">
                  Complete online MCQ assessments or upload Essay/File coursework before the deadline
                </p>
              </div>
              <Link
                href="/student/assignments"
                className="text-xs font-bold text-[#7655C9] hover:underline shrink-0"
              >
                View All Assignments
              </Link>
            </div>

            {assignments.length === 0 ? (
              <div className="py-10 text-center space-y-2 border border-dashed border-gray-100 rounded-xl">
                <FileText size={24} className="mx-auto text-gray-300" />
                <p className="text-xs font-bold text-gray-700">No Upcoming Assignments</p>
                <p className="text-[11px] text-gray-400">
                  You are all caught up! New homework and assessments from your teachers will appear here.
                </p>
              </div>
            ) : (
              <div className="space-y-3.5 pt-1">
                {assignments.map((asg) => (
                  <div
                    key={asg.id}
                    className="p-4 rounded-xl border border-gray-100 bg-[#FBFBFE] hover:bg-white hover:border-[#DDD6FE] transition-all border-l-4 border-l-[#7655C9] flex flex-col sm:flex-row sm:items-center justify-between gap-4"
                  >
                    <div className="space-y-1.5 min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <h4 className="text-sm font-bold text-[#1F2937] truncate">{asg.title}</h4>
                        <span className="px-2 py-0.5 rounded-md text-[10px] font-bold bg-[#F4F0FF] text-[#7655C9]">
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
                          className="inline-flex items-center justify-center px-4 py-2 rounded-xl bg-[#7655C9] text-white text-xs font-bold hover:bg-[#6442B5] transition-all shadow-xs active:scale-95"
                        >
                          Attempt MCQ
                        </Link>
                      ) : (
                        <Link
                          href="/student/assignments"
                          className="inline-flex items-center justify-center px-4 py-2 rounded-xl bg-white border border-[#7655C9] text-[#7655C9] text-xs font-bold hover:bg-[#F4F0FF] transition-all active:scale-95"
                        >
                          Upload Work
                        </Link>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Right: My Topic Performance (5 Cols) */}
          <div className="lg:col-span-5 bg-white border border-[#EAE7F0] rounded-2xl p-5 sm:p-6 shadow-2xs space-y-4">
            <div className="flex items-center justify-between">
              <div>
                <h2 className="text-base font-bold text-[#1F2937]">My Topic Performance</h2>
              </div>
              <Link
                href="/student/performance"
                className="text-xs font-bold text-[#7655C9] hover:underline shrink-0"
              >
                View Detailed Performance
              </Link>
            </div>

            {topicPerformance.length === 0 ? (
              <div className="py-10 text-center space-y-2 border border-dashed border-gray-100 rounded-xl">
                <CheckCircle2 size={24} className="mx-auto text-gray-300" />
                <p className="text-xs font-bold text-gray-700">No Assessment Evidence Yet</p>
                <p className="text-[11px] text-gray-400">
                  Complete online MCQ tests or submit essay coursework to generate your diagnostic topic mastery stats.
                </p>
              </div>
            ) : (
              <div className="space-y-4 pt-2">
                {topicPerformance.map((perf) => (
                  <div key={perf.topicId} className="space-y-2">
                    <div className="flex items-center justify-between">
                      <div className="min-w-0">
                        <span className="text-xs font-bold text-[#1F2937]">{perf.topicName}</span>
                        <span className="text-[11px] text-gray-400 font-normal ml-1.5">| {perf.subjectName}</span>
                      </div>
                      <div className="flex items-center gap-2.5 shrink-0">
                        <span className="text-xs font-bold text-gray-700">{perf.percentage}%</span>
                        <span
                          className={`px-2.5 py-0.5 rounded-full text-[10px] font-bold ${
                            perf.tierColor === 'red'
                              ? 'bg-rose-50 text-rose-600 border border-rose-200'
                              : perf.tierColor === 'amber'
                              ? 'bg-amber-50 text-amber-700 border border-amber-200'
                              : 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                          }`}
                        >
                          {perf.diagnosticTier}
                        </span>
                      </div>
                    </div>

                    {/* Clean Thin Progress Bar */}
                    <div className="w-full bg-gray-100 h-1.5 rounded-full overflow-hidden">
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
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </main>
    </>
  );
}
