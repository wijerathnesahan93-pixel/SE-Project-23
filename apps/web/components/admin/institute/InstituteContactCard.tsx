'use client';

import React from 'react';
import { MapPin, Phone, Mail, Globe, PhoneCall } from 'lucide-react';
import { InstituteProfile } from './types';

interface InstituteContactCardProps {
  data: InstituteProfile;
  onChange: (field: keyof InstituteProfile, value: string) => void;
}

export const InstituteContactCard: React.FC<InstituteContactCardProps> = ({ data, onChange }) => {
  return (
    <div className="bg-white rounded-2xl border border-[#EAE7F0] p-5 sm:p-6 shadow-2xs flex flex-col gap-5">
      {/* Card Header */}
      <div className="flex items-center gap-3 pb-3 border-b border-[#F0EDF5]">
        <div className="w-10 h-10 rounded-xl bg-[#EAF5EE] text-[#25855A] flex items-center justify-center shrink-0">
          <MapPin size={20} />
        </div>
        <div>
          <h3 className="font-extrabold text-base text-[#24212D]">
            Campus Location & Contact Lines
          </h3>
          <p className="text-xs text-[#777386]">
            Printed on student report cards and school letterheads
          </p>
        </div>
      </div>

      {/* Inputs */}
      <div className="flex flex-col gap-4">
        {/* Physical Address */}
        <div>
          <label className="block text-xs font-bold text-[#24212D] mb-1.5 uppercase tracking-wider">
            Official Physical Campus Address *
          </label>
          <input
            type="text"
            required
            value={data.address ?? ''}
            onChange={(e) => onChange('address', e.target.value)}
            placeholder="e.g. No. 45, Station Road, Colombo 03, Western Province, Sri Lanka"
            className="w-full px-3.5 py-2.5 bg-[#F7F6FA] border border-[#EAE7F0] rounded-xl text-xs sm:text-sm text-[#24212D] outline-none focus:bg-white focus:border-[var(--brand-primary,#7655C9)] focus:ring-2 focus:ring-[var(--brand-ring,rgba(118,85,201,0.2))] transition-all font-medium"
          />
        </div>

        {/* Primary Telephone & Hotline */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-bold text-[#24212D] mb-1.5 uppercase tracking-wider">
              Primary Telephone *
            </label>
            <div className="relative">
              <input
                type="text"
                required
                value={data.telephone ?? ''}
                onChange={(e) => onChange('telephone', e.target.value)}
                placeholder="e.g. +94 11 258 9632"
                className="w-full px-3.5 py-2.5 bg-[#F7F6FA] border border-[#EAE7F0] rounded-xl text-xs font-medium text-[#24212D] outline-none focus:bg-white focus:border-[var(--brand-primary,#7655C9)] transition-all font-mono"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-bold text-[#24212D] mb-1.5 uppercase tracking-wider">
              Official Inquiry Hotline
            </label>
            <div className="relative">
              <input
                type="text"
                value={data.hotline ?? ''}
                onChange={(e) => onChange('hotline', e.target.value)}
                placeholder="e.g. +94 77 123 4567"
                className="w-full px-3.5 py-2.5 bg-[#F7F6FA] border border-[#EAE7F0] rounded-xl text-xs font-medium text-[#24212D] outline-none focus:bg-white focus:border-[var(--brand-primary,#7655C9)] transition-all font-mono"
              />
            </div>
          </div>
        </div>

        {/* Email & Website */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-bold text-[#24212D] mb-1.5 uppercase tracking-wider">
              Official Academy Email *
            </label>
            <input
              type="email"
              required
              value={data.email ?? ''}
              onChange={(e) => onChange('email', e.target.value)}
              placeholder="e.g. admin@lpf.edu.lk"
              className="w-full px-3.5 py-2.5 bg-[#F7F6FA] border border-[#EAE7F0] rounded-xl text-xs font-medium text-[#24212D] outline-none focus:bg-white focus:border-[var(--brand-primary,#7655C9)] transition-all"
            />
          </div>

          <div>
            <label className="block text-xs font-bold text-[#24212D] mb-1.5 uppercase tracking-wider">
              Official Web Portal URL
            </label>
            <input
              type="url"
              value={data.website ?? ''}
              onChange={(e) => onChange('website', e.target.value)}
              placeholder="e.g. https://lpf.lk"
              className="w-full px-3.5 py-2.5 bg-[#F7F6FA] border border-[#EAE7F0] rounded-xl text-xs font-medium text-[#24212D] outline-none focus:bg-white focus:border-[var(--brand-primary,#7655C9)] transition-all"
            />
          </div>
        </div>
      </div>
    </div>
  );
};

export default InstituteContactCard;
