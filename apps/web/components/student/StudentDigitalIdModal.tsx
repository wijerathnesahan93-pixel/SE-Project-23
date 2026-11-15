'use client';

import React, { useState, useEffect } from 'react';
import QRCode from 'qrcode';
import {
  X,
  Printer,
  Download,
  Copy,
  Check,
  ShieldCheck,
  QrCode,
  Sparkles,
  School,
  ExternalLink,
} from 'lucide-react';

export interface StudentDigitalIdData {
  id: string;
  fullName: string;
  firstName?: string;
  lastName?: string;
  studentCode: string;
  email: string;
  className?: string;
  levelName?: string;
  rfidCardUid: string;
}

interface StudentDigitalIdModalProps {
  isOpen: boolean;
  onClose: () => void;
  student: StudentDigitalIdData | null;
}

export const StudentDigitalIdModal: React.FC<StudentDigitalIdModalProps> = ({
  isOpen,
  onClose,
  student,
}) => {
  const [qrDataUrl, setQrDataUrl] = useState<string>('');
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    if (student?.rfidCardUid) {
      QRCode.toDataURL(student.rfidCardUid, {
        width: 260,
        margin: 1,
        color: {
          dark: '#1F2937',
          light: '#FFFFFF',
        },
      })
        .then((url) => setQrDataUrl(url))
        .catch((err) => console.error('Failed to generate student QR code:', err));
    } else {
      setQrDataUrl('');
    }
    setCopied(false);
  }, [student]);

  if (!isOpen || !student) return null;

  const handleCopyCode = () => {
    if (student.rfidCardUid) {
      navigator.clipboard.writeText(student.rfidCardUid);
      setCopied(true);
      setTimeout(() => setCopied(false), 2500);
    }
  };

  const handleDownload = () => {
    if (!qrDataUrl) return;
    const link = document.createElement('a');
    link.href = qrDataUrl;
    link.download = `${student.studentCode || 'student'}_attendance_qr.png`;
    link.click();
  };

  const handlePrint = () => {
    window.print();
  };

  const initials = student.fullName
    ? student.fullName
        .split(' ')
        .map((n) => n[0])
        .slice(0, 2)
        .join('')
        .toUpperCase()
    : 'ST';

  return (
    <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4 animate-in fade-in duration-150 overflow-y-auto">
      <div className="bg-white rounded-3xl border border-[#EAE7F0] shadow-2xl w-full max-w-sm overflow-hidden flex flex-col my-6">
        {/* Modal Top Bar */}
        <div className="px-5 py-3.5 border-b border-[#F0EDF5] flex items-center justify-between bg-[#FAF9FD]/80">
          <div className="flex items-center gap-2">
            <div className="w-6 h-6 rounded-lg bg-[var(--brand-soft,#F0EBFA)] text-[var(--brand-primary,#7655C9)] flex items-center justify-center">
              <QrCode size={14} />
            </div>
            <h3 className="text-xs font-bold text-[#24212D] uppercase tracking-wider">
              Student Attendance Digital Pass
            </h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="w-7 h-7 rounded-lg text-[#777386] hover:text-[#24212D] hover:bg-gray-100 flex items-center justify-center transition-colors cursor-pointer"
            aria-label="Close pass"
          >
            <X size={15} />
          </button>
        </div>

        {/* Printable Pass Body */}
        <div className="p-6 flex flex-col items-center text-center">
          {/* Institutional Header */}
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

          {/* Student Avatar */}
          <div className="w-16 h-16 rounded-2xl bg-[var(--brand-soft,#F0EBFA)] text-[var(--brand-primary,#7655C9)] font-extrabold text-lg flex items-center justify-center mb-2 shadow-xs border border-[var(--brand-border,#E0D5F7)]">
            {initials}
          </div>

          {/* Student Name */}
          <h2 className="text-base font-extrabold text-[#24212D] tracking-tight">
            {student.fullName}
          </h2>

          <div className="flex items-center gap-1.5 text-xs text-[#777386] font-medium mt-0.5">
            <span className="font-mono font-bold text-[var(--brand-primary,#7655C9)]">
              {student.studentCode}
            </span>
            <span>•</span>
            <span className="truncate max-w-[170px]">{student.className || 'Cambridge Class'}</span>
          </div>

          {/* QR Code Container */}
          <div className="my-4 p-3 bg-white border-2 border-dashed border-[#E0D5F7] rounded-2xl shadow-xs relative group">
            {qrDataUrl ? (
              <img
                src={qrDataUrl}
                alt={`Attendance QR for ${student.fullName}`}
                className="w-48 h-48 object-contain rounded-xl"
              />
            ) : (
              <div className="w-48 h-48 flex items-center justify-center text-gray-400 text-xs">
                Generating QR...
              </div>
            )}
          </div>

          {/* QR Token with One-Click Copy */}
          <div className="w-full bg-[#FAF9FD] border border-[#EAE7F0] rounded-xl px-3 py-2 flex items-center justify-between mb-3">
            <div className="text-left min-w-0 pr-2">
              <p className="text-[9px] uppercase tracking-wider text-[#777386] font-bold">
                Digital Attendance Token
              </p>
              <p className="text-xs font-mono font-bold text-[#24212D] truncate">
                {student.rfidCardUid}
              </p>
            </div>
            <button
              type="button"
              onClick={handleCopyCode}
              title="Copy token string"
              className="px-2 py-1 rounded-lg text-[10px] font-bold bg-white border border-[#EAE7F0] text-[#4D495A] hover:bg-[#F0EBFA] hover:text-[var(--brand-primary,#7655C9)] flex items-center gap-1 transition-colors shrink-0 cursor-pointer"
            >
              {copied ? (
                <>
                  <Check size={11} className="text-emerald-600" />
                  <span className="text-emerald-600">Copied</span>
                </>
              ) : (
                <>
                  <Copy size={11} />
                  <span>Copy</span>
                </>
              )}
            </button>
          </div>

          <p className="text-[11px] text-[#777386] max-w-xs leading-relaxed mb-4">
            Display this QR Pass on your smartphone or print it out to scan at the academy reader upon morning arrival.
          </p>

          {/* Action Buttons */}
          <div className="grid grid-cols-2 gap-2 w-full">
            <button
              type="button"
              onClick={handleDownload}
              className="flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl text-xs font-bold bg-[#F8F9FC] border border-[#EAE7F0] text-[#24212D] hover:bg-[#F0EBFA] hover:text-[var(--brand-primary,#7655C9)] transition-colors cursor-pointer"
            >
              <Download size={13} />
              <span>Download PNG</span>
            </button>
            <button
              type="button"
              onClick={handlePrint}
              className="flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl text-xs font-bold bg-[var(--brand-primary,#7655C9)] text-white hover:bg-[#6344B5] transition-colors shadow-xs cursor-pointer"
            >
              <Printer size={13} />
              <span>Print Card</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};

export default StudentDigitalIdModal;
