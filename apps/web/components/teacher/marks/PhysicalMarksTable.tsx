'use client';

import React from 'react';
import Link from 'next/link';
import { Lock, RefreshCw, Users } from 'lucide-react';
import type { StudentMarkRow } from './types';

interface PhysicalMarksTableProps {
  loading: boolean;
  students: StudentMarkRow[];
  maxExamMark: number;
  marksState: Record<string, string>;
  focusedStudentId: string | null;
  computeLiveGrade: (valStr: string) => string | null;
  onFocusStudent: (studentId: string | null) => void;
  onMarkChange: (studentId: string, value: string) => void;
}

export function PhysicalMarksTable({
  loading,
  students,
  maxExamMark,
  marksState,
  focusedStudentId,
  computeLiveGrade,
  onFocusStudent,
  onMarkChange,
}: PhysicalMarksTableProps) {
  return (
    <div className="bg-white rounded-2xl p-5 sm:p-6 border border-[#EAE7F0] shadow-[0_1px_3px_rgba(0,0,0,0.02)] space-y-3.5">
      {students.length > 0 && (
        <div className="hidden lg:grid grid-cols-12 gap-3 px-5 py-3 bg-[#FAF9FD] rounded-xl text-[11px] font-bold tracking-wider text-[#7655C9] uppercase">
          <div className="col-span-2">STUDENT ID</div>
          <div className="col-span-2">STUDENT NAME</div>
          <div className="col-span-2 text-center">PHYSICAL EXAM MARK (0 - {maxExamMark})</div>
          <div className="col-span-2 text-center">MCQ ASSIGNMENT</div>
          <div className="col-span-2 text-center">ESSAY ASSIGNMENT</div>
          <div className="col-span-1 text-center">ATTENDANCE</div>
          <div className="col-span-1 text-center">GRADE</div>
        </div>
      )}

      {loading ? (
        <div className="py-16 flex flex-col items-center justify-center gap-3">
          <RefreshCw size={24} className="text-[#7655C9] animate-spin" />
          <span className="text-xs font-semibold text-[#64748B]">
            Loading student examination records...
          </span>
        </div>
      ) : students.length === 0 ? (
        <div className="py-16 text-center rounded-2xl border border-dashed border-[#DDD4F4] bg-[#FAF9FD]/60 p-8 space-y-3">
          <div className="w-14 h-14 rounded-2xl bg-[#F0EBFA] text-[#7655C9] flex items-center justify-center mx-auto shadow-sm">
            <Users size={28} />
          </div>
          <div className="max-w-md mx-auto">
            <p className="text-base font-bold text-[#1E1B4B]">
              No Students Enrolled in this Cohort
            </p>
            <p className="text-xs text-[#64748B] mt-1 leading-relaxed">
              No active student enrollments were found for the selected academic group. Assign students to this group to record physical examination marks.
            </p>
          </div>
          <div className="pt-2">
            <Link
              href="/teacher/subjects"
              className="px-4 py-2 bg-[#7655C9] text-white text-xs font-bold rounded-xl hover:bg-[#6544B5] transition-colors shadow-sm inline-block"
            >
              Manage Class Enrollments
            </Link>
          </div>
        </div>
      ) : (
        <div className="space-y-2.5">
          {students.map((st) => {
            const currentVal = marksState[st.studentId] !== undefined ? marksState[st.studentId] : '';
            const liveGrade = computeLiveGrade(currentVal) || st.grade;
            const isFocused = focusedStudentId === st.studentId;

            return (
              <div
                key={st.studentId}
                className={`border rounded-xl p-3 sm:px-5 sm:py-3.5 transition-all flex flex-col lg:grid lg:grid-cols-12 gap-3 lg:items-center ${
                  isFocused
                    ? 'bg-[#F9F7FD] border-[#7655C9] shadow-sm ring-1 ring-[#7655C9]/25'
                    : 'bg-white border-[#EAE7F0] hover:border-[#DDD4F4]'
                }`}
              >
                <div className="lg:col-span-2">
                  <span className="text-xs font-bold text-[#7655C9] font-mono tracking-tight">
                    {st.studentDisplayId}
                  </span>
                </div>

                <div className="lg:col-span-2 min-w-0">
                  <span className="text-xs font-bold text-[#1E1B4B] block truncate">
                    {st.studentName}
                  </span>
                </div>

                <div className="lg:col-span-2 flex items-center lg:justify-center gap-1.5">
                  <input
                    type="text"
                    inputMode="decimal"
                    placeholder={`0 - ${maxExamMark}`}
                    disabled={Boolean(st.isLocked)}
                    value={currentVal}
                    onFocus={() => onFocusStudent(st.studentId)}
                    onBlur={() => onFocusStudent(null)}
                    onChange={(e) => onMarkChange(st.studentId, e.target.value)}
                    className={`w-full max-w-[130px] h-10 px-3 text-center rounded-xl border font-extrabold text-sm text-[#1E1B4B] transition-all outline-none disabled:bg-slate-100 disabled:text-slate-500 ${
                      isFocused
                        ? 'border-[#7655C9] ring-2 ring-[#7655C9]/20 bg-white'
                        : 'border-[#EAE7F0] bg-[#FAF9FD]/80 hover:bg-white focus:bg-white'
                    }`}
                  />
                  {st.isLocked && (
                    <span title="Locked (Term Report Released)">
                      <Lock size={14} className="text-emerald-600 shrink-0" />
                    </span>
                  )}
                </div>

                <div className="lg:col-span-2 flex items-center lg:justify-center">
                  <div className="w-full max-w-[130px] h-10 px-3 rounded-xl border border-[#EAE7F0] bg-[#FAF9FD] flex items-center justify-center font-bold text-xs text-[#475569]">
                    {st.mcqAssignmentScore !== null ? `${st.mcqAssignmentScore}%` : '—'}
                  </div>
                </div>

                <div className="lg:col-span-2 flex items-center lg:justify-center">
                  <div className="w-full max-w-[130px] h-10 px-3 rounded-xl border border-[#EAE7F0] bg-[#FAF9FD] flex items-center justify-center font-bold text-xs text-[#475569]">
                    {st.essayAssignmentScore !== null ? `${st.essayAssignmentScore}%` : '—'}
                  </div>
                </div>

                <div className="lg:col-span-1 flex items-center lg:justify-center">
                  <div className="w-full max-w-[100px] h-10 px-2 rounded-xl border border-[#EAE7F0] bg-[#FAF9FD] flex items-center justify-center font-bold text-[11px] text-[#475569]">
                    {st.attendancePercentage !== null
                      ? `${st.attendancePercentage}%`
                      : st.attendanceDisplayRate || 'No Data'}
                  </div>
                </div>

                <div className="lg:col-span-1 flex items-center lg:justify-center">
                  {liveGrade ? (
                    <div
                      className={`w-8 h-8 rounded-xl font-extrabold text-xs flex items-center justify-center shadow-xs ${
                        liveGrade === 'A'
                          ? 'bg-[#DCFCE7] text-[#16A34A]'
                          : liveGrade === 'B'
                            ? 'bg-[#DBEAFE] text-[#2563EB]'
                            : liveGrade === 'C'
                              ? 'bg-[#FEF3C7] text-[#D97706]'
                              : liveGrade === 'S'
                                ? 'bg-[#FFEDD5] text-[#EA580C]'
                                : 'bg-[#FEE2E2] text-[#DC2626]'
                      }`}
                    >
                      {liveGrade}
                    </div>
                  ) : (
                    <div className="w-8 h-8 rounded-xl bg-[#FAF9FD] border border-[#EAE7F0] text-[#94A3B8] font-bold text-xs flex items-center justify-center">
                      —
                    </div>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
