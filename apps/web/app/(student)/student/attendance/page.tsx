'use client';

import React, { useState, useEffect } from 'react';
import {
  ChevronLeft,
  ChevronRight,
} from 'lucide-react';
import { StudentHeader, StudentProfile } from '@/components/student';
import { fetchAPI } from '@/lib/api';
import { getStoredUser } from '@/lib/auth';

type AttendanceStatus = 'Present' | 'Excused' | 'Unexcused' | 'Weekend' | 'Upcoming' | 'Today';

interface DayCell {
  dayNumber: number;
  isCurrentMonth: boolean;
  status?: AttendanceStatus;
  label?: string;
  isToday?: boolean;
}

const MONTH_NAMES = [
  'January', 'February', 'March', 'April', 'May', 'June',
  'July', 'August', 'September', 'October', 'November', 'December',
];

const DAY_LABELS = ['MON', 'TUE', 'WED', 'THU', 'FRI', 'SAT', 'SUN'];

export default function StudentAttendancePage() {
  const [currentYear, setCurrentYear] = useState(2026);
  const [currentMonth, setCurrentMonth] = useState(9); // 0-indexed, 9 = October
  const [searchQuery, setSearchQuery] = useState('');

  const [student, setStudent] = useState<StudentProfile>({
    id: 'usr_student',
    firstName: 'Kavindi',
    lastName: 'Perera',
    fullName: 'Kavindi Perera',
    email: 'kavindi.perera@student.lpf.lk',
    initials: 'KP',
    studentCode: 'LPF-ST-0284',
  });

  useEffect(() => {
    if (typeof window !== 'undefined') {
      const stored = getStoredUser();
      if (stored) {
        setStudent({
          id: stored.id,
          firstName: stored.firstName || 'Kavindi',
          lastName: stored.lastName || 'Perera',
          fullName: `${stored.firstName || 'Kavindi'} ${stored.lastName || 'Perera'}`.trim(),
          email: stored.email || 'student@lpf.lk',
          initials: `${(stored.firstName || 'K')[0]}${(stored.lastName || 'P')[0]}`.toUpperCase(),
          studentCode: (stored as any).classCode || `LPF-ST-${stored.id.substring(Math.max(0, stored.id.length - 4)).toUpperCase()}`,
        });
      }
    }
  }, []);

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

  // Generate 35 cells (Mon-first grid) matching Figma
  const generateMonthCells = (): DayCell[] => {
    // For October 2026, Oct 1 is Thursday (index 3 in Mon-first)
    // Mon 28, Tue 29, Wed 30 Sep
    const cells: DayCell[] = [];

    // Preceding September days
    cells.push({ dayNumber: 28, isCurrentMonth: false });
    cells.push({ dayNumber: 29, isCurrentMonth: false });
    cells.push({ dayNumber: 30, isCurrentMonth: false });

    // October 1 - 31
    for (let d = 1; d <= 31; d++) {
      // Determine day of week: Mon=0, Tue=1, ..., Sat=5, Sun=6
      const dateObj = new Date(currentYear, currentMonth, d);
      const dow = (dateObj.getDay() + 6) % 7;
      const isWeekend = dow === 5 || dow === 6;

      if (d === 16) {
        cells.push({ dayNumber: d, isCurrentMonth: true, status: 'Today', isToday: true, label: 'Today' });
      } else if (isWeekend) {
        cells.push({ dayNumber: d, isCurrentMonth: true, status: 'Weekend', label: 'Weekend' });
      } else if (d === 14) {
        cells.push({ dayNumber: d, isCurrentMonth: true, status: 'Excused', label: 'Excused' });
      } else if (d < 16) {
        cells.push({ dayNumber: d, isCurrentMonth: true, status: 'Present', label: 'Present' });
      } else if (d <= 23) {
        cells.push({ dayNumber: d, isCurrentMonth: true, status: 'Upcoming', label: 'Class 08:30' });
      } else {
        cells.push({ dayNumber: d, isCurrentMonth: true });
      }
    }

    // Trailing November day
    cells.push({ dayNumber: 1, isCurrentMonth: false });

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
        rightBadge={
          <div className="hidden sm:flex items-center gap-1.5 px-3 py-1.5 bg-[#F4F0FF] border border-[#DDD6FE] rounded-xl text-xs font-bold text-[#7655C9]">
            <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse"></span>
            <span>2026 - Term 2</span>
          </div>
        }
      />

      <main className="p-4 sm:p-6 lg:p-8 max-w-7xl mx-auto w-full space-y-6">
        {/* Page Title - Clean & Minimalist (Figma 1:1) */}
        <div>
          <h1 className="text-2xl sm:text-3xl font-extrabold text-[#1F2937] tracking-tight">
            My Attendance
          </h1>
          <p className="text-xs sm:text-sm text-[#6B7280] mt-1">
            View your monthly attendance calendar and simple day-by-day status.
          </p>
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

          {/* Calendar Grid (7 columns x 5 rows) */}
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
                      ) : cell.status === 'Excused' ? (
                        <span className="inline-block px-2.5 py-1 rounded-lg text-[10px] font-bold bg-[#FFFBEB] text-[#D97706] border border-amber-100 w-full text-center">
                          Excused
                        </span>
                      ) : cell.status === 'Unexcused' ? (
                        <span className="inline-block px-2.5 py-1 rounded-lg text-[10px] font-bold bg-[#FEF2F2] text-[#DC2626] border border-rose-100 w-full text-center">
                          Unexcused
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
              <span>Present (37)</span>
            </div>
            <div className="flex items-center gap-2">
              <span className="w-3 h-3 rounded-full bg-[#F59E0B]"></span>
              <span>Excused (02)</span>
            </div>
            <div className="flex items-center gap-2">
              <span className="w-3 h-3 rounded-full bg-[#EF4444]"></span>
              <span>Unexcused (01)</span>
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
              <span>Minimum requirement to sit for term exams: 80% (You are currently at 92.5%).</span>
            </li>
          </ul>
          <p className="text-[11px] text-[#9CA3AF] pt-1">
            Certified attendance totals will appear on your official printed Term Academic Report.
          </p>
        </div>
      </main>
    </>
  );
}
