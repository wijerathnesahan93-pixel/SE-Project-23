'use client';

import React, { useState, useEffect } from 'react';
import Link from 'next/link';
import {
  Printer,
  Download,
  Award,
  CheckCircle2,
  Calendar,
  GraduationCap,
  Building2,
  ShieldCheck,
  TrendingUp,
  AlertCircle,
} from 'lucide-react';
import { StudentHeader, StudentProfile } from '@/components/student';
import {
  CambridgeResultsSection,
  type CambridgeQualificationResultItem,
} from '@/components/academic/CambridgeResultsSection';
import { downloadBinaryAPI, fetchAPI } from '@/lib/api';
import { AuthUser, getStoredUser } from '@/lib/auth';
import { useStudentAcademicYear } from '@/context/StudentAcademicYearContext';

interface SubjectReport {
  id: string;
  name: string;
  code: string;
  teacherName: string;
  credits: number;
  courseworkMark: number | null;
  examMark: number | null;
  examPending?: boolean;
  compositeTotal: number | null;
  grade: string;
  gradePoints: number;
  remarks: string;
}

interface TermOption {
  id: string;
  name: string;
  cycleCode: string;
  startDate: string;
  endDate: string;
  isCurrent: boolean;
  status: string;
}

interface TermReportData {
  student: {
    id: string;
    fullName: string;
    studentCode: string;
    email: string;
    className: string;
    levelName: string;
    cambridgeStage: string;
  };
  terms: TermOption[];
  selectedTerm: TermOption | null;
  summary: {
    overallAverage: number | null;
    overallGrade: string;
    gpa: number;
    standing: string;
    classRank: string | null;
    attendanceRate: number | null;
    attendanceDisplayRate?: string;
    attendanceStatus: string;
    totalCredits: number;
    tutorRemarks: string;
    principalRemarks: string;
    issuedDate: string;
    verificationCode: string;
  };
  institute?: {
    name?: string;
    signatory_name?: string;
    signatory_title?: string;
  };
  subjects: SubjectReport[];
  cambridgeQualificationResults?: CambridgeQualificationResultItem[];
  isOfficialLocked: boolean;
}

