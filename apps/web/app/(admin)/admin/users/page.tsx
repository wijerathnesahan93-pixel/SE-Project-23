'use client';

import React, { useState, useEffect } from 'react';
import dynamic from 'next/dynamic';
import { UserPlus, CheckCircle2, AlertCircle } from 'lucide-react';
import { fetchAPI, getCachedApiResponse, setCachedApiResponse } from '@/lib/api';
import { UserTable } from '@/components/admin/users/UserTable';
import { UserFilterBar } from '@/components/admin/users/UserFilterBar';
import { UserStatsCards } from '@/components/admin/users/UserStatsCards';
import type { UserAccount, UserStats } from '@/components/admin/users/types';
import type { DropdownClassOption, DropdownSubjectOption } from '@/components/admin/users/CreateUserModal';

const CreateUserModal = dynamic(
  () => import('@/components/admin/users/CreateUserModal').then((m) => m.CreateUserModal),
  { ssr: false }
);
const EditUserModal = dynamic(
  () => import('@/components/admin/users/EditUserModal').then((m) => m.EditUserModal),
  { ssr: false }
);
const DeleteUserConfirmModal = dynamic(
  () => import('@/components/admin/users/DeleteUserConfirmModal').then((m) => m.DeleteUserConfirmModal),
  { ssr: false }
);

interface SubjectOption extends DropdownSubjectOption {
  key_stage?: string;
  exam_board?: string;
  pathway?: string;
}

interface UsersInitDataResponse {
  users?: UserAccount[];
  stats?: UserStats;
  cohorts?: DropdownClassOption[];
  subjects?: SubjectOption[];
}

export default function UserManagementPage() {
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
  const [loading, setLoading] = useState(false);
  const [feedbackMessage, setFeedbackMessage] = useState<{ text: string; type: 'success' | 'error' } | null>(null);

  // Users and auxiliary dropdown lists (initialized cleanly for SSR parity, then hydrated in loadPageData)
  const [usersList, setUsersList] = useState<UserAccount[]>([]);
  const [classesList, setClassesList] = useState<DropdownClassOption[]>([]);
  const [subjectsList, setSubjectsList] = useState<SubjectOption[]>([]);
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

  // 1. Fetch all page data in a SINGLE combined HTTP request (Eliminating waterfall delays)
  const loadPageData = async () => {
    const cachedUsers = getCachedApiResponse<{ users: UserAccount[]; stats?: UserStats }>('/admin/users');
    const cachedClasses = getCachedApiResponse<{ cohorts: DropdownClassOption[] }>('/admin/classes');
    const cachedSubjects = getCachedApiResponse<{ subjects: SubjectOption[] }>('/admin/subjects');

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
      const res = await fetchAPI<UsersInitDataResponse>('/admin/users-init-data');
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
        }
        if (Array.isArray(subjects)) {
          setSubjectsList(subjects);
          setCachedApiResponse('/admin/subjects', { success: true, data: { subjects } });
        }
      }
    } catch (err: unknown) {
      console.error('Failed to load user management init data:', err);
    } finally {
      setLoading(false);
    }
  };

  const loadUsers = loadPageData;

  useEffect(() => {
    loadPageData();
  }, []);

  // 3. CREATE USER (POST /api/v1/admin/users)
  const handleCreateUser = async (newUser: Partial<UserAccount> & { 
    password?: string;
    classId?: string;
    subjectId?: string;
    linkedStudentId?: string;
  }): Promise<boolean> => {
    try {
      const res = await fetchAPI<UserAccount>('/admin/users', {
        method: 'POST',
        body: JSON.stringify(newUser),
      });

      if (res.success && res.data) {
        showFeedback(`User account ${res.data.firstName} ${res.data.lastName} (${res.data.userCode}) created successfully.`);
        setIsCreateModalOpen(false);
        await loadUsers();
        return true;
      } else {
        showFeedback(res.error?.message || 'Failed to create user account.', 'error');
        return false;
      }
    } catch (err: unknown) {
      showFeedback(
        err instanceof Error && err.message ? err.message : 'Connection error with API server.',
        'error'
      );
      return false;
    }
  };

  // 4. EDIT USER (PUT /api/v1/admin/users/:id)
  const handleSaveEditUser = async (updatedUser: UserAccount) => {
    try {
      const res = await fetchAPI<Partial<UserAccount>>(`/admin/users/${updatedUser.id}`, {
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
    } catch (err: unknown) {
      showFeedback(
        err instanceof Error && err.message ? err.message : 'Error updating user.',
        'error'
      );
    }
  };

  // 5. TOGGLE STATUS (PATCH /api/v1/admin/users/:id/status)
  const handleToggleStatus = async (targetUser: UserAccount) => {
    try {
      const nextIsActive = targetUser.status !== 'ACTIVE';
      const res = await fetchAPI<{ status: 'ACTIVE' | 'INACTIVE' }>(`/admin/users/${targetUser.id}/status`, {
        method: 'PATCH',
        body: JSON.stringify({ isActive: nextIsActive }),
      });

      if (res.success && res.data) {
        const newStatus = res.data.status;
        const updated = usersList.map((u) => (u.id === targetUser.id ? { ...u, status: newStatus } : u));
        setUsersList(updated);
        calculateStats(updated);
        showFeedback(
          `User account for ${targetUser.firstName} ${targetUser.lastName} is now ${newStatus}.`
        );
      } else {
        showFeedback('Failed to change user status.', 'error');
      }
    } catch {
      showFeedback('Network error while changing status.', 'error');
    }
  };

  // 6. DELETE USER (DELETE /api/v1/admin/users/:id)
  const handleDeleteUser = async (userId: string) => {
    try {
      setDeleteLoading(true);
      const res = await fetchAPI<unknown>(`/admin/users/${userId}`, {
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
    } catch (err: unknown) {
      showFeedback(
        err instanceof Error && err.message ? err.message : 'Error deleting user.',
        'error'
      );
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
    <>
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

          {/* 5. User Directory Table (paginated slice of 10 rows per page) */}
          <UserTable
            users={filteredUsers.slice((currentPage - 1) * 10, currentPage * 10)}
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
        subjectsList={subjectsList}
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
    </>
  );
}
