'use client';

import React, { useState, useEffect } from 'react';
import { usePathname } from 'next/navigation';
import { StudentSidebar, StudentProfile } from '@/components/student';
import { getStoredUser } from '@/lib/auth';

export default function StudentLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const pathname = usePathname();
  const [mobileOpen, setMobileOpen] = useState(false);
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
        studentCode: `LPF-ST-${(user.id || '0284').slice(-4).toUpperCase()}`,
      });
    }
  }, []);

  return (
    <div className="min-h-screen bg-[#F8F9FC] flex">
      {/* Student Sidebar */}
      <StudentSidebar
        student={student}
        mobileOpen={mobileOpen}
        onCloseMobile={() => setMobileOpen(false)}
        isExamLocked={isExamLocked}
      />

      {/* Main Content Area */}
      <div className="flex-1 flex flex-col min-w-0">
        {children}
      </div>
    </div>
  );
}