export default function StudentReportsPage() {
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState('');
  const [reportData, setReportData] = useState<TermReportData | null>(null);
  const [selectedTermId, setSelectedTermId] = useState<string>('');
  const [viewMode, setViewMode] = useState<'term' | 'annual'>('term');
  const [annualReport, setAnnualReport] = useState<{
    terms: Array<{ id: string; name: string }>;
    subjects: Array<{
      subjectId: string;
      subjectName: string;
      subjectCode: string;
      termScores: Array<{ termId: string; termName: string; mark: number | null; grade: string }>;
      annualAverage: number | null;
    }>;
    summary: { overallAnnualAverage: number | null; termsIncluded: number; attendanceRate: number | null };
  } | null>(null);
  const [annualLoading, setAnnualLoading] = useState(false);

  const loadAnnualReport = async () => {
    setViewMode('annual');
    setAnnualLoading(true);
    try {
      const res = await fetchAPI<typeof annualReport>('/student/reports/annual');
      if (res.success && res.data) setAnnualReport(res.data);
    } finally {
      setAnnualLoading(false);
    }
  };

  const [student, setStudent] = useState<StudentProfile>({
    id: 'usr_student',
    firstName: 'Student',
    lastName: '',
    fullName: 'Student',
    email: 'student@lpf.lk',
    initials: 'ST',
    studentCode: 'LPF-ST',
  });

  const { yearQueryParam, selectedYearId } = useStudentAcademicYear();
  const skipNextTermEffectRef = React.useRef(false);

  const loadReport = async (termId?: string) => {
    setLoading(true);
    try {
      const params = new URLSearchParams();
      if (termId) params.set('termId', termId);
      if (yearQueryParam) {
        const yId = new URLSearchParams(yearQueryParam).get('academicYearId');
        if (yId) params.set('academicYearId', yId);
      }
      const qs = params.toString() ? `?${params.toString()}` : '';
      const res = await fetchAPI<TermReportData>(`/student/reports${qs}`);
      if (res.success && res.data) {
        setReportData(res.data);
        if (res.data.selectedTerm && !selectedTermId) {
          skipNextTermEffectRef.current = true;
          setSelectedTermId(res.data.selectedTerm.id);
        }
      }
    } catch (err) {
      console.error('Failed to load student reports:', err);
    } finally {
      setLoading(false);
    }
  };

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

  useEffect(() => {
    if (skipNextTermEffectRef.current) {
      skipNextTermEffectRef.current = false;
      return;
    }
    loadReport(selectedTermId || undefined);
  }, [selectedTermId, yearQueryParam, selectedYearId]);

  const handlePrint = () => {
    if (typeof window !== 'undefined') {
      window.print();
    }
  };

  const handleDownload = async () => {
    const query = selectedTermId ? `?termId=${encodeURIComponent(selectedTermId)}` : '';
    const ok = await downloadBinaryAPI(
      `/student/reports/pdf${query}`,
      'LPF_Official_Term_Report.pdf'
    );
    if (!ok && typeof window !== 'undefined') {
      window.print();
    }
  };

  const getGradeBadgeStyle = (grade: string) => {
    switch (grade) {
      case 'A*':
      case 'A':
        return 'bg-emerald-50 text-emerald-700 border-emerald-200';
      case 'B':
        return 'bg-purple-50 text-purple-700 border-purple-200';
      case 'C':
        return 'bg-blue-50 text-blue-700 border-blue-200';
      case 'D':
      case 'E':
        return 'bg-amber-50 text-amber-700 border-amber-200';
      default:
        return 'bg-rose-50 text-rose-700 border-rose-200';
    }
  };

  return (
    <>
      {/* Student Portal Header with Breadcrumbs */}
      <div className="print:hidden">
        <StudentHeader
          student={student}
          breadcrumbCurrent="Term Reports"
          breadcrumbParent={{ label: 'Home', href: '/student/home' }}
          searchPlaceholder="Search report subjects, remarks..."
          searchValue={searchQuery}
          onSearchChange={setSearchQuery}
        />
      </div>

      <main className="p-4 sm:p-6 lg:p-8 max-w-7xl mx-auto w-full space-y-6 print:p-0 print:m-0 print:max-w-none">
        {/* Breadcrumb & Action Toolbar */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 print:hidden">
          <div className="space-y-1">
            <div className="flex items-center gap-2 text-xs font-semibold text-gray-500">
              <Link href="/student/home" className="hover:text-[#7655C9] transition-colors">Home</Link>
              <span>/</span>
              <span className="text-[#7655C9] font-bold">Term Reports</span>
            </div>
            <h1 className="text-2xl sm:text-3xl font-extrabold text-[#1F2937] tracking-tight">
              Official Academic Term Reports
            </h1>
            <p className="text-xs sm:text-sm text-[#6B7280]">
              Authorised Cambridge International AS & A Level progress dossiers and official semester standing.
            </p>
          </div>

          {/* Action Buttons: Print & Download */}
          <div className="flex items-center gap-2.5 shrink-0">
            <button
              type="button"
              onClick={handlePrint}
              className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl border border-[#EAE7F0] bg-white text-gray-700 text-xs font-bold hover:bg-[#F8F9FC] hover:text-[#7655C9] transition-all shadow-2xs cursor-pointer"
            >
              <Printer size={15} />
              <span>Print Report Card</span>
            </button>
            <button
              type="button"
              onClick={handleDownload}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-[var(--brand-primary,#7655C9)] text-white text-xs font-bold hover:bg-[#6344B5] transition-all shadow-xs cursor-pointer"
            >
              <Download size={15} />
              <span>Download PDF</span>
            </button>
          </div>
        </div>

        {/* Term Switcher Tabs */}
        {reportData?.terms && reportData.terms.length > 0 && (
          <div className="bg-white p-2 sm:p-2.5 rounded-2xl border border-[#EAE7F0] shadow-2xs flex items-center gap-2 overflow-x-auto print:hidden">
            <div className="flex items-center gap-1.5 px-2 text-xs font-bold text-gray-400 uppercase tracking-wider shrink-0">
              <Calendar size={14} className="text-[#7655C9]" />
              <span>Session:</span>
            </div>
            <div className="flex items-center gap-2 flex-wrap">
              {reportData.terms.map((t) => {
                const isActive = viewMode === 'term' && (selectedTermId || reportData.selectedTerm?.id) === t.id;
                return (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() => {
                      setViewMode('term');
                      setSelectedTermId(t.id);
                    }}
                    className={`px-3.5 py-2 rounded-xl text-xs font-bold transition-all flex items-center gap-2 cursor-pointer ${
                      isActive
                        ? 'bg-[var(--brand-primary,#7655C9)] text-white shadow-xs'
                        : 'bg-[#F8F9FC] text-gray-600 hover:bg-[#F2EFFE] hover:text-[#7655C9] border border-[#EAE7F0]'
                    }`}
                  >
                    <span>{t.name}</span>
                    <span className={`text-[10px] px-1.5 py-0.5 rounded-md font-semibold ${
                      isActive ? 'bg-white/20 text-white' : 'bg-gray-200/70 text-gray-600'
                    }`}>
                      {t.status}
                    </span>
                  </button>
                );
              })}
              <button
                type="button"
                onClick={() => void loadAnnualReport()}
                className={`px-3.5 py-2 rounded-xl text-xs font-bold transition-all cursor-pointer ${
                  viewMode === 'annual'
                    ? 'bg-[var(--brand-primary,#7655C9)] text-white shadow-xs'
                    : 'bg-[#F8F9FC] text-[#7655C9] hover:bg-[#F2EFFE] border border-[#E0D5F7]'
                }`}
              >
                Annual Summary
              </button>
            </div>
          </div>
        )}

        {/* Loading State */}
        {viewMode === 'annual' ? (
          <div className="bg-white rounded-3xl border border-[#EAE7F0] p-6 shadow-2xs space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="text-base font-extrabold text-[#24212D]">Annual Consolidated Summary</h2>
              {annualReport && (
                <div className="flex gap-3 text-xs font-bold">
                  <span className="px-3 py-1 rounded-full bg-[var(--brand-soft,#F0EBFA)] text-[var(--brand-primary,#7655C9)]">
                    Annual Average: {annualReport.summary.overallAnnualAverage !== null ? `${annualReport.summary.overallAnnualAverage}%` : 'Pending'}
                  </span>
                  <span className="px-3 py-1 rounded-full bg-emerald-50 text-emerald-700">
                    Attendance: {annualReport.summary.attendanceRate !== null ? `${annualReport.summary.attendanceRate}%` : 'No Data'}
                  </span>
                </div>
              )}
            </div>
            {annualLoading ? (
              <p className="text-xs text-gray-500 py-8 text-center">Loading annual consolidated report…</p>
            ) : !annualReport || annualReport.subjects.length === 0 ? (
              <p className="text-xs text-gray-500 py-8 text-center">No term marks recorded yet for this academic year.</p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-xs">
                  <thead>
                    <tr className="text-left text-gray-500 border-b border-[#EAE7F0]">
                      <th className="py-2.5 pr-3">Subject</th>
                      {annualReport.terms.map((t) => (
                        <th key={t.id} className="py-2.5 px-3 text-center">{t.name}</th>
                      ))}
                      <th className="py-2.5 pl-3 text-right">Annual Avg</th>
                    </tr>
                  </thead>
                  <tbody>
                    {annualReport.subjects.map((subj) => (
                      <tr key={subj.subjectId} className="border-b border-[#EAE7F0]/60">
                        <td className="py-2.5 pr-3 font-semibold text-[#24212D]">
                          {subj.subjectName} <span className="text-gray-400 font-normal">({subj.subjectCode})</span>
                        </td>
                        {annualReport.terms.map((t) => {
                          const match = subj.termScores.find((sc) => sc.termId === t.id);
                          return (
                            <td key={t.id} className="py-2.5 px-3 text-center text-gray-700">
                              {match && match.mark !== null ? `${match.mark}% (${match.grade})` : '—'}
                            </td>
                          );
                        })}
                        <td className="py-2.5 pl-3 text-right font-bold text-[var(--brand-primary,#7655C9)]">
                          {subj.annualAverage !== null ? `${subj.annualAverage}%` : '—'}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        ) : loading && !reportData ? (
          <div className="bg-white rounded-3xl border border-[#EAE7F0] p-12 text-center shadow-2xs">
            <div className="w-10 h-10 border-3 border-[#7655C9] border-t-transparent rounded-full animate-spin mx-auto mb-3" />
            <p className="text-sm font-bold text-gray-600">Compiling Cambridge Academic Report...</p>
            <p className="text-xs text-gray-400 mt-1">Retrieving official term marks, coursework averages, and faculty remarks.</p>
          </div>
        ) : reportData ? (
          <div className="space-y-6">
            {/* Cambridge Academy Official Header (Clean Print-Friendly) */}
            <div className="bg-white rounded-3xl border border-[#EAE7F0] p-6 sm:p-8 shadow-2xs relative overflow-hidden">
              {/* Background Accent Gradient */}
              <div className="absolute top-0 right-0 w-80 h-80 bg-gradient-to-bl from-[#F4F0FF] via-white to-transparent opacity-80 pointer-events-none rounded-bl-full" />

              <div className="relative z-10 flex flex-col md:flex-row md:items-start justify-between gap-6 pb-6 border-b border-[#EAE7F0]">
                {/* Academy Crest & Title */}
                <div className="flex items-start gap-4">
                  <div className="w-14 h-14 rounded-2xl bg-gradient-to-br from-[#7655C9] to-[#5A3DA0] text-white flex items-center justify-center font-black text-xl shadow-md shrink-0">
                    LPF
                  </div>
                  <div>
                    <div className="flex items-center gap-2 flex-wrap mb-1">
                      <span className="text-[11px] font-bold text-[#7655C9] bg-[#F4F0FF] px-2.5 py-0.5 rounded-md">
                        Centre LK042
                      </span>
                      <span className="text-[11px] font-bold text-gray-500 bg-gray-100 px-2 py-0.5 rounded-md">
                        Cambridge International Education
                      </span>
                    </div>
                    <h2 className="text-xl sm:text-2xl font-black text-[#1F2937] tracking-tight">
                      LPF Academy of Higher Education
                    </h2>
                    <p className="text-xs text-gray-500 mt-0.5">
                      Official Cambridge International AS & A Level Term Academic Dossier • {reportData.selectedTerm?.name}
                    </p>
                  </div>
                </div>

                {/* Report Code & Issue Details */}
                <div className="text-left md:text-right space-y-1">
                  <span className="inline-block text-[11px] font-bold text-emerald-700 bg-emerald-50 border border-emerald-200 px-3 py-1 rounded-full">
                    Official Certified Record
                  </span>
                  <p className="text-xs text-gray-500 font-mono mt-1">
                    Verification: <strong className="text-gray-800">{reportData.summary.verificationCode}</strong>
                  </p>
                  <p className="text-xs text-gray-400">
                    Issued: {reportData.summary.issuedDate}
                  </p>
                </div>
              </div>

              {/* Student Identification & Standing Grid */}
              <div className="relative z-10 grid grid-cols-2 sm:grid-cols-4 gap-4 pt-6">
                <div className="p-3 bg-[#F8F9FC] rounded-2xl border border-[#EAE7F0]">
                  <p className="text-[11px] text-gray-400 font-bold uppercase tracking-wider">Candidate Name</p>
                  <p className="text-sm font-bold text-[#1F2937] mt-0.5 truncate">{reportData.student.fullName}</p>
                  <p className="text-[11px] text-gray-400 font-mono mt-0.5">{reportData.student.studentCode}</p>
                </div>

                <div className="p-3 bg-[#F8F9FC] rounded-2xl border border-[#EAE7F0]">
                  <p className="text-[11px] text-gray-400 font-bold uppercase tracking-wider">Academic Class</p>
                  <p className="text-sm font-bold text-[#1F2937] mt-0.5">{reportData.student.className}</p>
                  <p className="text-[11px] text-[#7655C9] font-semibold mt-0.5">{reportData.student.levelName}</p>
                </div>

                <div className="p-3 bg-[#F8F9FC] rounded-2xl border border-[#EAE7F0]">
                  <p className="text-[11px] text-gray-400 font-bold uppercase tracking-wider">Academic Standing</p>
                  <p className="text-sm font-bold text-purple-700 mt-0.5">{reportData.summary.standing}</p>
                  {reportData.summary.classRank && (
                    <p className="text-[11px] text-gray-400 mt-0.5">{reportData.summary.classRank}</p>
                  )}
                </div>

                <div className="p-3 bg-[#F8F9FC] rounded-2xl border border-[#EAE7F0]">
                  <p className="text-[11px] text-gray-400 font-bold uppercase tracking-wider">Attendance Compliance</p>
                  <div className="flex items-center gap-1.5 mt-0.5">
                    <CheckCircle2 size={15} className="text-emerald-600 shrink-0" />
                    <p className="text-sm font-bold text-emerald-700">
                      {reportData.summary.attendanceDisplayRate ||
                        (reportData.summary.attendanceRate !== null &&
                        reportData.summary.attendanceRate !== undefined
                          ? `${reportData.summary.attendanceRate}%`
                          : 'No Data')}
                    </p>
                  </div>
                  <p className="text-[10px] text-emerald-600 font-semibold mt-0.5">{reportData.summary.attendanceStatus}</p>
                </div>
              </div>
            </div>

            {/* Academic Highlights & Key Performance Metrics */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              <div className="bg-white rounded-2xl border border-[#EAE7F0] p-5 shadow-2xs">
                <div className="flex items-center justify-between text-gray-400 mb-2">
                  <span className="text-xs font-bold uppercase tracking-wider">Cumulative GPA</span>
                  <Award size={18} className="text-[#7655C9]" />
                </div>
                <div className="flex items-baseline gap-2">
                  <span className="text-3xl font-extrabold text-[#1F2937] tracking-tight">
                    {reportData.summary.gpa.toFixed(2)}
                  </span>
                  <span className="text-xs font-semibold text-gray-400">/ 4.00 Max</span>
                </div>
                <p className="text-xs text-gray-500 mt-1">Weighted grade point average</p>
              </div>

              <div className="bg-white rounded-2xl border border-[#EAE7F0] p-5 shadow-2xs">
                <div className="flex items-center justify-between text-gray-400 mb-2">
                  <span className="text-xs font-bold uppercase tracking-wider">Composite Average</span>
                  <TrendingUp size={18} className="text-emerald-600" />
                </div>
                <div className="flex items-baseline gap-2">
                  <span className="text-3xl font-extrabold text-[#1F2937] tracking-tight">
                    {reportData.summary.overallAverage !== null &&
                    reportData.summary.overallAverage !== undefined
                      ? `${reportData.summary.overallAverage}%`
                      : 'Pending'}
                  </span>
                  <span className={`text-xs font-extrabold px-2 py-0.5 rounded-md border ${getGradeBadgeStyle(reportData.summary.overallGrade)}`}>
                    {reportData.summary.overallGrade === 'PENDING'
                      ? 'Pending'
                      : `Grade ${reportData.summary.overallGrade}`}
                  </span>
                </div>
                <p className="text-xs text-gray-500 mt-1">40% Coursework + 60% Exam</p>
              </div>

              <div className="bg-white rounded-2xl border border-[#EAE7F0] p-5 shadow-2xs">
                <div className="flex items-center justify-between text-gray-400 mb-2">
                  <span className="text-xs font-bold uppercase tracking-wider">Curriculum Credits</span>
                  <GraduationCap size={18} className="text-blue-600" />
                </div>
                <div className="flex items-baseline gap-2">
                  <span className="text-3xl font-extrabold text-[#1F2937] tracking-tight">
                    {reportData.summary.totalCredits}
                  </span>
                  <span className="text-xs font-semibold text-gray-400">Enrolled Units</span>
                </div>
                <p className="text-xs text-gray-500 mt-1">Full-credit Cambridge courses</p>
              </div>

              <div className="bg-white rounded-2xl border border-[#EAE7F0] p-5 shadow-2xs">
                <div className="flex items-center justify-between text-gray-400 mb-2">
                  <span className="text-xs font-bold uppercase tracking-wider">Candidate Standing</span>
                  <ShieldCheck size={18} className="text-amber-600" />
                </div>
                <div className="flex items-baseline gap-2">
                  <span className="text-lg font-extrabold text-[#1F2937] truncate">
                    {reportData.summary.overallGrade === 'PENDING'
                      ? 'Pending'
                      : reportData.summary.overallGrade === 'A*' || reportData.summary.overallGrade === 'A'
                        ? 'Distinction'
                        : reportData.summary.overallGrade === 'B'
                          ? 'Merit'
                          : reportData.summary.overallGrade === 'F' || reportData.summary.overallGrade === 'U'
                            ? 'Needs Improvement'
                            : 'Good Standing'}
                  </span>
                </div>
                <p className="text-xs text-gray-500 mt-1">
                  {reportData.summary.overallGrade === 'PENDING'
                    ? 'Awaiting final term marks'
                    : reportData.summary.overallGrade === 'F' || reportData.summary.overallGrade === 'U'
                      ? 'Academic support recommended'
                      : 'Compliant for Honours Track'}
                </p>
              </div>
            </div>

            {/* Subject-Wise Marks & Performance Table */}
            <div className="bg-white rounded-3xl border border-[#EAE7F0] shadow-2xs overflow-hidden">
              <div className="p-5 sm:p-6 border-b border-[#EAE7F0] flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-[#FAF9FD]">
                <div>
                  <h3 className="text-base sm:text-lg font-bold text-[#1F2937]">
                    Subject-Wise Cambridge Academic Performance
                  </h3>
                  <p className="text-xs text-[#6B7280] mt-0.5">
                    Official breakdown of continuous assessment (40%) and terminal examinations (60%).
                  </p>
                </div>
                <span className="text-xs font-bold text-[#7655C9] bg-white border border-[#EAE7F0] px-3 py-1.5 rounded-xl shadow-2xs self-start sm:self-auto">
                  {reportData.subjects.length} Enrolled Subject{reportData.subjects.length === 1 ? '' : 's'}
                </span>
              </div>

              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="border-b border-[#EAE7F0] bg-[#F8F9FC] text-[11px] font-bold text-gray-500 uppercase tracking-wider">
                      <th className="py-3.5 px-4 sm:px-6">Subject & Syllabus</th>
                      <th className="py-3.5 px-4 text-center">Credits</th>
                      <th className="py-3.5 px-4 text-center">Coursework (40%)</th>
                      <th className="py-3.5 px-4 text-center">Exam (60%)</th>
                      <th className="py-3.5 px-4 text-center">Composite Mark</th>
                      <th className="py-3.5 px-4 text-center">Grade</th>
                      <th className="py-3.5 px-4 text-center">Points</th>
                      <th className="py-3.5 px-4 sm:px-6">Faculty Assessment & Remarks</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#EAE7F0] text-xs">
                    {reportData.subjects.map((subj) => (
                      <tr key={subj.id} className="hover:bg-[#FBFBFE] transition-colors">
                        <td className="py-4 px-4 sm:px-6">
                          <div className="min-w-0">
                            <div className="flex items-center gap-2 mb-1">
                              <span className="text-[10px] font-bold text-[#7655C9] bg-[#F4F0FF] px-2 py-0.5 rounded-md">
                                Code: {subj.code}
                              </span>
                            </div>
                            <p className="font-bold text-[#1F2937] text-sm">{subj.name}</p>
                            <p className="text-[11px] text-gray-400 mt-0.5">Lecturer: {subj.teacherName}</p>
                          </div>
                        </td>
                        <td className="py-4 px-4 text-center font-bold text-gray-700">
                          {subj.credits}
                        </td>
                        <td className="py-4 px-4 text-center">
                          <span className="font-bold text-gray-800">
                            {subj.courseworkMark !== null && subj.courseworkMark !== undefined
                              ? `${subj.courseworkMark}%`
                              : 'Pending'}
                          </span>
                          <div className="w-16 bg-gray-100 h-1.5 rounded-full mx-auto mt-1.5 overflow-hidden">
                            <div
                              className="bg-[#7655C9] h-full rounded-full"
                              style={{ width: `${subj.courseworkMark ?? 0}%` }}
                            />
                          </div>
                        </td>
                        <td className="py-4 px-4 text-center">
                          <span className="font-bold text-gray-800">
                            {subj.examMark !== null && subj.examMark !== undefined
                              ? `${subj.examMark}%`
                              : 'Pending'}
                          </span>
                          <div className="w-16 bg-gray-100 h-1.5 rounded-full mx-auto mt-1.5 overflow-hidden">
                            <div
                              className="bg-indigo-600 h-full rounded-full"
                              style={{ width: `${subj.examMark ?? 0}%` }}
                            />
                          </div>
                        </td>
                        <td className="py-4 px-4 text-center">
                          <span className="text-sm font-extrabold text-[#1F2937]">
                            {subj.compositeTotal !== null && subj.compositeTotal !== undefined
                              ? `${subj.compositeTotal}%`
                              : 'Pending'}
                          </span>
                        </td>
                        <td className="py-4 px-4 text-center">
                          <span className={`inline-block px-2.5 py-1 rounded-lg font-extrabold text-xs border ${getGradeBadgeStyle(subj.grade)}`}>
                            {subj.grade}
                          </span>
                        </td>
                        <td className="py-4 px-4 text-center font-bold text-gray-700">
                          {subj.gradePoints.toFixed(1)}
                        </td>
                        <td className="py-4 px-4 sm:px-6 max-w-xs text-gray-600 leading-relaxed">
                          {subj.remarks}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>

            {/* Official Endorsements & Digital Certification */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {/* Form Tutor Endorsement */}
              <div className="bg-white rounded-3xl border border-[#EAE7F0] p-6 shadow-2xs space-y-3">
                <div className="flex items-center gap-2.5 text-[#7655C9]">
                  <GraduationCap size={18} />
                  <h4 className="text-xs font-bold uppercase tracking-wider text-gray-600">
                    Form Tutor & Academic Advisor Endorsement
                  </h4>
                </div>
                <p className="text-xs sm:text-sm text-gray-600 italic bg-[#FAF9FD] p-3.5 rounded-xl border border-[#EAE7F0]">
                  &ldquo;{reportData.summary.tutorRemarks}&rdquo;
                </p>
                <div className="flex items-center justify-between pt-2 text-xs text-gray-400">
                  <span>
                    Sign-off:{' '}
                    <strong>
                      {reportData.institute?.signatory_name || 'Academic Registrar'}
                    </strong>
                  </span>
                  <span>
                    {reportData.institute?.signatory_title ||
                      `Form Tutor (${reportData.student.className})`}
                  </span>
                </div>
              </div>

              {/* Academy Principal Seal */}
              <div className="bg-white rounded-3xl border border-[#EAE7F0] p-6 shadow-2xs space-y-3">
                <div className="flex items-center gap-2.5 text-emerald-600">
                  <Building2 size={18} />
                  <h4 className="text-xs font-bold uppercase tracking-wider text-gray-600">
                    Principal & Academic Board Endorsement
                  </h4>
                </div>
                <p className="text-xs sm:text-sm text-gray-600 italic bg-[#FAF9FD] p-3.5 rounded-xl border border-[#EAE7F0]">
                  &ldquo;{reportData.summary.principalRemarks}&rdquo;
                </p>
                <div className="flex items-center justify-between pt-2 text-xs text-gray-400">
                  <span>
                    Authorized Signatory:{' '}
                    <strong>{reportData.institute?.name || 'LPF Academy'} Examination Board</strong>
                  </span>
                  <span className="font-mono text-[#7655C9] font-bold">
                    {reportData.isOfficialLocked ? 'STATUS: CERTIFIED LOCKED' : 'STATUS: PROVISIONAL'}
                  </span>
                </div>
              </div>
            </div>

            <CambridgeResultsSection
              results={reportData.cambridgeQualificationResults || []}
            />

            {/* Academy Internal Term Grading Reference (A*-G, U) */}
            <div className="bg-[#FAF9FD] rounded-2xl border border-[#EAE7F0] p-4 text-xs text-gray-500 space-y-2">
              <p className="font-bold text-gray-700 uppercase tracking-wider text-[11px]">
                Internal Academy Term Composite Scale (Official Cambridge Series Results Listed Separately Above):
              </p>
              <div className="grid grid-cols-3 sm:grid-cols-5 md:grid-cols-9 gap-2 text-center text-[11px]">
                <div className="bg-white p-2 rounded-xl border border-[#EAE7F0]">
                  <span className="font-bold text-emerald-700">A* (90+)</span>
                </div>
                <div className="bg-white p-2 rounded-xl border border-[#EAE7F0]">
                  <span className="font-bold text-emerald-600">A (80-89)</span>
                </div>
                <div className="bg-white p-2 rounded-xl border border-[#EAE7F0]">
                  <span className="font-bold text-purple-700">B (70-79)</span>
                </div>
                <div className="bg-white p-2 rounded-xl border border-[#EAE7F0]">
                  <span className="font-bold text-blue-700">C (60-69)</span>
                </div>
                <div className="bg-white p-2 rounded-xl border border-[#EAE7F0]">
                  <span className="font-bold text-amber-700">D (50-59)</span>
                </div>
                <div className="bg-white p-2 rounded-xl border border-[#EAE7F0]">
                  <span className="font-bold text-amber-600">E (40-49)</span>
                </div>
                <div className="bg-white p-2 rounded-xl border border-[#EAE7F0]">
                  <span className="font-bold text-orange-600">F (30-39)</span>
                </div>
                <div className="bg-white p-2 rounded-xl border border-[#EAE7F0]">
                  <span className="font-bold text-rose-600">G (20-29)</span>
                </div>
                <div className="bg-white p-2 rounded-xl border border-[#EAE7F0]">
                  <span className="font-bold text-rose-700">U (&lt;20)</span>
                </div>
              </div>
            </div>
          </div>
        ) : (
          <div className="bg-white rounded-3xl border border-[#EAE7F0] p-12 text-center shadow-2xs">
            <AlertCircle size={36} className="text-amber-500 mx-auto mb-3" />
            <p className="text-sm font-bold text-gray-700">No Term Report Available</p>
            <p className="text-xs text-gray-400 mt-1">There are no released academic reports for this session yet.</p>
          </div>
        )}
      </main>
    </>
  );
}
