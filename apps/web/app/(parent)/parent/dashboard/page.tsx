'use client';

import React, { useState, useEffect } from 'react';
import Link from 'next/link';
import {
  Clock,
  ArrowRight,
  TrendingUp,
  Users,
  ShieldCheck,
} from 'lucide-react';
import { useParentContext } from '@/context/ParentContext';
import { ParentHeader } from '@/components/parent/ParentHeader';
import { fetchAPI } from '@/lib/api';

interface DashboardChildProfile {
  id: string;
  firstName: string;
  lastName: string;
  fullName: string;
  email: string;
  studentCode: string;
  className: string;
  levelName: string;
  cambridgeStage: string;
  rfidCardUid: string;
  isActive: boolean;
}

interface DashboardAttendanceSummary {
  totalHeld: number;
  presentCount: number;
  totalAbsent: number;
  excusedCount: number;
  unexcusedCount: number;
  percentage: number;
  isEligible: boolean;
  targetCutoff: number;
  daysAboveOrBelowCutoff: number;
  policyStatus: string;
  policyExplanation: string;
}

interface DashboardAttendanceLog {
  id: string;
  date: string;
  dateFormatted: string;
  session: string;
  checkInTime: string;
  terminalLocation: string;
  status: string;
  verificationMethod: string;
}

interface DashboardAssignmentItem {
  id: string;
  assignmentId: string;
  title: string;
  subjectName: string;
  topicName: string;
  assignmentType: string;
  scoreText: string;
  percentage: number;
  status: string;
  diagnosticTier: string;
  tierCategory: string;
  teacherFeedback: string;
  teacherName: string;
  gradedAt: string | null;
}

interface DashboardAcademicHealth {
  weakTopicsCount: number;
  goodTopicsCount: number;
  veryGoodTopicsCount: number;
  latestReport: {
    id: string;
    termName: string;
    status: string;
    releasedAt: string | null;
  } | null;
}

interface ChildDashboardResponse {
  child: DashboardChildProfile;
  attendance: DashboardAttendanceSummary;
  recentAttendance: DashboardAttendanceLog[];
  recentAssignments: DashboardAssignmentItem[];
  academicHealth: DashboardAcademicHealth;
}

