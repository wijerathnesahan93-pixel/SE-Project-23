'use client';

import React, { useState } from 'react';
import { 
  Search, 
  Download, 
  Clock, 
  QrCode,
  AlertCircle, 
  CheckCircle2, 
  Edit3
} from 'lucide-react';
import { StudentAttendance } from './types';

interface StudentAttendanceTableProps {
  students: StudentAttendance[];
  classId: string;
  classNameTitle: string;
  activeFilter: 'ALL' | 'ELIGIBLE' | 'AT_RISK';
  onFilterChange: (filter: 'ALL' | 'ELIGIBLE' | 'AT_RISK') => void;
  onViewStudentLog: (student: StudentAttendance) => void;
  onRecordExcuse: (student: StudentAttendance) => void;
  onShowQrBadge?: (student: StudentAttendance) => void;
  onToggleStatus?: (student: StudentAttendance) => void;
  isLoading?: boolean;
}

export const StudentAttendanceTable: React.FC<StudentAttendanceTableProps> = ({
  students,
  classId,
  classNameTitle,
  activeFilter,
  onFilterChange,
  onViewStudentLog,
  onRecordExcuse,
  onShowQrBadge,
  onToggleStatus,
  isLoading = false,
}) => {
  const [searchTerm, setSearchTerm] = useState('');
  const [todayFilter] = useState<'ALL' | 'PRESENT' | 'ABSENT'>('ALL');

  // Filter students by search term, eligibility filter, and today status
  const filteredStudents = students.filter((s) => {
    // 1. Search term match
    const fullName = `${s.first_name} ${s.last_name}`.toLowerCase();
    const query = searchTerm.toLowerCase();
    const matchesSearch =
      fullName.includes(query) ||
      s.email.toLowerCase().includes(query) ||
      s.admissionNo.toLowerCase().includes(query) ||
      s.rfid_card_uid.toLowerCase().includes(query);

    if (!matchesSearch) return false;

    // 2. Active KPI filter
    if (activeFilter === 'ELIGIBLE' && s.eligibility !== 'ELIGIBLE') return false;
    if (activeFilter === 'AT_RISK' && s.eligibility !== 'AT_RISK') return false;

    // 3. Today status filter
    if (todayFilter === 'PRESENT' && s.today_status !== 'PRESENT') return false;
    if (todayFilter === 'ABSENT' && s.today_status !== 'ABSENT') return false;

    return true;
  });

  const handleExportCSV = async () => {
    try {
      const res = await fetch(`/api/v1/admin/attendance/export/${classId}`, {
        credentials: 'include',
      });
      if (!res.ok) return;
      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `${classNameTitle.replace(/\s+/g, '_')}_Attendance.csv`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
    } catch (err) {
      console.error('Failed to export CSV:', err);
    }
  };

  return (
    <div className="bg-white rounded-2xl border border-[#EAE7F0] shadow-2xs flex flex-col overflow-hidden">
      {/* Table Control Bar */}
      <div className="p-5 border-b border-[#F0EDF5] space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h3 className="text-base font-bold text-[#24212D]">
              Class Roster & Turnout Roster
            </h3>
            <p className="text-xs text-[#777386]">
              {classNameTitle} • {students.length} Enrolled Students
            </p>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handleExportCSV}
              className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl border border-[#EAE7F0] bg-white hover:bg-[#FAF9FD] text-xs font-bold text-[#24212D] transition-colors shadow-2xs"
            >
              <Download size={14} className="text-[#777386]" />
              Export Roster (CSV)
            </button>
          </div>
        </div>

        {/* Search & Filter Controls */}
        <div className="flex flex-col md:flex-row items-stretch md:items-center justify-between gap-3 pt-1">
          {/* Search Input */}
          <div className="relative flex-1 max-w-md">
            <Search size={15} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-[#9A96A8]" />
            <input
              type="text"
              placeholder="Search by student name, admission no, or QR code..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="w-full pl-10 pr-3.5 py-2 text-xs bg-[#FAF9FD] border border-[#EAE7F0] rounded-xl text-[#24212D] placeholder-[#9A96A8] focus:outline-none focus:border-[var(--brand-primary,#7655C9)] focus:bg-white transition-all"
            />
          </div>

          {/* Quick Filter Tabs */}
          <div className="flex items-center gap-1.5 overflow-x-auto pb-1 md:pb-0">
            <button
              type="button"
              onClick={() => onFilterChange('ALL')}
              className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all whitespace-nowrap ${
                activeFilter === 'ALL'
                  ? 'bg-[var(--brand-soft,#F0EBFA)] text-[var(--brand-primary,#7655C9)] ring-1 ring-[var(--brand-primary,#7655C9)]'
                  : 'bg-[#FAF9FD] text-[#555062] hover:bg-[#F0EDF5]'
              }`}
            >
              All ({students.length})
            </button>
            <button
              type="button"
              onClick={() => onFilterChange('ELIGIBLE')}
              className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all whitespace-nowrap ${
                activeFilter === 'ELIGIBLE'
                  ? 'bg-emerald-100 text-emerald-800 ring-1 ring-emerald-500'
                  : 'bg-[#FAF9FD] text-[#555062] hover:bg-[#F0EDF5]'
              }`}
            >
              Eligible ≥80% ({students.filter((s) => s.eligibility === 'ELIGIBLE').length})
            </button>
            <button
              type="button"
              onClick={() => onFilterChange('AT_RISK')}
              className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all whitespace-nowrap ${
                activeFilter === 'AT_RISK'
                  ? 'bg-amber-100 text-amber-800 ring-1 ring-amber-500'
                  : 'bg-[#FAF9FD] text-[#555062] hover:bg-[#F0EDF5]'
              }`}
            >
              At-Risk &lt;80% ({students.filter((s) => s.eligibility === 'AT_RISK').length})
            </button>
          </div>
        </div>
      </div>

      {/* Roster Table */}
      <div className="w-full max-w-full min-w-0 overflow-x-auto rounded-xl">
        <table className="w-full min-w-[640px] text-left border-collapse">
          <thead>
            <tr className="border-b border-[#F0EDF5] bg-[#FAF9FD]/60 text-[11px] font-bold text-[#777386] uppercase tracking-wider">
              <th className="py-3 px-3">Student</th>
              <th className="py-3 px-2.5">Student QR</th>
              <th className="py-3 px-2.5">Today</th>
              <th className="py-3 px-2.5">Turnout Rate</th>
              <th className="py-3 px-2.5">CAIE Eligibility</th>
              <th className="py-3 px-3 text-right">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#F0EDF5]">
            {isLoading ? (
              <tr>
                <td colSpan={6} className="py-12 text-center text-xs text-[#777386]">
                  <div className="w-6 h-6 border-2 border-[var(--brand-primary,#7655C9)] border-t-transparent rounded-full animate-spin mx-auto mb-2" />
                  Loading class attendance records...
                </td>
              </tr>
            ) : filteredStudents.length === 0 ? (
              <tr>
                <td colSpan={6} className="py-12 text-center text-xs text-[#777386]">
                  No students found matching your filters.
                </td>
              </tr>
            ) : (
              filteredStudents.map((student) => {
                const hasData = student.eligibility !== 'NO_DATA' && student.percentage !== null;
                const isEligible = student.eligibility === 'ELIGIBLE';
                const isPresentToday = student.today_status === 'PRESENT' || student.today_status === 'LATE';
                const todayBadge =
                  student.today_status === 'PRESENT'
                    ? { text: student.todayCheckInTime || 'Present', cls: 'bg-emerald-50 text-emerald-700 border-emerald-200 hover:bg-emerald-100', dot: 'bg-emerald-500 animate-pulse' }
                    : student.today_status === 'LATE'
                      ? { text: `Late (${student.todayCheckInTime || 'Marked'})`, cls: 'bg-amber-50 text-amber-800 border-amber-200 hover:bg-amber-100', dot: 'bg-amber-500' }
                      : student.today_status === 'EXCUSED'
                        ? { text: 'Excused', cls: 'bg-blue-50 text-blue-700 border-blue-200 hover:bg-blue-100', dot: 'bg-blue-500' }
                        : student.today_status === 'ABSENT'
                          ? { text: 'Absent', cls: 'bg-rose-50 text-rose-700 border-rose-200 hover:bg-rose-100', dot: 'bg-rose-500' }
                          : { text: 'Not Marked', cls: 'bg-gray-100 text-gray-600 border-gray-200 hover:bg-gray-200', dot: 'bg-gray-400' };

                return (
                  <tr key={student.student_id} className="hover:bg-[#FAF9FD] transition-colors group">
                    {/* Student Info */}
                    <td className="py-3 px-3">
                      <div className="flex items-center gap-2">
                        <div className="w-7 h-7 rounded-full bg-[var(--brand-soft,#F0EBFA)] text-[var(--brand-primary,#7655C9)] font-bold text-[11px] flex items-center justify-center shrink-0 border border-[var(--brand-border,#E0D5F7)]">
                          {student.first_name[0]}{student.last_name[0]}
                        </div>
                        <div className="min-w-0">
                          <div className="font-bold text-xs text-[#24212D] truncate">
                            {student.first_name} {student.last_name}
                          </div>
                          <div className="text-[10px] text-[#777386] flex items-center gap-1 truncate">
                            <span>{student.admissionNo}</span>
                            <span>•</span>
                            <span className="truncate max-w-[110px]">{student.email}</span>
                          </div>
                        </div>
                      </div>
                    </td>

                    {/* QR Code Tag */}
                    <td className="py-3 px-2.5 whitespace-nowrap">
                      <button
                        type="button"
                        onClick={() => onShowQrBadge?.(student)}
                        title="Click to view and print student QR Badge"
                        className="inline-flex items-center gap-1.5 px-2 py-1 rounded-lg bg-[var(--brand-soft,#F0EBFA)] hover:bg-[var(--brand-border,#E0D5F7)] border border-[var(--brand-border,#E0D5F7)] text-[var(--brand-primary,#7655C9)] text-[10px] font-mono font-bold transition-all cursor-pointer active:scale-95"
                      >
                        <QrCode size={11} className="text-[var(--brand-primary,#7655C9)]" />
                        <span>{student.rfid_card_uid}</span>
                      </button>
                    </td>

                    {/* Today's Check-in */}
                    <td className="py-3 px-2.5 whitespace-nowrap">
                      <button
                        type="button"
                        onClick={() => onToggleStatus?.(student)}
                        title={
                          isPresentToday
                            ? 'Marked Present today (Click to toggle status)'
                            : 'Click to mark Present today'
                        }
                        className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[10px] font-semibold border transition-all cursor-pointer hover:opacity-85 active:scale-95 ${todayBadge.cls}`}
                      >
                        <span className={`w-1.5 h-1.5 rounded-full ${todayBadge.dot}`} />
                        {todayBadge.text}
                      </button>
                    </td>

                    {/* Turnout Rate */}
                    <td className="py-3 px-2.5">
                      <div className="w-24 space-y-1">
                        <div className="flex items-center justify-between text-[10px]">
                          <span className="font-bold text-[#24212D]">
                            {hasData ? `${student.percentage}%` : 'No Data'}
                          </span>
                          <span className="text-[#777386]">
                            {student.attended_days}/{student.eligible_days ?? student.total_days}
                          </span>
                        </div>
                        <div className="w-full bg-[#EAE7F0] h-1.5 rounded-full overflow-hidden">
                          <div
                            className={`h-full rounded-full transition-all duration-300 ${
                              !hasData ? 'bg-slate-300' : isEligible ? 'bg-emerald-500' : 'bg-amber-500'
                            }`}
                            style={{ width: `${hasData ? Math.min(student.percentage ?? 0, 100) : 0}%` }}
                          />
                        </div>
                      </div>
                    </td>

                    {/* CAIE Eligibility */}
                    <td className="py-3 px-2.5 whitespace-nowrap">
                      {!hasData ? (
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-slate-100 text-slate-700 border border-slate-200">
                          No Data
                        </span>
                      ) : isEligible ? (
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-50 text-emerald-700 border border-emerald-200">
                          <CheckCircle2 size={11} className="text-emerald-600" />
                          Eligible
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-amber-50 text-amber-700 border border-amber-300">
                          <AlertCircle size={11} className="text-amber-600" />
                          At-Risk
                        </span>
                      )}
                    </td>

                    {/* Actions */}
                    <td className="py-3 px-3 text-right whitespace-nowrap">
                      <div className="flex items-center justify-end gap-1">
                        <button
                          type="button"
                          onClick={() => onViewStudentLog(student)}
                          title="View Attendance Log"
                          className="inline-flex items-center gap-1 px-2 py-1 rounded-lg border border-[#EAE7F0] bg-white hover:bg-[var(--brand-soft,#F0EBFA)] hover:text-[var(--brand-primary,#7655C9)] hover:border-[var(--brand-primary,#7655C9)] text-[11px] font-semibold text-[#555062] transition-colors shadow-2xs"
                        >
                          <Clock size={11} />
                          Log
                        </button>

                        <button
                          type="button"
                          onClick={() => onRecordExcuse(student)}
                          title="Record Manual Attendance or Excuse"
                          className="inline-flex items-center gap-1 px-2 py-1 rounded-lg border border-[#EAE7F0] bg-white hover:bg-gray-50 text-[11px] font-semibold text-[#555062] transition-colors shadow-2xs"
                        >
                          <Edit3 size={11} />
                          Excuse
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>

      {/* Table Footer */}
      <div className="p-4 bg-[#FAF9FD]/50 border-t border-[#F0EDF5] flex flex-col sm:flex-row items-center justify-between text-xs text-[#777386] gap-2">
        <span>
          Showing {filteredStudents.length} of {students.length} students enrolled in this class
        </span>
        <div className="flex items-center gap-4 text-[11px]">
          <span className="flex items-center gap-1.5">
            <span className="w-2 h-2 rounded-full bg-emerald-500" />
            ≥80% Cambridge Examination Qualification
          </span>
          <span className="flex items-center gap-1.5">
            <span className="w-2 h-2 rounded-full bg-amber-500" />
            &lt;80% At-Risk Student Advisory Required
          </span>
        </div>
      </div>
    </div>
  );
};
