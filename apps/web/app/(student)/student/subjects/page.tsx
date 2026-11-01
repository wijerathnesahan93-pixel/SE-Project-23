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
import { StudentHeader, StudentProfile } from '@/components/student';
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
  coverImageUrl?: string | null;
}

function getSubjectCover(subj: SubjectItem): string | null {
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
  return null;
}

export default function StudentSubjectsIndexPage() {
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
    <>
      <StudentHeader
        student={student}
        breadcrumbCurrent="My Subjects"
        breadcrumbParent={{ label: 'Home', href: '/student/home' }}
        searchPlaceholder="Search enrolled subjects by name or syllabus code..."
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
                  <div className="h-28 bg-[#7655C9] rounded-xl flex items-center justify-center text-white mb-4 shadow-xs relative overflow-hidden group-hover:scale-[1.02] transition-transform">
                    {getSubjectCover(subj) ? (
                      <>
                        <img
                          src={getSubjectCover(subj)!}
                          alt={subj.name}
                          className="w-full h-full object-cover"
                          loading="lazy"
                        />
                        <div className="absolute inset-0 bg-gradient-to-t from-black/60 via-[#7655C9]/25 to-transparent pointer-events-none" />
                      </>
                    ) : null}
                    <span className="relative z-10 text-xl font-black tracking-wide text-white drop-shadow-sm">
                      {subj.name.replace('Cambridge IGCSE ', '')}
                    </span>
                  </div>

                  <div className="flex items-center justify-between mb-2">
                    <span className="text-[11px] font-bold text-[#7655C9] bg-[#F4F0FF] px-2.5 py-0.5 rounded-md">
                      Code: {subj.code}
                    </span>
                    <span className="text-xs text-gray-400 font-medium">{subj.topicsCount} Topics</span>
                  </div>

                  <h3 className="text-base font-bold text-[#1F2937] group-hover:text-[#7655C9] transition-colors line-clamp-1">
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
                    className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl bg-[#7655C9] text-white text-xs font-bold hover:bg-[#6442B5] transition-all shadow-xs"
                  >
                    <span>View Topics</span>
                    <ChevronRight size={14} />
                  </Link>
                </div>
              </div>
            ))}
          </div>
        </main>
    </>
  );
}
