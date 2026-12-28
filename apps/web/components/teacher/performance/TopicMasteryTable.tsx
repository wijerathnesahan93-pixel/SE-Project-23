'use client';

import React from 'react';
import Link from 'next/link';
import { BookOpen, RefreshCw, Layers, AlertCircle, Clock, Check } from 'lucide-react';
import type { TopicPerformance } from './types';

interface TopicMasteryTableProps {
  loading: boolean;
  topics: TopicPerformance[];
  onSelectTopic: (topic: TopicPerformance) => void;
}

export function TopicMasteryTable({ loading, topics, onSelectTopic }: TopicMasteryTableProps) {
  return (
    <div className="w-full bg-white rounded-2xl p-5 sm:p-6 border border-[#EAE7F0] shadow-[0_1px_3px_rgba(0,0,0,0.02)] space-y-4">
      <div className="flex items-center gap-3">
        <div className="w-10 h-10 rounded-xl bg-[#F0EBFA] text-[#7655C9] flex items-center justify-center shrink-0">
          <Layers size={20} />
        </div>
        <div>
          <h2 className="text-base sm:text-lg font-bold text-[#1E1B4B]">Topic Mastery</h2>
          <p className="text-xs text-[#64748B] mt-0.5">
            Performance of syllabus topics based on all completed MCQ and essay/file assignments.
          </p>
        </div>
      </div>

      {topics.length > 0 && (
        <div className="hidden sm:grid grid-cols-12 gap-3 px-5 py-2.5 bg-[#FAF9FD] rounded-xl text-[11px] font-bold tracking-wider text-[#7655C9] uppercase">
          <div className="col-span-4">SYLLABUS TOPIC</div>
          <div className="col-span-2 text-left">TOPIC MASTERY</div>
          <div className="col-span-3 text-center">DIAGNOSTIC STATUS</div>
          <div className="col-span-2 text-left">STUDENTS BELOW 50%</div>
          <div className="col-span-1 text-right">ACTION</div>
        </div>
      )}

      {loading ? (
        <div className="py-14 flex flex-col items-center justify-center gap-3">
          <RefreshCw size={24} className="text-[#7655C9] animate-spin" />
          <span className="text-xs font-semibold text-[#64748B]">
            Analyzing student performance records...
          </span>
        </div>
      ) : topics.length === 0 ? (
        <div className="py-14 text-center rounded-2xl border border-dashed border-[#DDD4F4] bg-[#FAF9FD]/60 p-8 space-y-3">
          <div className="w-14 h-14 rounded-2xl bg-[#F0EBFA] text-[#7655C9] flex items-center justify-center mx-auto shadow-sm">
            <BookOpen size={28} />
          </div>
          <div className="max-w-md mx-auto">
            <p className="text-base font-bold text-[#1E1B4B]">No Topic Assignments Created Yet</p>
            <p className="text-xs text-[#64748B] mt-1 leading-relaxed">
              Create assignments for syllabus topics in the Teacher Portal to start monitoring cohort mastery and diagnostics.
            </p>
          </div>
          <div className="flex items-center justify-center gap-3 pt-2">
            <Link
              href="/teacher/assignments/create"
              className="px-4 py-2 bg-[#7655C9] text-white text-xs font-bold rounded-xl hover:bg-[#6544B5] transition-colors shadow-sm"
            >
              Create Assignment
            </Link>
            <Link
              href="/teacher/subjects"
              className="px-4 py-2 bg-white border border-[#EAE7F0] text-[#1E1B4B] text-xs font-bold rounded-xl hover:bg-[#F8F9FC] transition-colors"
            >
              Manage Subject Topics
            </Link>
          </div>
        </div>
      ) : (
        <div className="space-y-3">
          {topics.map((t) => {
            const hasData = t.hasSubmissions !== false && t.totalStudentsAssessed > 0;
            const isWeak = hasData && t.masteryPercentage < 50;
            const isVeryGood = hasData && t.masteryPercentage >= 75;

            const borderAccentClass = !hasData
              ? 'border-l-[#CBD5E1]'
              : isWeak
                ? 'border-l-[#EF4444]'
                : isVeryGood
                  ? 'border-l-[#10B981]'
                  : 'border-l-[#F59E0B]';

            const progressColorClass = !hasData
              ? 'bg-[#CBD5E1]'
              : isWeak
                ? 'bg-[#EF4444]'
                : isVeryGood
                  ? 'bg-[#10B981]'
                  : 'bg-[#F59E0B]';

            return (
              <div
                key={t.id}
                className={`border border-[#EAE7F0] border-l-4 ${borderAccentClass} rounded-xl p-4 bg-white hover:shadow-md transition-all flex flex-col sm:grid sm:grid-cols-12 gap-3 sm:items-center`}
              >
                <div className="sm:col-span-4 min-w-0">
                  <span className="font-bold text-[#1E1B4B] text-sm leading-tight block truncate">
                    {t.name}
                  </span>
                  {t.assessmentsCount > 0 && (
                    <span className="text-[10px] text-[#94A3B8] font-medium block mt-0.5">
                      {t.assessmentsCount} {t.assessmentsCount === 1 ? 'assignment' : 'assignments'} active
                    </span>
                  )}
                </div>

                <div className="sm:col-span-2 flex flex-col justify-center">
                  <span className="font-bold text-sm text-[#1E1B4B] tabular-nums">
                    {hasData ? `${t.masteryPercentage.toFixed(1)}%` : '0.0%'}
                  </span>
                  <div className="w-full h-1.5 bg-[#F1F3F9] rounded-full overflow-hidden mt-1.5">
                    <div
                      className={`h-full rounded-full transition-all duration-500 ${progressColorClass}`}
                      style={{
                        width: `${hasData ? Math.min(100, Math.max(0, t.masteryPercentage)) : 0}%`,
                      }}
                    />
                  </div>
                </div>

                <div className="sm:col-span-3 flex sm:justify-center">
                  {!hasData ? (
                    <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold bg-[#F1F3F9] text-[#64748B]">
                      <Clock size={13} className="shrink-0" />
                      <span>Pending Submissions</span>
                    </span>
                  ) : isWeak ? (
                    <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold bg-[#FEE2E2] text-[#DC2626]">
                      <AlertCircle size={13} className="shrink-0" />
                      <span>Weak (&lt; 50%)</span>
                    </span>
                  ) : isVeryGood ? (
                    <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold bg-[#DCFCE7] text-[#16A34A]">
                      <Check size={13} className="shrink-0 stroke-[2.5]" />
                      <span>Very Good (≥ 75%)</span>
                    </span>
                  ) : (
                    <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold bg-[#FEF3C7] text-[#D97706]">
                      <Check size={13} className="shrink-0 stroke-[2.5]" />
                      <span>Good (50% – 74%)</span>
                    </span>
                  )}
                </div>

                <div className="sm:col-span-2 flex flex-col justify-center">
                  <span className={`text-xs font-bold ${isWeak ? 'text-[#DC2626]' : 'text-[#1E1B4B]'}`}>
                    {String(t.studentsBelow50Count).padStart(2, '0')} Students
                  </span>
                  <span className="text-[11px] text-[#64748B] font-medium leading-tight">
                    {t.supportNote}
                  </span>
                </div>

                <div className="sm:col-span-1 flex items-center sm:justify-end pt-2 sm:pt-0 border-t sm:border-t-0 border-[#F1F3F9]">
                  <button
                    onClick={() => onSelectTopic(t)}
                    className="text-xs font-bold text-[#7655C9] hover:text-[#5839A3] hover:underline flex items-center gap-1 whitespace-nowrap transition-colors"
                  >
                    <span>View Details</span>
                    <span aria-hidden="true">&rarr;</span>
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
