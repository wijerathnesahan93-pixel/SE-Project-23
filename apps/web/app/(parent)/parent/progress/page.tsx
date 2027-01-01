'use client';

import React, { useState, useEffect, Suspense } from 'react';
import { useSearchParams } from 'next/navigation';
import {
  Download,
} from 'lucide-react';
import { useParentContext } from '@/context/ParentContext';
import { ParentHeader } from '@/components/parent/ParentHeader';
import { fetchAPI } from '@/lib/api';
import { CambridgeResultsSection, type CambridgeQualificationResultItem } from '@/components/academic/CambridgeResultsSection';

interface CourseworkItem {
  id: string;
  assignmentId: string;
  title: string;
  subjectId: string;
  subjectName: string;
  topicName: string;
  assignmentType: string;
  maxMark: number;
  deadline: string | null;
  awardedScore: number | null;
  percentage: number | null;
  scoreFormatted: string;
  percentageFormatted: string;
  diagnosticTier: string;
  tierCategory: string;
  teacherFeedback: string;
  teacherName: string;
  facultyId: string;
  gradedAt: string | null;
  submittedAt: string | null;
  status: string;
}

interface PhysicalExamItem {
  id: string;
  subjectName: string;
  termName: string;
  awardedMark: number;
  maxMark: number;
  percentage: number;
  awardedGrade?: string | null;
  isLocked?: boolean;
  scoreFormatted: string;
  recordedBy: string;
  recordedAt: string;
  status: string;
}

interface TopicDiagnosticItem {
  topicId: string;
  topicName: string;
  subjectName: string;
  percentage: number;
  diagnosticTier: string;
  color: string;
  assessmentsCount: number;
}

interface SubjectFilterOption {
  id: string;
  name: string;
}

interface TermFilterOption {
  id: string;
  name: string;
}

interface ChildProgressResponse {
  filterOptions?: {
    terms?: TermFilterOption[];
    subjects?: SubjectFilterOption[];
  };
  coursework?: CourseworkItem[];
  physicalExams?: PhysicalExamItem[];
  topicDiagnostics?: TopicDiagnosticItem[];
  cambridgeQualificationResults?: CambridgeQualificationResultItem[];
}

