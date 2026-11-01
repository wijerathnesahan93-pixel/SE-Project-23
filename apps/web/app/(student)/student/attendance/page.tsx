'use client';

import React, { useState, useEffect } from 'react';
import Link from 'next/link';
import {
  ChevronLeft,
  ChevronRight,
  CalendarDays,
  CheckCircle2,
  XCircle,
  AlertCircle,
  Coffee,
  TrendingUp,
  Sparkles,
  Info,
  ShieldCheck,
  Clock,
  BookOpen,
} from 'lucide-react';
import { StudentHeader, StudentProfile } from '@/components/student';
import { fetchAPI } from '@/lib/api';
import { getStoredUser } from '@/lib/auth';

// ─────────────────────────── types ───────────────────────────
type AttendanceStatus = 'Present' | 'Excused' | 'Unexcused' | 'Weekend' | 'Holiday' | 'Upcoming' | 'Today';

interface AttendanceDay {
  date: number;       // day of month (1–31)
  month: number;      // 0-indexed
  year: number;
  status: AttendanceStatus;
  sessionTime?: string;
  note?: string;
}

interface AttendanceSummary {
  presentCount: number;
  excusedCount: number;
  unexcusedCount: number;
  totalSchoolDays: number;
  attendanceRate: number;       // 0–100
  minimumRequired: number;      // e.g. 80
  currentTermLabel: string;
  academicGroup: string;
}

interface MonthlyData {
  year: number;
  month: number;         // 0-indexed
  days: AttendanceDay[];
  summary: AttendanceSummary;
}

// ─────────────────────── MOCK DATA ───────────────────────────
function buildMockMonth(year: number, month: number): MonthlyData {
  const daysInMonth = new Date(year, month + 1, 0).getDate();
  const today = new Date();

  const weekendDays = new Set<number>();
  const presentDays = new Set<number>();
  const excusedDays = new Set([14]);
  const unexcusedDays = new Set<number>();

  // Mark weekends
  for (let d = 1; d <= daysInMonth; d++) {
    const dow = new Date(year, month, d).getDay();
    if (dow === 0 || dow === 6) weekendDays.add(d);
  }

  // Mark past non-weekend days as Present (except excused/unexcused)
  for (let d = 1; d <= daysInMonth; d++) {
    const isWeekend = weekendDays.has(d);
    const thisDate = new Date(year, month, d);
    const isToday = thisDate.toDateString() === today.toDateString();
    const isPast = thisDate < today;
    if (!isWeekend && !excusedDays.has(d) && !unexcusedDays.has(d) && (isPast || isToday) && !isToday) {
      presentDays.add(d);
    }
  }

  const days: AttendanceDay[] = [];
  for (let d = 1; d <= daysInMonth; d++) {
    const thisDate = new Date(year, month, d);
    const isToday = thisDate.toDateString() === today.toDateString();
    const isWeekend = weekendDays.has(d);

    let status: AttendanceStatus;
    if (isToday) status = 'Today';
    else if (isWeekend) status = 'Weekend';
    else if (excusedDays.has(d)) status = 'Excused';
    else if (unexcusedDays.has(d)) status = 'Unexcused';
    else if (presentDays.has(d)) status = 'Present';
    else status = 'Upcoming';

    days.push({
      date: d,
      month,
      year,
      status,
      sessionTime: isWeekend ? undefined : '08:30',
    });
  }

  const presentCount = presentDays.size;
  const excusedCount = excusedDays.size;
  const unexcusedCount = unexcusedDays.size;
  const totalSchoolDays = daysInMonth - weekendDays.size;

  return {
    year,
    month,
    days,
    summary: {
      presentCount,
      excusedCount,
      unexcusedCount,
      totalSchoolDays,
      attendanceRate: Math.round(((presentCount + excusedCount) / totalSchoolDays) * 100),
      minimumRequired: 80,
      currentTermLabel: '2026 - Term 2',
      academicGroup: 'Year 10-A (Cambridge IGCSE)',
    },
  };
}

const MONTH_NAMES = ['January','February','March','April','May','June','July','August','September','October','November','December'];
const DAY_LABELS = ['MON','TUE','WED','THU','FRI','SAT','SUN'];

