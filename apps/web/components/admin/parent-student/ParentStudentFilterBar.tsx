'use client';

import React from 'react';
import { Search, ChevronDown, Filter, X } from 'lucide-react';

interface ParentStudentFilterBarProps {
  searchQuery: string;
  onSearchChange: (query: string) => void;
  selectedGroup: string;
  onGroupChange: (group: string) => void;
  groupOptions?: string[];
  onApplyFilter?: () => void;
  onClearFilters?: () => void;
}

export const ParentStudentFilterBar: React.FC<ParentStudentFilterBarProps> = ({
  searchQuery,
  onSearchChange,
  selectedGroup,
  onGroupChange,
  groupOptions = [
    'All Academic Groups',
    'Year 10-A Cambridge IGCSE',
    'Year 11-A Cambridge IGCSE',
    'Year 12-A Cambridge A Level',
    'Year 13-A Cambridge A Level',
  ],
  onApplyFilter,
  onClearFilters,
}) => {
  return (
    <div className="bg-white rounded-2xl border border-[#EAE7F0] p-3 shadow-2xs flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5 sm:gap-3 w-full max-w-full min-w-0">
      {/* Search Input Box */}
      <div className="relative flex-1 flex items-center bg-[#F7F6FA] border border-[#EAE7F0] rounded-xl px-3.5 py-2.5 transition-all focus-within:border-[var(--brand-primary,#7655C9)] focus-within:bg-white focus-within:ring-2 focus-within:ring-[var(--brand-ring,rgba(118,85,201,0.2))]">
        <Search size={16} className="text-[#777386] shrink-0 mr-2.5" />
        <input
          type="text"
          value={searchQuery}
          onChange={(e) => onSearchChange(e.target.value)}
          placeholder="Search by parent name, student name, student ID, or contact number..."
          className="w-full bg-transparent border-none outline-none text-xs text-[#24212D] placeholder-[#777386]"
        />
        {searchQuery ? (
          <button
            onClick={() => onSearchChange('')}
            className="p-1 rounded-md text-[#777386] hover:text-[#24212D] hover:bg-[#EAE7F0] transition-colors shrink-0"
            aria-label="Clear search"
          >
            <X size={14} />
          </button>
        ) : (
          <ChevronDown size={14} className="text-[#777386] shrink-0" />
        )}
      </div>

      {/* Group Selector Dropdown */}
      <div className="relative w-full sm:w-auto shrink-0 flex items-center">
        <select
          value={selectedGroup}
          onChange={(e) => onGroupChange(e.target.value)}
          className="appearance-none w-full bg-[#F7F6FA] border border-[#EAE7F0] hover:border-[#D1CBDD] focus:border-[var(--brand-primary,#7655C9)] focus:bg-white text-xs font-semibold text-[#24212D] rounded-xl px-3.5 py-2.5 pr-8 outline-none transition-all cursor-pointer"
        >
          {groupOptions.map((grp) => (
            <option key={grp} value={grp}>
              {grp.startsWith('Group:') ? grp : `Group: ${grp}`}
            </option>
          ))}
        </select>
        <ChevronDown size={14} className="text-[#777386] absolute right-3 pointer-events-none" />
      </div>

      {/* Filter Button */}
      <button
        onClick={onApplyFilter}
        className="w-full sm:w-auto px-5 py-2.5 bg-[var(--brand-soft,#F0EBFA)] hover:bg-[var(--brand-soft,#F0EBFA)] text-[var(--brand-primary,#7655C9)] text-xs font-semibold rounded-xl transition-colors flex items-center justify-center gap-1.5 shrink-0"
      >
        <Filter size={14} className="stroke-[2.2]" />
        <span>Filter</span>
      </button>

      {/* Clear Filters (if active) */}
      {(searchQuery || selectedGroup !== 'All Academic Groups') && onClearFilters && (
        <button
          onClick={onClearFilters}
          className="px-3 py-2 text-xs text-[#777386] hover:text-[#DC2626] font-medium transition-colors shrink-0"
        >
          Reset
        </button>
      )}
    </div>
  );
};
