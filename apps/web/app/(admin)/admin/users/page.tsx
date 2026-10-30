'use client';

import React, { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { AdminHeader } from '@/components/admin/AdminHeader';
import { AdminSidebar } from '@/components/admin/AdminSidebar';
import {
  UserTable,
  UserFilterBar,
  UserStatsCards,
  CreateUserModal,
  EditUserModal,
  DeleteUserConfirmModal,
  UserAccount,
  UserStats,
} from '@/components/admin/users';
import { AdminUserProfile } from '@/components/admin/types';
import { fetchAPI, getCachedApiResponse, setCachedApiResponse, invalidateApiCache } from '@/lib/api';
import { getStoredToken, getStoredUser, clearAuthSession } from '@/lib/auth';
import { Plus, UserPlus, CheckCircle2, AlertCircle } from 'lucide-react';

export default function UserManagementPage() {
  const router = useRouter();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  // Admin user state for header
  const [adminUser, setAdminUser] = useState<AdminUserProfile>({
    initials: 'AD',
    fullName: 'A. Dharmasiri',
    roleTitle: 'System Administrator',
    portalRole: 'Admin',
  });

  // Modal dialog states
  const [isCreateModalOpen, setIsCreateModalOpen] = useState(false);
  const [selectedUserToEdit, setSelectedUserToEdit] = useState<UserAccount | null>(null);
  const [userToDelete, setUserToDelete] = useState<UserAccount | null>(null);
  const [deleteLoading, setDeleteLoading] = useState(false);

  // Search & Filter state
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedRole, setSelectedRole] = useState('ALL');
  const [selectedStatus, setSelectedStatus] = useState('ALL');
  const [currentPage, setCurrentPage] = useState(1);
  const [loading, setLoading] = useState(() => {
    const cached = getCachedApiResponse<any>('/admin/users');
    return !Array.isArray(cached?.data?.users) || cached.data.users.length === 0;
  });
  const [feedbackMessage, setFeedbackMessage] = useState<{ text: string; type: 'success' | 'error' } | null>(null);

  // Users and auxiliary dropdown lists (hydrated from in-memory SWR cache for instant 0ms navigation)
  const [usersList, setUsersList] = useState<UserAccount[]>(() => {
    const cached = getCachedApiResponse<any>('/admin/users');
    return Array.isArray(cached?.data?.users) ? cached.data.users : [];
  });
  const [classesList, setClassesList] = useState<any[]>(() => {
    const cached = getCachedApiResponse<any>('/admin/classes');
    return Array.isArray(cached?.data?.cohorts) ? cached.data.cohorts : [];
  });
  const [subjectsList, setSubjectsList] = useState<any[]>(() => {
    const cached = getCachedApiResponse<any>('/admin/subjects');
    return Array.isArray(cached?.data?.subjects) ? cached.data.subjects : [];
  });
  const [stats, setStats] = useState<UserStats>(() => {
    const cached = getCachedApiResponse<any>('/admin/users');
    if (cached?.data?.stats) {
      return cached.data.stats;
    }
    return {
      studentsActive: 0,
      teachersActive: 0,
      parentsActive: 0,
      adminsActive: 1,
    };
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

  // 1. Fetch all page data in a SINGLE combined HTTP request (Eliminating waterfall delays)
  const loadPageData = async () => {
    const cachedUsers = getCachedApiResponse<any>('/admin/users');
    const cachedClasses = getCachedApiResponse<any>('/admin/classes');
    const cachedSubjects = getCachedApiResponse<any>('/admin/subjects');

    if (cachedUsers?.data?.users) {
      setUsersList(cachedUsers.data.users);
      if (cachedUsers.data.stats) {
        setStats(cachedUsers.data.stats);
      } else {
        calculateStats(cachedUsers.data.users);
      }
      setLoading(false);
    } else {
      setLoading(true);
    }

    if (cachedClasses?.data?.cohorts) {
      setClassesList(cachedClasses.data.cohorts);
    }
    if (cachedSubjects?.data?.subjects) {
      setSubjectsList(cachedSubjects.data.subjects);
    }

    try {
      const res = await fetchAPI<any>('/admin/users-init-data');
      if (res.success && res.data) {
        const { users, stats: newStats, cohorts, subjects } = res.data;
        if (Array.isArray(users)) {
          setUsersList(users);
          setCachedApiResponse('/admin/users', { success: true, data: { users, stats: newStats } });
        }
        if (newStats) {
          setStats(newStats);
        } else if (Array.isArray(users)) {
          calculateStats(users);
        }
        if (Array.isArray(cohorts)) {
          setClassesList(cohorts);
          setCachedApiResponse('/admin/classes', { success: true, data: { cohorts } });
        }
        if (Array.isArray(subjects)) {
          setSubjectsList(subjects);
          setCachedApiResponse('/admin/subjects', { success: true, data: { subjects } });
        }
      }
    } catch (err: any) {
      console.error('Failed to load user management init data:', err);
    } finally {
      setLoading(false);
    }
  };

  const loadUsers = loadPageData;
  const loadAuxiliaryData = () => {};

  useEffect(() => {
    if (typeof window !== 'undefined') {
      const token = getStoredToken();
      const parsed = getStoredUser();
      const isPreview = window.location.search.includes('preview=true');

      if (!isPreview && (!token || parsed?.role !== 'ADMIN')) {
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

    loadPageData();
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

  // 3. CREATE USER (POST /api/v1/admin/users)
  const handleCreateUser = async (newUser: Partial<UserAccount> & { 
    password?: string;
    classId?: string;
    subjectId?: string;
    linkedStudentId?: string;
  }) => {
    try {
      const res = await fetchAPI<any>('/admin/users', {
        method: 'POST',
        body: JSON.stringify(newUser),
      });

      if (res.success && res.data) {
        showFeedback(`User account ${res.data.firstName} ${res.data.lastName} (${res.data.userCode}) successfully created and saved in PostgreSQL!`);
        setIsCreateModalOpen(false);
        await loadUsers();
      } else {
        showFeedback(res.error?.message || 'Failed to create user in database.', 'error');
      }
    } catch (err: any) {
      showFeedback(err.message || 'Connection error with API server.', 'error');
    }
  };

  // 4. EDIT USER (PUT /api/v1/admin/users/:id)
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

  // 5. TOGGLE STATUS (PATCH /api/v1/admin/users/:id/status)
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
        showFeedback(
          `User account for ${targetUser.firstName} ${targetUser.lastName} is now ${newStatus}.`
        );
      } else {
        showFeedback('Failed to change user status.', 'error');
      }
    } catch (err: any) {
      showFeedback('Network error while changing status.', 'error');
    }
  };

  // 6. DELETE USER (DELETE /api/v1/admin/users/:id)
  const handleDeleteUser = async (userId: string) => {
    try {
      setDeleteLoading(true);
      const res = await fetchAPI<any>(`/admin/users/${userId}`, {
        method: 'DELETE',
      });

      if (res.success) {
        const deletedUser = usersList.find((u) => u.id === userId);
        const updated = usersList.filter((u) => u.id !== userId);
        setUsersList(updated);
        calculateStats(updated);
        setUserToDelete(null);
        showFeedback(
          `User account ${deletedUser ? `${deletedUser.firstName} ${deletedUser.lastName} (${deletedUser.userCode})` : ''} permanently deleted from database.`
        );
      } else {
        showFeedback(res.error?.message || 'Failed to delete user.', 'error');
      }
    } catch (err: any) {
      showFeedback(err.message || 'Error deleting user.', 'error');
    } finally {
      setDeleteLoading(false);
    }
  };

  // Client-side filtering
  const filteredUsers = usersList.filter((user) => {
    // Role filter
    if (selectedRole !== 'ALL' && user.role !== selectedRole) {
      return false;
    }
    // Status filter
    if (selectedStatus !== 'ALL' && user.status !== selectedStatus) {
      return false;
    }
    // Search query (names, email, code, RFID)
    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase();
      const matchName = `${user.firstName} ${user.lastName}`.toLowerCase().includes(q);
      const matchEmail = user.email.toLowerCase().includes(q);
      const matchCode = user.userCode.toLowerCase().includes(q);
      const matchAlloc = (user.allocationPrimary || '').toLowerCase().includes(q);
      const matchRfid = (user.rfidUid || '').toLowerCase().includes(q);
      return matchName || matchEmail || matchCode || matchAlloc || matchRfid;
    }
    return true;
  });

  return (
    <div className="min-h-screen bg-[#F7F6FA] w-full max-w-full overflow-x-hidden">
      {/* 1. Global Navigation Sidebar */}
      <AdminSidebar
        mobileOpen={mobileMenuOpen}
        onCloseMobile={() => setMobileMenuOpen(false)}
        activeRoute="/admin/users"
        onLogout={handleLogout}
      />

      <div className="lg:pl-[240px] flex flex-col min-h-screen w-full max-w-full min-w-0 overflow-x-hidden">
        {/* 2. Global Header */}
        <AdminHeader
          user={adminUser}
          onOpenMobileMenu={() => setMobileMenuOpen(true)}
        />

        {/* Transient Feedback Banner */}
        {feedbackMessage && (
          <div className="fixed top-20 right-6 z-50 animate-in fade-in slide-in-from-top-4 duration-200">
            <div
              className={`flex items-center gap-2.5 px-4 py-3 rounded-2xl shadow-lg border text-xs font-semibold ${
                feedbackMessage.type === 'success'
                  ? 'bg-emerald-50 text-emerald-800 border-emerald-200'
                  : 'bg-rose-50 text-rose-800 border-rose-200'
              }`}
            >
              {feedbackMessage.type === 'success' ? (
                <CheckCircle2 size={16} className="text-emerald-600 shrink-0" />
              ) : (
                <AlertCircle size={16} className="text-rose-600 shrink-0" />
              )}
              <span>{feedbackMessage.text}</span>
            </div>
          </div>
        )}

        <main className="flex-1 p-4 sm:p-7 max-w-7xl w-full mx-auto flex flex-col gap-6 min-w-0">
          {/* Page Title & Quick Action */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div>
              <h1 className="text-2xl sm:text-3xl font-extrabold text-[#24212D] tracking-tight">
                User Management
              </h1>
            </div>

            <button
              onClick={() => setIsCreateModalOpen(true)}
              className="flex items-center justify-center gap-2 px-4 py-2.5 bg-[var(--brand-primary,#7655C9)] hover:bg-[var(--brand-strong,#6543B5)] text-white rounded-xl text-xs font-bold transition-all shadow-sm active:scale-95 w-full sm:w-auto shrink-0"
            >
              <UserPlus size={16} />
              <span>Register New User</span>
            </button>
          </div>

          {/* 3. 4 User Statistics Cards (with shimmer skeleton during cold load) */}
          <UserStatsCards stats={stats} loading={loading && usersList.length === 0} />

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
            loading={loading}
            totalUsersCount={filteredUsers.length}
            currentPage={currentPage}
            totalPages={Math.max(1, Math.ceil(filteredUsers.length / 10))}
            onPageChange={setCurrentPage}
            onEditUser={(u) => setSelectedUserToEdit(u)}
            onDeleteUser={(u) => setUserToDelete(u)}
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
        classesList={classesList}
        subjectsList={subjectsList}
        studentsList={usersList.filter((u) => u.role === 'STUDENT')}
      />

      {/* 7. Edit User Modal Dialog */}
      <EditUserModal
        isOpen={selectedUserToEdit !== null}
        user={selectedUserToEdit}
        onClose={() => setSelectedUserToEdit(null)}
        onSave={handleSaveEditUser}
        onDelete={handleDeleteUser}
      />

      {/* 8. Delete User Confirmation Modal */}
      <DeleteUserConfirmModal
        isOpen={userToDelete !== null}
        user={userToDelete}
        onClose={() => setUserToDelete(null)}
        onConfirm={handleDeleteUser}
        loading={deleteLoading}
      />
    </div>
  );
}
