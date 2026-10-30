'use client';

import React from 'react';
import { User, Users, ChevronLeft, ChevronRight, Trash2 } from 'lucide-react';
import { UserAccount, UserRoleType } from './types';

interface UserTableProps {
  users: UserAccount[];
  totalUsersCount: number;
  loading?: boolean;
  currentPage?: number;
  totalPages?: number;
  onPageChange?: (page: number) => void;
  onEditUser?: (user: UserAccount) => void;
  onDeleteUser?: (user: UserAccount) => void;
  onToggleStatus?: (user: UserAccount) => void;
  onCreateClick?: () => void;
}

export const UserTable: React.FC<UserTableProps> = ({
  users,
  totalUsersCount,
  loading = false,
  currentPage = 1,
  totalPages = 1,
  onPageChange,
  onEditUser,
  onDeleteUser,
  onToggleStatus,
  onCreateClick,
}) => {
  const getRoleBadge = (role: UserRoleType) => {
    switch (role) {
      case 'STUDENT':
        return (
          <span className="px-3 py-1 rounded-full text-xs font-semibold bg-[var(--brand-soft,#F0EBFA)] text-[var(--brand-primary,#7655C9)]">
            Student
          </span>
        );
      case 'TEACHER':
        return (
          <span className="px-3 py-1 rounded-full text-xs font-semibold bg-[#FFF3E4] text-[#C88724]">
            Teacher
          </span>
        );
      case 'PARENT':
        return (
          <span className="px-3 py-1 rounded-full text-xs font-semibold bg-[#EAF5EE] text-[#25855A]">
            Parent
          </span>
        );
      case 'ADMIN':
        return (
          <span className="px-3 py-1 rounded-full text-xs font-semibold bg-[var(--brand-soft,#F0EBFA)] text-[var(--brand-primary,#7655C9)]">
            Administrator
          </span>
        );
      default:
        return (
          <span className="px-3 py-1 rounded-full text-xs font-semibold bg-[var(--brand-soft,#F0EBFA)] text-[var(--brand-primary,#7655C9)]">
            User
          </span>
        );
    }
  };

  const getAvatarBg = (role: UserRoleType) => {
    switch (role) {
      case 'STUDENT':
        return 'bg-[var(--brand-soft,#F0EBFA)] text-[var(--brand-primary,#7655C9)]';
      case 'TEACHER':
        return 'bg-[#FFF3E4] text-[#C88724]';
      case 'PARENT':
        return 'bg-[#EAF5EE] text-[#25855A]';
      case 'ADMIN':
        return 'bg-[var(--brand-soft,#F0EBFA)] text-[var(--brand-primary,#7655C9)]';
      default:
        return 'bg-[var(--brand-soft,#F0EBFA)] text-[var(--brand-primary,#7655C9)]';
    }
  };

  const getInitials = (first: string, last: string) => {
    return `${first?.[0] || 'U'}${last?.[0] || ''}`.toUpperCase();
  };

  return (
    <div className="bg-white rounded-2xl border border-[#EAE7F0] p-4 sm:p-7 shadow-sm flex flex-col gap-4 sm:gap-6 w-full max-w-full min-w-0 overflow-hidden">
      <div className="sm:hidden flex items-center justify-between px-1 text-[11px] text-[#777386] font-medium">
        <span>← Swipe horizontally to view full table details →</span>
      </div>
      {/* Table Scrollable Container */}
      <div className="w-full max-w-full min-w-0 overflow-x-auto rounded-xl">
        <table className="w-full min-w-[760px] text-left border-separate border-spacing-y-2.5">
          <thead>
            <tr className="text-[11px] font-bold text-[#777386] tracking-wider uppercase">
              <th className="pb-2 px-4">User ID & Name</th>
              <th className="pb-2 px-4">Email Address</th>
              <th className="pb-2 px-4">User Role</th>
              <th className="pb-2 px-4">Academic Allocation / Meta</th>
              <th className="pb-2 px-4 text-center">Account Status</th>
              <th className="pb-2 px-4 text-center">Actions</th>
            </tr>
          </thead>
          <tbody>
            {loading && users.length === 0 ? (
              Array.from({ length: 4 }).map((_, i) => (
                <tr key={`skel-${i}`} className="border border-[#F0EDF5] rounded-xl bg-white animate-pulse">
                  <td className="py-4 px-4">
                    <div className="flex items-center gap-3">
                      <div className="w-9 h-9 rounded-full bg-[#EAE7F0]" />
                      <div className="space-y-1.5">
                        <div className="h-4 w-28 bg-[#EAE7F0] rounded" />
                        <div className="h-3 w-16 bg-[#F2EFF7] rounded" />
                      </div>
                    </div>
                  </td>
                  <td className="py-4 px-4"><div className="h-3.5 w-36 bg-[#F2EFF7] rounded" /></td>
                  <td className="py-4 px-4"><div className="h-6 w-20 bg-[#F2EFF7] rounded-full" /></td>
                  <td className="py-4 px-4"><div className="h-4 w-28 bg-[#F2EFF7] rounded" /></td>
                  <td className="py-4 px-4 text-center"><div className="h-6 w-16 bg-[#EAF6EF]/50 rounded-full mx-auto" /></td>
                  <td className="py-4 px-4 text-center"><div className="h-7 w-20 bg-[#F2EFF7] rounded-lg mx-auto" /></td>
                </tr>
              ))
            ) : users.length === 0 ? (
              <tr>
                <td colSpan={6} className="py-16 text-center">
                  <div className="flex flex-col items-center justify-center gap-2.5">
                    <div className="w-13 h-13 rounded-2xl bg-[var(--brand-soft,#F0EBFA)] text-[var(--brand-primary,#7655C9)] flex items-center justify-center mb-1">
                      <Users size={24} className="stroke-[1.75]" />
                    </div>
                    <p className="font-bold text-base text-[#24212D]">
                      No user accounts registered yet
                    </p>
                    <p className="text-xs text-[#777386] max-w-md">
                      No user accounts registered. Click the "+ Create User" button above to register an account.
                    </p>
                    {onCreateClick && (
                      <button
                        onClick={onCreateClick}
                        className="mt-2 px-4 py-2 bg-[var(--brand-primary,#7655C9)] text-white rounded-xl text-xs font-bold hover:bg-[var(--brand-strong,#6543B5)] transition-colors"
                      >
                        + Create First User
                      </button>
                    )}
                  </div>
                </td>
              </tr>
            ) : (
              users.map((user) => {
                const isSuperAdmin = user.role === 'ADMIN' && user.userCode.includes('ADM-0001');
                const isActive = user.status === 'ACTIVE';

                return (
                  <tr
                    key={user.id}
                    className="group border border-[#F0EDF5] rounded-xl bg-white hover:bg-[#FAF9FD] transition-colors shadow-2xs"
                  >
                    {/* 1. Avatar + Name + User Code */}
                    <td className="py-3.5 px-4 rounded-l-xl border-y border-l border-[#F0EDF5]">
                      <div className="flex items-center gap-3">
                        <div
                          className={`w-9 h-9 rounded-full flex items-center justify-center font-bold text-xs shrink-0 ${getAvatarBg(
                            user.role
                          )}`}
                        >
                          {getInitials(user.firstName, user.lastName)}
                        </div>
                        <div className="flex flex-col min-w-0">
                          <span className="font-bold text-[13.5px] text-[#24212D] truncate">
                            {user.firstName} {user.lastName}
                          </span>
                          <span className="text-[11px] font-semibold text-[var(--brand-primary,#7655C9)] mt-0.5">
                            ID: {user.userCode}
                          </span>
                        </div>
                      </div>
                    </td>

                    {/* 2. Email Address */}
                    <td className="py-3.5 px-4 border-y border-[#F0EDF5] text-[12.5px] text-[#777386] whitespace-nowrap">
                      {user.email}
                    </td>

                    {/* 3. User Role */}
                    <td className="py-3.5 px-4 border-y border-[#F0EDF5] whitespace-nowrap">
                      {getRoleBadge(user.role)}
                    </td>

                    {/* 4. Academic Allocation / Meta */}
                    <td className="py-3.5 px-4 border-y border-[#F0EDF5]">
                      <div className="flex flex-col">
                        <span className="font-bold text-[12.5px] text-[#24212D]">
                          {user.allocationPrimary}
                        </span>
                        {user.allocationSecondary && (
                          <span
                            className={`text-[11px] mt-0.5 ${
                              user.allocationSecondary.includes('RFID UID') || user.allocationSecondary.includes('Digital QR')
                                ? 'text-[#218358] font-semibold'
                                : user.allocationSecondary.includes('Single Child')
                                ? 'text-[#6673CC] font-medium'
                                : user.allocationSecondary.includes('Suspended')
                                ? 'text-[#D95364] font-medium'
                                : 'text-[#777386]'
                            }`}
                          >
                            {user.allocationSecondary}
                          </span>
                        )}
                      </div>
                    </td>

                    {/* 5. Account Status */}
                    <td className="py-3.5 px-4 border-y border-[#F0EDF5] text-center whitespace-nowrap">
                      <span
                        className={`inline-flex items-center px-3 py-1 rounded-full text-xs font-semibold ${
                          isActive
                            ? 'bg-[#EAF6EF] text-[#218358]'
                            : 'bg-[#FCECEF] text-[#D95364]'
                        }`}
                      >
                        {isActive ? 'Active' : 'Inactive'}
                      </span>
                    </td>

                    {/* 6. Actions */}
                    <td className="py-3.5 px-4 rounded-r-xl border-y border-r border-[#F0EDF5] text-center whitespace-nowrap">
                      <div className="flex items-center justify-center gap-1.5">
                        <button
                          onClick={() => onEditUser?.(user)}
                          className="px-3 py-1 rounded-lg border border-[#EAE7F0] bg-white text-[#24212D] text-xs font-semibold hover:bg-[#F7F6FA] transition-colors"
                        >
                          Edit
                        </button>

                        {isSuperAdmin ? (
                          <button
                            disabled
                            title="Primary System Administrator cannot be deleted"
                            className="px-3 py-1 rounded-lg bg-[#F7F6FA] text-[#777386]/50 text-xs font-bold cursor-not-allowed"
                          >
                            Locked
                          </button>
                        ) : (
                          <button
                            onClick={() => onDeleteUser?.(user)}
                            title={`Permanently delete ${user.firstName} ${user.lastName} from database`}
                            className="px-3 py-1 rounded-lg bg-[#FCECEF] text-[#D95364] text-xs font-bold hover:bg-rose-100 transition-colors flex items-center gap-1 cursor-pointer"
                          >
                            <Trash2 size={13} />
                            <span>Delete</span>
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>

      {/* Pagination & Status Footer */}
      <div className="pt-2 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 text-xs text-[#777386]">
        <span>
          Showing {users.length > 0 ? (currentPage - 1) * 10 + 1 : 0} to{' '}
          {Math.min(currentPage * 10, totalUsersCount)} of {totalUsersCount} registered accounts across all roles
        </span>

        {/* Pagination Buttons */}
        <div className="flex items-center gap-1.5 self-end sm:self-auto">
          <button
            disabled={currentPage <= 1}
            onClick={() => onPageChange?.(currentPage - 1)}
            className="w-8 h-8 rounded-lg border border-[#EAE7F0] bg-white text-[#777386] hover:bg-[#F7F6FA] disabled:opacity-40 disabled:cursor-not-allowed flex items-center justify-center transition-colors"
            aria-label="Previous page"
          >
            <ChevronLeft size={15} />
          </button>

          {Array.from({ length: totalPages }, (_, i) => i + 1).map((p) => (
            <button
              key={p}
              onClick={() => onPageChange?.(p)}
              className={`w-8 h-8 rounded-lg text-xs font-bold flex items-center justify-center transition-colors ${
                p === currentPage
                  ? 'bg-[var(--brand-primary,#7655C9)] text-white shadow-2xs'
                  : 'bg-white border border-[#EAE7F0] text-[#24212D] hover:bg-[#F7F6FA]'
              }`}
            >
              {p}
            </button>
          ))}

          <button
            disabled={currentPage >= totalPages}
            onClick={() => onPageChange?.(currentPage + 1)}
            className="w-8 h-8 rounded-lg border border-[#EAE7F0] bg-white text-[#777386] hover:bg-[#F7F6FA] disabled:opacity-40 disabled:cursor-not-allowed flex items-center justify-center transition-colors"
            aria-label="Next page"
          >
            <ChevronRight size={15} />
          </button>
        </div>
      </div>
    </div>
  );
};

export default UserTable;
