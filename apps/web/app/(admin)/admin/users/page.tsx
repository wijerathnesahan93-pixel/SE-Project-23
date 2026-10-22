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
  EditUserModal,
  UserAccount,
  UserStats,
} from '../../../../components/admin/users';
import { fetchAPI } from '../../../../lib/api';
import { getStoredUser, getStoredToken, clearAuthSession } from '../../../../lib/auth';

export default function UserManagementPage() {
  const router = useRouter();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [adminUser, setAdminUser] = useState<AdminUserProfile>(DEFAULT_ADMIN_USER);

  // Modals state
  const [isCreateModalOpen, setIsCreateModalOpen] = useState(false);
  const [selectedUserToEdit, setSelectedUserToEdit] = useState<UserAccount | null>(null);

  // Filter states
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedRole, setSelectedRole] = useState('ALL');
  const [selectedStatus, setSelectedStatus] = useState('ACTIVE');
  const [currentPage, setCurrentPage] = useState(1);
  const [loading, setLoading] = useState(true);
  const [feedbackMessage, setFeedbackMessage] = useState<{ text: string; type: 'success' | 'error' } | null>(null);

  // Users and stats state
  const [usersList, setUsersList] = useState<UserAccount[]>([]);
  const [stats, setStats] = useState<UserStats>({
    studentsActive: 0,
    teachersActive: 0,
    parentsActive: 0,
    adminsActive: 1,
  });

  // Calculate stats from list
  const calculateStats = (users: UserAccount[]) => {
    const s = {
      studentsActive: users.filter((u) => u.role === 'STUDENT' && u.status === 'ACTIVE').length,
      teachersActive: users.filter((u) => u.role === 'TEACHER' && u.status === 'ACTIVE').length,
      parentsActive: users.filter((u) => u.role === 'PARENT' && u.status === 'ACTIVE').length,
      adminsActive: Math.max(1, users.filter((u) => u.role === 'ADMIN' && u.status === 'ACTIVE').length),
    };
    setStats(s);
  };

  // Show transient alert message
  const showFeedback = (text: string, type: 'success' | 'error' = 'success') => {
    setFeedbackMessage({ text, type });
    setTimeout(() => {
      setFeedbackMessage(null);
    }, 4000);
  };

  // 1. Fetch real users from backend PostgreSQL on load
  const loadUsers = async () => {
    setLoading(true);
    try {
      const res = await fetchAPI<any>('/admin/users');
      if (res.success && res.data && Array.isArray(res.data.users)) {
        setUsersList(res.data.users);
        if (res.data.stats) {
          setStats(res.data.stats);
        } else {
          calculateStats(res.data.users);
        }
      }
    } catch (err: any) {
      console.error('Failed to load users:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (typeof window !== 'undefined') {
      const token = getStoredToken();
      const parsed = getStoredUser();

      if (!token || parsed?.role !== 'ADMIN') {
        clearAuthSession();
        router.replace('/login');
        return;
      }

      if (parsed) {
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
      }
    }

    loadUsers();
  }, []);

  const handleLogout = async () => {
    try {
      await fetchAPI('/auth/logout', { method: 'POST' });
    } catch {
      // Ignore network errors on signout
    }
    clearAuthSession();
    router.replace('/login');
  };

  // 2. CREATE USER (POST /api/v1/admin/users)
  const handleCreateUser = async (newUser: Partial<UserAccount> & { password?: string }) => {
    try {
      const res = await fetchAPI<any>('/admin/users', {
        method: 'POST',
        body: JSON.stringify(newUser),
      });

      if (res.success && res.data) {
        const created: UserAccount = res.data;
        const updated = [created, ...usersList];
        setUsersList(updated);
        calculateStats(updated);
        showFeedback(`User account ${created.firstName} ${created.lastName} (${created.userCode}) successfully created and saved in PostgreSQL!`);
      } else {
        showFeedback(res.error?.message || 'Failed to create user in database.', 'error');
      }
    } catch (err: any) {
      showFeedback(err.message || 'Connection error with API server.', 'error');
    }
  };

  // 3. EDIT USER (PUT /api/v1/admin/users/:id)
  const handleSaveEditUser = async (updatedUser: UserAccount) => {
    try {
      const res = await fetchAPI<any>(`/admin/users/${updatedUser.id}`, {
        method: 'PUT',
        body: JSON.stringify(updatedUser),
      });

      if (res.success && res.data) {
        const updated = usersList.map((u) => (u.id === updatedUser.id ? { ...u, ...res.data } : u));
        setUsersList(updated);
        calculateStats(updated);
        showFeedback(`User details for ${updatedUser.firstName} ${updatedUser.lastName} updated successfully!`);
      } else {
        showFeedback(res.error?.message || 'Failed to update user in database.', 'error');
      }
    } catch (err: any) {
      showFeedback(err.message || 'Error updating user.', 'error');
    }
  };

  // 4. TOGGLE STATUS (PATCH /api/v1/admin/users/:id/status)
  const handleToggleStatus = async (targetUser: UserAccount) => {
    try {
      const res = await fetchAPI<any>(`/admin/users/${targetUser.id}/status`, {
        method: 'PATCH',
      });

      if (res.success && res.data) {
        const newStatus = res.data.status as 'ACTIVE' | 'INACTIVE';
        const updated = usersList.map((u) => (u.id === targetUser.id ? { ...u, status: newStatus } : u));
        setUsersList(updated);
        calculateStats(updated);
        // Invalidate classes cache so classes view re-syncs immediately
        if (typeof window !== 'undefined') {
          localStorage.removeItem('lms_classes_cohorts_v1');
        }
        showFeedback(
          `Account for ${targetUser.firstName} ${targetUser.lastName} is now ${newStatus === 'ACTIVE' ? 'Activated' : 'Deactivated'}.`
        );
      } else {
        showFeedback(res.error?.message || 'Failed to change user status.', 'error');
      }
    } catch (err: any) {
      showFeedback(err.message || 'Error toggling user status.', 'error');
    }
  };

  // 5. DELETE USER (DELETE /api/v1/admin/users/:id)
  const handleDeleteUser = async (userId: string) => {
    try {
      const res = await fetchAPI<any>(`/admin/users/${userId}`, {
        method: 'DELETE',
      });

      if (res.success) {
        const updated = usersList.filter((u) => u.id !== userId);
        setUsersList(updated);
        calculateStats(updated);
        // Invalidate classes cache so deleted student disappears from all rosters immediately
        if (typeof window !== 'undefined') {
          localStorage.removeItem('lms_classes_cohorts_v1');
        }
        showFeedback('User account permanently deleted from database.');
      } else {
        showFeedback(res.error?.message || 'Failed to delete user.', 'error');
      }
    } catch (err: any) {
      showFeedback(err.message || 'Error deleting user.', 'error');
    }
  };

  // Filtered users calculation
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
          {/* Feedback alert banner */}
          {feedbackMessage && (
            <div
              className={`p-3.5 rounded-xl border text-xs font-semibold flex items-center justify-between transition-all ${
                feedbackMessage.type === 'success'
                  ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
                  : 'bg-rose-50 border-rose-200 text-rose-800'
              }`}
            >
              <span>{feedbackMessage.text}</span>
              <button
                onClick={() => setFeedbackMessage(null)}
                className="text-xs opacity-60 hover:opacity-100 cursor-pointer"
              >
                Dismiss
              </button>
            </div>
          )}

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
            onEditUser={(u) => setSelectedUserToEdit(u)}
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

      {/* 7. Edit User Modal Dialog */}
      <EditUserModal
        isOpen={selectedUserToEdit !== null}
        user={selectedUserToEdit}
        onClose={() => setSelectedUserToEdit(null)}
        onSave={handleSaveEditUser}
        onDelete={handleDeleteUser}
      />
    </div>
  );
}
