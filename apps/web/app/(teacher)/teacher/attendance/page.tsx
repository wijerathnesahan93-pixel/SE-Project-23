'use client';

import React, { useState, useEffect, useCallback, useRef } from 'react';
import { Users, CheckCircle2, AlertTriangle, Calendar, Search } from 'lucide-react';
import { TeacherHeader } from '@/components/teacher';
import { fetchAPI } from '@/lib/api';

interface AttendanceGroupOption {
  id: string;
  name: string;
}

interface AttendanceTermOption {
  id: string;
  name: string;
}

interface AttendanceStudentRow {
  studentId: string;
  fullName: string;
  studentCode: string;
  email: string;
  presentDays: number;
  lateDays?: number;
  absentDays: number;
  excusedDays: number;
  eligibleDays?: number;
  totalDays: number;
  attendancePercentage: number | null;
  displayRate?: string;
  eligibilityStatus?: 'ELIGIBLE' | 'AT_RISK' | 'NO_DATA';
  isEligible: boolean;
}

interface TeacherAttendanceData {
  selectedGroupId?: string;
  selectedTermId?: string;
  selectedGroupName?: string;
  selectedTermName?: string;
  groups: AttendanceGroupOption[];
  terms: AttendanceTermOption[];
  summary?: {
    totalStudents?: number;
    averageAttendancePercentage?: number | null;
    eligibleCount?: number;
    below80Count?: number;
    noDataCount?: number;
  };
  students: AttendanceStudentRow[];
}