// ─────────────────────── STATUS CONFIG ───────────────────────
function getStatusConfig(status: AttendanceStatus) {
  switch (status) {
    case 'Present':    return { bg: 'bg-emerald-50 border-emerald-200', text: 'text-emerald-700', dot: 'bg-emerald-500', label: 'Present',    ring: '' };
    case 'Excused':    return { bg: 'bg-amber-50 border-amber-200',   text: 'text-amber-700',   dot: 'bg-amber-400',   label: 'Excused',    ring: '' };
    case 'Unexcused':  return { bg: 'bg-rose-50 border-rose-200',     text: 'text-rose-700',    dot: 'bg-rose-500',    label: 'Unexcused',  ring: '' };
    case 'Today':      return { bg: 'bg-[#6C5CE7] border-[#6C5CE7]', text: 'text-white',       dot: 'bg-white',       label: 'Today',      ring: '' };
    case 'Weekend':
    case 'Holiday':    return { bg: 'bg-gray-50 border-gray-100',     text: 'text-gray-400',    dot: 'bg-gray-300',    label: status,       ring: '' };
    case 'Upcoming':   return { bg: 'bg-white border-gray-100',       text: 'text-gray-400',    dot: '',               label: '',           ring: '' };
    default:           return { bg: 'bg-white border-gray-100',       text: 'text-gray-400',    dot: '',               label: '',           ring: '' };
  }
}

