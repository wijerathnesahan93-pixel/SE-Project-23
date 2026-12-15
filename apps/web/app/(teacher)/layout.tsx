'use client';

import React, { useMemo, useState } from 'react';
import { usePathname } from 'next/navigation';
import { TeacherSidebar, TeacherProfile } from '@/components/teacher';
import { useAuthSession } from '@/hooks/useAuthSession';
import { AcademicTermProvider } from '@/context/AcademicTermContext';

export default function TeacherLayout({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const { user, logout } = useAuthSession(['TEACHER', 'ADMIN'], pathname);

  const teacher = useMemo<TeacherProfile>(() => {
    if (!user) {
      return {
        id: 'usr_teacher',
        firstName: 'Teacher',
        lastName: '',
        fullName: 'Teacher Account',
        email: 'teacher@lpf.lk',
        initials: 'TC',
        roleTitle: 'Teacher Account',
      };
    }
    const firstName = user.firstName || 'Teacher';
    const lastName = user.lastName || '';
    const initials = `${firstName[0] || 'T'}${lastName[0] || firstName[1] || 'C'}`.toUpperCase();
    return {
      id: user.id || 'usr_teacher',
      firstName,
      lastName,
      fullName: `${firstName} ${lastName}`.trim(),
      email: user.email || 'teacher@lpf.lk',
      initials,
      roleTitle: user.role === 'ADMIN' ? 'Administrator (View)' : 'Teacher Account',
    };
  }, [user]);

  const handleLogout = () => {
    logout(false);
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
