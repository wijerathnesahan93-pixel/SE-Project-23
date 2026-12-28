'use client';

import React, { useState, useEffect } from 'react';
import dynamic from 'next/dynamic';
import {
  ChevronLeft,
  ChevronRight,
  QrCode,
} from 'lucide-react';
import { StudentHeader, StudentProfile } from '@/components/student';
import type { StudentDigitalIdData } from '@/components/student/StudentDigitalIdModal';
import { fetchAPI } from '@/lib/api';
import { AuthUser, getStoredUser } from '@/lib/auth';
import { useStudentAcademicYear } from '@/context/StudentAcademicYearContext';

const StudentDigitalIdModal = dynamic(
  () => import('@/components/student/StudentDigitalIdModal').then((m) => m.StudentDigitalIdModal),
  { ssr: false }
);

type AttendanceStatus = 'Present' | 'Late' | 'Excused' | 'Unexcused' | 'Weekend' | 'Upcoming' | 'Today';

interface DayCell {
  dayNumber: number;
  isCurrentMonth: boolean;
  status?: AttendanceStatus;
  label?: string;
  isToday?: boolean;
}

interface AttendanceRecordRow {
  day_number?: number;
  status: string;
}

interface StudentAttendanceResponse {
  records?: AttendanceRecordRow[];
  terms?: Array<{ id: string; name: string }>;
  selectedTermId?: string;
  studentBadge?: {
    id: string;
    first_name?: string | null;
    last_name?: string | null;
    email: string;
    class_name?: string;
    level_name?: string;
    rfid_card_uid?: string | null;
  };
  summary?: {
    presentCount?: number;
    lateCount?: number;
    excusedCount?: number;
    unexcusedCount?: number;
    attendanceRate?: number | null;
    displayRate?: string;
  };
}

const MONTH_NAMES = [
  'January', 'February', 'March', 'April', 'May', 'June',
  'July', 'August', 'September', 'October', 'November', 'December',
];

const DAY_LABELS = ['MON', 'TUE', 'WED', 'THU', 'FRI', 'SAT', 'SUN'];

