'use client';

import React from 'react';
import { Search, ChevronDown, Filter as FilterIcon } from 'lucide-react';
import { UserRoleType, UserStatusType } from './types';

interface UserFilterBarProps {
  searchQuery: string;
  onSearchChange: (q: string) => void;
  selectedRole: string;
  onRoleChange: (role: string) => void;
  selectedStatus: string;
  onStatusChange: (status: string) => void;
  onApplyFilter?: () => void;
}

export const UserFilterBar: React.FC<UserFilterBarProps> = ({
  searchQuery,
  onSearchChange,
  selectedRole,
  onRoleChange,
  selectedStatus,
  onStatusChange,
  onApplyFilter,
}) => {
  return (
    <div className="bg-white rounded-2xl border border-[#EAE7F0] p-3 sm:p-4 shadow-sm flex flex-col lg:flex-row items-stretch lg:items-center justify-between gap-3">
      {/* Search Input Box */}
      <div className="flex-1 flex items-center gap-2.5 px-3.5 py-2.5 bg-[#F7F6FA] border border-[#EAE7F0] rounded-xl focus-within:border-[#7655C9] focus-within:bg-white focus-within:ring-2 focus-within:ring-[#7655C9]/10 transition-all">
        <Search size={16} className="text-[#777386] shrink-0" />
        <input
          type="text"
          value={searchQuery}
          onChange={(e) => onSearchChange(e.target.value)}
          placeholder="Search by name, user ID, email, or RFID UID..."
          className="w-full bg-transparent border-none outline-none text-xs text-[#24212D] placeholder-[#777386]"
        />
      </div>

      {/* Filter Controls Row */}
      <div className="flex flex-wrap sm:flex-nowrap items-center gap-2.5 shrink-0">
        {/* Role Select Dropdown */}
        <div className="relative flex-1 sm:flex-initial">
          <select
            value={selectedRole}
            onChange={(e) => onRoleChange(e.target.value)}
            className="appearance-none w-full sm:w-auto bg-white border border-[#EAE7F0] rounded-xl pl-3.5 pr-8 py-2.5 text-xs font-semibold text-[#24212D] cursor-pointer hover:bg-[#F7F6FA] focus:outline-none focus:border-[#7655C9] transition-colors"
          >
            <option value="ALL">Role: All Roles (Students, Teachers, Parents, Admins)</option>
            <option value="STUDENT">Role: Students Only</option>
            <option value="TEACHER">Role: Teachers Only</option>
            <option value="PARENT">Role: Parents Only</option>
            <option value="ADMIN">Role: Administrators Only</option>
          </select>
          <ChevronDown
            size={14}
            className="absolute right-3 top-1/2 -translate-y-1/2 text-[#777386] pointer-events-none"
          />
        </div>

        {/* Status Select Dropdown */}
        <div className="relative flex-1 sm:flex-initial">
          <select
            value={selectedStatus}
            onChange={(e) => onStatusChange(e.target.value)}
            className="appearance-none w-full sm:w-auto bg-white border border-[#EAE7F0] rounded-xl pl-3.5 pr-8 py-2.5 text-xs font-semibold text-[#24212D] cursor-pointer hover:bg-[#F7F6FA] focus:outline-none focus:border-[#7655C9] transition-colors"
          >
            <option value="ALL">Status: All Statuses</option>
            <option value="ACTIVE">Status: Active Accounts</option>
            <option value="INACTIVE">Status: Inactive / Suspended</option>
          </select>
          <ChevronDown
            size={14}
            className="absolute right-3 top-1/2 -translate-y-1/2 text-[#777386] pointer-events-none"
          />
        </div>

        {/* Filter Action Button */}
        <button
          onClick={onApplyFilter}
          className="px-5 py-2.5 bg-[#F0EBFA] text-[#7655C9] rounded-xl text-xs font-bold hover:bg-[#E5DBF5] transition-colors flex items-center justify-center gap-1.5 shrink-0"
        >
          <span>Filter</span>
        </button>
      </div>
    </div>
  );
};

export default UserFilterBar;
