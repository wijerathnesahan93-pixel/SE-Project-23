'use client';

import React from 'react';
import { usePathname } from 'next/navigation';
import { ParentProvider, useParentContext } from '@/context/ParentContext';
import { AcademicTermProvider } from '@/context/AcademicTermContext';
import { ParentSidebar } from '@/components/parent/ParentSidebar';
import { useAuthSession } from '@/hooks/useAuthSession';

function ParentLayoutShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const { mobileOpen, setMobileOpen, unreadNotificationsCount } = useParentContext();
  useAuthSession(['PARENT', 'ADMIN'], pathname);

  return (
    <div className="min-h-screen bg-[#F7F6FA] text-[#24212D] flex flex-col">
      {/* Persistent Desktop Sidebar and Mobile Drawer */}
      <ParentSidebar
        mobileOpen={mobileOpen}
        onCloseMobile={() => setMobileOpen(false)}
        unreadNotificationsCount={unreadNotificationsCount}
      />

      {/* Main Content Area */}
      <div className="lg:pl-64 flex flex-col flex-1 min-w-0">
        {children}
      </div>
    </div>
  );
}

export default function ParentLayout({ children }: { children: React.ReactNode }) {
  return (
    <AcademicTermProvider>
      <ParentProvider>
        <ParentLayoutShell>{children}</ParentLayoutShell>
      </ParentProvider>
    </AcademicTermProvider>
  );
}
