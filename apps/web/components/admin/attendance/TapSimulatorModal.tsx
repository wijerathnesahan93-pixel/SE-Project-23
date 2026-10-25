'use client';

import React, { useState } from 'react';
import { 
  X, 
  Zap, 
  CheckCircle2, 
  Users, 
  Clock, 
  QrCode, 
  ShieldCheck, 
  Sparkles,
  Building2
} from 'lucide-react';
import { StudentAttendance } from './types';

interface TapSimulatorModalProps {
  isOpen: boolean;
  onClose: () => void;
  students: StudentAttendance[];
  classId: string;
  classNameTitle: string;
  onAttendanceUpdated: () => void;
}

export const TapSimulatorModal: React.FC<TapSimulatorModalProps> = ({
  isOpen,
  onClose,
  students,
  classId,
  classNameTitle,
  onAttendanceUpdated,
}) => {
  const [selectedStudentId, setSelectedStudentId] = useState<string>(
    students[0]?.student_id || ''
  );
  const [gateLocation, setGateLocation] = useState('Main Reception Gate A');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);

  if (!isOpen) return null;

  const currentStudent = students.find((s) => s.student_id === selectedStudentId) || students[0];

  // 1. Single Student Tap Simulation
  const handleSingleTap = async () => {
    if (!currentStudent) return;
    setIsSubmitting(true);
    setSuccessMessage(null);

    try {
      const nowStr = new Date().toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit' });
      const res = await fetch('/api/v1/admin/attendance/mark?preview=true', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          studentId: currentStudent.student_id,
          date: new Date().toISOString().split('T')[0],
          status: 'PRESENT',
          source: 'TAP_SIMULATOR',
          remarks: `Virtual Tap Terminal • ${gateLocation} (${nowStr})`,
        }),
      });

      const data = await res.json();
      if (data.success) {
        setSuccessMessage(`✓ Tap verified for ${currentStudent.first_name} ${currentStudent.last_name} at ${nowStr}`);
        onAttendanceUpdated();
      }
    } catch (err) {
      console.error('Failed to simulate tap:', err);
    } finally {
      setIsSubmitting(false);
    }
  };

  // 2. Batch Morning Rush Simulation for Viva Demo
  const handleBatchSimulation = async () => {
    setIsSubmitting(true);
    setSuccessMessage(null);

    try {
      const res = await fetch('/api/v1/admin/attendance/simulate-batch?preview=true', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          classId,
          attendanceRatio: 0.9,
          date: new Date().toISOString().split('T')[0],
        }),
      });

      const data = await res.json();
      if (data.success) {
        setSuccessMessage(`🚀 Morning Rush Simulated: ${data.data?.present} of ${data.data?.total} students marked Present!`);
        onAttendanceUpdated();
      }
    } catch (err) {
      console.error('Failed to simulate batch:', err);
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs animate-in fade-in duration-200">
      <div className="bg-white rounded-2xl border border-[#EAE7F0] shadow-2xl w-full max-w-lg overflow-hidden flex flex-col">
        {/* Header */}
        <div className="p-4 border-b border-[#F0EDF5] flex items-center justify-between bg-[#FAF9FD]">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-amber-50 text-amber-600 flex items-center justify-center border border-amber-200">
              <Zap size={18} />
            </div>
            <div>
              <h3 className="text-sm font-bold text-[#24212D]">Virtual Attendance Terminal & Tap Simulator</h3>
              <p className="text-[11px] text-[#777386]">Simulate student check-ins for presentations & vivas</p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 text-[#777386] hover:text-[#24212D] hover:bg-gray-100 rounded-lg transition-colors"
          >
            <X size={18} />
          </button>
        </div>

        {/* Content Body */}
        <div className="p-5 space-y-4">
          {successMessage && (
            <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs font-bold flex items-center gap-2 animate-in fade-in">
              <CheckCircle2 size={16} className="text-emerald-600 shrink-0" />
              <span>{successMessage}</span>
            </div>
          )}

          {/* Terminal Gate Selection */}
          <div>
            <label className="block text-xs font-bold text-[#24212D] mb-1">
              Select Gate Terminal Location
            </label>
            <div className="relative">
              <Building2 size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-[#777386]" />
              <select
                value={gateLocation}
                onChange={(e) => setGateLocation(e.target.value)}
                className="w-full pl-9 pr-3 py-2 text-xs bg-[#FAF9FD] border border-[#EAE7F0] rounded-xl text-[#24212D] font-medium focus:outline-none focus:border-[var(--brand-primary,#7655C9)] cursor-pointer"
              >
                <option value="Main Reception Gate A">Main Reception Gate A (Primary Entrance)</option>
                <option value="Science Block Terminal B">Science Block Terminal B</option>
                <option value="Library Entrance Gate C">Library Entrance Gate C</option>
              </select>
            </div>
          </div>

          {/* Student Selector */}
          <div>
            <label className="block text-xs font-bold text-[#24212D] mb-1">
              Select Student to Simulate Card Tap
            </label>
            <select
              value={selectedStudentId}
              onChange={(e) => setSelectedStudentId(e.target.value)}
              className="w-full p-2.5 text-xs bg-[#FAF9FD] border border-[#EAE7F0] rounded-xl text-[#24212D] font-bold focus:outline-none focus:border-[var(--brand-primary,#7655C9)] cursor-pointer"
            >
              {students.map((s) => (
                <option key={s.student_id} value={s.student_id}>
                  {s.first_name} {s.last_name} ({s.admissionNo}) • QR: {s.rfid_card_uid} - {s.today_status}
                </option>
              ))}
            </select>
          </div>

          {/* Digital Student Card Preview */}
          {currentStudent && (
            <div className="p-4 rounded-xl border border-[#EAE7F0] bg-gradient-to-br from-white to-[#FAF9FD] shadow-2xs flex items-center justify-between gap-4">
              <div className="flex items-center gap-3">
                <div className="w-12 h-12 rounded-xl bg-[var(--brand-soft,#F0EBFA)] text-[var(--brand-primary,#7655C9)] font-bold text-sm flex items-center justify-center shrink-0 border border-[var(--brand-border,#E0D5F7)]">
                  {currentStudent.first_name[0]}{currentStudent.last_name[0]}
                </div>
                <div>
                  <div className="font-extrabold text-xs text-[#24212D]">
                    {currentStudent.first_name} {currentStudent.last_name}
                  </div>
                  <div className="text-[11px] text-[#777386]">
                    {currentStudent.admissionNo} • {classNameTitle}
                  </div>
                  <div className="inline-flex items-center gap-1 text-[10px] font-mono text-[var(--brand-primary,#7655C9)] mt-1 bg-[var(--brand-soft,#F0EBFA)] px-1.5 py-0.5 rounded">
                    <QrCode size={10} />
                    {currentStudent.rfid_card_uid}
                  </div>
                </div>
              </div>

              <div className="text-right">
                <span className={`inline-block px-2 py-0.5 rounded-full text-[10px] font-bold ${
                  currentStudent.today_status === 'PRESENT'
                    ? 'bg-emerald-100 text-emerald-800'
                    : 'bg-gray-100 text-gray-700'
                }`}>
                  Status: {currentStudent.today_status}
                </span>
                <div className="text-[10px] text-[#777386] mt-1">
                  Overall: {currentStudent.percentage}%
                </div>
              </div>
            </div>
          )}

          {/* Action Buttons */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 pt-2">
            <button
              type="button"
              onClick={handleSingleTap}
              disabled={isSubmitting}
              className="w-full py-2.5 px-4 rounded-xl bg-[var(--brand-primary,#7655C9)] text-white text-xs font-bold hover:opacity-90 transition-all shadow-xs flex items-center justify-center gap-2 active:scale-98 disabled:opacity-50"
            >
              <Zap size={14} className="fill-white" />
              <span>Simulate Single Tap</span>
            </button>

            <button
              type="button"
              onClick={handleBatchSimulation}
              disabled={isSubmitting}
              title="Marks 90% of students in this class present for quick viva presentation"
              className="w-full py-2.5 px-4 rounded-xl bg-gradient-to-r from-emerald-600 to-teal-600 text-white text-xs font-bold hover:opacity-90 transition-all shadow-xs flex items-center justify-center gap-2 active:scale-98 disabled:opacity-50"
            >
              <Sparkles size={14} />
              <span>Simulate Morning Rush</span>
            </button>
          </div>
        </div>

        {/* Footer */}
        <div className="p-3.5 bg-[#FAF9FD] border-t border-[#F0EDF5] flex items-center justify-between text-xs text-[#777386]">
          <span className="text-[11px]">Testing Mode • Real-time DB Updates</span>
          <button
            type="button"
            onClick={onClose}
            className="px-3.5 py-1.5 rounded-xl border border-[#EAE7F0] text-xs font-bold text-[#555062] hover:bg-gray-100"
          >
            Close
          </button>
        </div>
      </div>
    </div>
  );
};
