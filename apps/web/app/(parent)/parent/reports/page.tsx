'use client';

import React, { useState, useEffect } from 'react';
import {
  FileText,
  Download,
  Printer,
  Clock,
  ShieldCheck,
  Eye,
  X,
} from 'lucide-react';
import { useParentContext } from '@/context/ParentContext';
import { ParentHeader } from '@/components/parent/ParentHeader';
import { fetchAPI, downloadBinaryAPI } from '@/lib/api';
import { CambridgeResultsSection, type CambridgeQualificationResultItem } from '@/components/academic/CambridgeResultsSection';

interface ReportSubjectItem {
  name: string;
  mark: number | null;
  compositeTotal?: number | null;
  grade: string;
}

interface ChildReportItem {
  id: string;
  title: string;
  termName: string;
  status: string;
  isCertified: boolean;
  issueDate: string;
  serialNumber: string;
  pdfFileUrl: string | null;
  fileSize: string | null;
  attendancePercentage: number | null;
  overallGrade: string | null;
  overallPercentage: number | null;
  standing: string | null;
  note?: string;
  subjects: ReportSubjectItem[];
}

interface ReportStudentInfo {
  id: string;
  fullName: string;
  registrationNumber: string;
  className: string;
  levelName: string;
}

interface ChildReportsResponse {
  student: ReportStudentInfo;
  reports: ChildReportItem[];
  cambridgeQualificationResults?: CambridgeQualificationResultItem[];
}

