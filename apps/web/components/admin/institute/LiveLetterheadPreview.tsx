'use client';

import React from 'react';
import { Eye, ShieldCheck, CheckCircle2, Award, Printer } from 'lucide-react';
import { InstituteProfile } from './types';

interface LiveLetterheadPreviewProps {
  data: InstituteProfile;
}

export const LiveLetterheadPreview: React.FC<LiveLetterheadPreviewProps> = ({ data }) => {
  return (
    <div className="bg-white rounded-2xl border border-[#EAE7F0] p-5 sm:p-6 shadow-2xs flex flex-col gap-4 sticky top-6">
      {/* Header with live indicator */}
      <div className="flex items-center justify-between pb-3 border-b border-[#F0EDF5]">
        <div className="flex items-center gap-2">
          <Eye size={18} className="text-[var(--brand-primary,#7655C9)]" />
          <h3 className="font-extrabold text-sm text-[#24212D]">
            Official Letterhead Preview
          </h3>
        </div>
        <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-[#EAF5EE] text-[#25855A]">
          <span className="w-1.5 h-1.5 rounded-full bg-[#25855A] animate-pulse" />
          Live Vector Output
        </span>
      </div>

      <p className="text-xs text-[#777386] -mt-1">
        Real-time preview of how your institutional details will appear on generated PDF Transcripts & Term Report Cards.
      </p>

      {/* Realistic Document Paper Container */}
      <div className="bg-[#FAF9FD] border-2 border-dashed border-[#D1CADF] rounded-2xl p-5 sm:p-6 flex flex-col gap-4 shadow-inner">
        {/* Document Letterhead */}
        <div className="flex items-start justify-between gap-4 pb-4 border-b-2 border-[var(--brand-primary,#7655C9)]/20">
          {/* Logo & School Name */}
          <div className="flex items-start gap-3.5 min-w-0">
            <div className="w-14 h-14 rounded-xl bg-gradient-to-br from-[var(--brand-primary,#7655C9)] to-[var(--brand-strong,var(--brand-strong,#6344B0))] text-white flex items-center justify-center font-extrabold text-lg shadow-sm shrink-0 overflow-hidden border border-[var(--brand-primary,#7655C9)]/20 aspect-square">
              {data.logoUrl ? (
                <img
                  src={data.logoUrl}
                  alt={data.name || 'Institute Logo'}
                  className="w-full h-full object-contain p-1 bg-white"
                  onError={(e) => {
                    (e.currentTarget as HTMLImageElement).style.display = 'none';
                  }}
                />
              ) : (
                <span>{data.name ? data.name.trim().slice(0, 3).toUpperCase() : 'LPF'}</span>
              )}
            </div>

            <div className="min-w-0">
              <h4 className="text-base sm:text-lg font-black text-[#24212D] tracking-tight leading-tight">
                {data.name || 'LPF Academy of Higher Education'}
              </h4>
              <p className="text-[11px] text-[var(--brand-primary,#7655C9)] italic font-medium mt-0.5">
                &ldquo;{data.motto || 'Inspiring Academic Excellence, Fostering Global Competence'}&rdquo;
              </p>
              <div className="text-[10px] text-[#777386] mt-1 space-y-0.5">
                <p className="truncate">
                  {data.address || 'No. 45, Station Road, Colombo 03, Sri Lanka'}
                </p>
                <p>
                  <span>Tel: {data.telephone || '+94 11 258 9632'}</span>
                  {data.hotline && <span> • Hotline: {data.hotline}</span>}
                  <span> • {data.email || 'admin@lpf.edu.lk'}</span>
                </p>
              </div>
            </div>
          </div>

          {/* Accreditation Seal */}
          <div className="hidden sm:flex flex-col items-end text-right shrink-0">
            <span className="font-mono text-[9.5px] font-bold text-[var(--brand-primary,#7655C9)] px-2 py-0.5 rounded bg-white border border-[#E0D5F7]">
              {data.registrationNumber || 'LK-042 / CAIE'}
            </span>
            <span className="text-[9px] text-[#777386] mt-1 font-semibold uppercase tracking-wider">
              Cambridge International Centre
            </span>
          </div>
        </div>

        {/* Sample Mock Report Card Body */}
        <div className="bg-white rounded-xl p-4 border border-[#EAE7F0] shadow-2xs space-y-3">
          <div className="flex items-center justify-between text-[11px] pb-2 border-b border-[#F0EDF5]">
            <span className="font-bold text-[#24212D] uppercase tracking-wider">
              Official Academic Progress Report
            </span>
            <span className="font-mono font-bold text-[var(--brand-primary,#7655C9)]">
              {data.activeYearName || 'Academic Year 2026'}
            </span>
          </div>

          {/* Student metadata snippet */}
          <div className="grid grid-cols-2 gap-2 text-[10px] text-[#777386]">
            <div>Student: <strong className="text-[#24212D]">Kavindi Perera (LPF-ST-0284)</strong></div>
            <div>Cohort: <strong className="text-[#24212D]">Year 10-A (Cambridge IGCSE)</strong></div>
          </div>

          {/* Sample Mini Marks Table */}
          <table className="w-full text-[10.5px] border-collapse mt-2">
            <thead>
              <tr className="bg-[#F7F6FA] text-[#777386] font-bold text-[9.5px] uppercase">
                <th className="p-1.5 text-left rounded-l">Subject</th>
                <th className="p-1.5 text-center">Term 1</th>
                <th className="p-1.5 text-center">Grade</th>
                <th className="p-1.5 text-right rounded-r">Remark</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#F0EDF5] text-[#24212D]">
              <tr>
                <td className="p-1.5 font-medium">Cambridge IGCSE Mathematics</td>
                <td className="p-1.5 text-center font-bold">92%</td>
                <td className="p-1.5 text-center font-bold text-[#218358]">A*</td>
                <td className="p-1.5 text-right text-[9.5px] text-[#777386]">Outstanding</td>
              </tr>
              <tr>
                <td className="p-1.5 font-medium">Cambridge IGCSE Physics</td>
                <td className="p-1.5 text-center font-bold">88%</td>
                <td className="p-1.5 text-center font-bold text-[#218358]">A*</td>
                <td className="p-1.5 text-right text-[9.5px] text-[#777386]">Excellent</td>
              </tr>
            </tbody>
          </table>

          {/* Sample Signatory Footer */}
          <div className="pt-3 border-t border-[#F0EDF5] flex items-end justify-between">
            <div className="flex items-center gap-1.5 text-[10px] text-[#25855A] font-semibold">
              <CheckCircle2 size={13} />
              <span>Digital Verification Stamp Verified</span>
            </div>

            <div className="text-right">
              <div className="w-28 h-6 border-b border-[#24212D]/40 ml-auto mb-1 flex items-center justify-center italic text-[11px] text-[var(--brand-primary,#7655C9)] font-serif">
                {data.signatoryName?.split(' ')[1] || 'Liyanage'}
              </div>
              <p className="text-[10px] font-bold text-[#24212D] leading-tight">
                {data.signatoryName || 'Dr. K. Liyanage'}
              </p>
              <p className="text-[9px] text-[#777386] leading-tight">
                {data.signatoryTitle || 'Director of Academic Affairs & Examinations'}
              </p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export default LiveLetterheadPreview;
