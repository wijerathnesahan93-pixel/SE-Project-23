'use client';

import React, { useEffect, useState } from 'react';
import { X, QrCode, CheckCircle2, AlertCircle } from 'lucide-react';
import { fetchAPI } from '@/lib/api';
import { StudentAttendance, AttendanceRecord } from './types';

interface StudentAttendanceHistoryData {
  student?: {
    id: string;
    name: string;
    email: string;
    rfidCardUid: string;
  };
  records: AttendanceRecord[];
}

interface StudentAttendanceLogModalProps {
  isOpen: boolean;
  onClose: () => void;
  student: StudentAttendance | null;
}

export const StudentAttendanceLogModal: React.FC<StudentAttendanceLogModalProps> = ({
  isOpen,
  onClose,
  student,
}) => {
  const [records, setRecords] = useState<AttendanceRecord[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const loadHistory = async (signal?: AbortSignal) => {
    if (!student) return;
    setIsLoading(true);
    setErrorMsg(null);
    try {
      const res = await fetchAPI<StudentAttendanceHistoryData>(
        `/admin/attendance/student/${student.student_id}/history`,
        signal ? { signal } : {}
      );
      if (signal?.aborted) return;
      if (res.success && res.data?.records) {
        setRecords(res.data.records);
      } else if (res.error?.code !== 'ABORTED') {
        setRecords([]);
        setErrorMsg(res.error?.message || 'Unable to load attendance logs.');
      }
    } catch (err) {
      if (signal?.aborted) return;
      setRecords([]);
      setErrorMsg(err instanceof Error ? err.message : 'Unable to load attendance logs.');
    } finally {
      if (!signal?.aborted) {
        setIsLoading(false);
      }
    }
  };

  useEffect(() => {
    if (!isOpen || !student) return;
    const controller = new AbortController();
    loadHistory(controller.signal);
    return () => controller.abort();
  }, [isOpen, student]);

  if (!isOpen || !student) return null;

  const hasData = student.eligibility !== 'NO_DATA' && student.percentage !== null;
  const isEligible = student.eligibility === 'ELIGIBLE';

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-xs animate-in fade-in duration-200">
      <div className="bg-white rounded-2xl border border-[#EAE7F0] shadow-xl w-full max-w-2xl overflow-hidden flex flex-col max-h-[85vh]">
        {/* Modal Header */}
        <div className="p-5 border-b border-[#F0EDF5] flex items-center justify-between bg-[#FAF9FD]/60">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-full bg-[var(--brand-soft,#F0EBFA)] text-[var(--brand-primary,#7655C9)] font-bold text-sm flex items-center justify-center shrink-0 border border-[var(--brand-border,#E0D5F7)]">
              {student.first_name[0]}{student.last_name[0]}
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h3 className="text-base font-bold text-[#24212D]">
                  {student.first_name} {student.last_name}
                </h3>
                <span
                  className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                    !hasData
                      ? 'bg-slate-100 text-slate-700'
                      : isEligible
                        ? 'bg-emerald-100 text-emerald-800'
                        : 'bg-amber-100 text-amber-800'
                  }`}
                >
                  {hasData ? `${student.percentage}% Turnout` : 'No Data'}
                </span>
              </div>
              <div className="flex items-center gap-3 text-xs text-[#777386] mt-0.5">
                <span>{student.admissionNo}</span>
                <span>•</span>
                <span className="flex items-center gap-1 font-mono text-[11px]">
                  <QrCode size={12} />
                  QR: {student.rfid_card_uid}
                </span>
              </div>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="w-8 h-8 rounded-lg flex items-center justify-center text-[#777386] hover:bg-gray-100 hover:text-[#24212D] transition-colors"
          >
            <X size={18} />
          </button>
        </div>

        {/* Modal Subheader Summary */}
        <div className="px-5 py-3 bg-[#FAF9FD] border-b border-[#F0EDF5] grid grid-cols-3 gap-2 text-center text-xs">
          <div>
            <div className="text-[#777386] text-[11px]">Total Days</div>
            <div className="font-bold text-[#24212D] text-sm">{student.total_days} Days</div>
          </div>
          <div>
            <div className="text-[#777386] text-[11px]">Attended</div>
            <div className="font-bold text-emerald-600 text-sm">{student.attended_days} Days</div>
          </div>
          <div>
            <div className="text-[#777386] text-[11px]">CAIE Eligibility</div>
            <div
              className={`font-bold text-sm ${
                !hasData ? 'text-slate-600' : isEligible ? 'text-emerald-700' : 'text-amber-700'
              }`}
            >
              {!hasData ? 'No Data' : isEligible ? 'Eligible (≥80%)' : 'At-Risk (<80%)'}
            </div>
          </div>
        </div>

        {/* Modal Body: Daily Records Table */}
        <div className="flex-1 overflow-y-auto p-5">
          <div className="flex items-center justify-between mb-3">
            <h4 className="text-xs font-bold text-[#24212D] uppercase tracking-wider">
              Recent Check-in Logs (Last 60 Days)
            </h4>
            <span className="text-[11px] text-[#777386]">Source: Digital QR & Web Camera</span>
          </div>

          {isLoading ? (
            <div className="py-12 text-center text-xs text-[#777386] space-y-2">
              <div className="w-6 h-6 border-2 border-[var(--brand-primary,#7655C9)] border-t-transparent rounded-full animate-spin mx-auto" />
              <p>Fetching digital check-in logs...</p>
            </div>
          ) : errorMsg ? (
            <div className="py-8 text-center space-y-2">
              <p className="text-xs font-semibold text-rose-700">{errorMsg}</p>
              <button
                type="button"
                onClick={() => void loadHistory()}
                className="px-3 py-1.5 rounded-lg bg-[#FAF9FD] border border-[#EAE7F0] text-xs font-bold text-[#7655C9] hover:bg-[#F0EBFA]"
              >
                Retry
              </button>
            </div>
          ) : records.length === 0 ? (
            <div className="py-8 text-center text-xs text-[#777386]">
              No attendance records recorded yet for this student.
            </div>
          ) : (
            <div className="border border-[#F0EDF5] rounded-xl overflow-hidden shadow-2xs">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="bg-[#FAF9FD] border-b border-[#F0EDF5] text-[10px] font-bold text-[#777386] uppercase">
                    <th className="py-2.5 px-4">Date</th>
                    <th className="py-2.5 px-3">Status</th>
                    <th className="py-2.5 px-3">Scan Time</th>
                    <th className="py-2.5 px-3">Gate / Reader</th>
                    <th className="py-2.5 px-4">Remarks</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#F0EDF5]">
                  {records.map((rec) => {
                    const statusBadge =
                      rec.status === 'PRESENT'
                        ? { label: 'Present', cls: 'bg-emerald-50 text-emerald-700 border-emerald-200', icon: true }
                        : rec.status === 'LATE'
                          ? { label: 'Late', cls: 'bg-amber-50 text-amber-800 border-amber-200', icon: true }
                          : rec.status === 'EXCUSED'
                            ? { label: 'Excused', cls: 'bg-blue-50 text-blue-700 border-blue-200', icon: false }
                            : { label: 'Absent', cls: 'bg-rose-50 text-rose-700 border-rose-200', icon: false };
                    return (
                      <tr key={rec.id} className="hover:bg-[#FAF9FD]/80 transition-colors">
                        <td className="py-2.5 px-4 font-medium text-[#24212D] whitespace-nowrap">
                          {rec.date} ({rec.dayOfWeek})
                        </td>
                        <td className="py-2.5 px-3 whitespace-nowrap">
                          <span className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold border ${statusBadge.cls}`}>
                            {statusBadge.icon ? <CheckCircle2 size={10} /> : <AlertCircle size={10} />}
                            {statusBadge.label}
                          </span>
                        </td>
                        <td className="py-2.5 px-3 font-mono text-[11px] text-[#555062] whitespace-nowrap">
                          {rec.time}
                        </td>
                        <td className="py-2.5 px-3 text-[#777386] whitespace-nowrap">
                          {rec.source}
                        </td>
                        <td className="py-2.5 px-4 text-[#777386] text-[11px]">
                          {rec.remarks}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>

        {/* Modal Footer */}
        <div className="p-4 bg-[#FAF9FD]/50 border-t border-[#F0EDF5] flex justify-end">
          <button
            type="button"
            onClick={onClose}
            className="px-5 py-2 rounded-xl bg-[var(--brand-primary,#7655C9)] text-white text-xs font-bold hover:opacity-90 transition-all shadow-xs"
          >
            Close Log View
          </button>
        </div>
      </div>
    </div>
  );
};