export default function ParentReportsPage() {
  const { selectedChild, selectedChildId } = useParentContext();

  const [reports, setReports] = useState<ChildReportItem[]>([]);
  const [cambridgeResults, setCambridgeResults] = useState<CambridgeQualificationResultItem[]>([]);
  const [studentInfo, setStudentInfo] = useState<ReportStudentInfo | null>(null);
  const [selectedReportId, setSelectedReportId] = useState<string>('');
  const [loading, setLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);

  const [previewModalOpen, setPreviewModalOpen] = useState<boolean>(false);

  useEffect(() => {
    if (!selectedChildId) {
      setLoading(false);
      return;
    }

    const controller = new AbortController();

    async function loadReports() {
      try {
        setLoading(true);
        setError(null);
        const res = await fetchAPI<ChildReportsResponse>(
          `/parent/children/${selectedChildId}/reports`,
          { signal: controller.signal }
        );
        if (controller.signal.aborted) return;
        if (res.success && res.data) {
          const reps = res.data.reports || [];
          setReports(reps);
          setCambridgeResults(res.data.cambridgeQualificationResults || []);
          setStudentInfo(res.data.student);
          if (reps.length > 0 && !selectedReportId) {
            setSelectedReportId(reps[0].id);
          }
        } else if (res.error?.code !== 'ABORTED') {
          setError(res.error?.message || 'Failed to retrieve academic reports.');
        }
      } catch (err: unknown) {
        if (!controller.signal.aborted) {
          setError(err instanceof Error ? err.message : 'Network error fetching term reports.');
        }
      } finally {
        if (!controller.signal.aborted) {
          setLoading(false);
        }
      }
    }

    loadReports();
    return () => controller.abort();
  }, [selectedChildId]);

  const selectedReport = reports.find((r) => r.id === selectedReportId) || reports[0] || null;

  const handlePrint = () => {
    if (typeof window !== 'undefined') {
      window.print();
    }
  };

  const handleDownload = async (reportId?: string) => {
    const targetId = reportId || selectedReport?.id;
    if (!selectedChildId || !targetId) return;
    const ok = await downloadBinaryAPI(
      `/parent/children/${encodeURIComponent(selectedChildId)}/reports/${encodeURIComponent(targetId)}/pdf`,
      'LPF_Child_Term_Report.pdf'
    );
    if (!ok && typeof window !== 'undefined') {
      setPreviewModalOpen(true);
    }
  };

  return (
    <div className="flex flex-col min-h-screen">
      <ParentHeader
        breadcrumbCurrent="Term Academic Reports"
      />

      <main className="flex-1 p-4 sm:p-6 lg:p-8 max-w-7xl mx-auto w-full space-y-6">
        {/* Title */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h1 className="text-xl sm:text-2xl font-extrabold text-[#1F2937] tracking-tight">
              Official Term Academic Reports
            </h1>
            <p className="text-xs sm:text-sm text-gray-500 mt-1">
              Formal certified term reports issued by LPF Academy Examination Board for{' '}
              <strong className="text-[#7655C9]">{selectedChild?.fullName || 'Student'}</strong>.
            </p>
          </div>

          <div className="flex items-center gap-2">
            <span className="px-3 py-1 rounded-full bg-[#F4F0FF] text-[#7655C9] font-bold text-xs border border-[#E8DEF8]">
              • {selectedChild?.className || '2026 A/L Combined'}
            </span>
          </div>
        </div>

        {/* 2-Column Layout (List on Left, Verification Pane on Right) */}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          {/* Left Column (2 Cols): Reports List */}
          <div className="lg:col-span-2 space-y-4">
            <div className="bg-white rounded-3xl border border-[#EAE7F0] p-5 sm:p-6 shadow-2xs space-y-4">
              <div className="border-b border-gray-100 pb-3">
                <h3 className="text-base font-bold text-[#1F2937]">Official Academic Transcripts</h3>
                <p className="text-xs text-gray-400">Formal term reports issued under academy seal</p>
              </div>

              {loading ? (
                <div className="space-y-3 py-4">
                  <div className="h-32 bg-gray-100 animate-pulse rounded-2xl" />
                  <div className="h-32 bg-gray-100 animate-pulse rounded-2xl" />
                </div>
              ) : reports.length === 0 ? (
                <div className="py-12 text-center text-gray-400 text-xs">
                  No term reports available for this student.
                </div>
              ) : (
                <div className="space-y-4">
                  {reports.map((report) => {
                    const isSelected = report.id === selectedReport?.id;
                    const isCertified = report.isCertified;

                    return (
                      <div
                        key={report.id}
                        onClick={() => setSelectedReportId(report.id)}
                        className={`p-5 rounded-2xl border transition-all cursor-pointer space-y-3 ${
                          isSelected
                            ? isCertified
                              ? 'border-[#7655C9] bg-[#FAF8FE] shadow-xs'
                              : 'border-amber-400 bg-amber-50/30 shadow-xs'
                            : 'border-[#EAE7F0] bg-white hover:bg-gray-50/60'
                        }`}
                      >
                        <div className="flex items-start justify-between gap-3">
                          <div className="flex items-start gap-3 min-w-0">
                            <div className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 ${
                              isCertified
                                ? 'bg-rose-50 text-rose-600 border border-rose-100'
                                : 'bg-amber-50 text-amber-600 border border-amber-100'
                            }`}>
                              {isCertified ? <FileText size={20} /> : <Clock size={20} />}
                            </div>

                            <div className="space-y-0.5 min-w-0">
                              <h4 className="text-sm sm:text-base font-bold text-[#1F2937] truncate">
                                {report.title}
                              </h4>
                              <p className="text-xs text-gray-500">
                                {isCertified
                                  ? `Official Certified Transcript | Published on: ${report.issueDate}`
                                  : `Status: In Progress | ${report.issueDate}`}
                              </p>
                            </div>
                          </div>

                          <span
                            className={`px-2.5 py-0.5 rounded-full text-[10px] font-bold shrink-0 ${
                              isCertified
                                ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                                : 'bg-amber-50 text-amber-700 border border-amber-200'
                            }`}
                          >
                            • {report.status}
                          </span>
                        </div>

                        {/* Summary Stats Row */}
                        {isCertified ? (
                          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 pt-2 border-t border-gray-100 text-xs">
                            {report.subjects.slice(0, 3).map((s, idx: number) => (
                              <div key={idx} className="p-2 rounded-lg bg-white border border-gray-100">
                                <span className="text-[10px] text-gray-400 block truncate">{s.name}</span>
                                <span className="font-bold text-[#1F2937]">
                                  {typeof (s.compositeTotal ?? s.mark) === 'number' ? `${s.compositeTotal ?? s.mark}%` : 'Pending'} ({s.grade})
                                </span>
                              </div>
                            ))}
                            <div className="p-2 rounded-lg bg-white border border-gray-100">
                              <span className="text-[10px] text-gray-400 block truncate">RFID Attendance</span>
                              <span className={typeof report.attendancePercentage === 'number' && report.attendancePercentage < 80 ? 'font-bold text-rose-600' : 'font-bold text-emerald-600'}>
                                {typeof report.attendancePercentage === 'number'
                                  ? `${report.attendancePercentage}% (${report.attendancePercentage >= 80 ? 'Passed' : 'Below 80%'})`
                                  : 'No Data'}
                              </span>
                            </div>
                          </div>
                        ) : (
                          <div className="p-3 rounded-xl bg-amber-50/70 border border-amber-100 text-xs text-amber-900 space-y-1">
                            <p className="font-semibold">
                              Provisional Coursework Average: <strong>{typeof report.overallPercentage === 'number' ? `${report.overallPercentage}%` : 'Pending'}</strong> • Term Attendance: <strong>{typeof report.attendancePercentage === 'number' ? `${report.attendancePercentage}% (${report.attendancePercentage >= 80 ? 'Exam Eligible' : 'Below 80%'})` : 'No Data'}</strong>
                            </p>
                            <p className="text-[11px] text-amber-700">{report.note}</p>
                          </div>
                        )}

                        {/* Footer Controls */}
                        {isCertified && (
                          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-2 text-[11px] text-gray-400">
                            <span>
                              Transcript Serial: <strong className="text-gray-700 font-mono">{report.serialNumber}</strong> • File Size: {report.fileSize}
                            </span>
                            <div className="flex items-center gap-2 self-end sm:self-auto">
                              <button
                                onClick={(e) => {
                                  e.stopPropagation();
                                  setPreviewModalOpen(true);
                                }}
                                className="px-3 py-1.5 rounded-xl border border-[#EAE7F0] bg-white text-[#7655C9] font-bold text-xs hover:bg-[#F4F0FF] transition-colors cursor-pointer"
                              >
                                View Transcript
                              </button>
                              <button
                                onClick={(e) => {
                                  e.stopPropagation();
                                  setSelectedReportId(report.id);
                                  handleDownload(report.id);
                                }}
                                className="px-3.5 py-1.5 rounded-xl bg-[#7655C9] text-white font-bold text-xs hover:bg-[#6344B5] transition-colors cursor-pointer"
                              >
                                Download PDF
                              </button>
                            </div>
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}

              {/* Institutional Governance Box */}
              <div className="p-4 rounded-2xl bg-[#F4F0FF]/60 border border-[#E8DEF8] text-xs text-[#5D3EA8] space-y-1">
                <span className="font-bold text-xs text-[#4D2E98] block">Institutional Academic Transcript Governance:</span>
                <p className="text-gray-600 text-[11px] leading-relaxed">
                  • Official Term Academic Report PDFs are certified under the seal of the LPF Academy Examination Board.<br />
                  • Final term averages combine physical written exam scores, continuous coursework assignments, and attendance.<br />
                  <strong>Students must maintain over 80% attendance to sit for examinations and receive certified report cards.</strong>
                </p>
              </div>
            </div>
          </div>

          {/* Right Column (1 Col): Verification & Metadata Pane */}
          <div className="space-y-6">
            <div className="bg-white rounded-3xl border border-[#EAE7F0] p-5 sm:p-6 shadow-2xs space-y-5">
              <div className="border-b border-gray-100 pb-3">
                <h3 className="text-sm font-bold text-[#1F2937]">Report Details and Verification</h3>
                <p className="text-[11px] text-gray-400">
                  Selected: {selectedReport?.title || 'Term Academic Report'}
                </p>
              </div>

              {/* Document Mock Thumbnail */}
              <div className="p-4 rounded-2xl border border-dashed border-[#7655C9]/40 bg-[#FAF9FD] flex items-center gap-3">
                <div className="w-12 h-14 rounded-lg bg-white border border-[#EAE7F0] shadow-2xs flex flex-col items-center justify-center text-rose-500">
                  <FileText size={22} />
                  <span className="text-[8px] font-black uppercase text-gray-400">PDF</span>
                </div>
                <div className="min-w-0">
                  <span className="text-xs font-bold text-[#1F2937] block truncate">
                    LPF_{selectedChild?.firstName || 'Student'}_Term1_2026.pdf
                  </span>
                  <span className="text-[10px] text-gray-400 block">PDF Document | 2.4 MB</span>
                  <span className="text-[10px] font-bold text-emerald-600 block mt-0.5">
                    ✓ Digitally Certified Copy
                  </span>
                </div>
              </div>

              {/* Metadata List */}
              <div className="space-y-2 text-xs">
                <div className="flex justify-between py-1 border-b border-gray-50">
                  <span className="text-gray-400">Student Name:</span>
                  <strong className="text-gray-800">{selectedChild?.fullName || studentInfo?.fullName}</strong>
                </div>
                <div className="flex justify-between py-1 border-b border-gray-50">
                  <span className="text-gray-400">Registration Number:</span>
                  <strong className="text-[#7655C9]">{selectedChild?.studentCode || 'N/A'}</strong>
                </div>
                <div className="flex justify-between py-1 border-b border-gray-50">
                  <span className="text-gray-400">Academic Group:</span>
                  <strong className="text-gray-800">{selectedChild?.className || 'Assigned Cohort'}</strong>
                </div>
                <div className="flex justify-between py-1 border-b border-gray-50">
                  <span className="text-gray-400">Issue Date:</span>
                  <strong className="text-gray-800">{selectedReport?.issueDate}</strong>
                </div>
                <div className="flex justify-between py-1 border-b border-gray-50">
                  <span className="text-gray-400">Certificate Serial:</span>
                  <strong className="text-gray-800 font-mono text-[11px]">{selectedReport?.serialNumber}</strong>
                </div>
                <div className="flex justify-between py-1 border-b border-gray-50">
                  <span className="text-gray-400">Certified Attendance:</span>
                  <strong className={typeof selectedReport?.attendancePercentage === 'number' && selectedReport.attendancePercentage < 80 ? 'text-rose-600' : 'text-emerald-600'}>
                    {typeof selectedReport?.attendancePercentage === 'number'
                      ? `${selectedReport.attendancePercentage}% (${selectedReport.attendancePercentage >= 80 ? 'Passed' : 'Below 80%'})`
                      : 'No Data'}
                  </strong>
                </div>
              </div>

              {/* Action Buttons */}
              <div className="space-y-2 pt-2">
                <button
                  disabled={!selectedReport?.isCertified}
                  onClick={() => handleDownload(selectedReport?.id)}
                  className="w-full py-2.5 px-4 rounded-xl bg-[#7655C9] hover:bg-[#6344B5] disabled:bg-gray-200 disabled:cursor-not-allowed text-white font-bold text-xs flex items-center justify-center gap-2 transition-all shadow-xs cursor-pointer"
                >
                  <Download size={14} />
                  <span>Download Certified PDF</span>
                </button>
                <button
                  onClick={() => setPreviewModalOpen(true)}
                  className="w-full py-2.5 px-4 rounded-xl border border-[#EAE7F0] bg-white hover:bg-gray-50 text-gray-700 font-bold text-xs flex items-center justify-center gap-2 transition-all cursor-pointer"
                >
                  <Eye size={14} />
                  <span>View In Browser (Print Preview)</span>
                </button>
              </div>

              {/* Institutional Cryptographic Seal Notice */}
              {error && (
                <div className="p-3 rounded-xl bg-rose-50 text-xs text-rose-700 font-semibold border border-rose-200">
                  {error}
                </div>
              )}
              <div className="p-3 rounded-xl bg-gray-50 text-[10px] text-gray-500 leading-relaxed border border-gray-100 flex items-start gap-2">
                <ShieldCheck size={14} className="text-emerald-600 shrink-0 mt-0.5" />
                <span>
                  <strong>Official Institutional Verification:</strong> Transcript contains verifiable cryptographic seal from the LPF Examination Board.
                </span>
              </div>
            </div>
          </div>
        </div>
        <CambridgeResultsSection results={cambridgeResults} />
      </main>

      {/* Official Cambridge Print Preview Modal */}
      {previewModalOpen && selectedReport && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-xs p-4 overflow-y-auto">
          <div className="bg-white rounded-3xl max-w-4xl w-full max-h-[90vh] overflow-y-auto shadow-2xl border border-gray-200 p-6 sm:p-10 space-y-6 relative animate-in zoom-in-95 duration-200">
            {/* Modal Controls */}
            <div className="flex items-center justify-between pb-4 border-b border-gray-100 print:hidden">
              <div className="flex items-center gap-2">
                <span className="w-2.5 h-2.5 rounded-full bg-emerald-500" />
                <span className="text-xs font-bold text-gray-700">Official Cambridge Academic Transcript Preview</span>
              </div>
              <div className="flex items-center gap-2">
                <button
                  onClick={handlePrint}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-[#7655C9] text-white font-bold text-xs hover:bg-[#6344B5] transition-all cursor-pointer"
                >
                  <Printer size={13} />
                  <span>Print / Save as PDF</span>
                </button>
                <button
                  onClick={() => setPreviewModalOpen(false)}
                  className="p-1.5 rounded-lg text-gray-400 hover:text-gray-700 hover:bg-gray-100 cursor-pointer"
                >
                  <X size={18} />
                </button>
              </div>
            </div>

            {/* Print-Friendly Cambridge Transcript Card */}
            <div className="space-y-6 border border-[#EAE7F0] p-6 sm:p-8 rounded-2xl bg-white">
              {/* Institution Header */}
              <div className="flex items-center justify-between pb-6 border-b border-gray-200">
                <div className="flex items-center gap-3">
                  <div className="w-12 h-12 rounded-xl bg-[#7655C9] text-white flex items-center justify-center font-bold text-lg">
                    LPF
                  </div>
                  <div>
                    <h2 className="text-lg font-black tracking-tight text-[#1F2937]">LPF ACADEMY</h2>
                    <p className="text-[11px] text-gray-500 font-semibold tracking-wider uppercase">
                      Cambridge International Academic Assessment Board
                    </p>
                  </div>
                </div>
                <div className="text-right">
                  <span className="px-3 py-1 rounded-full bg-emerald-50 text-emerald-700 font-bold text-xs border border-emerald-200">
                    CERTIFIED TRANSCRIPT
                  </span>
                  <span className="block text-[10px] text-gray-400 mt-1 font-mono">
                    Serial: {selectedReport.serialNumber}
                  </span>
                </div>
              </div>

              {/* Student Identification Meta */}
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 p-4 rounded-xl bg-gray-50 text-xs">
                <div>
                  <span className="text-[10px] text-gray-400 block uppercase font-bold">Student Name</span>
                  <strong className="text-gray-800">{selectedChild?.fullName}</strong>
                </div>
                <div>
                  <span className="text-[10px] text-gray-400 block uppercase font-bold">Student ID</span>
                  <strong className="text-[#7655C9] font-mono">{selectedChild?.studentCode}</strong>
                </div>
                <div>
                  <span className="text-[10px] text-gray-400 block uppercase font-bold">Academic Session</span>
                  <strong className="text-gray-800">{selectedReport.termName} — 2026</strong>
                </div>
                <div>
                  <span className="text-[10px] text-gray-400 block uppercase font-bold">Attendance Rate</span>
                  <strong className={typeof selectedReport.attendancePercentage === 'number' && selectedReport.attendancePercentage < 80 ? 'text-rose-600' : 'text-emerald-600'}>
                    {typeof selectedReport.attendancePercentage === 'number'
                      ? `${selectedReport.attendancePercentage}% (${selectedReport.attendancePercentage >= 80 ? 'CAIE Qualified' : 'Below 80%'})`
                      : 'No Data'}
                  </strong>
                </div>
              </div>

              {/* Subject Results Table */}
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse text-xs">
                  <thead>
                    <tr className="border-b border-gray-200 text-gray-400 text-[10px] font-bold uppercase">
                      <th className="py-2.5 px-3">Subject & Syllabus Code</th>
                      <th className="py-2.5 px-3">Coursework Average</th>
                      <th className="py-2.5 px-3">Overall Percentage</th>
                      <th className="py-2.5 px-3 text-right">Awarded Grade</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-gray-100">
                    {selectedReport.subjects.map((s, idx: number) => (
                      <tr key={idx} className="hover:bg-gray-50/50">
                        <td className="py-3 px-3 font-bold text-gray-800">{s.name}</td>
                        <td className="py-3 px-3 text-gray-600">{typeof s.mark === 'number' ? `${s.mark}%` : 'Pending'}</td>
                        <td className="py-3 px-3 font-semibold text-gray-800">{typeof (s.compositeTotal ?? s.mark) === 'number' ? `${s.compositeTotal ?? s.mark}%` : 'Pending'}</td>
                        <td className="py-3 px-3 text-right">
                          <span className="inline-block px-2.5 py-0.5 rounded-md bg-purple-50 text-[#7655C9] font-black text-xs">
                            {s.grade}
                          </span>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              {/* Overall Summary & Dean's Endorsement */}
              <div className="p-4 rounded-xl bg-purple-50/60 border border-purple-100 text-xs text-purple-900 space-y-1">
                <span className="font-bold text-xs text-purple-950 block">Examination Board Certification:</span>
                <p className="text-[11px] text-purple-800 leading-relaxed">
                  This official academic transcript is released under the authority of the LPF Examination Board.{' '}
                  {typeof selectedReport.attendancePercentage === 'number'
                    ? selectedReport.attendancePercentage >= 80
                      ? `The student has maintained verified attendance of ${selectedReport.attendancePercentage}%, meeting the mandatory 80% threshold.`
                      : `Recorded attendance is ${selectedReport.attendancePercentage}%, which is currently below the mandatory 80% threshold.`
                    : 'Attendance verification is pending recorded term attendance data.'}
                </p>
              </div>
            </div>
          </div>
        </div>
      )}
    </div >
  );
}
