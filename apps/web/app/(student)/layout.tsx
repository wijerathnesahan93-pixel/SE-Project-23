'use client';

import React, { useState, useEffect } from 'react';
import { usePathname } from 'next/navigation';
import { StudentSidebar, StudentProfile, StudentLayoutContext } from '@/components/student';
import { getStoredUser } from '@/lib/auth';
import { fetchAPI } from '@/lib/api';
import { AcademicTermProvider } from '@/context/AcademicTermContext';

export default function StudentLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const pathname = usePathname();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [pendingCount, setPendingCount] = useState<number>(0);
  const [student, setStudent] = useState<StudentProfile>({
    id: 'usr_student',
    firstName: 'Kavindi',
    lastName: 'Perera',
    fullName: 'Kavindi Perera',
    email: 'kavindi.perera@student.lpf.lk',
    initials: 'KP',
    studentCode: 'LPF-ST-0284',
  });

  // Determine if active MCQ exam mode
  const isExamLocked = pathname.includes('/mcq');

  useEffect(() => {
    const user = getStoredUser();
    if (user) {
      const firstName = user.firstName || 'Student';
      const lastName = user.lastName || '';
      setStudent({
        id: user.id || 'usr_student',
        firstName,
        lastName,
        fullName: `${firstName} ${lastName}`.trim(),
        email: user.email || 'student@lpf.lk',
        initials: `${firstName[0] || 'S'}${lastName[0] || 'T'}`.toUpperCase(),
        studentCode: (user as any).classCode || `LPF-ST-${(user.id || '0284').slice(-4).toUpperCase()}`,
      });
    }

    setMobileOpen(false);

    // Fetch assignments count for sidebar badge
    fetchAPI<any>('/student/assignments')
      .then((res) => {
        if (res?.success && Array.isArray(res?.data)) {
          const pending = res.data.filter(
            (a: any) => a.status === 'Pending' || a.status === 'In Progress'
          ).length;
          setPendingCount(pending);
        }
      })
      .catch(() => {});
  }, [pathname]);

  const toggleMobileOpen = () => setMobileOpen((prev) => !prev);

  const isAiChat = pathname.startsWith('/student/ai-assistant');

  return (
    <AcademicTermProvider>
      <StudentLayoutContext.Provider value={{ mobileOpen, setMobileOpen, toggleMobileOpen }}>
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
