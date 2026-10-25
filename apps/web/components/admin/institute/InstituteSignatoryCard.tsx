'use client';

import React from 'react';
import { FileCheck2, Calendar, ShieldCheck, Info } from 'lucide-react';
import { InstituteProfile, AcademicYearOption } from './types';

interface InstituteSignatoryCardProps {
  data: InstituteProfile;
  academicYears: AcademicYearOption[];
  onChange: (field: keyof InstituteProfile, value: string) => void;
}

export const InstituteSignatoryCard: React.FC<InstituteSignatoryCardProps> = ({
  data,
  academicYears,
  onChange,
}) => {
  return (
    <div className="bg-white rounded-2xl border border-[#EAE7F0] p-5 sm:p-6 shadow-2xs flex flex-col gap-5">
      {/* Card Header */}
      <div className="flex items-center gap-3 pb-3 border-b border-[#F0EDF5]">
        <div className="w-10 h-10 rounded-xl bg-[#FFF3E4] text-[#C88724] flex items-center justify-center shrink-0">
          <FileCheck2 size={20} />
        </div>
        <div>
          <h3 className="font-extrabold text-base text-[#24212D]">
            Academic Governance & Letterhead Signatory
          </h3>
          <p className="text-xs text-[#777386]">
            Official sign-off authority for academic report cards and transcript verification
          </p>
        </div>
      </div>

      {/* Inputs */}
      <div className="flex flex-col gap-4">
        {/* Signatory Name & Title */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-bold text-[#24212D] mb-1.5 uppercase tracking-wider">
              Authorized Signatory Name *
            </label>
            <input
              type="text"
              required
              value={data.signatoryName}
              onChange={(e) => onChange('signatoryName', e.target.value)}
              placeholder="e.g. Dr. K. Liyanage"
              className="w-full px-3.5 py-2.5 bg-[#F7F6FA] border border-[#EAE7F0] rounded-xl text-xs sm:text-sm font-semibold text-[#24212D] outline-none focus:bg-white focus:border-[#7655C9] transition-all"
            />
          </div>

          <div>
            <label className="block text-xs font-bold text-[#24212D] mb-1.5 uppercase tracking-wider">
              Signatory Designation / Official Title *
            </label>
            <input
              type="text"
              required
              value={data.signatoryTitle}
              onChange={(e) => onChange('signatoryTitle', e.target.value)}
              placeholder="e.g. Director of Academic Affairs & Examinations"
              className="w-full px-3.5 py-2.5 bg-[#F7F6FA] border border-[#EAE7F0] rounded-xl text-xs sm:text-sm text-[#24212D] outline-none focus:bg-white focus:border-[#7655C9] transition-all"
            />
          </div>
        </div>

        {/* Active Academic Year Selector */}
        <div>
          <label className="block text-xs font-bold text-[#24212D] mb-1.5 uppercase tracking-wider">
            Active System Academic Year *
          </label>
          <div className="relative">
            <select
              value={data.activeAcademicYearId}
              onChange={(e) => onChange('activeAcademicYearId', e.target.value)}
              className="w-full px-3.5 py-2.5 bg-[#F7F6FA] border border-[#EAE7F0] rounded-xl text-xs sm:text-sm font-semibold text-[#24212D] outline-none focus:bg-white focus:border-[#7655C9] transition-all cursor-pointer"
            >
              {academicYears.length > 0 ? (
                academicYears.map((ay) => (
                  <option key={ay.id} value={ay.id}>
                    {ay.yearName} {ay.isActive ? '(Current Active Year)' : ''}
                  </option>
                ))
              ) : (
                <option value="ay_2026">Academic Year 2026</option>
              )}
            </select>
          </div>
          <p className="text-[11px] text-[#777386] mt-1">
            Determines the active curriculum cycle for class rosters, terms, assignments and attendance.
          </p>
        </div>

        {/* Refined Scope Note Footnote */}
        <div className="p-3 bg-[#F0EBFA]/60 border border-[#D1CADF] rounded-xl flex items-start gap-2.5 text-xs text-[#7655C9]">
          <Info size={16} className="shrink-0 mt-0.5 text-[#7655C9]" />
          <span className="text-[11.5px] leading-relaxed">
            <strong>System Governance Note:</strong> Institutional profile details are locked to single-campus governance under Cambridge CAIE curriculum standards. Website builders and theme modifications are governed by root institutional policies.
          </span>
        </div>
      </div>
    </div>
  );
};

export default InstituteSignatoryCard;
