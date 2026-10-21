'use client';

import React, { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { Plus } from 'lucide-react';
import {
  AdminSidebar,
  AdminHeader,
  DEFAULT_ADMIN_USER,
  AdminUserProfile,
} from '../../../../components/admin';
import {
  UserStatsCards,
  UserFilterBar,
  UserTable,
  CreateUserModal,
  UserAccount,
  UserStats,
  UserRoleType,
} from '../../../../components/admin/users';
import { fetchAPI } from '../../../../lib/api';

export default function UserManagementPage() {
  const router = useRouter();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [adminUser, setAdminUser] = useState<AdminUserProfile>(DEFAULT_ADMIN_USER);
  const [isCreateModalOpen, setIsCreateModalOpen] = useState(false);

  // Filter states
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedRole, setSelectedRole] = useState('ALL');
  const [selectedStatus, setSelectedStatus] = useState('ACTIVE');
  const [currentPage, setCurrentPage] = useState(1);

  // Fresh Zero-Data Initial State (No Mock/Sample Data)
  const [usersList, setUsersList] = useState<UserAccount[]>([]);
  const [stats, setStats] = useState<UserStats>({
    studentsActive: 0,
    teachersActive: 0,
    parentsActive: 0,
    adminsActive: 1, // Current logged-in administrator
  });

  // Check auth user from localStorage
  useEffect(() => {
    if (typeof window !== 'undefined') {
      const stored = localStorage.getItem('lpf_auth_user');
      if (stored) {
        try {
          const parsed = JSON.parse(stored);
          const firstName = parsed.firstName || 'System';
          const lastName = parsed.lastName || 'Administrator';
          const initials = `${firstName[0] || 'A'}${lastName[0] || 'D'}`.toUpperCase();
          const fullName = `${firstName} ${lastName}`.trim();

          setAdminUser({
            initials,
            fullName,
            roleTitle: 'System Administrator',
            portalRole: 'Admin',
          });
        } catch {
          // Default admin
        }
      }
    }

    // Try fetching live users from API if backend is available
    async function loadUsers() {
      try {
        const res = await fetchAPI<any>('/admin/users');
        if (res.success && Array.isArray(res.data?.users)) {
          setUsersList(res.data.users);
          calculateStats(res.data.users);
        }
      } catch {
        // Fallback to fresh zero-data state
      }
    }

    loadUsers();
  }, []);

  const calculateStats = (users: UserAccount[]) => {
    const s = {
      studentsActive: users.filter((u) => u.role === 'STUDENT' && u.status === 'ACTIVE').length,
      teachersActive: users.filter((u) => u.role === 'TEACHER' && u.status === 'ACTIVE').length,
      parentsActive: users.filter((u) => u.role === 'PARENT' && u.status === 'ACTIVE').length,
      adminsActive: Math.max(1, users.filter((u) => u.role === 'ADMIN' && u.status === 'ACTIVE').length),
    };
    setStats(s);
  };

  const handleLogout = () => {
    if (typeof window !== 'undefined') {
      localStorage.removeItem('lpf_auth_token');
      localStorage.removeItem('lpf_auth_user');
    }
    router.push('/login');
  };

  // Add real user through modal
  const handleCreateUser = (newUser: Partial<UserAccount>) => {
    const rolePrefix =
      newUser.role === 'STUDENT'
        ? 'ST'
        : newUser.role === 'TEACHER'
        ? 'T'
        : newUser.role === 'PARENT'
        ? 'P'
        : 'ADM';
    const randomCode = Math.floor(1000 + Math.random() * 9000);
    const userCode = `LPF-${rolePrefix}-${randomCode}`;

    const created: UserAccount = {
      id: `usr_${Date.now()}`,
      userCode,
      firstName: newUser.firstName || 'First',
      lastName: newUser.lastName || 'Last',
      email: newUser.email || '',
      role: newUser.role || 'STUDENT',
      allocationPrimary: newUser.allocationPrimary || '2026 A/L Combined Stream',
      allocationSecondary: newUser.allocationSecondary,
      status: 'ACTIVE',
      createdAt: new Date().toISOString(),
    };

    const updated = [created, ...usersList];
    setUsersList(updated);
    calculateStats(updated);
  };

  // Toggle status
  const handleToggleStatus = (targetUser: UserAccount) => {
    const updated = usersList.map((u) => {
      if (u.id === targetUser.id) {
        return {
          ...u,
          status: u.status === 'ACTIVE' ? ('INACTIVE' as const) : ('ACTIVE' as const),
        };
      }
      return u;
    });
    setUsersList(updated);
    calculateStats(updated);
  };

  // Filtered users
  const filteredUsers = usersList.filter((u) => {
    // Role filter
    if (selectedRole !== 'ALL' && u.role !== selectedRole) return false;
    // Status filter
    if (selectedStatus !== 'ALL' && u.status !== selectedStatus) return false;
    // Search query
    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase();
      const matchName = `${u.firstName} ${u.lastName}`.toLowerCase().includes(q);
      const matchEmail = u.email.toLowerCase().includes(q);
      const matchCode = u.userCode.toLowerCase().includes(q);
      const matchRfid = u.allocationSecondary?.toLowerCase().includes(q);
      return matchName || matchEmail || matchCode || matchRfid;
    }
    return true;
  });

  return (
    <div className="min-h-screen bg-[#F7F6FA] text-[#24212D] font-sans antialiased flex">
      {/* 1. Left Fixed Sidebar (240px) */}
      <AdminSidebar
        user={adminUser}
        activeRoute="/admin/users"
        mobileOpen={mobileMenuOpen}
        onCloseMobile={() => setMobileMenuOpen(false)}
        onLogout={handleLogout}
      />

      {/* 2. Main Page Area (Offset by 240px on desktop) */}
      <div className="flex-1 min-w-0 flex flex-col lg:pl-[240px]">
        {/* Top Sticky Header (72px) */}
        <AdminHeader
          user={adminUser}
          breadcrumbCurrent="User Management"
          academicPeriodText="2026 - Term 2"
          onOpenMobileMenu={() => setMobileMenuOpen(true)}
        />

        {/* User Management Main Content */}
        <main className="p-4 sm:p-6 lg:p-8 max-w-[1440px] w-full mx-auto flex flex-col gap-6">
          {/* Title & Create User Action Row */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div>
              <h1 className="text-2xl sm:text-[28px] font-extrabold text-[#24212D] tracking-tight leading-tight">
                User Management
              </h1>
              <p className="text-xs sm:text-sm text-[#777386] mt-1 leading-normal">
                Directory governance for students, academic faculty, parents, and administrative staff.
              </p>
            </div>

            {/* + Create User Button */}
            <button
              onClick={() => setIsCreateModalOpen(true)}
              className="self-start sm:self-auto shrink-0 inline-flex items-center gap-1.5 px-5 py-2.5 rounded-xl bg-[#7655C9] text-white font-bold text-xs hover:bg-[#6543B5] transition-all shadow-sm active:scale-98 cursor-pointer"
            >
              <Plus size={16} />
              <span>Create User</span>
            </button>
          </div>

          {/* 3. 4 User Statistics Cards */}
          <UserStatsCards stats={stats} />

          {/* 4. Search & Filter Bar */}
          <UserFilterBar
            searchQuery={searchQuery}
            onSearchChange={setSearchQuery}
            selectedRole={selectedRole}
            onRoleChange={setSelectedRole}
            selectedStatus={selectedStatus}
            onStatusChange={setSelectedStatus}
            onApplyFilter={() => setCurrentPage(1)}
          />

          {/* 5. User Directory Table */}
          <UserTable
            users={filteredUsers}
            totalUsersCount={filteredUsers.length}
            currentPage={currentPage}
            totalPages={Math.max(1, Math.ceil(filteredUsers.length / 10))}
            onPageChange={setCurrentPage}
            onToggleStatus={handleToggleStatus}
            onCreateClick={() => setIsCreateModalOpen(true)}
          />
        </main>
      </div>

      {/* 6. Create User Modal Dialog */}
      <CreateUserModal
        isOpen={isCreateModalOpen}
        onClose={() => setIsCreateModalOpen(false)}
        onCreate={handleCreateUser}
      />
    </div>
  );
}
