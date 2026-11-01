'use client';

import React, { useState, useEffect } from 'react';
import { useRouter, usePathname } from 'next/navigation';
import { TeacherSidebar, TeacherProfile } from '@/components/teacher';
import { getStoredUser, getStoredToken, clearAuthSession } from '@/lib/auth';
import { AcademicTermProvider } from '@/context/AcademicTermContext';

export default function TeacherLayout({ children }: { children: React.ReactNode }) {
  const router = useRouter();
  const pathname = usePathname();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [teacher, setTeacher] = useState<TeacherProfile>({
    id: 'usr_teacher',
    firstName: 'Nuwan',
    lastName: 'Pradeep',
    fullName: 'Nuwan Pradeep',
    email: 'nuwan.pradeep@teacher.lpf.lk',
    initials: 'NP',
    roleTitle: 'Senior Specialist',
  });

  useEffect(() => {
    if (typeof window !== 'undefined') {
      const token = getStoredToken();
      const user = getStoredUser();
      const isPreview = window.location.search.includes('preview=true');

      if (!isPreview && (!token || (user?.role !== 'TEACHER' && user?.role !== 'ADMIN'))) {
        clearAuthSession();
        router.replace('/login');
        return;
      }

      if (user) {
        const firstName = user.firstName || 'Nuwan';
        const lastName = user.lastName || 'Pradeep';
        const initials = `${firstName[0] || 'T'}${lastName[0] || 'P'}`.toUpperCase();
        setTeacher({
          id: user.id || 'usr_teacher',
          firstName,
          lastName,
          fullName: `${firstName} ${lastName}`.trim(),
          email: user.email || 'teacher@lpf.lk',
          initials,
          roleTitle: user.role === 'ADMIN' ? 'Administrator (Preview)' : 'Teacher Account',
        });
      }
    }
  }, [router, pathname]);

  const handleLogout = () => {
    clearAuthSession();
    router.replace('/login');
  };

  return (
    <AcademicTermProvider>
      <div className="min-h-screen bg-[#F8F9FC] flex">
        {/* Teacher Navigation Sidebar */}
        <TeacherSidebar
          teacher={teacher}
          mobileOpen={mobileMenuOpen}
          onCloseMobile={() => setMobileMenuOpen(false)}
          onLogout={handleLogout}
        />

        {/* Main Content Area */}
        <div className="flex-1 lg:pl-64 xl:pl-72 flex flex-col min-w-0">
          {children}
        </div>
      </div>
    </AcademicTermProvider>
  );
}
