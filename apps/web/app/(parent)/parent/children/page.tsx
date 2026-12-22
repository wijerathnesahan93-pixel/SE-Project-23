'use client';

import React, { useState, useEffect } from 'react';
import Link from 'next/link';
import {
  ArrowRight,
  ShieldCheck,
} from 'lucide-react';
import { useParentContext } from '@/context/ParentContext';
import { ParentHeader } from '@/components/parent/ParentHeader';
import { fetchAPI } from '@/lib/api';

interface ChildSubjectItem {
  id: string;
  name: string;
  code: string;
  codeBadge: string;
  accentColor: string;
  instructorName: string;
  facultyId: string;
  instructorEmail: string;
  recentTopic: string;
  lastScore: number;
  lastScoreText: string;
  topicPerformance: {
    percentage: number;
    tier: string;
    tierLabel: string;
    color: string;
  };
  assessmentsCount: number;
}

export default function MyChildrenPage() {
  const { children, selectedChild, selectedChildId, setSelectedChildId } = useParentContext();

  const [subjects, setSubjects] = useState<ChildSubjectItem[]>([]);
  const [loading, setLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!selectedChildId) {
      setLoading(false);
      return;
    }

    const controller = new AbortController();

    async function loadSubjects() {
      try {
        setLoading(true);
        setError(null);
        const res = await fetchAPI<{ total: number; subjects: ChildSubjectItem[] }>(
          `/parent/children/${selectedChildId}/subjects`,
          { signal: controller.signal }
        );
        if (controller.signal.aborted) return;
        if (res.success && res.data) {
          setSubjects(res.data.subjects || []);
        } else if (res.error?.code !== 'ABORTED') {
          setError(res.error?.message || 'Failed to load enrolled subjects.');
        }
      } catch (err: unknown) {
        if (!controller.signal.aborted) {
          setError(err instanceof Error ? err.message : 'Network error loading subjects.');
        }
      } finally {
        if (!controller.signal.aborted) {
          setLoading(false);
        }
      }
    }

    loadSubjects();
    return () => controller.abort();
  }, [selectedChildId]);

  return (
    <div className="flex flex-col min-h-screen">
      <ParentHeader
        breadcrumbCurrent="My Children"
      />

      <main className="flex-1 p-4 sm:p-6 lg:p-8 max-w-7xl mx-auto w-full space-y-6">
        {/* Header */}
        <div>
          <h1 className="text-xl sm:text-2xl font-extrabold text-[#1F2937] tracking-tight">
            Linked Student Records
          </h1>
          <p className="text-xs sm:text-sm text-gray-500 mt-1">
            View enrolled subjects, classroom instructors, and access your child's academic portals.
          </p>
        </div>

        {/* Error Alert */}
        {error && (
          <div className="p-4 rounded-2xl bg-rose-50 border border-rose-200 text-rose-700 text-xs font-semibold">
            {error}
          </div>
        )}

        {/* Multi-Child Selection Tabs (If parent has 2+ children) */}
        {children.length > 1 && (
          <div className="bg-white p-3 rounded-2xl border border-[#EAE7F0] shadow-2xs space-y-2">
            <span className="text-[10px] font-bold text-gray-400 uppercase tracking-wider block px-1">
              Select Child to View Details ({children.length} Linked Children)
            </span>
            <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-3">
              {children.map((c) => {
                const isSelected = c.id === selectedChildId;
                return (
                  <button
                    key={c.id}
                    onClick={() => setSelectedChildId(c.id)}
                    className={`p-3.5 rounded-xl border text-left transition-all cursor-pointer flex items-center justify-between ${
                      isSelected
                        ? 'bg-[#F4F0FF] border-[#7655C9] shadow-xs'
                        : 'bg-white border-[#EAE7F0] hover:bg-gray-50 text-gray-700'
                    }`}
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <div className={`w-10 h-10 rounded-xl flex items-center justify-center font-bold text-sm shrink-0 ${
                        isSelected ? 'bg-[#7655C9] text-white shadow-2xs' : 'bg-gray-100 text-gray-600'
                      }`}>
                        {c.firstName?.[0]}{c.lastName?.[0]}
                      </div>
                      <div className="flex flex-col min-w-0">
                        <span className="text-xs font-bold truncate text-[#1F2937]">{c.fullName}</span>
                        <span className="text-[11px] text-gray-500 truncate">{c.className} • {c.studentCode}</span>
                      </div>
                    </div>
                    {isSelected && (
                      <span className="px-2 py-0.5 rounded-full bg-[#7655C9] text-white text-[9px] font-bold shrink-0">
                        Active
                      </span>
                    )}
                  </button>
                );
              })}
            </div>
          </div>
        )}

        {/* Main Card: Enrolled Subjects & Faculty */}
        <div className="bg-white rounded-3xl border border-[#EAE7F0] p-5 sm:p-8 shadow-2xs space-y-6">
          <div className="border-b border-gray-100 pb-4">
            <h2 className="text-base sm:text-lg font-bold text-[#1F2937]">
              Enrolled Subjects and Teaching Faculty
            </h2>
            <p className="text-xs sm:text-sm text-gray-500 mt-0.5">
              Coursework curriculum followed by{' '}
              <strong className="text-[#7655C9]">{selectedChild?.fullName || 'Child'}</strong> for the 2026 Academic Year.
            </p>
          </div>

          {loading ? (
            <div className="space-y-4 py-4">
              <div className="h-28 bg-gray-100 animate-pulse rounded-2xl" />
              <div className="h-28 bg-gray-100 animate-pulse rounded-2xl" />
              <div className="h-28 bg-gray-100 animate-pulse rounded-2xl" />
            </div>
          ) : subjects.length === 0 ? (
            <div className="py-12 text-center text-gray-400 text-xs">
              No subjects enrolled for this student in the current session.
            </div>
          ) : (
            <div className="space-y-4">
              {subjects.map((subj) => {
                const tier = subj.topicPerformance?.tier;
                return (
                  <div
                    key={subj.id}
                    className="relative bg-white rounded-2xl border border-[#EAE7F0] p-4 sm:p-5 hover:shadow-xs transition-all flex flex-col md:flex-row md:items-center justify-between gap-4 overflow-hidden"
                  >
                    {/* Left Colored Accent Bar */}
                    <div
                      className="absolute left-0 top-0 bottom-0 w-1.5"
                      style={{ backgroundColor: subj.accentColor || '#7655C9' }}
                    />

                    {/* Subject Details */}
                    <div className="flex items-start sm:items-center gap-3.5 pl-2 min-w-0">
                      <div
                        className="w-12 h-12 rounded-full flex items-center justify-center font-bold text-xs shrink-0 shadow-2xs text-white"
                        style={{ backgroundColor: subj.accentColor || '#7655C9' }}
                      >
                        {subj.codeBadge}
                      </div>

                      <div className="space-y-1 min-w-0">
                        <h3 className="text-sm sm:text-base font-bold text-[#1F2937] truncate">
                          {subj.name}
                        </h3>
                        <p className="text-xs text-gray-500">
                          Instructor: <strong className="text-gray-700">{subj.instructorName}</strong>{' '}
                          <span className="text-gray-400">(Faculty ID: {subj.facultyId})</span>
                        </p>
                        <p className="text-xs text-gray-400">
                          Recent Topic: <span className="text-gray-600 font-medium">{subj.recentTopic}</span>
                        </p>
                      </div>
                    </div>

                    {/* Scores, Diagnostic Tier & Action CTA */}
                    <div className="flex items-center gap-3 self-end md:self-center shrink-0">
                      <div className="text-right hidden sm:block">
                        <span className="inline-block px-2.5 py-1 rounded-full bg-emerald-50 text-emerald-700 text-xs font-bold border border-emerald-100">
                          Last Score: {subj.lastScoreText}
                        </span>
                        <div className="mt-1">
                          <span
                            className={`inline-block px-2.5 py-0.5 rounded-full text-[11px] font-bold border ${
                              tier === 'Very Good'
                                ? 'bg-emerald-50 text-emerald-700 border-emerald-100'
                                : tier === 'Good'
                                ? 'bg-amber-50 text-amber-700 border-amber-100'
                                : 'bg-rose-50 text-rose-700 border-rose-100'
                            }`}
                          >
                            Topic: {subj.topicPerformance?.tierLabel}
                          </span>
                        </div>
                      </div>

                      <Link
                        href={`/parent/progress?subjectId=${subj.id}`}
                        className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-[#F4F0FF] hover:bg-[#EAE2FC] text-[#7655C9] text-xs font-bold transition-colors cursor-pointer"
                      >
                        <span>View {subj.codeBadge} Results</span>
                        <ArrowRight size={13} />
                      </Link>
                    </div>
                  </div>
                );
              })}
            </div>
          )}

          {/* Enrolment Governance Banner */}
          <div className="p-4 rounded-2xl bg-[#F4F0FF]/60 border border-[#E8DEF8] text-xs text-[#5D3EA8] space-y-1">
            <div className="flex items-center gap-2 font-bold text-xs text-[#4D2E98]">
              <ShieldCheck size={15} />
              <span>Enrolment Governance Rule</span>
            </div>
            <p className="text-gray-600 pl-5 text-[11px] leading-relaxed">
              Subject enrolment and class assignments are administered directly by the academy admissions office. Parents have verified read-only access to published assessments and formal term transcripts.
            </p>
          </div>
        </div>
      </main>
    </div>
  );
}
