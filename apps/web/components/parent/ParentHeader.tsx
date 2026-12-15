'use client';

import React, { useState, useRef, useEffect } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  Menu,
  Bell,
  Search,
  ChevronDown,
  LogOut,
  Calendar,
  CheckCircle2,
  AlertCircle,
  FileText,
} from 'lucide-react';
import { useParentContext } from '@/context/ParentContext';
import { useAcademicTerm } from '@/context/AcademicTermContext';
import { AuthUser, clearAuthSession, getStoredUser } from '@/lib/auth';

interface ParentHeaderProps {
  breadcrumbCurrent: string;
  breadcrumbParent?: { label: string; href: string };
  searchPlaceholder?: string;
  onSearchChange?: (q: string) => void;
  onOpenMobileSidebar?: () => void;
}

export const ParentHeader: React.FC<ParentHeaderProps> = ({
  breadcrumbCurrent,
  breadcrumbParent = { label: 'Parent Portal', href: '/parent/dashboard' },
  searchPlaceholder = 'Search student records, subjects...',
  onSearchChange,
  onOpenMobileSidebar,
}) => {
  const router = useRouter();
  const {
    children,
    selectedChild,
    selectedChildId,
    setSelectedChildId,
    notifications,
    unreadNotificationsCount,
    markNotificationAsRead,
    markAllNotificationsAsRead,
    toggleMobileOpen,
  } = useParentContext();
  const academicTerm = useAcademicTerm();

  const [childMenuOpen, setChildMenuOpen] = useState(false);
  const [notifMenuOpen, setNotifMenuOpen] = useState(false);
  const [userMenuOpen, setUserMenuOpen] = useState(false);
  const [searchVal, setSearchVal] = useState('');

  const childRef = useRef<HTMLDivElement>(null);
  const notifRef = useRef<HTMLDivElement>(null);
  const userRef = useRef<HTMLDivElement>(null);

  const [currentUser, setCurrentUser] = useState<AuthUser | null>(null);

  useEffect(() => {
    setCurrentUser(getStoredUser());
  }, []);

  const parentName = currentUser ? `${currentUser.firstName || 'Parent'} ${currentUser.lastName || 'Account'}`.trim() : 'Parent Account';
  const parentInitials = currentUser ? `${(currentUser.firstName?.[0] || 'P')}${(currentUser.lastName?.[0] || 'A')}`.toUpperCase() : 'PA';

  // Close popovers on click outside
  useEffect(() => {
    function handleClickOutside(event: MouseEvent) {
      if (childRef.current && !childRef.current.contains(event.target as Node)) {
        setChildMenuOpen(false);
      }
      if (notifRef.current && !notifRef.current.contains(event.target as Node)) {
        setNotifMenuOpen(false);
      }
      if (userRef.current && !userRef.current.contains(event.target as Node)) {
        setUserMenuOpen(false);
      }
    }
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const handleLogout = () => {
    clearAuthSession();
    router.push('/login');
  };

  const getNotifIcon = (type: string) => {
    switch (type) {
      case 'ATTENDANCE':
        return <Calendar size={14} className="text-amber-500" />;
      case 'RESULT':
        return <CheckCircle2 size={14} className="text-emerald-500" />;
      case 'REPORT':
        return <FileText size={14} className="text-[#7655C9]" />;
      default:
        return <AlertCircle size={14} className="text-blue-500" />;
    }
  };

  return (
    <header className="sticky top-0 z-20 h-[72px] bg-white border-b border-[#EAE7F0] px-4 sm:px-6 lg:px-8 flex items-center justify-between gap-4 select-none">
      {/* Left: Mobile Toggle & Breadcrumb */}
      <div className="flex items-center gap-3 min-w-0">
        <button
          onClick={onOpenMobileSidebar || toggleMobileOpen}
          className="lg:hidden p-2 text-gray-500 hover:text-gray-900 rounded-lg hover:bg-gray-100 transition-colors cursor-pointer"
        >
          <Menu size={20} />
        </button>
        <nav className="flex items-center gap-1.5 text-xs text-gray-400 font-medium truncate">
          <Link href={breadcrumbParent.href} className="hover:text-gray-700 transition-colors">
            {breadcrumbParent.label}
          </Link>
          <span>/</span>
          <span className="text-[#24212D] font-bold truncate">{breadcrumbCurrent}</span>
        </nav>
      </div>

      {/* Middle: Child Switcher & Search */}
      <div className="flex items-center gap-3 max-w-xl w-full justify-end lg:justify-center">
        {/* Active Child Selector */}
        {children.length > 0 && (
          <div className="relative shrink-0" ref={childRef}>
            <button
              onClick={() => setChildMenuOpen(!childMenuOpen)}
              className="flex items-center gap-2 px-3 py-1.5 rounded-xl border border-[#EAE7F0] bg-[#FAF8FE] hover:bg-[#F4F0FF] text-[#24212D] text-xs font-bold transition-all shadow-2xs cursor-pointer"
            >
              <div className="w-5 h-5 rounded-full bg-[#7655C9] text-white flex items-center justify-center text-[10px] font-bold shrink-0">
                {selectedChild?.firstName?.[0] || 'C'}
              </div>
              <span className="truncate max-w-[140px] sm:max-w-[200px]">
                {selectedChild?.fullName || 'Select Child'}
              </span>
              <span className="text-[10px] text-gray-400 hidden sm:inline">
                ({selectedChild?.className || 'Cambridge'})
              </span>
              <ChevronDown size={14} className={`text-gray-400 transition-transform ${childMenuOpen ? 'rotate-180' : ''}`} />
            </button>

            {childMenuOpen && (
              <div className="absolute left-0 sm:right-0 sm:left-auto mt-2 w-72 bg-white rounded-2xl border border-[#EAE7F0] shadow-xl p-2 z-50 animate-in fade-in zoom-in-95 duration-150">
                <div className="px-3 py-2 border-b border-gray-100 mb-1">
                  <p className="text-[10px] font-bold text-gray-400 uppercase tracking-wider">
                    Linked Children ({children.length})
                  </p>
                  <p className="text-xs text-gray-500">Select child to switch portal records</p>
                </div>
                <div className="space-y-1">
                  {children.map((c) => {
                    const isSelected = c.id === selectedChildId;
                    return (
                      <button
                        key={c.id}
                        onClick={() => {
                          setSelectedChildId(c.id);
                          setChildMenuOpen(false);
                        }}
                        className={`w-full flex items-center justify-between p-2.5 rounded-xl text-left transition-all cursor-pointer ${
                          isSelected
                            ? 'bg-[#F4F0FF] text-[#7655C9] font-bold'
                            : 'hover:bg-gray-50 text-gray-700 font-medium'
                        }`}
                      >
                        <div className="flex items-center gap-2.5 min-w-0">
                          <div className={`w-8 h-8 rounded-full flex items-center justify-center text-xs font-bold shrink-0 ${
                            isSelected ? 'bg-[#7655C9] text-white' : 'bg-gray-100 text-gray-600'
                          }`}>
                            {c.firstName?.[0]}
                          </div>
                          <div className="flex flex-col min-w-0">
                            <span className="text-xs truncate">{c.fullName}</span>
                            <span className="text-[10px] text-gray-400 truncate">{c.className} • {c.studentCode}</span>
                          </div>
                        </div>
                        {isSelected && (
                          <span className="w-2 h-2 rounded-full bg-[#7655C9] shrink-0" />
                        )}
                      </button>
                    );
                  })}
                </div>
              </div>
            )}
          </div>
        )}

        {/* Global Search Bar (Hidden on Mobile) */}
        <div className="hidden md:flex items-center gap-2 flex-1 max-w-xs bg-[#FAF9FD] border border-[#EAE7F0] rounded-xl px-3 py-1.5 focus-within:border-[#7655C9] focus-within:bg-white transition-all shadow-2xs">
          <Search size={15} className="text-gray-400 shrink-0" />
          <input
            type="text"
            value={searchVal}
            onChange={(e) => {
              setSearchVal(e.target.value);
              if (onSearchChange) onSearchChange(e.target.value);
            }}
            placeholder={searchPlaceholder}
            className="w-full bg-transparent border-none outline-none text-xs text-[#24212D] placeholder-gray-400"
          />
        </div>
      </div>

      {/* Right: Academic Period Badge, Notification Popover, User Dropdown */}
      <div className="flex items-center gap-3 shrink-0">
        {/* Active Term Pill */}
        <div className="hidden sm:flex items-center gap-1.5 px-3 py-1 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200 text-xs font-bold max-w-[200px]">
          <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse shrink-0" />
          <span className="truncate">{academicTerm}</span>
        </div>

        {/* Notification Bell with Popover */}
        <div className="relative" ref={notifRef}>
          <button
            onClick={() => setNotifMenuOpen(!notifMenuOpen)}
            className="relative p-2 text-gray-500 hover:text-gray-900 rounded-xl hover:bg-gray-100 transition-colors cursor-pointer"
            title="Notifications"
          >
            <Bell size={18} />
            {unreadNotificationsCount > 0 && (
              <span className="absolute top-1.5 right-1.5 flex h-4 min-w-[16px] px-1 items-center justify-center rounded-full bg-[#7655C9] text-[9px] font-bold text-white shadow-xs">
                {unreadNotificationsCount}
              </span>
            )}
          </button>

          {notifMenuOpen && (
            <div className="absolute right-0 mt-2 w-80 sm:w-96 bg-white rounded-2xl border border-[#EAE7F0] shadow-xl p-3 z-50 animate-in fade-in zoom-in-95 duration-150">
              <div className="flex items-center justify-between pb-2 mb-2 border-b border-gray-100">
                <div className="flex items-center gap-2">
                  <span className="text-xs font-bold text-[#1F2937]">Notifications</span>
                  {unreadNotificationsCount > 0 && (
                    <span className="px-1.5 py-0.5 rounded-full bg-[#F4F0FF] text-[#7655C9] text-[10px] font-bold">
                      {unreadNotificationsCount} unread
                    </span>
                  )}
                </div>
                {unreadNotificationsCount > 0 && (
                  <button
                    onClick={() => markAllNotificationsAsRead()}
                    className="text-[11px] font-semibold text-[#7655C9] hover:underline cursor-pointer"
                  >
                    Mark all as read
                  </button>
                )}
              </div>

              <div className="max-h-80 overflow-y-auto space-y-2">
                {notifications.length === 0 ? (
                  <div className="py-8 text-center text-gray-400 text-xs">
                    No notifications yet.
                  </div>
                ) : (
                  notifications.map((n) => (
                    <div
                      key={n.id}
                      onClick={() => {
                        markNotificationAsRead(n.id);
                        if (n.linkUrl) router.push(n.linkUrl);
                        setNotifMenuOpen(false);
                      }}
                      className={`p-2.5 rounded-xl transition-all cursor-pointer border ${
                        n.isRead
                          ? 'bg-white border-transparent hover:bg-gray-50'
                          : 'bg-[#FDFCFF] border-[#E8DEF8] shadow-2xs hover:bg-[#F8F5FE]'
                      }`}
                    >
                      <div className="flex items-start gap-2.5">
                        <div className="mt-0.5 p-1.5 rounded-lg bg-gray-50 shrink-0">
                          {getNotifIcon(n.type)}
                        </div>
                        <div className="flex-1 min-w-0">
                          <p className={`text-xs ${n.isRead ? 'font-medium text-gray-700' : 'font-bold text-[#1F2937]'}`}>
                            {n.title}
                          </p>
                          <p className="text-[11px] text-gray-500 line-clamp-2 mt-0.5">
                            {n.message}
                          </p>
                          <span className="text-[9px] text-gray-400 mt-1 inline-block">
                            {new Date(n.createdAt).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' })}
                          </span>
                        </div>
                      </div>
                    </div>
                  ))
                )}
              </div>
            </div>
          )}
        </div>

        {/* User Dropdown */}
        <div className="relative" ref={userRef}>
          <button
            onClick={() => setUserMenuOpen(!userMenuOpen)}
            className="flex items-center gap-2 p-1.5 rounded-xl hover:bg-gray-50 transition-colors cursor-pointer"
          >
            <div className="w-8 h-8 rounded-full bg-[#EDE8FC] text-[#7655C9] flex items-center justify-center font-bold text-xs shrink-0 shadow-2xs">
              {parentInitials}
            </div>
            <span className="text-xs font-bold text-[#1F2937] hidden md:inline truncate max-w-[120px]">
              {parentName}
            </span>
            <ChevronDown size={14} className="text-gray-400" />
          </button>

          {userMenuOpen && (
            <div className="absolute right-0 mt-2 w-56 bg-white rounded-2xl border border-[#EAE7F0] shadow-xl p-2 z-50 animate-in fade-in zoom-in-95 duration-150">
              <div className="px-3 py-2 border-b border-gray-100 mb-1">
                <p className="text-xs font-bold text-[#1F2937]">{parentName}</p>
                <p className="text-[11px] text-gray-400 truncate">{currentUser?.email || 'parent@lpf.lk'}</p>
                <span className="inline-block mt-1 px-2 py-0.5 rounded-full bg-[#F4F0FF] text-[#7655C9] text-[9px] font-bold">
                  Verified Parent Account
                </span>
              </div>
              <button
                onClick={handleLogout}
                className="w-full flex items-center gap-2 px-3 py-2 text-xs font-semibold text-red-600 hover:bg-red-50 rounded-xl transition-colors cursor-pointer"
              >
                <LogOut size={14} />
                <span>Sign Out</span>
              </button>
            </div>
          )}
        </div>
      </div>
    </header>
  );
};
