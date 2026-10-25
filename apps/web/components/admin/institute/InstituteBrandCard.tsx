'use client';

import React, { useState } from 'react';
import { School, Award, Quote, Image as ImageIcon, Upload, Check, Link2 } from 'lucide-react';
import { InstituteProfile } from './types';

interface InstituteBrandCardProps {
  data: InstituteProfile;
  onChange: (field: keyof InstituteProfile, value: string) => void;
}

export const InstituteBrandCard: React.FC<InstituteBrandCardProps> = ({ data, onChange }) => {
  const [showUrlInput, setShowUrlInput] = useState(false);

  // Quick preset logos for convenience
  const PRESET_LOGOS = [
    { label: 'LPF Purple Seal', url: 'https://lpf.lk/logo.png' },
    { label: 'Cambridge Gold Seal', url: 'https://lpf.lk/cambridge_gold_seal.png' },
    { label: 'Royal Crest', url: 'https://lpf.lk/crest.svg' },
  ];

  return (
    <div className="bg-white rounded-2xl border border-[#EAE7F0] p-5 sm:p-6 shadow-2xs flex flex-col gap-5">
      {/* Card Header */}
      <div className="flex items-center gap-3 pb-3 border-b border-[#F0EDF5]">
        <div className="w-10 h-10 rounded-xl bg-[#F0EBFA] text-[#7655C9] flex items-center justify-center shrink-0">
          <School size={20} />
        </div>
        <div>
          <h3 className="font-extrabold text-base text-[#24212D]">
            Brand Identity & Accreditation
          </h3>
          <p className="text-xs text-[#777386]">
            Core institutional identity reflected on all portals, login screens, and report cards
          </p>
        </div>
      </div>

      {/* Inputs */}
      <div className="flex flex-col gap-4">
        {/* Institute Name */}
        <div>
          <label className="block text-xs font-bold text-[#24212D] mb-1.5 uppercase tracking-wider">
            Institute Official Name *
          </label>
          <div className="relative">
            <input
              type="text"
              required
              value={data.name}
              onChange={(e) => onChange('name', e.target.value)}
              placeholder="e.g. LPF Academy of Higher Education"
              className="w-full px-3.5 py-2.5 bg-[#F7F6FA] border border-[#EAE7F0] rounded-xl text-xs sm:text-sm font-semibold text-[#24212D] outline-none focus:bg-white focus:border-[#7655C9] focus:ring-2 focus:ring-[#7655C9]/10 transition-all"
            />
          </div>
        </div>

        {/* Registration Number & Motto */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-bold text-[#24212D] mb-1.5 uppercase tracking-wider">
              Registration Number / Centre Code *
            </label>
            <div className="relative">
              <input
                type="text"
                required
                value={data.registrationNumber}
                onChange={(e) => onChange('registrationNumber', e.target.value)}
                placeholder="e.g. W/GA/2021/489 (LK-042)"
                className="w-full px-3.5 py-2.5 bg-[#F7F6FA] border border-[#EAE7F0] rounded-xl text-xs font-mono font-bold text-[#24212D] outline-none focus:bg-white focus:border-[#7655C9] transition-all"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-bold text-[#24212D] mb-1.5 uppercase tracking-wider">
              Institutional Motto / Slogan
            </label>
            <input
              type="text"
              value={data.motto}
              onChange={(e) => onChange('motto', e.target.value)}
              placeholder="e.g. Inspiring Excellence, Fostering Innovation"
              className="w-full px-3.5 py-2.5 bg-[#F7F6FA] border border-[#EAE7F0] rounded-xl text-xs text-[#24212D] outline-none focus:bg-white focus:border-[#7655C9] transition-all italic"
            />
          </div>
        </div>

        {/* Logo Section */}
        <div>
          <label className="block text-xs font-bold text-[#24212D] mb-1.5 uppercase tracking-wider">
            Institute Seal / Logo (Used on PDF Transcripts) *
          </label>
          <div className="p-4 bg-[#FAF9FD] border border-[#D1CADF] rounded-2xl flex flex-col sm:flex-row items-center justify-between gap-4">
            <div className="flex items-center gap-3.5 min-w-0">
              <div className="w-14 h-14 rounded-2xl bg-gradient-to-br from-[#7655C9] to-[#5939A8] text-white flex items-center justify-center font-extrabold text-xl shadow-md shrink-0 overflow-hidden border-2 border-white">
                {data.logoUrl && data.logoUrl.startsWith('http') ? (
                  <img
                    src={data.logoUrl}
                    alt={data.name}
                    className="w-full h-full object-contain p-1"
                    onError={(e) => {
                      (e.currentTarget as HTMLImageElement).style.display = 'none';
                    }}
                  />
                ) : (
                  <span>LPF</span>
                )}
              </div>
              <div className="min-w-0">
                <span className="font-mono text-xs font-bold text-[#24212D] truncate block">
                  {data.logoUrl?.split('/').pop() || 'lpf_academy_seal_logo.png'}
                </span>
                <p className="text-[11px] text-[#777386] mt-0.5">
                  PNG / SVG format • High resolution for vector transcript printing
                </p>
              </div>
            </div>

            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={() => setShowUrlInput(!showUrlInput)}
                className="px-3.5 py-2 bg-white hover:bg-[#F0EBFA] border border-[#EAE7F0] hover:border-[#7655C9] text-[#7655C9] rounded-xl text-xs font-bold transition-all shadow-2xs cursor-pointer flex items-center gap-1.5"
              >
                <Link2 size={13} />
                <span>{showUrlInput ? 'Hide URL' : 'Change Logo URL'}</span>
              </button>
            </div>
          </div>

          {/* Collapsible Logo URL Input */}
          {showUrlInput && (
            <div className="mt-2.5 p-3.5 bg-white border border-[#EAE7F0] rounded-xl flex flex-col gap-2 animate-in fade-in duration-150">
              <div className="flex items-center gap-2">
                <input
                  type="text"
                  value={data.logoUrl}
                  onChange={(e) => onChange('logoUrl', e.target.value)}
                  placeholder="Paste direct Logo Image URL (e.g. https://.../logo.png)"
                  className="flex-1 px-3 py-1.5 bg-[#F7F6FA] border border-[#EAE7F0] rounded-lg text-xs outline-none focus:border-[#7655C9] focus:bg-white"
                />
              </div>
              <div className="flex items-center gap-2">
                <span className="text-[11px] text-[#777386]">Quick Presets:</span>
                {PRESET_LOGOS.map((p) => (
                  <button
                    key={p.label}
                    type="button"
                    onClick={() => onChange('logoUrl', p.url)}
                    className="text-[11px] font-semibold text-[#7655C9] hover:underline"
                  >
                    {p.label}
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

export default InstituteBrandCard;
