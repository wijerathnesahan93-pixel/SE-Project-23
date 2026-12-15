'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import {
  LayoutDashboard,
  Users,
  TrendingUp,
  Calendar,
  FileText,
  LogOut,
  GraduationCap,
  X,
} from 'lucide-react';
import { useInstitute } from '@/context/InstituteContext';
import { AuthUser, clearAuthSession, getStoredUser } from '@/lib/auth';

interface ParentSidebarProps {
  mobileOpen?: boolean;
  onCloseMobile?: () => void;
  unreadNotificationsCount?: number;
}

export const ParentSidebar: React.FC<ParentSidebarProps> = ({
  mobileOpen = false,
  onCloseMobile,
  unreadNotificationsCount = 0,
}) => {
  const pathname = usePathname();
  const { institute } = useInstitute();
  const router = useRouter();
  const [currentUser, setCurrentUser] = useState<AuthUser | null>(null);
  const [logoLoadError, setLogoLoadError] = useState(false);

  useEffect(() => {
    setCurrentUser(getStoredUser());
  }, []);

  useEffect(() => {
    setLogoLoadError(false);
  }, [institute.logoUrl]);

  const handleLogout = () => {
    clearAuthSession();
    router.push('/login');
  };

  const navItems = [
    { label: 'Dashboard', href: '/parent/dashboard', icon: LayoutDashboard },
    { label: 'My Children', href: '/parent/children', icon: Users },
    { label: 'Academic Progress', href: '/parent/progress', icon: TrendingUp },
    { label: 'Attendance', href: '/parent/attendance', icon: Calendar },
    {
      label: 'Term Reports',
      href: '/parent/reports',
      icon: FileText,
      badge: unreadNotificationsCount > 0 ? `${unreadNotificationsCount}` : undefined,
    },
  ];

  const parentName = currentUser ? `${currentUser.firstName || 'Parent'} ${currentUser.lastName || 'Account'}`.trim() : 'Parent Account';
  const initials = currentUser ? `${(currentUser.firstName?.[0] || 'P')}${(currentUser.lastName?.[0] || 'A')}`.toUpperCase() : 'PA';

  const sidebarContent = (
    <div className="flex flex-col h-full bg-white justify-between select-none">
      {/* Top Brand + Navigation */}
      <div className="flex flex-col flex-1 overflow-y-auto">
        {/* Brand Lockup */}
        <div className="h-[72px] flex items-center justify-between px-5 border-b border-[#EAE7F0] shrink-0">
          <Link href="/parent/dashboard" className="flex items-center gap-3 group min-w-0" suppressHydrationWarning>
            {institute.logoUrl && !logoLoadError ? (
              <div className="h-10 w-10 max-h-[40px] max-w-[40px] flex items-center justify-center shrink-0">
                <img
                  src={institute.logoUrl}
                  alt={institute.name || 'Institute Logo'}
                  className="w-full h-full object-contain"
                  onError={() => setLogoLoadError(true)}
                />
              </div>
            ) : (
              <div className="w-10 h-10 rounded-xl bg-[#7655C9] flex items-center justify-center text-white shadow-xs shrink-0 group-hover:scale-105 transition-transform">
                <GraduationCap size={22} className="stroke-[2.2]" />
              </div>
            )}
            <div className="flex flex-col min-w-0">
              <span className="text-sm font-bold tracking-tight text-[#1F2937] truncate">
                {institute.name || 'LPF IntelliLearn'}
              </span>
              <span className="text-[11px] font-semibold text-[#7655C9] truncate">
                Parent Portal
              </span>
            </div>
          </Link>
          {onCloseMobile && (
            <button
              onClick={onCloseMobile}
              className="lg:hidden text-gray-400 hover:text-gray-700 p-1"
            >
              <X size={20} />
            </button>
          )}
        </div>

        {/* Parent Menu */}
        <div className="px-3 pt-5">
          <p className="px-3 text-[10px] font-bold tracking-wider text-[#9CA3AF] uppercase mb-2">
            Parent Menu
          </p>
          <nav className="space-y-1">
            {navItems.map((item) => {
              const Icon = item.icon;
              const isActive = pathname.startsWith(item.href);

              return (
                <Link
                  key={item.label}
                  href={item.href}
                  className={`relative flex items-center justify-between px-3.5 py-2.5 rounded-xl text-xs font-semibold transition-all ${
                    isActive
                      ? 'bg-[#F4F0FF] text-[#7655C9] shadow-2xs font-bold'
                      : 'text-[#4B5563] hover:bg-gray-50 hover:text-gray-900'
                  }`}
                >
                  {/* Left Purple Indicator Bar */}
                  {isActive && (
                    <span className="absolute left-0 top-1.5 bottom-1.5 w-1 bg-[#7655C9] rounded-r-md" />
                  )}
                  <div className="flex items-center gap-3">
                    <Icon
                      size={17}
                      className={isActive ? 'text-[#7655C9]' : 'text-gray-400'}
                    />
                    <span>{item.label}</span>
                  </div>
                  {item.badge && (
                    <span
                      className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                        isActive
                          ? 'bg-[#7655C9] text-white'
                          : 'bg-[#F4F0FF] text-[#7655C9]'
                      }`}
                    >
                      {item.badge}
                    </span>
                  )}
                </Link>
              );
            })}
          </nav>
        </div>
      </div>

      {/* Bottom Profile Lockup */}
      <div className="p-3 border-t border-[#EAE7F0]">
        <div className="flex items-center justify-between p-2.5 rounded-xl bg-gray-50 hover:bg-gray-100 transition-colors">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-9 h-9 rounded-full bg-[#EDE8FC] text-[#7655C9] flex items-center justify-center font-bold text-xs shrink-0 shadow-2xs">
              {initials}
            </div>
            <div className="flex flex-col min-w-0">
              <span className="text-xs font-bold text-[#1F2937] truncate">
                {parentName}
              </span>
              <span className="text-[10px] font-medium text-gray-500 truncate">
                Parent Account
              </span>
            </div>
          </div>
          <button
            onClick={handleLogout}
            title="Sign Out"
            className="p-1.5 text-gray-400 hover:text-red-600 rounded-lg hover:bg-white transition-colors cursor-pointer"
          >
            <LogOut size={16} />
          </button>
        </div>
      </div>
    </div>
  );

  return (
    <>
      {/* Desktop Persistent Sidebar */}
      <aside className="hidden lg:flex w-64 flex-col fixed inset-y-0 left-0 z-30 border-r border-[#EAE7F0] bg-white">
        {sidebarContent}
      </aside>

      {/* Mobile Drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div
            className="fixed inset-0 bg-black/40 backdrop-blur-xs transition-opacity"
            onClick={onCloseMobile}
          />
          <div className="relative w-64 max-w-[80vw] bg-white h-full shadow-2xl flex flex-col z-10 animate-in slide-in-from-left duration-200">
            {sidebarContent}
          </div>
        </div>
      )}
    </>
  );
};