export default function StudentAttendancePage() {
  const [currentYear, setCurrentYear] = useState(new Date().getFullYear());
  const [currentMonth, setCurrentMonth] = useState(new Date().getMonth()); // 0-indexed
  const [searchQuery, setSearchQuery] = useState('');
  const [isQrModalOpen, setIsQrModalOpen] = useState(false);
  const [studentBadge, setStudentBadge] = useState<StudentDigitalIdData | null>(null);
  const [terms, setTerms] = useState<Array<{ id: string; name: string }>>([]);
  const [selectedTermId, setSelectedTermId] = useState<string>('');

  const [student, setStudent] = useState<StudentProfile>({
    id: 'usr_student',
    firstName: 'Student',
    lastName: '',
    fullName: 'Student',
    email: 'student@lpf.lk',
    initials: 'ST',
    studentCode: 'LPF-ST',
  });

  const [attendanceRecords, setAttendanceRecords] = useState<Record<number, string>>({});
  const [summaryStats, setSummaryStats] = useState<{
    present: number;
    late: number;
    excused: number;
    unexcused: number;
    rate: number | null;
    displayRate: string;
  }>({
    present: 0,
    late: 0,
    excused: 0,
    unexcused: 0,
    rate: null,
    displayRate: 'No Data',
  });

  useEffect(() => {
    if (typeof window !== 'undefined') {
      const stored = getStoredUser();
      if (stored) {
        setStudent({
          id: stored.id,
          firstName: stored.firstName || 'Student',
          lastName: stored.lastName || '',
          fullName: `${stored.firstName || 'Student'} ${stored.lastName || ''}`.trim(),
          email: stored.email || 'student@lpf.lk',
          initials: `${(stored.firstName || 'S')[0]}${(stored.lastName || 'T')[0] || ''}`.toUpperCase(),
          studentCode: (stored as AuthUser & { classCode?: string }).classCode || `LPF-ST-${stored.id.substring(Math.max(0, stored.id.length - 4)).toUpperCase()}`,
        });
      }
    }
  }, []);

  const { yearQueryParam, selectedYearId } = useStudentAcademicYear();

  // Fetch real attendance records for selected month, year & term
  useEffect(() => {
    const termQs = selectedTermId ? `&termId=${encodeURIComponent(selectedTermId)}` : '';
    const yearQs = yearQueryParam ? `&${yearQueryParam}` : '';
    fetchAPI<StudentAttendanceResponse>(`/student/attendance?year=${currentYear}&month=${currentMonth + 1}${termQs}${yearQs}`)
      .then((res) => {
        if (res?.success && res?.data) {
          const map: Record<number, string> = {};
          (res.data.records || []).forEach((r) => {
            if (r.day_number) map[r.day_number] = r.status;
          });
          setAttendanceRecords(map);
          if (Array.isArray(res.data.terms)) {
            setTerms(res.data.terms);
          }
          if (!selectedTermId && res.data.selectedTermId) {
            setSelectedTermId(res.data.selectedTermId);
          }
          if (res.data.studentBadge) {
            setStudentBadge({
              id: res.data.studentBadge.id,
              fullName: `${res.data.studentBadge.first_name || ''} ${res.data.studentBadge.last_name || ''}`.trim(),
              studentCode: `LPF-ST-${res.data.studentBadge.id.substring(Math.max(0, res.data.studentBadge.id.length - 4)).toUpperCase()}`,
              email: res.data.studentBadge.email,
              className: res.data.studentBadge.class_name,
              levelName: res.data.studentBadge.level_name,
              rfidCardUid: res.data.studentBadge.rfid_card_uid || '',
            });
          }
          if (res.data.summary) {
            setSummaryStats({
              present: res.data.summary.presentCount ?? 0,
              late: res.data.summary.lateCount ?? 0,
              excused: res.data.summary.excusedCount ?? 0,
              unexcused: res.data.summary.unexcusedCount ?? 0,
              rate:
                res.data.summary.attendanceRate !== undefined
                  ? res.data.summary.attendanceRate
                  : null,
              displayRate:
                res.data.summary.displayRate ||
                (res.data.summary.attendanceRate !== null &&
                res.data.summary.attendanceRate !== undefined
                  ? `${res.data.summary.attendanceRate}%`
                  : 'No Data'),
            });
          }
        }
      })
      .catch((err) => {
        console.error('Failed to load real attendance:', err);
      });
  }, [currentYear, currentMonth, selectedTermId, yearQueryParam, selectedYearId]);

  const prevMonth = () => {
    if (currentMonth === 0) {
      setCurrentMonth(11);
      setCurrentYear((y) => y - 1);
    } else {
      setCurrentMonth((m) => m - 1);
    }
  };

  const nextMonth = () => {
    if (currentMonth === 11) {
      setCurrentMonth(0);
      setCurrentYear((y) => y + 1);
    } else {
      setCurrentMonth((m) => m + 1);
    }
  };

  // Generate 35 cells (Mon-first grid) dynamically based on actual calendar and real records
  const generateMonthCells = (): DayCell[] => {
    const cells: DayCell[] = [];
    const firstDay = new Date(currentYear, currentMonth, 1);
    const startDow = (firstDay.getDay() + 6) % 7; // Mon = 0, Sun = 6
    const daysInMonth = new Date(currentYear, currentMonth + 1, 0).getDate();
    const daysInPrevMonth = new Date(currentYear, currentMonth, 0).getDate();
    const today = new Date();

    // Preceding month trailing days
    for (let i = startDow - 1; i >= 0; i--) {
      cells.push({ dayNumber: daysInPrevMonth - i, isCurrentMonth: false });
    }

    // Current month days
    for (let d = 1; d <= daysInMonth; d++) {
      const dateObj = new Date(currentYear, currentMonth, d);
      const dow = (dateObj.getDay() + 6) % 7;
      const isWeekend = dow === 5 || dow === 6;
      const isToday =
        dateObj.getDate() === today.getDate() &&
        dateObj.getMonth() === today.getMonth() &&
        dateObj.getFullYear() === today.getFullYear();

      const recordStatus = attendanceRecords[d];

      if (isToday && !recordStatus) {
        cells.push({ dayNumber: d, isCurrentMonth: true, status: 'Today', isToday: true, label: 'Today' });
      } else if (recordStatus === 'PRESENT') {
        cells.push({ dayNumber: d, isCurrentMonth: true, status: 'Present', label: 'Present' });
      } else if (recordStatus === 'LATE') {
        cells.push({ dayNumber: d, isCurrentMonth: true, status: 'Late', label: 'Late' });
      } else if (recordStatus === 'EXCUSED') {
        cells.push({ dayNumber: d, isCurrentMonth: true, status: 'Excused', label: 'Excused' });
      } else if (recordStatus === 'ABSENT' || recordStatus === 'UNEXCUSED') {
        cells.push({ dayNumber: d, isCurrentMonth: true, status: 'Unexcused', label: 'Absent' });
      } else if (isWeekend) {
        cells.push({ dayNumber: d, isCurrentMonth: true, status: 'Weekend', label: 'Weekend' });
      } else if (dateObj > today) {
        cells.push({ dayNumber: d, isCurrentMonth: true, status: 'Upcoming', label: 'Class 08:30' });
      } else {
        cells.push({ dayNumber: d, isCurrentMonth: true });
      }
    }

    // Trailing month days to round out 35 or 42 cells
    const remaining = 35 - cells.length > 0 ? 35 - cells.length : 42 - cells.length;
    for (let d = 1; d <= remaining; d++) {
      cells.push({ dayNumber: d, isCurrentMonth: false });
    }

    return cells;
  };

  const cells = generateMonthCells();

  return (
    <>
      <StudentHeader
        student={student}
        breadcrumbCurrent="Attendance"
        breadcrumbParent={{ label: 'Home', href: '/student/home' }}
        searchPlaceholder="Search dates or status..."
        searchValue={searchQuery}
        onSearchChange={setSearchQuery}
      />

      <main className="p-4 sm:p-6 lg:p-8 max-w-7xl mx-auto w-full space-y-6">
        {/* Page Title & View Digital ID Action */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h1 className="text-2xl sm:text-3xl font-extrabold text-[#1F2937] tracking-tight">
              My Attendance
            </h1>
            <p className="text-xs sm:text-sm text-[#6B7280] mt-1">
              View your monthly attendance calendar and simple day-by-day status.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2.5">
            {terms.length > 0 && (
              <select
                value={selectedTermId || 'ALL'}
                onChange={(e) => setSelectedTermId(e.target.value)}
                className="px-3 py-2 rounded-xl border border-[#EAE7F0] bg-white text-xs font-bold text-[#1F2937] outline-none focus:border-[#7655C9]"
              >
                <option value="ALL">All Terms (Cumulative)</option>
                {terms.map((t) => (
                  <option key={t.id} value={t.id}>
                    {t.name}
                  </option>
                ))}
              </select>
            )}
            <button
              type="button"
              onClick={() => setIsQrModalOpen(true)}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[var(--brand-primary,#7655C9)] text-white text-xs font-bold hover:bg-[#6344B5] transition-all shadow-xs cursor-pointer self-start sm:self-auto shrink-0"
            >
              <QrCode size={16} />
              <span>View My Digital ID / Attendance QR</span>
            </button>
          </div>
        </div>

        {/* Main Attendance Calendar Card (Hero) */}
        <div className="bg-white border border-[#EAE7F0] rounded-3xl p-6 sm:p-8 shadow-2xs space-y-6">
          {/* Calendar Header */}
          <div className="flex items-center justify-between">
            <h2 className="text-base sm:text-lg font-bold text-[#1F2937]">
              Monthly Attendance Calendar
            </h2>
            <div className="flex items-center gap-2 bg-[#F8F9FC] border border-[#EAE7F0] rounded-xl px-3 py-1.5">
              <button
                onClick={prevMonth}
                className="text-gray-500 hover:text-gray-800 p-0.5 transition-colors"
                aria-label="Previous month"
              >
                <ChevronLeft size={16} />
              </button>
              <span className="text-xs font-bold text-[#1F2937] px-2 min-w-[110px] text-center select-none">
                {MONTH_NAMES[currentMonth]} {currentYear}
              </span>
              <button
                onClick={nextMonth}
                className="text-gray-500 hover:text-gray-800 p-0.5 transition-colors"
                aria-label="Next month"
              >
                <ChevronRight size={16} />
              </button>
            </div>
          </div>

          {/* Day of Week Labels */}
          <div className="grid grid-cols-7 gap-3 text-center">
            {DAY_LABELS.map((d) => (
              <div key={d} className="text-xs font-bold text-[#6B7280] uppercase tracking-wider py-1">
                {d}
              </div>
            ))}
          </div>

          {/* Calendar Grid (7 columns) */}
          <div className="grid grid-cols-7 gap-3">
            {cells.map((cell, idx) => {
              const isToday = cell.isToday;

              return (
                <div
                  key={idx}
                  className={`min-h-[88px] sm:min-h-[96px] p-2.5 sm:p-3 rounded-2xl flex flex-col justify-between transition-all ${
                    !cell.isCurrentMonth
                      ? 'bg-gray-50/50 border border-transparent opacity-40'
                      : isToday
                      ? 'bg-white border-2 border-[#7655C9] shadow-xs'
                      : 'bg-[#FBFBFE] border border-gray-100 hover:border-gray-200'
                  }`}
                >
                  <span
                    className={`text-xs font-bold ${
                      !cell.isCurrentMonth
                        ? 'text-gray-400'
                        : isToday
                        ? 'text-[#7655C9]'
                        : 'text-[#1F2937]'
                    }`}
                  >
                    {String(cell.dayNumber).padStart(2, '0')}
                  </span>

                  {cell.isCurrentMonth && cell.status && (
                    <div className="mt-1">
                      {cell.status === 'Today' ? (
                        <span className="inline-block px-2.5 py-1 rounded-lg text-[10px] font-bold bg-[#7655C9] text-white shadow-2xs w-full text-center">
                          Today
                        </span>
                      ) : cell.status === 'Present' ? (
                        <span className="inline-block px-2.5 py-1 rounded-lg text-[10px] font-bold bg-[#ECFDF5] text-[#059669] border border-emerald-100 w-full text-center">
                          Present
                        </span>
                      ) : cell.status === 'Late' ? (
                        <span className="inline-block px-2.5 py-1 rounded-lg text-[10px] font-bold bg-[#FEF3C7] text-[#B45309] border border-amber-200 w-full text-center">
                          Late
                        </span>
                      ) : cell.status === 'Excused' ? (
                        <span className="inline-block px-2.5 py-1 rounded-lg text-[10px] font-bold bg-[#EFF6FF] text-[#1D4ED8] border border-blue-100 w-full text-center">
                          Excused
                        </span>
                      ) : cell.status === 'Unexcused' ? (
                        <span className="inline-block px-2.5 py-1 rounded-lg text-[10px] font-bold bg-[#FEF2F2] text-[#DC2626] border border-rose-100 w-full text-center">
                          Absent
                        </span>
                      ) : cell.status === 'Weekend' ? (
                        <span className="text-[10px] font-medium text-gray-400 block text-center">
                          Weekend
                        </span>
                      ) : cell.status === 'Upcoming' ? (
                        <span className="text-[10px] font-semibold text-gray-400 block text-center">
                          {cell.label}
                        </span>
                      ) : null}
                    </div>
                  )}
                </div>
              );
            })}
          </div>

          {/* Legend Row */}
          <div className="pt-4 border-t border-gray-100 flex flex-wrap items-center justify-start gap-6 text-xs font-semibold text-[#4B5563]">
            <div className="flex items-center gap-2">
              <span className="w-3 h-3 rounded-full bg-[#10B981]"></span>
              <span>Present ({summaryStats.present})</span>
            </div>
            <div className="flex items-center gap-2">
              <span className="w-3 h-3 rounded-full bg-[#F59E0B]"></span>
              <span>Late ({summaryStats.late})</span>
            </div>
            <div className="flex items-center gap-2">
              <span className="w-3 h-3 rounded-full bg-[#3B82F6]"></span>
              <span>Excused ({summaryStats.excused})</span>
            </div>
            <div className="flex items-center gap-2">
              <span className="w-3 h-3 rounded-full bg-[#EF4444]"></span>
              <span>Absent ({summaryStats.unexcused})</span>
            </div>
            <div className="flex items-center gap-2">
              <span className="w-3 h-3 rounded-full bg-[#9CA3AF]"></span>
              <span>Weekend / Holiday</span>
            </div>
          </div>
        </div>

        {/* Attendance Policies at LPF Academy - Soft Lavender Card */}
        <div className="bg-[#F8F5FF] border border-[#EAE5F8] rounded-3xl p-6 sm:p-7 space-y-3">
          <h3 className="text-sm font-bold text-[#1F2937]">
            Attendance Policies at LPF Academy
          </h3>
          <ul className="space-y-2 text-xs text-[#4B5563] leading-relaxed">
            <li className="flex items-start gap-2">
              <span className="text-[#7655C9] font-bold">•</span>
              <span>Morning attendance opens at 07:30 AM. Sessions start strictly at 08:30 AM.</span>
            </li>
            <li className="flex items-start gap-2">
              <span className="text-[#7655C9] font-bold">•</span>
              <span>
                If you are unable to attend due to illness, please have your parent submit a medical certificate to convert your absence to Excused status.
              </span>
            </li>
            <li className="flex items-start gap-2 font-bold text-[#7655C9]">
              <span>•</span>
              <span>
                Minimum requirement to sit for term exams: 80% (Your current cumulative attendance:{' '}
                {summaryStats.rate !== null ? `${summaryStats.rate}%` : 'No Data'}). Excused absences do not penalize your rate.
              </span>
            </li>
          </ul>
          <p className="text-[11px] text-[#9CA3AF] pt-1">
            Certified attendance totals will appear on your official printed Term Academic Report.
          </p>
        </div>

        {/* Digital ID Pass / Attendance QR Modal */}
        <StudentDigitalIdModal
          isOpen={isQrModalOpen}
          onClose={() => setIsQrModalOpen(false)}
          student={studentBadge || {
            id: student.id,
            fullName: student.fullName,
            studentCode: student.studentCode,
            email: student.email,
            className: student.academicGroup || 'Year 12-A (AL)',
            rfidCardUid: 'QR-2026-ST-5577-0QA',
          }}
        />
      </main>
    </>
  );
}
