'use client';

import React, { useState, useEffect } from 'react';
import {
  Calendar as CalendarIcon,
  CheckCircle2,
  AlertTriangle,
  Clock,
  Download,
  Filter,
  FileText,
  ShieldCheck,
  ChevronLeft,
  ChevronRight,
} from 'lucide-react';
import { useParentContext } from '@/context/ParentContext';
import { ParentHeader } from '@/components/parent/ParentHeader';
import { apiRequest } from '@/lib/api';

export default function ParentAttendancePage() {
  const { selectedChild, selectedChildId } = useParentContext();

  const [attendanceData, setAttendanceData] = useState<any>(null);
  const [loading, setLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);

  const [statusFilter, setStatusFilter] = useState<string>('ALL');
  const [page, setPage] = useState<number>(1);
  const pageSize = 10;

  useEffect(() => {
    async function loadAttendance() {
      if (!selectedChildId) {
        setLoading(false);
        return;
      }

      try {
        setLoading(true);
        setError(null);
        const res = await apiRequest<any>(`/parent/children/${selectedChildId}/attendance`);
        if (res.success && res.data) {
          setAttendanceData(res.data);
        } else {
          setError(res.error?.message || 'Failed to load attendance logs.');
        }
      } catch (err: any) {
        setError(err.message || 'Network error fetching attendance.');
      } finally {
        setLoading(false);
      }
    }

    loadAttendance();
  }, [selectedChildId]);

  const summary = attendanceData?.summary;
  const allLogs = attendanceData?.dailyLogs || [];

  // Client-side status filtering
  const filteredLogs = allLogs.filter((log: any) => {
    if (statusFilter === 'ALL') return true;
    if (statusFilter === 'PRESENT') return log.status === 'Present';
    if (statusFilter === 'EXCUSED') return log.status === 'Excused';
    if (statusFilter === 'ABSENT') return log.status === 'Absent';
    return true;
  });

  const totalPages = Math.ceil(filteredLogs.length / pageSize) || 1;
  const paginatedLogs = filteredLogs.slice((page - 1) * pageSize, page * pageSize);

  const handleExportCSV = () => {
    if (!filteredLogs.length) return;
    const headers = ['Date', 'Session', 'Check-in Time', 'Terminal / Remarks', 'Status', 'Verification'];
    const rows = filteredLogs.map((l: any) => [
      `"${l.dateFormatted}"`,
      `"${l.session}"`,
      `"${l.checkInTime}"`,
      `"${l.terminalLocation}"`,
      `"${l.status}"`,
      `"${l.verificationMethod}"`,
    ]);
    const csvContent = 'data:text/csv;charset=utf-8,' + [headers.join(','), ...rows.map((r: string[]) => r.join(','))].join('\n');
    const encodedUri = encodeURI(csvContent);
    const link = document.createElement('a');
    link.setAttribute('href', encodedUri);
    link.setAttribute('download', `Attendance_${selectedChild?.fullName || 'Student'}_2026.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  return (
    <div className="flex flex-col min-h-screen">
      <ParentHeader
        breadcrumbCurrent="Student Attendance Records"
      />

      <main className="flex-1 p-4 sm:p-6 lg:p-8 max-w-7xl mx-auto w-full space-y-6">
        {/* Title & Student Tag */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h1 className="text-xl sm:text-2xl font-extrabold text-[#1F2937] tracking-tight">
              Student Attendance & Check-in Logs
            </h1>
            <p className="text-xs sm:text-sm text-gray-500 mt-1">
              Complete daily audit trail of turnstile scan records and attendance verification.
            </p>
          </div>

          <div className="flex items-center gap-2">
            <span className="px-3 py-1 rounded-full bg-[#F4F0FF] text-[#7655C9] font-bold text-xs border border-[#E8DEF8]">
              • {selectedChild?.fullName || 'Child'} - UID: {selectedChild?.rfidCardUid || '8849-2041-A'}
            </span>
          </div>
        </div>

        {/* 4 Top KPI Cards */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          {/* 1. Term Attendance */}
          <div className="bg-white p-4 sm:p-5 rounded-2xl border border-[#EAE7F0] shadow-2xs space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-bold text-gray-400 uppercase tracking-wider">
                Term 1 Attendance
              </span>
              <div className="w-6 h-6 rounded-full bg-emerald-50 text-emerald-600 flex items-center justify-center">
                <CheckCircle2 size={14} />
              </div>
            </div>
            <div className="flex items-baseline gap-2">
              <span className="text-2xl sm:text-3xl font-extrabold text-[#1F2937]">
                {summary?.attendancePercentage ?? 100}%
              </span>
              <span className="px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-700 text-[10px] font-bold">
                Target Met (&gt;80%)
              </span>
            </div>
            <p className="text-[11px] text-gray-400">
              {summary?.presentDays ?? 37} Present of {summary?.totalDaysHeld ?? 40} Days Held
            </p>
          </div>

          {/* 2. Exam Eligibility Policy */}
          <div className="bg-white p-4 sm:p-5 rounded-2xl border border-[#EAE7F0] shadow-2xs space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-bold text-gray-400 uppercase tracking-wider">
                Exam Eligibility Policy
              </span>
              <div className="w-6 h-6 rounded-full bg-emerald-50 text-emerald-600 flex items-center justify-center">
                <ShieldCheck size={14} />
              </div>
            </div>
            <div className="flex items-baseline gap-2">
              <span className="text-xl sm:text-2xl font-extrabold text-emerald-600">
                {summary?.isEligible ? 'ELIGIBLE' : 'AT RISK'}
              </span>
              <span className="px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-700 text-[10px] font-bold">
                Cleared
              </span>
            </div>
            <p className="text-[11px] text-gray-400">
              +{summary?.daysAboveCutoff ?? 5} Days above 80% cutoff
            </p>
          </div>

          {/* 3. Total Absences */}
          <div className="bg-white p-4 sm:p-5 rounded-2xl border border-[#EAE7F0] shadow-2xs space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-bold text-gray-400 uppercase tracking-wider">
                Total Absences
              </span>
              <div className="w-6 h-6 rounded-full bg-amber-50 text-amber-600 flex items-center justify-center">
                <AlertTriangle size={14} />
              </div>
            </div>
            <div className="flex items-baseline gap-2">
              <span className="text-2xl sm:text-3xl font-extrabold text-[#1F2937]">
                0{summary?.totalAbsences ?? 3} Days
              </span>
              <span className="text-xs font-semibold text-gray-400">
                {summary?.excusedAbsences ?? 2} Exc / {summary?.unexcusedAbsences ?? 1} Unex
              </span>
            </div>
            <p className="text-[11px] text-gray-400">
              Medical excuses registered
            </p>
          </div>

          {/* 4. Days Held */}
          <div className="bg-white p-4 sm:p-5 rounded-2xl border border-[#EAE7F0] shadow-2xs space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-bold text-gray-400 uppercase tracking-wider">
                Term 1 Days Held
              </span>
              <div className="w-6 h-6 rounded-full bg-purple-50 text-[#7655C9] flex items-center justify-center">
                <Clock size={14} />
              </div>
            </div>
            <div className="flex items-baseline gap-2">
              <span className="text-2xl sm:text-3xl font-extrabold text-[#1F2937]">
                {summary?.totalDaysHeld ?? 40} Days
              </span>
              <span className="px-2 py-0.5 rounded-full bg-purple-50 text-[#7655C9] text-[10px] font-bold">
                RFID Synced
              </span>
            </div>
            <p className="text-[11px] text-gray-400">
              Turnstiles verified active
            </p>
          </div>
        </div>

        {/* Filter Bar & CSV Export */}
        <div className="bg-white p-3.5 sm:p-4 rounded-2xl border border-[#EAE7F0] shadow-2xs flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-3">
            <select
              value={statusFilter}
              onChange={(e) => {
                setStatusFilter(e.target.value);
                setPage(1);
              }}
              className="px-3 py-2 rounded-xl border border-[#EAE7F0] bg-white text-xs font-semibold text-gray-700 outline-none focus:border-[#7655C9] cursor-pointer"
            >
              <option value="ALL">Status: All (Present & Absent)</option>
              <option value="PRESENT">Present Only</option>
              <option value="EXCUSED">Excused Only</option>
              <option value="ABSENT">Unexcused Absent Only</option>
            </select>
          </div>

          <button
            onClick={handleExportCSV}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl border border-[#EAE7F0] bg-white hover:bg-gray-50 text-gray-700 text-xs font-bold transition-all shadow-2xs cursor-pointer"
          >
            <Download size={14} />
            <span>Export Log (CSV)</span>
          </button>
        </div>

        {/* Attendance Log Table */}
        <div className="bg-white rounded-3xl border border-[#EAE7F0] p-5 sm:p-6 shadow-2xs space-y-4">
          <div className="border-b border-gray-100 pb-3">
            <h3 className="text-sm sm:text-base font-bold text-[#1F2937]">Daily Turnstile Attendance Logs</h3>
            <p className="text-xs text-gray-400">
              Complete automated gate check-in record captured for {selectedChild?.fullName || 'Student'}.
            </p>
          </div>

          {loading ? (
            <div className="space-y-3 py-4">
              <div className="h-12 bg-gray-100 animate-pulse rounded-xl" />
              <div className="h-12 bg-gray-100 animate-pulse rounded-xl" />
              <div className="h-12 bg-gray-100 animate-pulse rounded-xl" />
            </div>
          ) : filteredLogs.length === 0 ? (
            <div className="py-12 text-center text-gray-400 text-xs">
              No attendance records found matching the selected filter.
            </div>
          ) : (
            <div className="overflow-x-auto -mx-5 sm:mx-0">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="border-b border-gray-100 text-[#9CA3AF] text-[10px] font-bold uppercase tracking-wider">
                    <th className="py-3 px-3">Date</th>
                    <th className="py-3 px-3">Session</th>
                    <th className="py-3 px-3">Check-in Time</th>
                    <th className="py-3 px-3">Terminal Location</th>
                    <th className="py-3 px-3">Attendance Status</th>
                    <th className="py-3 px-3 text-right">Verification</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-50">
                  {paginatedLogs.map((log: any) => {
                    const isPresent = log.status === 'Present';
                    const isExcused = log.status === 'Excused';
                    const isAbsent = log.status === 'Absent';

                    return (
                      <tr
                        key={log.id}
                        className={`transition-colors ${
                          isExcused
                            ? 'bg-amber-50/50 hover:bg-amber-50'
                            : isAbsent
                            ? 'bg-rose-50/40 hover:bg-rose-50'
                            : 'hover:bg-[#FAF9FE]'
                        }`}
                      >
                        <td className="py-3.5 px-3 font-bold text-[#1F2937] whitespace-nowrap">
                          {log.dateFormatted}
                        </td>
                        <td className="py-3.5 px-3 text-gray-500 whitespace-nowrap">
                          {log.session}
                        </td>
                        <td className={`py-3.5 px-3 font-mono font-bold whitespace-nowrap ${
                          isPresent ? 'text-emerald-600' : 'text-gray-400'
                        }`}>
                          {log.checkInTime}
                        </td>
                        <td className="py-3.5 px-3 text-gray-700 whitespace-nowrap">
                          {log.terminalLocation}
                        </td>
                        <td className="py-3.5 px-3 whitespace-nowrap">
                          <span
                            className={`inline-block px-2.5 py-0.5 rounded-full text-[10px] font-bold ${
                              isPresent
                                ? 'bg-emerald-50 text-emerald-700'
                                : isExcused
                                ? 'bg-amber-100 text-amber-800'
                                : 'bg-rose-100 text-rose-800'
                            }`}
                          >
                            {log.status}
                          </span>
                        </td>
                        <td className="py-3.5 px-3 text-right whitespace-nowrap">
                          <span className={`text-[11px] font-medium ${
                            isExcused ? 'text-amber-800 font-bold underline' : 'text-gray-600'
                          }`}>
                            {log.verificationMethod}
                          </span>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}

          {/* Pagination & Policy Footnote */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-4 border-t border-gray-100">
            <span className="text-[11px] text-gray-400">
              Showing {(page - 1) * pageSize + 1} to {Math.min(page * pageSize, filteredLogs.length)} of {filteredLogs.length} turnstile logs
            </span>

            {totalPages > 1 && (
              <div className="flex items-center gap-1.5 self-end sm:self-auto">
                <button
                  disabled={page <= 1}
                  onClick={() => setPage(p => Math.max(1, p - 1))}
                  className="p-1.5 rounded-lg border border-gray-200 text-gray-500 hover:bg-gray-50 disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer"
                >
                  <ChevronLeft size={15} />
                </button>
                {Array.from({ length: totalPages }).map((_, idx) => (
                  <button
                    key={idx}
                    onClick={() => setPage(idx + 1)}
                    className={`w-7 h-7 rounded-lg text-xs font-bold transition-all cursor-pointer ${
                      page === idx + 1
                        ? 'bg-[#7655C9] text-white shadow-2xs'
                        : 'border border-gray-200 text-gray-700 hover:bg-gray-50'
                    }`}
                  >
                    {idx + 1}
                  </button>
                ))}
                <button
                  disabled={page >= totalPages}
                  onClick={() => setPage(p => Math.min(totalPages, p + 1))}
                  className="p-1.5 rounded-lg border border-gray-200 text-gray-500 hover:bg-gray-50 disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer"
                >
                  <ChevronRight size={15} />
                </button>
              </div>
            )}
          </div>

          {/* Attendance Policy Rule Banner */}
          <div className="p-3.5 rounded-2xl bg-[#F4F0FF]/60 border border-[#E8DEF8] text-xs text-[#5D3EA8]">
            <p className="text-gray-600 text-[11px] leading-relaxed">
              <strong>Attendance Policy Rule:</strong> Students must maintain minimum 80% attendance (
              {summary?.totalHeld
                ? `${Math.ceil(summary.totalHeld * 0.8)} of ${summary.totalHeld} days`
                : '80% of held days'}
              ) to qualify for physical term examinations. {selectedChild?.firstName || 'Student'} is currently{' '}
              {(summary?.attendancePercentage ?? 100) >= 80 ? 'eligible' : 'below threshold'} at{' '}
              {summary?.attendancePercentage ?? 100}%.
            </p>
          </div>
        </div>
      </main>
    </div>
  );
}