export default function TeacherAttendancePage() {
  const [groupId, setGroupId] = useState('');
  const [termId, setTermId] = useState('');
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);
  const [data, setData] = useState<TeacherAttendanceData | null>(null);
  const [error, setError] = useState<string | null>(null);

  const attendanceSeqRef = useRef(0);

  const loadAttendance = useCallback(async (gId?: string, tId?: string, signal?: AbortSignal) => {
    const requestSeq = ++attendanceSeqRef.current;
    setLoading(true);
    setError(null);
    try {
      const params = new URLSearchParams();
      if (gId) params.set('groupId', gId);
      if (tId) params.set('termId', tId);
      const qs = params.toString() ? `?${params.toString()}` : '';
      const res = await fetchAPI<TeacherAttendanceData>(
        `/teacher/attendance${qs}`,
        signal ? { signal } : {}
      );
      if (signal?.aborted || requestSeq !== attendanceSeqRef.current) return;
      if (res.success && res.data) {
        setData(res.data);
        if (!gId && res.data.selectedGroupId) setGroupId(res.data.selectedGroupId);
        if (!tId && res.data.selectedTermId) setTermId(res.data.selectedTermId);
      } else if (res.error?.code !== 'ABORTED') {
        setError(res.error?.message || 'Unable to load class attendance.');
      }
    } catch {
      if (!signal?.aborted && requestSeq === attendanceSeqRef.current) {
        setError('Network error loading attendance summary.');
      }
    } finally {
      if (!signal?.aborted && requestSeq === attendanceSeqRef.current) {
        setLoading(false);
      }
    }
  }, []);

  useEffect(() => {
    const controller = new AbortController();
    loadAttendance(undefined, undefined, controller.signal);
    return () => controller.abort();
  }, [loadAttendance]);

  const students = (data?.students || []).filter((s) => {
    if (!search.trim()) return true;
    const q = search.trim().toLowerCase();
    return (
      s.fullName.toLowerCase().includes(q) ||
      s.studentCode.toLowerCase().includes(q) ||
      s.email.toLowerCase().includes(q)
    );
  });

  return (
    <div className="flex flex-col min-h-screen bg-[#F8F9FC]">
      <TeacherHeader
        breadcrumbCurrent="Class Attendance"
        searchPlaceholder="Search student name or ID..."
        onSearchChange={setSearch}
      />

      <main className="p-4 sm:p-6 lg:p-8 space-y-6 max-w-7xl w-full mx-auto">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h1 className="text-xl font-extrabold text-[#24212D]">
              Assigned Class Attendance & Term Summary
            </h1>
            <p className="text-xs text-[#777386] mt-0.5">
              Monitor term attendance rates and 80% examination qualification across your assigned
              academic groups.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <select
              value={groupId}
              onChange={(e) => {
                const next = e.target.value;
                setGroupId(next);
                loadAttendance(next, termId);
              }}
              className="px-3 py-2 rounded-xl border border-[#EAE7F0] bg-white text-xs font-bold text-[#24212D] outline-none focus:border-[#7655C9]"
            >
              {(data?.groups || []).length === 0 ? (
                <option value="">No Assigned Groups</option>
              ) : (
                (data?.groups || []).map((g) => (
                  <option key={g.id} value={g.id}>
                    {g.name}
                  </option>
                ))
              )}
            </select>

            <select
              value={termId}
              onChange={(e) => {
                const next = e.target.value;
                setTermId(next);
                loadAttendance(groupId, next);
              }}
              className="px-3 py-2 rounded-xl border border-[#EAE7F0] bg-white text-xs font-bold text-[#24212D] outline-none focus:border-[#7655C9]"
            >
              {(data?.terms || []).map((t) => (
                <option key={t.id} value={t.id}>
                  {t.name}
                </option>
              ))}
            </select>
          </div>
        </div>

        {/* Summary KPI Cards */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <div className="bg-white p-4 rounded-2xl border border-[#EAE7F0] shadow-2xs">
            <div className="flex items-center justify-between text-[#777386] text-xs font-semibold">
              <span>Enrolled Students</span>
              <Users size={16} className="text-[#7655C9]" />
            </div>
            <p className="text-2xl font-extrabold text-[#24212D] mt-2">
              {data?.summary?.totalStudents ?? 0}
            </p>
          </div>

          <div className="bg-white p-4 rounded-2xl border border-[#EAE7F0] shadow-2xs">
            <div className="flex items-center justify-between text-[#777386] text-xs font-semibold">
              <span>Term Attendance Avg</span>
              <Calendar size={16} className="text-[#7655C9]" />
            </div>
            <p className="text-2xl font-extrabold text-[#24212D] mt-2">
              {data?.summary?.averageAttendancePercentage !== null &&
              data?.summary?.averageAttendancePercentage !== undefined
                ? `${data.summary.averageAttendancePercentage}%`
                : 'No Data'}
            </p>
          </div>

          <div className="bg-white p-4 rounded-2xl border border-[#EAE7F0] shadow-2xs">
            <div className="flex items-center justify-between text-[#777386] text-xs font-semibold">
              <span>Qualified (&ge; 80%)</span>
              <CheckCircle2 size={16} className="text-emerald-600" />
            </div>
            <p className="text-2xl font-extrabold text-emerald-700 mt-2">
              {data?.summary?.eligibleCount ?? 0}
            </p>
          </div>

          <div className="bg-white p-4 rounded-2xl border border-[#EAE7F0] shadow-2xs">
            <div className="flex items-center justify-between text-[#777386] text-xs font-semibold">
              <span>Below 80% Advisory</span>
              <AlertTriangle size={16} className="text-rose-500" />
            </div>
            <p className="text-2xl font-extrabold text-rose-600 mt-2">
              {data?.summary?.below80Count ?? 0}
            </p>
          </div>
        </div>

        {/* Student Attendance Roster */}
        <div className="bg-white rounded-2xl border border-[#EAE7F0] shadow-2xs overflow-hidden">
          <div className="px-5 py-4 border-b border-[#EAE7F0] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <h2 className="text-sm font-bold text-[#24212D]">
                {data?.selectedGroupName || 'Assigned Class'} — {data?.selectedTermName || 'Term'}
              </h2>
              <p className="text-[11px] text-[#777386]">
                Read-only attendance summary synced from academy QR attendance logs
              </p>
            </div>
            <div className="relative w-full sm:w-64">
              <Search
                size={14}
                className="absolute left-3 top-1/2 -translate-y-1/2 text-[#777386]"
              />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Filter students..."
                className="w-full pl-9 pr-3 py-1.5 text-xs border border-[#EAE7F0] rounded-xl bg-[#F7F6FA] outline-none focus:bg-white focus:border-[#7655C9]"
              />
            </div>
          </div>

          {error ? (
            <div className="p-8 text-center text-xs text-rose-600 font-semibold">{error}</div>
          ) : loading ? (
            <div className="p-8 text-center text-xs text-[#777386]">
              Loading class attendance summary...
            </div>
          ) : students.length === 0 ? (
            <div className="p-8 text-center text-xs text-[#777386]">
              No students found for the selected academic group.
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="bg-[#FAF9FD] text-[11px] font-bold uppercase text-[#777386] border-b border-[#EAE7F0]">
                    <th className="py-3 px-4">Student</th>
                    <th className="py-3 px-4">Present</th>
                    <th className="py-3 px-4">Late</th>
                    <th className="py-3 px-4">Absent</th>
                    <th className="py-3 px-4">Excused</th>
                    <th className="py-3 px-4">Eligible</th>
                    <th className="py-3 px-4">Term Rate</th>
                    <th className="py-3 px-4">Standing</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#F0EDF5] text-xs">
                  {students.map((st) => {
                    const hasData = st.eligibilityStatus !== 'NO_DATA' && st.attendancePercentage !== null && (st.eligibleDays ?? st.totalDays) > 0;
                    return (
                    <tr key={st.studentId} className="hover:bg-[#FAF9FD] transition-colors">
                      <td className="py-3 px-4">
                        <div className="font-bold text-[#24212D]">{st.fullName}</div>
                        <div className="text-[11px] text-[#777386]">{st.studentCode}</div>
                      </td>
                      <td className="py-3 px-4 font-bold text-emerald-700">{st.presentDays}</td>
                      <td className="py-3 px-4 font-semibold text-amber-700">{st.lateDays ?? 0}</td>
                      <td className="py-3 px-4 font-bold text-rose-600">{st.absentDays}</td>
                      <td className="py-3 px-4 font-semibold text-blue-600">{st.excusedDays}</td>
                      <td className="py-3 px-4 font-semibold text-[#24212D]">{st.eligibleDays ?? st.totalDays}</td>
                      <td className="py-3 px-4 font-extrabold text-[#24212D]">
                        {hasData ? `${st.attendancePercentage}%` : 'No Data'}
                      </td>
                      <td className="py-3 px-4">
                        {!hasData ? (
                          <span className="px-2.5 py-1 rounded-full text-[10px] font-bold bg-gray-100 text-gray-600">
                            No Data
                          </span>
                        ) : st.isEligible ? (
                          <span className="px-2.5 py-1 rounded-full text-[10px] font-bold bg-emerald-50 text-emerald-700 border border-emerald-200">
                            Qualified (&ge; 80%)
                          </span>
                        ) : (
                          <span className="px-2.5 py-1 rounded-full text-[10px] font-bold bg-rose-50 text-rose-700 border border-rose-200">
                            Advisory (&lt; 80%)
                          </span>
                        )}
                      </td>
                    </tr>
                  );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </main>
    </div>
  );
}
