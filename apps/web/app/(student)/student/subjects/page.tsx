'use client';

import React, { useState, useEffect } from 'react';
import Link from 'next/link';
import {
  BookOpen,
} from 'lucide-react';
import { StudentHeader, StudentProfile } from '@/components/student';
import { fetchAPI } from '@/lib/api';
import { AuthUser, getStoredUser } from '@/lib/auth';
import { useStudentAcademicYear } from '@/context/StudentAcademicYearContext';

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
  return subj.coverImageUrl || null;
}

export default function StudentSubjectsIndexPage() {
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

  const [subjects, setSubjects] = useState<SubjectItem[]>([]);
  const [isLoading, setIsLoading] = useState(true);

  const { yearQueryParam, selectedYearId } = useStudentAcademicYear();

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

    async function loadSubjects() {
      try {
        const qs = yearQueryParam ? `?${yearQueryParam}` : '';
        const res = await fetchAPI<{ subjects?: SubjectItem[] } | SubjectItem[]>(`/student/subjects${qs}`);
        if (isMounted && res.success) {
          const list = Array.isArray(res.data)
            ? res.data
            : Array.isArray(res.data?.subjects)
            ? res.data.subjects
            : [];
          setSubjects(list);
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
  }, [yearQueryParam, selectedYearId]);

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

          {/* Loading or Empty State or Subjects Grid */}
          {isLoading ? (
            <div className="py-20 text-center text-sm font-semibold text-gray-400">Loading your subjects...</div>
          ) : filteredSubjects.length === 0 ? (
            <div className="bg-white border border-[#EAE7F0] rounded-2xl p-12 text-center space-y-3 shadow-2xs">
              <div className="w-14 h-14 rounded-2xl bg-[#F4F0FF] text-[#7655C9] flex items-center justify-center mx-auto">
                <BookOpen size={28} />
              </div>
              <h3 className="text-base font-bold text-[#1F2937]">No Enrolled Subjects Yet</h3>
              <p className="text-xs sm:text-sm text-gray-500 max-w-md mx-auto">
                Your school administrator has not assigned any subjects to your class cohort yet. Once subjects are allocated, your curriculum will appear here.
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
              {filteredSubjects.map((subj) => {
                const coverUrl = getSubjectCover(subj);

                return (
                  <Link
                    key={subj.id}
                    href={`/student/subjects/${subj.id}`}
                    className="group flex flex-col rounded-2xl sm:rounded-3xl overflow-hidden border border-[#EAE7F0] hover:border-[#DDD6FE] transition-all hover:shadow-md bg-white"
                  >
                    {/* Top: Teacher-Uploaded Cover Image / Subject Illustration - Exactly matches Home box size */}
                    <div className="relative h-40 sm:h-48 bg-[#F4F0FF] overflow-hidden flex items-center justify-center">
                      {coverUrl ? (
                        <img
                          src={coverUrl}
                          alt={subj.name}
                          className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-105"
                          loading="lazy"
                        />
                      ) : (
                        <div className="w-full h-full flex flex-col items-center justify-center bg-gradient-to-br from-[#7655C9] to-[#5A3DA0] text-white p-4">
                          <BookOpen size={36} className="opacity-90 mb-1" />
                          <span className="text-sm font-bold text-center">
                            {subj.name.replace('Cambridge IGCSE ', '')}
                          </span>
                        </div>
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
      </main>
    </>
  );
}
