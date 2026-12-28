'use client';

import React, { useState, useEffect, useMemo } from 'react';
import {
  Info,
  BarChart2,
} from 'lucide-react';
import { StudentHeader, StudentProfile } from '@/components/student';
import {
  CambridgeResultsSection,
  type CambridgeQualificationResultItem,
} from '@/components/academic/CambridgeResultsSection';
import { fetchAPI } from '@/lib/api';
import { AuthUser, getStoredUser } from '@/lib/auth';
import { useStudentAcademicYear } from '@/context/StudentAcademicYearContext';

interface TopicEvidence {
  topicId: string;
  topicName: string;
  subjectName: string;
  percentage: number;
  diagnosticTier: 'Weak' | 'Good' | 'Very Good';
  tierColor: 'red' | 'amber' | 'green';
  assessmentsCount?: number;
}

interface SubjectProgression {
  id: string;
  name: string;
  shortName: string;
  term1Score: number;
  term2Score: number;
  growth: number;
  examMark: number;
  assignmentMark: number;
  activeTermScore?: number;
  termScores?: Array<{
    termId: string;
    termName: string;
    score: number;
    asgMark: number;
    examMark: number;
  }>;
}

interface AcademicTermInfo {
  id: string;
  name: string;
  start_date: string;
  end_date: string;
  status: string;
  is_current_session: boolean;
  year?: number;
}

interface StudentPerformanceResponse {
  topicEvidence?: TopicEvidence[];
  terms?: AcademicTermInfo[];
  currentTerm?: AcademicTermInfo | null;
  progressions?: SubjectProgression[];
  cambridgeQualificationResults?: CambridgeQualificationResultItem[];
}

