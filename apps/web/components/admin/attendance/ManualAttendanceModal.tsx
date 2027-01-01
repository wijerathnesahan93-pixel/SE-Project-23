'use client';

import React, { useState } from 'react';
import { X, CheckCircle2, AlertCircle, Calendar } from 'lucide-react';
import { APIResponse, getLocalDateString } from '@lpf/shared';
import { fetchAPI } from '@/lib/api';
import { StudentAttendance } from './types';

interface MarkAttendanceResponseData {
  recordId?: string;
  studentId?: string;
  studentName?: string;
  admissionNo?: string;
  date?: string;
  status?: string;
  source?: string;
  remarks?: string;
  alreadyMarked?: boolean;
  firstCheckInTime?: string | null;
}

type MarkAttendanceApiResponse = APIResponse<MarkAttendanceResponseData> & {
  message?: string;
};

interface ManualAttendanceModalProps {
  isOpen: boolean;
  onClose: () => void;
  student: StudentAttendance | null;
  onRecordSaved: () => void;
}

export const ManualAttendanceModal: React.FC<ManualAttendanceModalProps> = ({
  isOpen,
  onClose,
  student,
  onRecordSaved,
}) => {
  const [date, setDate] = useState(getLocalDateString());
  const [status, setStatus] = useState<'PRESENT' | 'LATE' | 'EXCUSED' | 'ABSENT'>('PRESENT');
  const [remarks, setRemarks] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  if (!isOpen || !student) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsSubmitting(true);
    setErrorMsg('');

    try {
      const res: MarkAttendanceApiResponse = await fetchAPI<MarkAttendanceResponseData>('/admin/attendance/mark', {
        method: 'POST',
        body: JSON.stringify({
          studentId: student.student_id,
          date,
          status,
          source: 'MANUAL_ADMIN',
          remarks:
            remarks ||
            (status === 'PRESENT'
              ? 'Manual Gate Override'
              : status === 'LATE'
                ? 'Late Arrival Recorded'
                : status === 'EXCUSED'
                  ? 'Authorized Medical / Parent Excuse'
                  : 'Unexcused Absence Recorded'),
        }),
      });

      if (res.success) {
        onRecordSaved();
        onClose();
      } else {
        setErrorMsg(res.error?.message || res.message || 'Failed to update attendance record');
      }
    } catch (err: unknown) {
      setErrorMsg(err instanceof Error && err.message ? err.message : 'Network error occurred');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-xs animate-in fade-in duration-200">
      <div className="bg-white rounded-2xl border border-[#EAE7F0] shadow-xl w-full max-w-md overflow-hidden flex flex-col">
        {/* Header */}
        <div className="p-5 border-b border-[#F0EDF5] flex items-center justify-between bg-[#FAF9FD]/60">
          <div>
            <h3 className="text-base font-bold text-[#24212D]">Record Manual Attendance / Excuse</h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="w-8 h-8 rounded-lg flex items-center justify-center text-[#777386] hover:bg-gray-100 hover:text-[#24212D] transition-colors"
          >
            <X size={18} />
          </button>
        </div>

        {/* Form Body */}
        <form onSubmit={handleSubmit} className="p-5 space-y-4">
          {errorMsg && (
            <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs font-medium">
              {errorMsg}
            </div>
          )}

          {/* Student Info Box */}
          <div className="p-3 rounded-xl bg-[#FAF9FD] border border-[#F0EDF5] flex items-center gap-3">
            <div className="w-9 h-9 rounded-full bg-[var(--brand-soft,#F0EBFA)] text-[var(--brand-primary,#7655C9)] font-bold text-xs flex items-center justify-center shrink-0">
              {(student.first_name?.[0] || 'S').toUpperCase()}{(student.last_name?.[0] || '').toUpperCase()}
            </div>
            <div>
              <div className="font-bold text-xs text-[#24212D]">
                {student.first_name} {student.last_name}
              </div>
              <div className="text-[11px] text-[#777386]">
                {student.admissionNo} • Digital ID: {student.rfid_card_uid}
              </div>
            </div>
          </div>

          {/* Date Picker */}
          <div>
            <label className="block text-xs font-bold text-[#24212D] mb-1.5">
              Attendance Date
            </label>
            <div className="relative">
              <Calendar size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-[#777386]" />
              <input
                type="date"
                value={date}
                onChange={(e) => setDate(e.target.value)}
                required
                className="w-full pl-9 pr-3 py-2 text-xs bg-[#FAF9FD] border border-[#EAE7F0] rounded-xl text-[#24212D] focus:outline-none focus:border-[var(--brand-primary,#7655C9)] focus:bg-white transition-all"
              />
            </div>
          </div>

          {/* Status Selection */}
          <div>
            <label className="block text-xs font-bold text-[#24212D] mb-1.5">
              Attendance Status
            </label>
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => setStatus('PRESENT')}
                className={`py-2 px-3 rounded-xl text-xs font-bold border transition-all flex items-center justify-center gap-1.5 ${
                  status === 'PRESENT'
                    ? 'bg-emerald-50 text-emerald-700 border-emerald-500 ring-2 ring-emerald-500/20'
                    : 'bg-white border-[#EAE7F0] text-[#555062] hover:bg-[#FAF9FD]'
                }`}
              >
                <CheckCircle2 size={14} />
                Present
              </button>

              <button
                type="button"
                onClick={() => setStatus('LATE')}
                className={`py-2 px-3 rounded-xl text-xs font-bold border transition-all flex items-center justify-center gap-1.5 ${
                  status === 'LATE'
                    ? 'bg-amber-50 text-amber-800 border-amber-500 ring-2 ring-amber-500/20'
                    : 'bg-white border-[#EAE7F0] text-[#555062] hover:bg-[#FAF9FD]'
                }`}
              >
                <CheckCircle2 size={14} />
                Late (Present)
              </button>

              <button
                type="button"
                onClick={() => setStatus('EXCUSED')}
                className={`py-2 px-3 rounded-xl text-xs font-bold border transition-all flex items-center justify-center gap-1.5 ${
                  status === 'EXCUSED'
                    ? 'bg-blue-50 text-blue-700 border-blue-500 ring-2 ring-blue-500/20'
                    : 'bg-white border-[#EAE7F0] text-[#555062] hover:bg-[#FAF9FD]'
                }`}
              >
                <AlertCircle size={14} />
                Excused (Excluded)
              </button>

              <button
                type="button"
                onClick={() => setStatus('ABSENT')}
                className={`py-2 px-3 rounded-xl text-xs font-bold border transition-all flex items-center justify-center gap-1.5 ${
                  status === 'ABSENT'
                    ? 'bg-rose-50 text-rose-700 border-rose-500 ring-2 ring-rose-500/20'
                    : 'bg-white border-[#EAE7F0] text-[#555062] hover:bg-[#FAF9FD]'
                }`}
              >
                <AlertCircle size={14} />
                Unexcused Absent
              </button>
            </div>
          </div>

          {/* Reason / Remarks */}
          <div>
            <label className="block text-xs font-bold text-[#24212D] mb-1.5">
              Administrative Reason / Medical Note
            </label>
            <textarea
              rows={3}
              value={remarks}
              onChange={(e) => setRemarks(e.target.value)}
              placeholder="e.g. Card forgotten - verified by principal, or Medical leave certificate verified..."
              className="w-full p-3 text-xs bg-[#FAF9FD] border border-[#EAE7F0] rounded-xl text-[#24212D] placeholder-[#9A96A8] focus:outline-none focus:border-[var(--brand-primary,#7655C9)] focus:bg-white transition-all resize-none"
            />
          </div>

          {/* Actions */}
          <div className="pt-2 flex items-center justify-end gap-2 border-t border-[#F0EDF5]">
            <button
              type="button"
              onClick={onClose}
              disabled={isSubmitting}
              className="px-4 py-2 rounded-xl border border-[#EAE7F0] text-xs font-bold text-[#555062] hover:bg-gray-50 transition-colors"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={isSubmitting}
              className="px-5 py-2 rounded-xl bg-[var(--brand-primary,#7655C9)] text-white text-xs font-bold hover:opacity-90 transition-all shadow-xs disabled:opacity-50"
            >
              {isSubmitting ? 'Saving Record...' : 'Confirm & Save'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
