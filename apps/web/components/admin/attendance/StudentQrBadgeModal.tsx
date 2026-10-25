'use client';

import React, { useState, useEffect } from 'react';
import QRCode from 'qrcode';
import { X, Printer, CheckCircle2, QrCode, Download, ShieldCheck, Sparkles } from 'lucide-react';
import { StudentAttendance } from './types';

interface StudentQrBadgeModalProps {
  isOpen: boolean;
  onClose: () => void;
  student: StudentAttendance | null;
  classNameTitle?: string;
  onSimulateScan?: (student: StudentAttendance) => void;
}

export const StudentQrBadgeModal: React.FC<StudentQrBadgeModalProps> = ({
  isOpen,
  onClose,
  student,
  classNameTitle = 'Cambridge Secondary Class',
  onSimulateScan,
}) => {
  const [qrDataUrl, setQrDataUrl] = useState<string>('');
  const [simulatedSuccess, setSimulatedSuccess] = useState(false);

  useEffect(() => {
    if (student?.rfid_card_uid) {
      QRCode.toDataURL(student.rfid_card_uid, {
        width: 240,
        margin: 1,
        color: {
          dark: '#1C1C1E',
          light: '#FFFFFF',
        },
      })
        .then((url) => setQrDataUrl(url))
        .catch((err) => console.error('Failed to generate QR code:', err));
    } else {
      setQrDataUrl('');
    }
    setSimulatedSuccess(false);
  }, [student]);

  if (!isOpen || !student) return null;

  const handlePrint = () => {
    window.print();
  };

  const handleDownload = () => {
    if (!qrDataUrl) return;
    const a = document.createElement('a');
    a.href = qrDataUrl;
    a.download = `${student.admissionNo || 'student'}_QR.png`;
    a.click();
  };

  const handleSimulate = () => {
    if (onSimulateScan) {
      onSimulateScan(student);
      setSimulatedSuccess(true);
      setTimeout(() => setSimulatedSuccess(false), 3000);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4 animate-in fade-in duration-150">
      <div className="bg-white rounded-3xl border border-[#EAE7F0] shadow-2xl w-full max-w-sm overflow-hidden flex flex-col">
        {/* Modal Top Bar */}
        <div className="px-5 py-3.5 border-b border-[#F0EDF5] flex items-center justify-between bg-[#FAF9FD]/80">
          <div className="flex items-center gap-2">
            <div className="w-6 h-6 rounded-lg bg-[var(--brand-soft,#F0EBFA)] text-[var(--brand-primary,#7655C9)] flex items-center justify-center">
              <QrCode size={14} />
            </div>
            <h3 className="text-xs font-bold text-[#24212D] uppercase tracking-wider">
              Student Digital QR Badge
            </h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="w-7 h-7 rounded-lg text-[#777386] hover:text-[#24212D] hover:bg-gray-100 flex items-center justify-center transition-colors"
          >
            <X size={15} />
          </button>
        </div>

        {/* Printable Student ID Badge Card */}
        <div className="p-6 flex flex-col items-center text-center">
          {/* Institutional Header inside Badge */}
          <div className="w-full pb-3 mb-3 border-b border-gray-100 flex items-center justify-between text-left">
            <div>
              <p className="text-[10px] font-extrabold uppercase tracking-widest text-[var(--brand-primary,#7655C9)]">
                LPF IntelliLearn
              </p>
              <p className="text-[9px] text-[#777386] font-medium">Cambridge International Academy</p>
            </div>
            <div className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-700 text-[9px] font-bold border border-emerald-200">
              <ShieldCheck size={10} />
              <span>Verified ID</span>
            </div>
          </div>

          {/* Student Profile & Name */}
          <div className="w-14 h-14 rounded-2xl bg-[var(--brand-soft,#F0EBFA)] text-[var(--brand-primary,#7655C9)] font-extrabold text-base flex items-center justify-center mb-2 shadow-xs border border-[var(--brand-border,#E0D5F7)]">
            {student.first_name[0]}{student.last_name[0]}
          </div>

          <h2 className="text-base font-extrabold text-[#24212D] tracking-tight">
            {student.first_name} {student.last_name}
          </h2>

          <div className="flex items-center gap-1.5 text-xs text-[#777386] font-medium mt-0.5">
            <span className="font-mono font-bold text-[var(--brand-primary,#7655C9)]">
              {student.admissionNo}
            </span>
            <span>•</span>
            <span className="truncate max-w-[160px]">{classNameTitle}</span>
          </div>

          {/* Real Scannable Visual QR Code */}
          <div className="mt-4 p-3.5 bg-white rounded-2xl border-2 border-dashed border-[#EAE7F0] shadow-2xs relative flex flex-col items-center">
            {qrDataUrl ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={qrDataUrl}
                alt={`QR Code for ${student.first_name} ${student.last_name}`}
                className="w-44 h-44 object-contain rounded-lg"
              />
            ) : (
              <div className="w-44 h-44 flex items-center justify-center text-xs text-gray-400">
                Generating QR...
              </div>
            )}

            <div className="mt-2 px-2.5 py-1 bg-gray-50 border border-gray-200 rounded-lg text-[11px] font-mono font-bold text-[#24212D] tracking-wider select-all">
              {student.rfid_card_uid}
            </div>
          </div>

          <p className="text-[10px] text-[#777386] mt-2 max-w-[240px]">
            Hold up to the attendance webcam or scan with a smartphone camera to record turnstile entry.
          </p>

          {/* Success Banner if Simulated */}
          {simulatedSuccess && (
            <div className="mt-3 w-full p-2 bg-emerald-50 border border-emerald-200 rounded-xl text-emerald-800 text-xs font-bold flex items-center justify-center gap-1.5 animate-in fade-in">
              <CheckCircle2 size={14} className="text-emerald-600" />
              <span>Attendance check-in logged successfully!</span>
            </div>
          )}
        </div>

        {/* Modal Action Footer */}
        <div className="p-4 border-t border-[#F0EDF5] bg-[#FAF9FD] flex flex-col gap-2">
          {/* Simulate Scan Button */}
          <button
            type="button"
            onClick={handleSimulate}
            className="w-full flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-xl bg-[var(--brand-primary,#7655C9)] hover:bg-[var(--brand-strong,#6543B5)] text-white text-xs font-bold shadow-xs active:scale-95 transition-all"
          >
            <Sparkles size={14} />
            <span>Simulate Scan Check-in</span>
          </button>

          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={handleDownload}
              className="flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl bg-white border border-[#EAE7F0] hover:bg-gray-50 text-[#24212D] text-xs font-semibold shadow-2xs transition-colors"
            >
              <Download size={13} />
              <span>Download QR</span>
            </button>
            <button
              type="button"
              onClick={handlePrint}
              className="flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl bg-white border border-[#EAE7F0] hover:bg-gray-50 text-[#24212D] text-xs font-semibold shadow-2xs transition-colors"
            >
              <Printer size={13} />
              <span>Print Badge</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};

export default StudentQrBadgeModal;
