'use client';

import React from 'react';
import { ParentProvider, useParentContext } from '@/context/ParentContext';
import { InstituteProvider } from '@/context/InstituteContext';
import { ParentSidebar } from '@/components/parent/ParentSidebar';

function ParentLayoutShell({ children }: { children: React.ReactNode }) {
  const { mobileOpen, setMobileOpen, unreadNotificationsCount } = useParentContext();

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
    <InstituteProvider>
      <ParentProvider>
        <ParentLayoutShell>{children}</ParentLayoutShell>
      </ParentProvider>
    </InstituteProvider>
  );
}
