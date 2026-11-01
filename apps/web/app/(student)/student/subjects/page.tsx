'use client';

import React, { useState, useEffect } from 'react';
import Link from 'next/link';
import {
  BookOpen,
  ChevronRight,
  GraduationCap,
  Sparkles,
  Layers,
  ArrowRight
} from 'lucide-react';
import { StudentHeader, StudentSidebar, StudentProfile } from '@/components/student';
import { fetchAPI } from '@/lib/api';
import { getStoredUser } from '@/lib/auth';

interface SubjectItem {
  id: string;
  name: string;
  code: string;
  description: string;
  teacherName: string;
  teacherEmail: string;
  topicsCount: number;
  color: string;
}

export default function StudentSubjectsIndexPage() {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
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

  const [subjects, setSubjects] = useState<SubjectItem[]>([]);
  const [isLoading, setIsLoading] = useState(true);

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

    async function loadSubjects() {
      try {
        const res = await fetchAPI<any>('/student/subjects');
        if (isMounted && res.success && Array.isArray(res.data?.subjects)) {
          setSubjects(res.data.subjects);
        }
      } catch (err) {
        console.error('Failed to load subjects:', err);
      } finally {
        if (isMounted) setIsLoading(false);
      }
    }

    loadSubjects();

    return () => {
      isMounted = false;
    };
  }, []);

  const filteredSubjects = subjects.filter(s =>
    s.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
    s.code.toLowerCase().includes(searchQuery.toLowerCase())
  );

  return (
    <div className="flex h-screen bg-[#F8F9FC] overflow-hidden select-none">
      {/* 1. Student Navigation Sidebar */}
      <StudentSidebar
        student={student}
        mobileOpen={mobileMenuOpen}
        onCloseMobile={() => setMobileMenuOpen(false)}
      />

      {/* 2. Main Scrollable Container */}
      <div className="flex-1 flex flex-col min-w-0 overflow-y-auto">
        <StudentHeader
          student={student}
          breadcrumbCurrent="My Subjects"
          breadcrumbParent={{ label: 'Home', href: '/student/home' }}
          searchPlaceholder="Search enrolled subjects by name or syllabus code..."
          searchValue={searchQuery}
          onSearchChange={setSearchQuery}
          onToggleMobileMenu={() => setMobileMenuOpen(true)}
          rightBadge={
            <div className="hidden sm:flex items-center gap-1.5 px-3 py-1.5 bg-[#F0EBFA] border border-[#DDD6FE] rounded-xl text-xs font-bold text-[#6C5CE7]">
              <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse"></span>
              <span>2026 Academic Session</span>
            </div>
          }
        />

        <main className="p-4 sm:p-6 lg:p-8 max-w-7xl mx-auto w-full space-y-6">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <h1 className="text-2xl sm:text-3xl font-extrabold text-[#1F2937] tracking-tight">
                My Enrolled Subjects
              </h1>
              <p className="text-xs sm:text-sm text-[#6B7280]">
                Access course syllabi, lecture slides, and diagnostic topics for your enrolled curriculum
              </p>
            </div>
          </div>

          {/* Subjects Grid */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
            {filteredSubjects.map((subj) => (
              <div
                key={subj.id}
                className="bg-white border border-[#EAE7F0] hover:border-[#DDD6FE] rounded-2xl p-5 sm:p-6 transition-all shadow-2xs hover:shadow-xs flex flex-col justify-between group"
              >
                <div>
                  <div className="h-28 bg-[#6C5CE7] rounded-xl flex items-center justify-center text-white mb-4 shadow-xs relative overflow-hidden group-hover:scale-[1.02] transition-transform">
                    <div className="absolute inset-0 bg-gradient-to-tr from-purple-700 to-indigo-500 opacity-90"></div>
                    <span className="relative z-10 text-xl font-black tracking-wide">
                      {subj.name.replace('Cambridge IGCSE ', '')}
                    </span>
                  </div>

                  <div className="flex items-center justify-between mb-2">
                    <span className="text-[11px] font-bold text-[#6C5CE7] bg-[#F0EBFA] px-2.5 py-0.5 rounded-md">
                      Code: {subj.code}
                    </span>
                    <span className="text-xs text-gray-400 font-medium">{subj.topicsCount} Topics</span>
                  </div>

                  <h3 className="text-base font-bold text-[#1F2937] group-hover:text-[#6C5CE7] transition-colors line-clamp-1">
                    {subj.name}
                  </h3>
                  <p className="text-xs text-gray-500 mt-1 line-clamp-2">
                    {subj.description}
                  </p>
                </div>

                <div className="mt-5 pt-4 border-t border-gray-100 flex items-center justify-between">
                  <div className="min-w-0">
                    <p className="text-[10px] text-gray-400 font-semibold uppercase">Assigned Teacher</p>
                    <p className="text-xs font-bold text-[#1F2937] truncate">{subj.teacherName}</p>
                  </div>

                  <Link
                    href={`/student/subjects/${subj.id}`}
                    className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl bg-[#6C5CE7] text-white text-xs font-bold hover:bg-[#5b4cc4] transition-all shadow-xs"
                  >
                    <span>View Topics</span>
                    <ChevronRight size={14} />
                  </Link>
                </div>
              </div>
            ))}
          </div>
        </main>
      </div>
    </div>
  );
}