function AcademicProgressContent() {
  const searchParams = useSearchParams();
  const initialSubjectFilter = searchParams.get('subjectId') || 'ALL';

  const { selectedChild, selectedChildId } = useParentContext();

  const [coursework, setCoursework] = useState<CourseworkItem[]>([]);
  const [physicalExams, setPhysicalExams] = useState<PhysicalExamItem[]>([]);
  const [cambridgeResults, setCambridgeResults] = useState<CambridgeQualificationResultItem[]>([]);
  const [, setTopicDiagnostics] = useState<TopicDiagnosticItem[]>([]);
  const [subjects, setSubjects] = useState<SubjectFilterOption[]>([]);
  const [, setTerms] = useState<TermFilterOption[]>([]);

  const [selectedSubjectId, setSelectedSubjectId] = useState<string>(initialSubjectFilter);
  const [selectedType, setSelectedType] = useState<string>('ALL');
  const [selectedAssessmentId, setSelectedAssessmentId] = useState<string>('');

  const [activeTab, setActiveTab] = useState<'COURSEWORK' | 'PHYSICAL_EXAMS'>('COURSEWORK');
  const [loading, setLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!selectedChildId) {
      setLoading(false);
      return;
    }

    const controller = new AbortController();

    async function loadProgress() {
      try {
        setLoading(true);
        setError(null);
        let url = `/parent/children/${selectedChildId}/progress?type=${selectedType}`;
        if (selectedSubjectId !== 'ALL') {
          url += `&subjectId=${selectedSubjectId}`;
        }

        const res = await fetchAPI<ChildProgressResponse>(url, { signal: controller.signal });
        if (controller.signal.aborted) return;
        if (res.success && res.data) {
          const cwList = res.data.coursework || [];
          setCoursework(cwList);
          setPhysicalExams(res.data.physicalExams || []);
          setCambridgeResults(res.data.cambridgeQualificationResults || []);
          setTopicDiagnostics(res.data.topicDiagnostics || []);
          setSubjects(res.data.filterOptions?.subjects || []);
          setTerms(res.data.filterOptions?.terms || []);

          if (cwList.length > 0 && !selectedAssessmentId) {
            setSelectedAssessmentId(cwList[0].id);
          }
        } else if (res.error?.code !== 'ABORTED') {
          setError(res.error?.message || 'Failed to retrieve academic progress.');
        }
      } catch (err: unknown) {
        if (!controller.signal.aborted) {
          setError(err instanceof Error ? err.message : 'Network error fetching academic progress.');
        }
      } finally {
        if (!controller.signal.aborted) {
          setLoading(false);
        }
      }
    }

    loadProgress();
    return () => controller.abort();
  }, [selectedChildId, selectedSubjectId, selectedType]);

  const selectedAssessment = coursework.find((c) => c.id === selectedAssessmentId) || coursework[0] || null;

  const handleExportSummary = () => {
    if (typeof window !== 'undefined') {
      window.print();
    }
  };

  return (
    <div className="flex flex-col min-h-screen">
      <ParentHeader
        breadcrumbCurrent="Academic Progress and Results"
      />

      <main className="flex-1 p-4 sm:p-6 lg:p-8 max-w-7xl mx-auto w-full space-y-6">
        {/* Title & Linked Child Tag */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h1 className="text-xl sm:text-2xl font-extrabold text-[#1F2937] tracking-tight">
              Academic Progress and Results
            </h1>
            <p className="text-xs sm:text-sm text-gray-500 mt-1">
              Continuous coursework evaluations, physical examination records, and teacher qualitative feedback.
            </p>
          </div>

          <div className="flex items-center gap-2">
            <span className="px-3 py-1 rounded-full bg-[#F4F0FF] text-[#7655C9] font-bold text-xs border border-[#E8DEF8]">
              • {selectedChild?.fullName || 'Child'} - {selectedChild?.className || 'Cambridge'}
            </span>
          </div>
        </div>

        {/* Filter Bar & Export */}
        <div className="bg-white p-3.5 sm:p-4 rounded-2xl border border-[#EAE7F0] shadow-2xs flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2 sm:gap-3 flex-1 min-w-0">
            {/* Tab: Coursework vs Physical Exams */}
            <div className="flex items-center p-1 rounded-xl bg-gray-100 border border-gray-200">
              <button
                onClick={() => setActiveTab('COURSEWORK')}
                className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer ${
                  activeTab === 'COURSEWORK'
                    ? 'bg-white text-[#7655C9] shadow-xs'
                    : 'text-gray-500 hover:text-gray-900'
                }`}
              >
                Coursework ({coursework.length})
              </button>
              <button
                onClick={() => setActiveTab('PHYSICAL_EXAMS')}
                className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer ${
                  activeTab === 'PHYSICAL_EXAMS'
                    ? 'bg-white text-[#7655C9] shadow-xs'
                    : 'text-gray-500 hover:text-gray-900'
                }`}
              >
                Physical Exams ({physicalExams.length})
              </button>
            </div>

            {/* Subject Filter */}
            {activeTab === 'COURSEWORK' && (
              <>
                <select
                  value={selectedSubjectId}
                  onChange={(e) => setSelectedSubjectId(e.target.value)}
                  className="px-3 py-2 rounded-xl border border-[#EAE7F0] bg-white text-xs font-semibold text-gray-700 outline-none focus:border-[#7655C9] cursor-pointer"
                >
                  <option value="ALL">Subject: All Enrolled Subjects ({subjects.length})</option>
                  {subjects.map((s) => (
                    <option key={s.id} value={s.id}>{s.name}</option>
                  ))}
                </select>

                {/* Type Filter */}
                <select
                  value={selectedType}
                  onChange={(e) => setSelectedType(e.target.value)}
                  className="px-3 py-2 rounded-xl border border-[#EAE7F0] bg-white text-xs font-semibold text-gray-700 outline-none focus:border-[#7655C9] cursor-pointer"
                >
                  <option value="ALL">Type: All (MCQ and Essay)</option>
                  <option value="MCQ">MCQ Quizzes</option>
                  <option value="ESSAY">Essay / Coursework</option>
                </select>
              </>
            )}
          </div>

          <button
            onClick={handleExportSummary}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl border border-[#EAE7F0] bg-white hover:bg-gray-50 text-gray-700 text-xs font-bold transition-all shadow-2xs cursor-pointer shrink-0"
          >
            <Download size={14} />
            <span>Export Summary</span>
          </button>
        </div>

        {/* Error Banner */}
        {error && (
          <div className="p-4 rounded-2xl bg-rose-50 border border-rose-200 text-rose-700 text-xs font-semibold">
            {error}
          </div>
        )}

        {/* Tab 1: Coursework (Master-Detail 2-Column Layout) */}
        {activeTab === 'COURSEWORK' && (
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            {/* Left Column (2 Cols): Coursework Table */}
            <div className="lg:col-span-2 bg-white rounded-3xl border border-[#EAE7F0] p-5 sm:p-6 shadow-2xs space-y-4">
              <div className="border-b border-gray-100 pb-3">
                <h3 className="text-sm sm:text-base font-bold text-[#1F2937]">
                  Coursework and Continuous Assessment Marks
                </h3>
                <p className="text-xs text-gray-400">
                  Chronological history of evaluated MCQ tests and teacher-marked essay submissions.
                </p>
              </div>

              {loading ? (
                <div className="space-y-3 py-4">
                  <div className="h-16 bg-gray-100 animate-pulse rounded-xl" />
                  <div className="h-16 bg-gray-100 animate-pulse rounded-xl" />
                  <div className="h-16 bg-gray-100 animate-pulse rounded-xl" />
                </div>
              ) : coursework.length === 0 ? (
                <div className="py-12 text-center text-gray-400 text-xs">
                  No graded coursework matching the selected criteria.
                </div>
              ) : (
                <div className="space-y-2.5">
                  {coursework.map((item) => {
                    const isSelected = item.id === selectedAssessment?.id;
                    const hasScore = item.percentage !== null && item.percentage !== undefined;
                    const pct = hasScore ? item.percentage! : null;
                    const isWeak = pct !== null && pct < 50;
                    const isVeryGood = pct !== null && pct >= 75;

                    return (
                      <div
                        key={item.id}
                        onClick={() => setSelectedAssessmentId(item.id)}
                        className={`relative p-3.5 sm:p-4 rounded-2xl border transition-all cursor-pointer flex flex-col sm:flex-row sm:items-center justify-between gap-3 ${
                          isSelected
                            ? 'bg-[#FAF8FE] border-[#7655C9] shadow-xs'
                            : 'bg-white border-[#EAE7F0] hover:bg-gray-50/60'
                        }`}
                      >
                        {/* Red Accent for Weak */}
                        {isWeak && (
                          <div className="absolute left-0 top-0 bottom-0 w-1 bg-rose-500 rounded-l-2xl" />
                        )}

                        <div className="space-y-1 min-w-0 flex-1 pl-1">
                          <span className="text-xs sm:text-sm font-bold text-[#1F2937] block truncate">
                            {item.title}
                          </span>
                          <span className="text-[11px] text-gray-500 block truncate">
                            {item.subjectName} • Topic: <strong className="text-gray-700">{item.topicName}</strong>
                          </span>
                        </div>

                        <div className="flex items-center gap-3 sm:gap-4 shrink-0 justify-between sm:justify-end">
                          <div className="text-right">
                            <span className="text-xs font-bold text-[#1F2937] block">
                              {item.scoreFormatted}
                            </span>
                            <span className="text-[11px] text-gray-500 block">
                              {item.percentageFormatted}
                            </span>
                          </div>

                          <div className="text-right">
                            <span
                              className={`inline-block px-2.5 py-0.5 rounded-full text-[10px] font-bold ${
                                isVeryGood
                                  ? 'bg-emerald-50 text-emerald-700'
                                  : isWeak
                                  ? 'bg-rose-50 text-rose-700'
                                  : 'bg-amber-50 text-amber-700'
                              }`}
                            >
                              {item.diagnosticTier}
                            </span>
                          </div>

                          <button
                            className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all cursor-pointer ${
                              isSelected
                                ? 'bg-[#7655C9] text-white shadow-2xs'
                                : 'bg-[#F4F0FF] text-[#7655C9] hover:bg-[#EDE8FC]'
                            }`}
                          >
                            {isSelected ? 'Viewing' : 'Feedback'}
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>

            {/* Right Column (1 Col): Teacher Qualitative Feedback Panel */}
            <div className="space-y-6">
              <div className="bg-white rounded-3xl border border-[#EAE7F0] p-5 sm:p-6 shadow-2xs space-y-4">
                <div className="border-b border-gray-100 pb-3">
                  <h3 className="text-sm font-bold text-[#1F2937]">Teacher Qualitative Feedback</h3>
                  <p className="text-[11px] text-gray-400">Detailed remarks from evaluating faculty</p>
                </div>

                {selectedAssessment ? (
                  <div className="space-y-4">
                    <div>
                      <h4 className="text-xs sm:text-sm font-bold text-[#1F2937]">
                        {selectedAssessment.subjectName}
                      </h4>
                      <p className="text-xs text-gray-600 mt-0.5">{selectedAssessment.title}</p>
                      <p className="text-[11px] text-gray-400 mt-1">
                        Evaluator: <strong className="text-gray-700">{selectedAssessment.teacherName}</strong>{' '}
                        <span>({selectedAssessment.facultyId})</span>
                      </p>
                    </div>

                    {/* Awarded Mark Banner */}
                    <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-100 flex items-center justify-between">
                      <span className="text-xs font-bold text-emerald-800">Awarded Mark:</span>
                      <span className="text-xs font-extrabold text-emerald-700">
                        {selectedAssessment.scoreFormatted} ({selectedAssessment.percentageFormatted} - {selectedAssessment.tierCategory})
                      </span>
                    </div>

                    {/* Feedback Text */}
                    <div className="p-4 rounded-xl bg-[#FAF9FD] border border-gray-100 text-xs text-gray-700 leading-relaxed font-normal">
                      "{selectedAssessment.teacherFeedback}"
                    </div>

                    <div className="text-[10px] text-gray-400 pt-1">
                      {selectedAssessment.gradedAt || selectedAssessment.submittedAt
                        ? `Graded on ${new Date(selectedAssessment.gradedAt || selectedAssessment.submittedAt!).toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' })}`
                        : 'Pending teacher grading'}{' '}
                      • Available in student permanent record
                    </div>
                  </div>
                ) : (
                  <div className="py-12 text-center text-gray-400 text-xs">
                    Select an assessment on the left to inspect teacher remarks.
                  </div>
                )}
              </div>
            </div>
          </div>
        )}

        {/* Tab 2: Physical Written Examination Marks */}
        {activeTab === 'PHYSICAL_EXAMS' && (
          <div className="bg-white rounded-3xl border border-[#EAE7F0] p-5 sm:p-8 shadow-2xs space-y-6">
            <div className="border-b border-gray-100 pb-3">
              <h3 className="text-base font-bold text-[#1F2937]">Physical Examination Records</h3>
              <p className="text-xs text-gray-500">
                Official end-of-term physical paper marks recorded by examination faculty.
              </p>
            </div>

            {physicalExams.length === 0 ? (
              <div className="py-12 text-center text-gray-400 text-xs">
                No physical examination marks released yet for the selected session.
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {physicalExams.map((exam) => (
                  <div
                    key={exam.id}
                    className="p-5 rounded-2xl border border-[#EAE7F0] bg-white shadow-2xs space-y-3"
                  >
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-bold text-[#7655C9] uppercase tracking-wider">
                        {exam.termName}
                      </span>
                      <span className="px-2.5 py-0.5 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-100 text-[10px] font-bold">
                        Official Exam Mark
                      </span>
                    </div>

                    <h4 className="text-sm font-bold text-[#1F2937]">{exam.subjectName}</h4>

                    <div className="flex items-baseline justify-between pt-2 border-t border-gray-100">
                      <div>
                        <div className="flex items-center gap-2">
                          <span className="text-2xl font-black text-[#1F2937]">{exam.percentage}%</span>
                          {exam.awardedGrade && (
                            <span className="px-2 py-0.5 rounded-md bg-[#F4F0FF] text-[#7655C9] text-xs font-black">
                              Grade {exam.awardedGrade}
                            </span>
                          )}
                        </div>
                        <span className="text-xs text-gray-400 block mt-0.5">
                          Score: {exam.awardedMark} / {exam.maxMark}
                        </span>
                      </div>
                      <div className="text-right">
                        <span className="text-xs text-gray-500">Recorded By:</span>
                        <span className="text-xs font-bold text-gray-800 block">{exam.recordedBy}</span>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        <CambridgeResultsSection results={cambridgeResults} />
      </main>
    </div>
  );
}

export default function AcademicProgressPage() {
  return (
    <Suspense fallback={
      <div className="p-8 text-center text-xs text-gray-400">
        <div className="w-6 h-6 border-2 border-[#7655C9] border-t-transparent rounded-full animate-spin mx-auto mb-2" />
        <span>Loading academic progress...</span>
      </div>
    }>
      <AcademicProgressContent />
    </Suspense>
  );
}
