'use client';

import React, { useState, useEffect, useMemo, useCallback } from 'react';
import { usePathname } from 'next/navigation';
import { StudentSidebar, StudentProfile, StudentLayoutContext } from '@/components/student';
import { getStoredToken, getStoredUser } from '@/lib/auth';
import { fetchAPI } from '@/lib/api';
import { useAuthSession } from '@/hooks/useAuthSession';
import { AcademicTermProvider } from '@/context/AcademicTermContext';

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
            {children}
          </div>
        </div>
      </StudentLayoutContext.Provider>
    </AcademicTermProvider>
  );
}