export default function ParentDashboardPage() {
  const { selectedChild, selectedChildId, isLoadingChildren, children } = useParentContext();

  const [dashboardData, setDashboardData] = useState<ChildDashboardResponse | null>(null);
  const [loading, setLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!selectedChildId) {
      setLoading(false);
      return;
    }

    const controller = new AbortController();

    async function loadDashboard() {
      try {
        setLoading(true);
        setError(null);
        const res = await fetchAPI<ChildDashboardResponse>(
          `/parent/children/${selectedChildId}/dashboard`,
          { signal: controller.signal }
        );
        if (controller.signal.aborted) return;
        if (res.success && res.data) {
          setDashboardData(res.data);
        } else if (res.error?.code !== 'ABORTED') {
          setError(res.error?.message || 'Failed to retrieve child dashboard metrics.');
        }
      } catch (err: unknown) {
        if (!controller.signal.aborted) {
          setError(err instanceof Error ? err.message : 'Network connection error while fetching dashboard.');
        }
      } finally {
        if (!controller.signal.aborted) {
          setLoading(false);
        }
      }
    }

    loadDashboard();
    return () => controller.abort();
  }, [selectedChildId]);

  if (isLoadingChildren || (loading && !dashboardData)) {
    return (
      <div className="flex flex-col min-h-screen">
        <ParentHeader
          breadcrumbCurrent="Parent Dashboard"
        />
        <main className="flex-1 p-4 sm:p-6 lg:p-8 max-w-7xl mx-auto w-full space-y-6">
          <div className="h-10 w-72 bg-gray-200 animate-pulse rounded-xl" />
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            <div className="lg:col-span-2 space-y-6">
              <div className="h-44 bg-gray-200 animate-pulse rounded-2xl" />
              <div className="h-64 bg-gray-200 animate-pulse rounded-2xl" />
            </div>
            <div className="h-96 bg-gray-200 animate-pulse rounded-2xl" />
          </div>
        </main>
      </div>
    );
  }

  if (children.length === 0) {
    return (
      <div className="flex flex-col min-h-screen">
        <ParentHeader
          breadcrumbCurrent="Parent Dashboard"
        />
        <main className="flex-1 p-6 sm:p-12 max-w-3xl mx-auto w-full flex flex-col items-center justify-center text-center">
          <div className="w-16 h-16 rounded-2xl bg-[#F4F0FF] text-[#7655C9] flex items-center justify-center mb-4 shadow-sm">
            <Users size={32} />
          </div>
          <h2 className="text-xl font-bold text-[#1F2937]">No Linked Student Records Found</h2>
          <p className="text-xs text-gray-500 max-w-md mt-2">
            Your parent profile is currently not mapped to any registered students in the academy. Please contact the Admissions & Registrar Office to link your child’s account.
          </p>
        </main>
      </div>
    );
  }

  const child = dashboardData?.child || selectedChild;
  const attendance = dashboardData?.attendance;
  const recentAttendance = dashboardData?.recentAttendance || [];
  const recentAssignments = dashboardData?.recentAssignments || [];
  const health = dashboardData?.academicHealth;

  return (
    <div className="flex flex-col min-h-screen">
      <ParentHeader
        breadcrumbCurrent="Parent Dashboard"
      />

      <main className="flex-1 p-4 sm:p-6 lg:p-8 max-w-7xl mx-auto w-full space-y-6">
        {/* Welcome Header */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h1 className="text-xl sm:text-2xl font-extrabold text-[#1F2937] tracking-tight">
              Welcome back, {child?.firstName ? `Parent of ${child.firstName}` : 'Parent'}
            </h1>
            <p className="text-xs sm:text-sm text-gray-500 mt-1">
              Monitoring academic progress for linked child:{' '}
              <span className="font-bold text-[#7655C9]">
                {child?.fullName || 'Selected Child'}
              </span>{' '}
              ({child?.studentCode || 'N/A'})
            </p>
          </div>

          <div className="flex items-center gap-2">
            <Link
              href="/parent/progress"
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#7655C9] hover:bg-[#6344B5] text-white text-xs font-bold transition-all shadow-xs cursor-pointer"
            >
              <TrendingUp size={14} />
              <span>Academic Progress</span>
            </Link>
          </div>
        </div>

        {/* Error Banner */}
        {error && (
          <div className="p-4 rounded-2xl bg-rose-50 border border-rose-200 text-rose-700 text-xs font-semibold">
            {error}
          </div>
        )}

        {/* 2-Column Split Layout */}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          {/* Left Column (2 Cols): Child Profile, Recent Assignments & Academic Notice */}
          <div className="lg:col-span-2 space-y-6">
            {/* Linked Child Academic Profile Card */}
            <div className="bg-white rounded-2xl border border-[#EAE7F0] p-5 sm:p-6 shadow-2xs">
              <div className="flex items-center justify-between pb-4 border-b border-gray-100 mb-4">
                <div>
                  <h3 className="text-sm font-bold text-[#1F2937]">Linked Child Academic Profile</h3>
                  <p className="text-xs text-gray-400">
                    Overview of curriculum cohort, Cambridge stage, and verified digital identity.
                  </p>
                </div>
                <span className="px-2.5 py-1 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200 text-[11px] font-bold">
                  Active Student
                </span>
              </div>

              <div className="flex flex-col sm:flex-row sm:items-center gap-4">
                <div className="w-14 h-14 rounded-2xl bg-[#F4F0FF] text-[#7655C9] font-black text-lg flex items-center justify-center shrink-0 shadow-2xs border border-[#E8DEF8]">
                  {child?.firstName?.[0] || 'S'}{child?.lastName?.[0] || 'P'}
                </div>

                <div className="flex-1 min-w-0 space-y-1">
                  <div className="flex items-center gap-2 flex-wrap">
                    <h4 className="text-base font-bold text-[#1F2937]">{child?.fullName}</h4>
                    <span className="text-xs text-gray-400">•</span>
                    <span className="text-xs font-semibold text-[#7655C9]">{child?.className}</span>
                  </div>
                  <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-gray-500">
                    <span>
                      Student ID: <strong className="text-gray-800">{child?.studentCode}</strong>
                    </span>
                    <span>•</span>
                    <span>
                      Curriculum: <strong className="text-gray-800">{child?.levelName}</strong>
                    </span>
                    <span>•</span>
                    <span>
                      Badge UID: <strong className="text-gray-800 font-mono text-[11px]">{child?.rfidCardUid}</strong>
                    </span>
                  </div>
                </div>
              </div>

              {/* Quick Topic Health Chips */}
              <div className="grid grid-cols-3 gap-3 mt-5 pt-4 border-t border-gray-100">
                <div className="p-2.5 rounded-xl bg-emerald-50/70 border border-emerald-100 text-center">
                  <span className="text-[10px] font-bold text-emerald-700 uppercase tracking-wider block">Very Good Topics</span>
                  <span className="text-lg font-extrabold text-emerald-700">{health?.veryGoodTopicsCount ?? 0}</span>
                </div>
                <div className="p-2.5 rounded-xl bg-amber-50/70 border border-amber-100 text-center">
                  <span className="text-[10px] font-bold text-amber-700 uppercase tracking-wider block">Good Topics</span>
                  <span className="text-lg font-extrabold text-amber-700">{health?.goodTopicsCount ?? 0}</span>
                </div>
                <div className="p-2.5 rounded-xl bg-rose-50/70 border border-rose-100 text-center">
                  <span className="text-[10px] font-bold text-rose-700 uppercase tracking-wider block">Weak Topics</span>
                  <span className="text-lg font-extrabold text-rose-700">{health?.weakTopicsCount ?? 0}</span>
                </div>
              </div>
            </div>

            {/* Recent Assignment & Test Results Table */}
            <div className="bg-white rounded-2xl border border-[#EAE7F0] p-5 sm:p-6 shadow-2xs space-y-4">
              <div className="flex items-center justify-between">
                <div>
                  <h3 className="text-sm font-bold text-[#1F2937]">Recent Assignment & Test Results</h3>
                  <p className="text-xs text-gray-400">
                    Latest evaluated coursework submissions and teacher grading updates.
                  </p>
                </div>
                <Link
                  href="/parent/progress"
                  className="text-xs font-bold text-[#7655C9] hover:underline inline-flex items-center gap-1"
                >
                  <span>View All</span>
                  <ArrowRight size={12} />
                </Link>
              </div>

              {recentAssignments.length === 0 ? (
                <div className="py-8 text-center text-gray-400 text-xs">
                  No evaluated assignments available yet for the current term.
                </div>
              ) : (
                <div className="overflow-x-auto -mx-5 sm:mx-0">
                  <table className="w-full text-left border-collapse text-xs">
                    <thead>
                      <tr className="border-b border-gray-100 text-[#9CA3AF] text-[10px] font-bold uppercase tracking-wider">
                        <th className="py-2.5 px-3">Subject & Assessment</th>
                        <th className="py-2.5 px-3">Type</th>
                        <th className="py-2.5 px-3">Score / Mark</th>
                        <th className="py-2.5 px-3 text-right">Status</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-gray-50">
                      {recentAssignments.map((asg) => (
                        <tr key={asg.id} className="hover:bg-[#FAF9FE] transition-colors">
                          <td className="py-3 px-3">
                            <Link href="/parent/progress" className="font-bold text-[#1F2937] hover:text-[#7655C9] transition-colors block">
                              {asg.title}
                            </Link>
                            <span className="text-[11px] text-gray-400 block mt-0.5">
                              {asg.subjectName} • Topic: {asg.topicName}
                            </span>
                          </td>
                          <td className="py-3 px-3">
                            <span className={`px-2 py-0.5 rounded-md text-[10px] font-bold ${
                              asg.assignmentType === 'MCQ'
                                ? 'bg-blue-50 text-blue-700'
                                : 'bg-purple-50 text-[#7655C9]'
                            }`}>
                              {asg.assignmentType === 'MCQ' ? 'MCQ Assessment' : 'Essay / Coursework'}
                            </span>
                          </td>
                          <td className="py-3 px-3 font-semibold text-gray-700">
                            {asg.scoreText}
                          </td>
                          <td className="py-3 px-3 text-right">
                            <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-50 text-emerald-700 border border-emerald-100">
                              {asg.status}
                            </span>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>

            {/* Parent Access Governance Notice Banner */}
            <div className="p-4 rounded-2xl bg-[#F4F0FF]/60 border border-[#E8DEF8] text-xs text-[#5D3EA8] space-y-1">
              <div className="flex items-center gap-2 font-bold text-sm text-[#4D2E98]">
                <ShieldCheck size={16} />
                <span>Parent Access & Academic Governance Rule</span>
              </div>
              <p className="text-gray-600 pl-6 text-[11px] leading-relaxed">
                • Parents have verified read-only access to continuous coursework marks, daily turnstile attendance, and official term report cards.<br />
                • Formal certified term transcripts with cryptographic validation seals are compiled under the Term Reports module once examination periods conclude.
              </p>
            </div>
          </div>

          {/* Right Column (1 Col): Attendance Logs & Quick Actions */}
          <div className="space-y-6">
            {/* Quick Attendance KPI Card */}
            <div className="bg-white rounded-2xl border border-[#EAE7F0] p-5 shadow-2xs space-y-4">
              <div className="flex items-center justify-between pb-3 border-b border-gray-100">
                <h3 className="text-sm font-bold text-[#1F2937]">Term Attendance</h3>
                <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                  typeof attendance?.percentage !== 'number' || (attendance?.totalHeld ?? 0) === 0
                    ? 'bg-gray-100 text-gray-600 border border-gray-200'
                    : attendance?.isEligible
                    ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                    : 'bg-rose-50 text-rose-700 border border-rose-200'
                }`}>
                  {typeof attendance?.percentage === 'number' && (attendance?.totalHeld ?? 0) > 0
                    ? (attendance?.policyStatus || (attendance.isEligible ? 'Target Met (>80%)' : 'Below 80% Cutoff'))
                    : 'No Data'}
                </span>
              </div>

              <div className="flex items-baseline justify-between">
                <div>
                  <span className="text-3xl font-extrabold text-[#1F2937] tracking-tight">
                    {typeof attendance?.percentage === 'number' && (attendance?.totalHeld ?? 0) > 0
                      ? `${attendance.percentage}%`
                      : 'No Data'}
                  </span>
                  <span className="text-xs text-gray-400 block mt-0.5">
                    {attendance?.presentCount ?? 0} Present of {attendance?.totalHeld ?? 0} Held Days
                  </span>
                </div>
                <div className="text-right">
                  <span className={`text-xs font-bold block ${
                    typeof attendance?.percentage !== 'number' || (attendance?.totalHeld ?? 0) === 0
                      ? 'text-gray-500'
                      : attendance?.isEligible
                      ? 'text-emerald-600'
                      : 'text-rose-600'
                  }`}>
                    {typeof attendance?.percentage !== 'number' || (attendance?.totalHeld ?? 0) === 0
                      ? 'Awaiting Logs'
                      : attendance?.isEligible
                      ? 'CAIE Qualified'
                      : 'Below Cutoff'}
                  </span>
                  <span className="text-[10px] text-gray-400">Target &gt; 80.0%</span>
                </div>
              </div>

              {/* Visual Progress Bar */}
              <div className="w-full bg-gray-100 rounded-full h-2 overflow-hidden">
                <div
                  className="bg-[#10B981] h-2 rounded-full transition-all"
                  style={{
                    width: `${
                      typeof attendance?.percentage === 'number' && (attendance?.totalHeld ?? 0) > 0
                        ? Math.min(100, attendance.percentage)
                        : 0
                    }%`,
                  }}
                />
              </div>
            </div>

            {/* Recent RFID Attendance Logs Card */}
            <div className="bg-white rounded-2xl border border-[#EAE7F0] p-5 shadow-2xs space-y-4">
              <div className="flex items-center justify-between">
                <div>
                  <h3 className="text-sm font-bold text-[#1F2937]">Recent Turnstile Logs</h3>
                  <p className="text-[11px] text-gray-400">Captured automatically at academy entry points</p>
                </div>
                <Clock size={16} className="text-gray-400" />
              </div>

              <div className="space-y-2.5">
                {recentAttendance.slice(0, 4).map((log) => {
                  const isPresent = log.status === 'Present';
                  const isLate = log.status === 'Late';
                  const isExcused = log.status === 'Excused';
                  return (
                    <div
                      key={log.id}
                      className="p-3 rounded-xl border border-gray-100 bg-[#FAF9FD] flex items-center justify-between text-xs"
                    >
                      <div className="space-y-0.5 min-w-0">
                        <span className="font-bold text-[#1F2937] block truncate">
                          {log.dateFormatted}
                        </span>
                        <span className="text-[10px] text-gray-500 block truncate">
                          In: {log.checkInTime} ({log.terminalLocation})
                        </span>
                      </div>

                      <span
                        className={`px-2 py-0.5 rounded-full text-[10px] font-bold shrink-0 ${
                          isPresent
                            ? 'bg-emerald-50 text-emerald-700'
                            : isExcused || isLate
                            ? 'bg-amber-50 text-amber-700'
                            : 'bg-rose-50 text-rose-700'
                        }`}
                      >
                        {log.status}
                      </span>
                    </div>
                  );
                })}
              </div>

              <div className="pt-2">
                <Link
                  href="/parent/attendance"
                  className="w-full py-2.5 px-3 rounded-xl border border-[#EAE7F0] bg-white hover:bg-gray-50 text-[#7655C9] font-bold text-xs flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
                >
                  <span>View Full Attendance Logs</span>
                  <ArrowRight size={13} />
                </Link>
              </div>
            </div>
          </div>
        </div>
      </main>
    </div>
  );
}