export default function StudentPerformancePage() {
  const [activeFilter, setActiveFilter] = useState<'ALL' | 'WEAK'>('ALL');
  const [searchQuery, setSearchQuery] = useState('');
  const [loading, setLoading] = useState(true);

  const [student, setStudent] = useState<StudentProfile>({
    id: 'usr_student',
    firstName: 'Student',
    lastName: '',
    fullName: 'Student',
    email: 'student@lpf.lk',
    initials: 'ST',
    studentCode: 'LPF-ST',
  });

  const [topicEvidence, setTopicEvidence] = useState<TopicEvidence[]>([]);
  const [subjectProgressions, setSubjectProgressions] = useState<SubjectProgression[]>([]);
  const [academicTerms, setAcademicTerms] = useState<AcademicTermInfo[]>([]);
  const [currentTerm, setCurrentTerm] = useState<AcademicTermInfo | null>(null);
  const [cambridgeResults, setCambridgeResults] = useState<CambridgeQualificationResultItem[]>([]);

  const { yearQueryParam, selectedYearId } = useStudentAcademicYear();

  useEffect(() => {
    let isMounted = true;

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

    // Fetch real performance data
    const qs = yearQueryParam ? `?${yearQueryParam}` : '';
    fetchAPI<StudentPerformanceResponse>(`/student/performance${qs}`)
      .then((res) => {
        if (isMounted && res?.success && res?.data) {
          if (Array.isArray(res.data.topicEvidence)) {
            setTopicEvidence(res.data.topicEvidence);
          }
          if (Array.isArray(res.data.terms)) {
            setAcademicTerms(res.data.terms);
          }
          if (res.data.currentTerm) {
            setCurrentTerm(res.data.currentTerm);
          }
          if (Array.isArray(res.data.progressions)) {
            setSubjectProgressions(res.data.progressions);
          }
          if (Array.isArray(res.data.cambridgeQualificationResults)) {
            setCambridgeResults(res.data.cambridgeQualificationResults);
          }
        }
      })
      .catch((err) => {
        console.error('Failed to load performance data:', err);
      })
      .finally(() => {
        if (isMounted) setLoading(false);
      });

    return () => {
      isMounted = false;
    };
  }, [yearQueryParam, selectedYearId]);

  const displayedTopics = useMemo(() => {
    let list = topicEvidence;
    if (activeFilter === 'WEAK') {
      list = list.filter((t) => t.diagnosticTier === 'Weak');
    }
    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase();
      list = list.filter(
        (t) => t.topicName.toLowerCase().includes(q) || t.subjectName.toLowerCase().includes(q)
      );
    }
    return list;
  }, [topicEvidence, activeFilter, searchQuery]);

  const weakCount = topicEvidence.filter((t) => t.diagnosticTier === 'Weak').length;

  return (
    <>
      <StudentHeader
        student={student}
        breadcrumbCurrent="My Performance and Term Marks"
        breadcrumbParent={{ label: 'Home', href: '/student/home' }}
        searchPlaceholder="Search topics, term exam marks..."
        searchValue={searchQuery}
        onSearchChange={setSearchQuery}
      />

      <main className="p-4 sm:p-6 lg:p-8 max-w-7xl mx-auto w-full space-y-6">
        {/* Page Title - Clean & Minimalist (Figma 1:1) */}
        <div>
          <h1 className="text-2xl sm:text-3xl font-extrabold text-[#1F2937] tracking-tight">
            Performance and Term Marks Analysis
          </h1>
          <p className="text-xs sm:text-sm text-[#6B7280] mt-1">
            Diagnostic assessment evidence and term progression tracking
          </p>
        </div>

        {/* 2-Column Grid (Left: Topic-Level Diagnostic Evidence, Right: Visual Analytics) */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Left Column: Topic-Level Diagnostic Evidence (7 Cols) */}
          <div className="lg:col-span-7 bg-white border border-[#EAE7F0] rounded-3xl p-6 sm:p-7 shadow-2xs space-y-5">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <h2 className="text-base font-bold text-[#1F2937]">
                  Topic-Level Diagnostic Evidence
                </h2>
                <p className="text-xs text-[#6B7280] mt-0.5">
                  All-time average from completed MCQ and Essay assignments.
                </p>
              </div>

              {/* Filter Tabs */}
              <div className="flex items-center gap-1.5 bg-[#F8F9FC] border border-[#EAE7F0] p-1 rounded-xl shrink-0 self-start sm:self-auto">
                <button
                  type="button"
                  onClick={() => setActiveFilter('ALL')}
                  className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all ${
                    activeFilter === 'ALL'
                      ? 'bg-[#7655C9] text-white shadow-2xs'
                      : 'text-gray-500 hover:text-gray-800'
                  }`}
                >
                  All Topics ({topicEvidence.length})
                </button>
                <button
                  type="button"
                  onClick={() => setActiveFilter('WEAK')}
                  className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all ${
                    activeFilter === 'WEAK'
                      ? 'bg-[#7655C9] text-white shadow-2xs'
                      : 'text-gray-500 hover:text-gray-800'
                  }`}
                >
                  Weak ({weakCount})
                </button>
              </div>
            </div>

            {loading ? (
              <div className="py-12 text-center">
                <div className="w-8 h-8 border-2 border-[#7655C9] border-t-transparent rounded-full animate-spin mx-auto" />
                <p className="text-xs font-semibold text-gray-500 mt-2">Loading performance evidence...</p>
              </div>
            ) : topicEvidence.length === 0 ? (
              <div className="py-12 text-center space-y-2 border border-dashed border-gray-100 rounded-2xl">
                <BarChart2 size={32} className="mx-auto text-gray-300" />
                <h3 className="text-sm font-bold text-gray-800">No Assessment Evidence Recorded</h3>
                <p className="text-xs text-gray-500 max-w-sm mx-auto">
                  Complete online MCQ assessments or submit essay assignments to build your topic mastery profile.
                </p>
              </div>
            ) : displayedTopics.length === 0 ? (
              <div className="py-8 text-center text-xs text-gray-500">
                No topics found matching your active filter.
              </div>
            ) : (
              <>
                {/* Table Header */}
                <div className="grid grid-cols-12 text-[11px] font-bold text-[#6B7280] uppercase tracking-wider px-2 pb-2 border-b border-gray-100">
                  <div className="col-span-6">Topic and Subject</div>
                  <div className="col-span-3 text-left">Score</div>
                  <div className="col-span-3 text-right">Status</div>
                </div>

                {/* Topic Rows */}
                <div className="space-y-3.5">
                  {displayedTopics.map((topic) => (
                    <div
                      key={topic.topicId}
                      className="grid grid-cols-12 items-center px-2 py-1.5 rounded-xl hover:bg-gray-50/70 transition-colors"
                    >
                      {/* Topic and Subject */}
                      <div className="col-span-6 pr-2">
                        <p className="text-xs font-bold text-[#1F2937] truncate leading-tight">
                          {topic.topicName}
                        </p>
                        <p className="text-[11px] text-[#6B7280] truncate mt-0.5">
                          {topic.subjectName}
                        </p>
                      </div>

                      {/* Score + Progress Bar */}
                      <div className="col-span-3 pr-4">
                        <p
                          className={`text-xs font-bold ${
                            topic.tierColor === 'red'
                              ? 'text-rose-600'
                              : topic.tierColor === 'amber'
                              ? 'text-amber-600'
                              : 'text-emerald-600'
                          }`}
                        >
                          {topic.percentage.toFixed(1)}%
                        </p>
                        <div className="w-full bg-gray-100 h-1.5 rounded-full overflow-hidden mt-1">
                          <div
                            className={`h-full rounded-full ${
                              topic.tierColor === 'red'
                                ? 'bg-rose-500'
                                : topic.tierColor === 'amber'
                                ? 'bg-amber-500'
                                : 'bg-emerald-500'
                            }`}
                            style={{ width: `${Math.min(100, topic.percentage)}%` }}
                          ></div>
                        </div>
                      </div>

                      {/* Status Badge */}
                      <div className="col-span-3 text-right">
                        <span
                          className={`inline-block px-2.5 py-0.5 rounded-full text-[10px] font-bold ${
                            topic.tierColor === 'red'
                              ? 'bg-rose-50 text-rose-600 border border-rose-200'
                              : topic.tierColor === 'amber'
                              ? 'bg-amber-50 text-amber-700 border border-amber-200'
                              : 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                          }`}
                        >
                          {topic.tierColor === 'red'
                            ? 'Weak (Below 50%)'
                            : topic.tierColor === 'amber'
                            ? 'Good (50% - 74%)'
                            : 'Very Good (75%+)'}
                        </span>
                      </div>
                    </div>
                  ))}
                </div>
              </>
            )}
          </div>

          {/* Right Column: Progression & Component Breakdown (5 Cols) */}
          <div className="lg:col-span-5 space-y-6">
            {/* Top Card: Term Marks Progression Analysis */}
            <div className="bg-white border border-[#EAE7F0] rounded-3xl p-6 sm:p-7 shadow-2xs space-y-5">
              <div className="flex items-center justify-between">
                <h2 className="text-base font-bold text-[#1F2937]">
                  Term Marks Progression Analysis
                </h2>

                {/* Legend */}
                <div className="flex items-center gap-3 text-xs font-semibold text-[#4B5563]">
                  <div className="flex items-center gap-1.5">
                    <span className="w-2.5 h-2.5 rounded-sm bg-[#DDD6FE]"></span>
                    <span>{academicTerms[0]?.name || 'Term 1'}</span>
                  </div>
                  {academicTerms.length > 1 && (
                    <div className="flex items-center gap-1.5">
                      <span className="w-2.5 h-2.5 rounded-sm bg-[#7655C9]"></span>
                      <span>{academicTerms[1]?.name || 'Term 2'}</span>
                    </div>
                  )}
                </div>
              </div>

              {subjectProgressions.length === 0 ? (
                <div className="py-12 text-center text-xs text-gray-500">
                  Progression tracking will appear once term exam marks or assignments are recorded.
                </div>
              ) : (
                <>
                  {/* Vertical Bar Chart with Reference Grid */}
                  <div className="pt-4 pb-2">
                    <div className="relative h-48 flex items-end justify-around px-4 border-b border-gray-200">
                      {/* Dashed reference lines */}
                      <div className="absolute inset-0 flex flex-col justify-between pointer-events-none text-[10px] text-gray-400 font-medium">
                        <div className="border-b border-dashed border-gray-100 pb-0.5">100%</div>
                        <div className="border-b border-dashed border-gray-100 pb-0.5">75%</div>
                        <div className="border-b border-dashed border-gray-100 pb-0.5">50%</div>
                        <div className="border-b border-dashed border-gray-100 pb-0.5">25%</div>
                        <div>0%</div>
                      </div>

                      {/* Bars grouped per subject */}
                      {subjectProgressions.slice(0, 3).map((subj) => {
                        const hasTerm2 = academicTerms.length > 1;
                        return (
                          <div key={subj.id} className="relative z-10 flex flex-col items-center gap-1 h-full justify-end">
                            <div className="flex items-end gap-1.5 h-36">
                              {/* Term 1 Bar */}
                              <div className="flex flex-col items-center gap-1">
                                <span className="text-[10px] font-bold text-gray-500">{subj.term1Score}%</span>
                                <div
                                  className="w-5 sm:w-6 bg-[#DDD6FE] rounded-t-md transition-all duration-500"
                                  style={{ height: `${(Math.max(0, Math.min(100, subj.term1Score)) / 100) * 110}px` }}
                                ></div>
                              </div>

                              {/* Term 2 Bar (Primary #7655C9) */}
                              {hasTerm2 && (
                                <div className="flex flex-col items-center gap-1">
                                  <span className="text-[10px] font-bold text-[#7655C9]">{subj.term2Score}%</span>
                                  <div
                                    className="w-5 sm:w-6 bg-[#7655C9] rounded-t-md transition-all duration-500"
                                    style={{ height: `${(Math.max(0, Math.min(100, subj.term2Score)) / 100) * 110}px` }}
                                  ></div>
                                </div>
                              )}
                            </div>

                            {/* Subject Label */}
                            <p className="text-[11px] font-bold text-[#1F2937] text-center mt-2 leading-tight max-w-[85px] truncate">
                              {subj.shortName}
                            </p>
                            {hasTerm2 && subj.growth !== 0 ? (
                              <p className={`text-[10px] font-bold ${subj.growth >= 0 ? 'text-emerald-600' : 'text-rose-600'}`}>
                                {subj.growth >= 0 ? `+${subj.growth.toFixed(1)}%` : `${subj.growth.toFixed(1)}%`} Growth
                              </p>
                            ) : (
                              <p className="text-[10px] font-bold text-[#7655C9]">
                                {subj.term1Score > 0 ? `${subj.term1Score}% Blended` : 'No marks yet'}
                              </p>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  </div>

                  {/* Overall Term Growth Callout Banner */}
                  <div className="bg-[#F8F5FF] border border-[#EAE5F8] rounded-xl p-3 flex items-center gap-2.5 text-xs font-semibold text-[#7655C9]">
                    <Info size={16} className="shrink-0 text-[#7655C9]" />
                    <span>
                      {academicTerms.length > 1
                        ? 'Continuous growth analysis calculated between academic terms'
                        : `Current evaluation progress for ${currentTerm?.name || 'Active Term'}`}
                    </span>
                  </div>
                </>
              )}
            </div>

            {/* Bottom Card: Term Evaluation Component Analysis */}
            <div className="bg-white border border-[#EAE7F0] rounded-3xl p-6 sm:p-7 shadow-2xs space-y-4">
              <div className="flex items-center justify-between">
                <h2 className="text-base font-bold text-[#1F2937]">
                  {currentTerm ? `${currentTerm.name} Component Breakdown` : 'Term Evaluation Component Analysis'}
                </h2>

                {/* Legend */}
                <div className="flex items-center gap-3 text-xs font-semibold text-[#4B5563]">
                  <div className="flex items-center gap-1.5">
                    <span className="w-2.5 h-2.5 rounded-sm bg-[#7655C9]"></span>
                    <span>Exam (60%)</span>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <span className="w-2.5 h-2.5 rounded-sm bg-[#DDD6FE]"></span>
                    <span>Coursework (40%)</span>
                  </div>
                </div>
              </div>

              {subjectProgressions.length === 0 ? (
                <div className="py-8 text-center text-xs text-gray-500">
                  Component analysis will appear once exams or coursework are submitted.
                </div>
              ) : (
                <div className="space-y-4 pt-1">
                  {subjectProgressions.slice(0, 4).map((subj) => (
                    <div key={subj.id} className="space-y-1.5">
                      <div className="flex items-center justify-between text-xs">
                        <span className="font-bold text-[#1F2937]">{subj.shortName}</span>
                        <span className="text-[11px] text-[#6B7280]">
                          Exam: <span className="font-bold text-gray-800">{subj.examMark}%</span> | Assgn: <span className="font-bold text-gray-800">{subj.assignmentMark}%</span>
                        </span>
                      </div>

                      {/* Dual Horizontal Stacked Progress Bar */}
                      <div className="w-full bg-gray-100 h-2.5 rounded-full overflow-hidden flex">
                        <div
                          className="bg-[#7655C9] h-full transition-all duration-500"
                          style={{ width: `${subj.examMark * 0.6}%` }}
                          title={`Exam: ${subj.examMark}%`}
                        ></div>
                        <div
                          className="bg-[#DDD6FE] h-full transition-all duration-500"
                          style={{ width: `${subj.assignmentMark * 0.4}%` }}
                          title={`Assignments: ${subj.assignmentMark}%`}
                        ></div>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>

        <CambridgeResultsSection results={cambridgeResults} />
      </main>
    </>
  );
}