// ─────────────────────── MAIN PAGE ───────────────────────────
export default function StudentAttendancePage() {
  const today = new Date();
  const [currentMonth, setCurrentMonth] = useState(today.getMonth());
  const [currentYear, setCurrentYear] = useState(today.getFullYear());
  const [monthData, setMonthData] = useState<MonthlyData | null>(null);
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
    const user = getStoredUser();
    if (user) {
      const firstName = user.firstName || 'Kavindi';
      const lastName = user.lastName || 'Perera';
      setStudent({
        id: user.id || 'usr_student',
        firstName,
        lastName,
        fullName: `${firstName} ${lastName}`.trim(),
        email: user.email || 'student@lpf.lk',
        initials: `${firstName[0] || 'K'}${lastName[0] || 'P'}`.toUpperCase(),
        studentCode: (user as any).classCode || `LPF-ST-${(user.id || '0284').slice(-4).toUpperCase()}`,
      });
    }
  }, []);

  useEffect(() => {
    // Try real API, fall back to mock data
    fetchAPI<any>(`/student/attendance?year=${currentYear}&month=${currentMonth + 1}`)
      .then((res) => {
        if (res?.success && res?.data) {
          setMonthData(res.data);
        } else {
          setMonthData(buildMockMonth(currentYear, currentMonth));
        }
      })
      .catch(() => setMonthData(buildMockMonth(currentYear, currentMonth)));
  }, [currentYear, currentMonth]);

  const prevMonth = () => {
    if (currentMonth === 0) { setCurrentMonth(11); setCurrentYear((y) => y - 1); }
    else setCurrentMonth((m) => m - 1);
  };
  const nextMonth = () => {
    if (currentMonth === 11) { setCurrentMonth(0); setCurrentYear((y) => y + 1); }
    else setCurrentMonth((m) => m + 1);
  };

  // Build calendar grid (Mon-first)
  const calendarGrid = React.useMemo(() => {
    if (!monthData) return [];
    // First weekday of the month (Mon=0 … Sun=6)
    const firstDow = (new Date(currentYear, currentMonth, 1).getDay() + 6) % 7;
    const slots: (AttendanceDay | null)[] = [];
    for (let i = 0; i < firstDow; i++) slots.push(null);
    monthData.days.forEach((d) => slots.push(d));
    // Pad to complete last row
    while (slots.length % 7 !== 0) slots.push(null);
    return slots;
  }, [monthData, currentYear, currentMonth]);

  const summary = monthData?.summary;

  const kpiCards = summary ? [
    {
      label: 'Attendance Rate',
      value: `${summary.attendanceRate}%`,
      sub: `${summary.presentCount + summary.excusedCount} of ${summary.totalSchoolDays} school days`,
      icon: <TrendingUp size={18} />,
      color: summary.attendanceRate >= 80 ? 'text-emerald-600 bg-emerald-50' : 'text-rose-600 bg-rose-50',
      barColor: summary.attendanceRate >= 80 ? 'bg-emerald-500' : 'bg-rose-500',
      bar: summary.attendanceRate,
    },
    {
      label: 'Days Present',
      value: String(summary.presentCount),
      sub: 'Confirmed present days this month',
      icon: <CheckCircle2 size={18} />,
      color: 'text-[#6C5CE7] bg-[#F0EBFA]',
      barColor: 'bg-[#6C5CE7]',
      bar: Math.round((summary.presentCount / summary.totalSchoolDays) * 100),
    },
    {
      label: 'Excused Absences',
      value: String(summary.excusedCount),
      sub: 'Medical / approved absence',
      icon: <AlertCircle size={18} />,
      color: 'text-amber-600 bg-amber-50',
      barColor: 'bg-amber-400',
      bar: Math.round((summary.excusedCount / summary.totalSchoolDays) * 100),
    },
    {
      label: 'CAIE Eligibility',
      value: summary.attendanceRate >= 80 ? 'Qualified' : 'At Risk',
      sub: `Minimum 80% required (You: ${summary.attendanceRate}%)`,
      icon: <ShieldCheck size={18} />,
      color: summary.attendanceRate >= 80 ? 'text-emerald-600 bg-emerald-50' : 'text-rose-600 bg-rose-50',
      barColor: '',
      bar: null,
    },
  ] : [];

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
          <div className="hidden sm:flex items-center gap-1.5 px-3 py-1.5 bg-[#F0EBFA] border border-[#DDD6FE] rounded-xl text-xs font-bold text-[#6C5CE7]">
            <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
            <span>{summary?.currentTermLabel || '2026 - Term 2'}</span>
          </div>
        }
      />

      <main className="p-4 sm:p-6 lg:p-8 max-w-7xl mx-auto w-full space-y-6">
        {/* Page Title */}
        <div>
          <h1 className="text-2xl sm:text-3xl font-extrabold text-[#1F2937] tracking-tight">My Attendance</h1>
          <p className="text-xs sm:text-sm text-[#6B7280] mt-1">
            Monthly calendar with day-by-day status and CAIE exam eligibility tracking.
          </p>
        </div>

        {/* KPI Summary Cards */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          {kpiCards.map((kpi) => (
            <div key={kpi.label} className="bg-white border border-[#EAE7F0] rounded-2xl p-4 shadow-xs flex flex-col gap-2">
              <div className={`w-9 h-9 rounded-xl flex items-center justify-center ${kpi.color}`}>
                {kpi.icon}
              </div>
              <div>
                <p className="text-[11px] font-semibold text-[#6B7280] leading-none">{kpi.label}</p>
                <p className="text-xl font-extrabold text-[#1F2937] leading-tight mt-0.5">{kpi.value}</p>
                <p className="text-[10px] text-[#9CA3AF] mt-0.5 leading-snug">{kpi.sub}</p>
              </div>
              {kpi.bar !== null && (
                <div className="h-1.5 rounded-full bg-gray-100 overflow-hidden">
                  <div className={`h-full rounded-full ${kpi.barColor}`} style={{ width: `${kpi.bar}%` }} />
                </div>
              )}
            </div>
          ))}
        </div>

        {/* Calendar Card */}
        <div className="bg-white border border-[#EAE7F0] rounded-2xl shadow-xs overflow-hidden">
          {/* Calendar Header */}
          <div className="flex items-center justify-between px-6 py-4 border-b border-[#EAE7F0]">
            <div className="flex items-center gap-2 text-sm font-bold text-[#1F2937]">
              <CalendarDays size={17} className="text-[#6C5CE7]" />
              Monthly Attendance Calendar
            </div>
            <div className="flex items-center gap-1">
              <button
                onClick={prevMonth}
                className="w-8 h-8 flex items-center justify-center rounded-lg border border-[#EAE7F0] hover:bg-gray-50 text-gray-500 transition-colors"
              >
                <ChevronLeft size={16} />
              </button>
              <span className="px-4 py-1.5 text-xs font-bold text-[#1F2937] bg-[#F8F9FC] border border-[#EAE7F0] rounded-lg min-w-[140px] text-center">
                {MONTH_NAMES[currentMonth]} {currentYear}
              </span>
              <button
                onClick={nextMonth}
                className="w-8 h-8 flex items-center justify-center rounded-lg border border-[#EAE7F0] hover:bg-gray-50 text-gray-500 transition-colors"
              >
                <ChevronRight size={16} />
              </button>
            </div>
          </div>

          {/* Day-of-week Headers */}
          <div className="grid grid-cols-7 border-b border-[#EAE7F0]">
            {DAY_LABELS.map((d, i) => (
              <div
                key={d}
                className={`py-2.5 text-center text-[10px] font-bold tracking-wider uppercase ${
                  i >= 5 ? 'text-gray-400 bg-gray-50/60' : 'text-[#6B7280]'
                }`}
              >
                {d}
              </div>
            ))}
          </div>

          {/* Calendar Grid */}
          <div className="grid grid-cols-7 divide-x divide-[#F3F4F6]">
            {calendarGrid.map((day, idx) => {
              if (!day) {
                return (
                  <div
                    key={`empty-${idx}`}
                    className={`min-h-[80px] p-2 ${Math.floor(idx / 7) < (calendarGrid.length / 7 - 1) ? 'border-b border-[#F3F4F6]' : ''} ${idx % 7 >= 5 ? 'bg-gray-50/40' : 'bg-white'}`}
                  />
                );
              }
              const cfg = getStatusConfig(day.status);
              const isWeekend = day.status === 'Weekend' || day.status === 'Holiday';
              const isToday = day.status === 'Today';
              const isUpcoming = day.status === 'Upcoming';

              return (
                <div
                  key={`${day.year}-${day.month}-${day.date}`}
                  className={`min-h-[80px] p-2 flex flex-col gap-1 border-b border-[#F3F4F6] ${isWeekend ? 'bg-gray-50/50' : 'bg-white hover:bg-gray-50/40 transition-colors'}`}
                >
                  {/* Date Number */}
                  <span className={`text-xs font-bold ${isToday ? 'text-[#6C5CE7]' : isWeekend ? 'text-gray-400' : 'text-[#374151]'}`}>
                    {day.date}
                  </span>

                  {/* Status Badge */}
                  {day.status !== 'Upcoming' && (
                    <span className={`inline-flex items-center gap-1 px-1.5 py-0.5 rounded-md text-[9px] font-bold border ${cfg.bg} ${cfg.text}`}>
                      {cfg.dot && <span className={`w-1.5 h-1.5 rounded-full ${cfg.dot} shrink-0`} />}
                      {cfg.label}
                    </span>
                  )}

                  {/* Session Time for upcoming days */}
                  {isUpcoming && day.sessionTime && (
                    <span className="text-[9px] text-gray-400 flex items-center gap-0.5">
                      <Clock size={9} />
                      {day.sessionTime}
                    </span>
                  )}
                </div>
              );
            })}
          </div>

          {/* Legend */}
          <div className="flex flex-wrap items-center gap-4 px-6 py-4 border-t border-[#F3F4F6] bg-[#FAFBFC]">
            {[
              { dot: 'bg-emerald-500', label: `Present (${summary?.presentCount ?? 0})` },
              { dot: 'bg-amber-400',   label: `Excused (${summary?.excusedCount ?? 0})` },
              { dot: 'bg-rose-500',    label: `Unexcused (${summary?.unexcusedCount ?? 0})` },
              { dot: 'bg-gray-300',    label: 'Weekend / Holiday' },
            ].map((item) => (
              <div key={item.label} className="flex items-center gap-1.5 text-[11px] font-medium text-[#6B7280]">
                <span className={`w-2.5 h-2.5 rounded-full ${item.dot}`} />
                {item.label}
              </div>
            ))}
          </div>
        </div>

        {/* Bottom Info Row */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {/* Policy Card */}
          <div className="bg-[#F8F9FC] border border-[#EAE7F0] rounded-2xl p-5 space-y-3">
            <div className="flex items-center gap-2">
              <div className="w-8 h-8 rounded-xl bg-[#F0EBFA] flex items-center justify-center text-[#6C5CE7]">
                <Info size={16} />
              </div>
              <p className="text-sm font-bold text-[#1F2937]">Attendance Policies at LPF Academy</p>
            </div>
            <ul className="space-y-2">
              {[
                'Morning attendance opens at 07:30 AM. Sessions start strictly at 08:30 AM.',
                'If you are unable to attend due to illness, please have your parent submit a medical certificate to convert your absence to Excused status.',
              ].map((line, i) => (
                <li key={i} className="flex items-start gap-2 text-xs text-[#6B7280] leading-relaxed">
                  <span className="w-1.5 h-1.5 rounded-full bg-[#6C5CE7] mt-1.5 shrink-0" />
                  {line}
                </li>
              ))}
              <li className="mt-3 p-3 rounded-xl bg-white border border-[#DDD6FE] text-xs font-bold text-[#6C5CE7] flex items-center gap-2">
                <ShieldCheck size={14} />
                Minimum 80% attendance required to sit for term exams.{' '}
                {summary && (
                  <span className={summary.attendanceRate >= 80 ? 'text-emerald-600' : 'text-rose-600'}>
                    You are currently at {summary.attendanceRate}%.
                  </span>
                )}
              </li>
            </ul>
          </div>

          {/* AI Assist Card */}
          <div className="bg-gradient-to-br from-[#6C5CE7] to-[#8B5CF6] rounded-2xl p-5 text-white flex flex-col justify-between gap-4">
            <div className="space-y-1.5">
              <div className="flex items-center gap-2">
                <Sparkles size={16} className="text-yellow-300" />
                <p className="text-sm font-bold">AI Learning Assistant</p>
              </div>
              <p className="text-xs text-white/80 leading-relaxed">
                Your attendance impacts CAIE eligibility. Discuss any concerns, plan study catch-ups for excused days, or ask about makeup sessions.
              </p>
            </div>
            <Link
              href="/student/ai-assistant"
              className="self-start px-4 py-2 rounded-xl bg-white text-[#6C5CE7] text-xs font-bold hover:bg-white/90 transition-colors"
            >
              Open AI Assistant →
            </Link>
          </div>
        </div>
      </main>
    </>
  );
}
