'use client';

import React, { useState, useEffect, useMemo, useCallback } from 'react';
import { usePathname } from 'next/navigation';
import { StudentSidebar, StudentProfile, StudentLayoutContext } from '@/components/student';
import { getStoredToken, getStoredUser } from '@/lib/auth';
import { fetchAPI } from '@/lib/api';
import { useAuthSession } from '@/hooks/useAuthSession';
import { AcademicTermProvider } from '@/context/AcademicTermContext';
import {
  StudentAcademicYearProvider,
  useStudentAcademicYear,
} from '@/context/StudentAcademicYearContext';
import { History } from 'lucide-react';

function StudentArchiveBanner() {
  const { isReadOnlyArchive, selectedYear, resetToCurrentYear } = useStudentAcademicYear();
  if (!isReadOnlyArchive || !selectedYear) return null;

  return (
    <div className="bg-amber-50 border-b border-amber-200 px-6 sm:px-8 py-2 flex flex-wrap items-center justify-between gap-2 text-xs text-amber-900">
      <div className="flex items-center gap-2 font-medium">
        <History size={14} className="text-amber-600 shrink-0" />
        <span>
          Viewing past archive:{' '}
          <strong className="font-bold">
            {selectedYear.yearName} · {selectedYear.className}
          </strong>{' '}
          (Read-only)
        </span>
      </div>
      <button
        type="button"
        onClick={resetToCurrentYear}
        className="px-2.5 py-1 rounded-lg bg-amber-600 text-white text-[11px] font-bold hover:bg-amber-700 transition-colors cursor-pointer"
      >
        Back to Current Year
      </button>
    </div>
  );
}

export default function StudentLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const pathname = usePathname();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [pendingCount, setPendingCount] = useState<number>(0);
  const { user } = useAuthSession(['STUDENT', 'ADMIN'], pathname);

  const student = useMemo<StudentProfile>(() => {
    if (!user) {
      return {
        id: 'usr_student',
        firstName: 'Student',
        lastName: '',
        fullName: 'Student Account',
        email: 'student@lpf.lk',
        initials: 'ST',
        studentCode: 'LPF-ST',
      };
    }
    const firstName = user.firstName || 'Student';
    const lastName = user.lastName || '';
    return {
      id: user.id || 'usr_student',
      firstName,
      lastName,
      fullName: `${firstName} ${lastName}`.trim(),
      email: user.email || 'student@lpf.lk',
      initials: `${firstName[0] || 'S'}${lastName[0] || firstName[1] || 'T'}`.toUpperCase(),
      studentCode: (user as { classCode?: string }).classCode || `LPF-ST-${(user.id || '0000').slice(-4).toUpperCase()}`,
    };
  }, [user]);

  // Determine if active MCQ exam mode
  const isExamLocked = pathname.includes('/mcq');

  // Load initial pending assignment count once on mount if authenticated
  useEffect(() => {
    const token = getStoredToken();
    const user = getStoredUser();
    if (!token || (user?.role !== 'STUDENT' && user?.role !== 'ADMIN')) {
      return;
    }

    type AssignmentSummary = { status?: string };
    type StudentAssignmentsResponse =
      | AssignmentSummary[]
      | { counts?: { pending?: number }; assignments?: AssignmentSummary[] };

    fetchAPI<StudentAssignmentsResponse>('/student/assignments')
      .then((res) => {
        if (res?.success && res?.data) {
          if (Array.isArray(res.data)) {
            const pending = res.data.filter(
              (a) => a.status === 'Pending' || a.status === 'In Progress'
            ).length;
            setPendingCount(pending);
          } else if (typeof res.data.counts?.pending === 'number') {
            setPendingCount(res.data.counts.pending);
          } else if (Array.isArray(res.data.assignments)) {
            const pending = res.data.assignments.filter(
              (a) => a.status === 'Pending' || a.status === 'In Progress' || a.status === 'NOT_STARTED'
            ).length;
            setPendingCount(pending);
          }
        }
      })
      .catch(() => {});
  }, []);

  // Close mobile drawer on route change without re-fetching API data
  useEffect(() => {
    setMobileOpen(false);
  }, [pathname]);

  const toggleMobileOpen = useCallback(() => setMobileOpen((prev) => !prev), []);

  const layoutContextValue = useMemo(
    () => ({ mobileOpen, setMobileOpen, toggleMobileOpen }),
    [mobileOpen, toggleMobileOpen]
  );

  const isAiChat = pathname.startsWith('/student/ai-assistant');

  return (
    <AcademicTermProvider>
      <StudentAcademicYearProvider>
        <StudentLayoutContext.Provider value={layoutContextValue}>
          <div className={`bg-[#F8F9FC] flex select-none ${isAiChat ? 'h-screen overflow-hidden' : 'min-h-screen'}`}>
            {/* Student Sidebar */}
            <StudentSidebar
              student={student}
              mobileOpen={mobileOpen}
              onCloseMobile={() => setMobileOpen(false)}
              isExamLocked={isExamLocked}
              pendingAssignmentsCount={pendingCount}
            />

            {/* Main Content Area (Offset by 240px on desktop for fixed sidebar) */}
            <div className={`flex-1 lg:pl-[240px] flex flex-col min-w-0 ${isAiChat ? 'h-screen overflow-hidden' : ''}`}>
              <StudentArchiveBanner key="student-archive-banner" />
              <div key="student-content" className="contents">
                {children}
              </div>
            </div>
          </div>
        </StudentLayoutContext.Provider>
      </StudentAcademicYearProvider>
    </AcademicTermProvider>
  );
}
