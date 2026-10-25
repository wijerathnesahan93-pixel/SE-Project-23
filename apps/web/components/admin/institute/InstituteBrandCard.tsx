'use client';

import React, { useState, useRef } from 'react';
import { School, Upload, Check, Link2, Trash2, Image as ImageIcon, AlertCircle } from 'lucide-react';
import { InstituteProfile } from './types';

interface InstituteBrandCardProps {
  data: InstituteProfile;
  onChange: (field: keyof InstituteProfile, value: string) => void;
}

export const InstituteBrandCard: React.FC<InstituteBrandCardProps> = ({ data, onChange }) => {
  const [showUrlInput, setShowUrlInput] = useState(false);
  const [isDragging, setIsDragging] = useState(false);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const [fileMeta, setFileMeta] = useState<{ name: string; size: string } | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  // Quick preset logos for convenience
  const PRESET_LOGOS = [
    { label: 'LPF Purple Seal', url: 'https://lpf.lk/logo.png' },
    { label: 'Cambridge Gold Seal', url: 'https://lpf.lk/cambridge_gold_seal.png' },
    { label: 'Royal Crest', url: 'https://lpf.lk/crest.svg' },
  ];

  const handleProcessFile = (file: File) => {
    setUploadError(null);
    if (!file.type.startsWith('image/')) {
      setUploadError('Please select a valid image file (PNG, JPG, SVG, WEBP).');
      return;
    }

    // Limit to 4MB for fast transmission and DB persistence
    if (file.size > 4 * 1024 * 1024) {
      setUploadError('Image size exceeds 4MB limit. Please upload a smaller image.');
      return;
    }

    const reader = new FileReader();
    reader.onload = (e) => {
      const base64 = e.target?.result as string;
      if (base64) {
        onChange('logoUrl', base64);
        setFileMeta({
          name: file.name,
          size: `${(file.size / 1024).toFixed(1)} KB`,
        });
      }
    };
    reader.onerror = () => {
      setUploadError('Failed to read image file. Please try again.');
    };
    reader.readAsDataURL(file);
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      handleProcessFile(file);
    }
  };

  const handleDragOver = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(true);
  };

  const handleDragLeave = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(false);
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(false);
    const file = e.dataTransfer.files?.[0];
    if (file) {
      handleProcessFile(file);
    }
  };

  const handleClearLogo = () => {
    onChange('logoUrl', '');
    setFileMeta(null);
    setUploadError(null);
    if (fileInputRef.current) {
      fileInputRef.current.value = '';
    }
  };

  return (
    <div className="bg-white rounded-2xl border border-[#EAE7F0] p-5 sm:p-6 shadow-2xs flex flex-col gap-5">
      {/* Hidden File Input */}
      <input
        ref={fileInputRef}
        type="file"
        accept="image/png,image/jpeg,image/webp,image/svg+xml"
        onChange={handleFileChange}
        className="hidden"
      />

      {/* Card Header */}
      <div className="flex items-center gap-3 pb-3 border-b border-[#F0EDF5]">
        <div className="w-10 h-10 rounded-xl bg-[#F0EBFA] text-[#7655C9] flex items-center justify-center shrink-0">
          <School size={20} />
        </div>
        <div>
          <h3 className="font-extrabold text-base text-[#24212D]">
            Brand Identity & System-Wide Appearance
          </h3>
          <p className="text-xs text-[#777386]">
            Name and logo automatically synchronize across Login Screen, Admin Sidebar, and Transcripts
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
          <span className="text-[11px] text-[#777386] mt-1 block">
            This name appears prominently on the Login Page, Admin Sidebar, and Official Transcripts.
          </span>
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

        {/* Logo Upload Section */}
        <div>
          <label className="block text-xs font-bold text-[#24212D] mb-1.5 uppercase tracking-wider">
            Institute Seal / Official Logo *
          </label>

          <div
            onDragOver={handleDragOver}
            onDragLeave={handleDragLeave}
            onDrop={handleDrop}
            className={`p-4 rounded-2xl border-2 transition-all flex flex-col sm:flex-row items-center justify-between gap-4 ${
              isDragging
                ? 'bg-[#F0EBFA] border-[#7655C9] border-dashed ring-4 ring-[#7655C9]/10'
                : 'bg-[#FAF9FD] border-[#D1CADF] border-solid'
            }`}
          >
            {/* Logo Preview and Info */}
            <div className="flex items-center gap-3.5 min-w-0 w-full sm:w-auto">
              <div
                onClick={() => fileInputRef.current?.click()}
                title="Click to choose a logo file"
                className="w-16 h-16 rounded-2xl bg-gradient-to-br from-[#7655C9] to-[#5939A8] text-white flex items-center justify-center font-extrabold text-xl shadow-md shrink-0 overflow-hidden border-2 border-white cursor-pointer hover:opacity-90 transition-opacity"
              >
                {data.logoUrl ? (
                  <img
                    src={data.logoUrl}
                    alt={data.name || 'Institute Logo'}
                    className="w-full h-full object-contain p-1.5 bg-white"
                    onError={(e) => {
                      (e.currentTarget as HTMLImageElement).style.display = 'none';
                    }}
                  />
                ) : (
                  <span>{data.name ? data.name.trim().slice(0, 3).toUpperCase() : 'LPF'}</span>
                )}
              </div>

              <div className="min-w-0 flex-1">
                <div className="flex items-center gap-2">
                  <span className="font-bold text-xs text-[#24212D] truncate block">
                    {fileMeta?.name || (data.logoUrl ? (data.logoUrl.startsWith('data:') ? 'Custom Uploaded Logo' : data.logoUrl.split('/').pop()) : 'No Custom Logo Set')}
                  </span>
                  {data.logoUrl && (
                    <span className="inline-flex items-center gap-1 text-[10px] font-bold text-[#218358] bg-[#EAF5EE] px-2 py-0.5 rounded-full">
                      <Check size={11} /> Ready
                    </span>
                  )}
                </div>
                <p className="text-[11px] text-[#777386] mt-0.5">
                  {fileMeta ? `Size: ${fileMeta.size} • PNG / JPG / SVG / WEBP` : 'PNG, JPG, SVG or WEBP (Max 4MB) • Vector & Retina ready'}
                </p>
                <p className="text-[10px] text-[#7655C9] font-medium mt-0.5">
                  Drag & drop image file here or click Upload below
                </p>
              </div>
            </div>

            {/* Action Buttons */}
            <div className="flex items-center gap-2 shrink-0 w-full sm:w-auto justify-end">
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="px-4 py-2.5 bg-[#7655C9] hover:bg-[#6344B0] text-white rounded-xl text-xs font-bold transition-all shadow-sm hover:shadow-md cursor-pointer flex items-center gap-2"
              >
                <Upload size={14} />
                <span>Upload Logo File</span>
              </button>

              {data.logoUrl && (
                <button
                  type="button"
                  onClick={handleClearLogo}
                  title="Remove custom logo and reset to monogram"
                  className="p-2.5 bg-white hover:bg-rose-50 border border-[#EAE7F0] hover:border-rose-200 text-[#777386] hover:text-rose-600 rounded-xl text-xs font-bold transition-all shadow-2xs cursor-pointer flex items-center"
                >
                  <Trash2 size={14} />
                </button>
              )}

              <button
                type="button"
                onClick={() => setShowUrlInput(!showUrlInput)}
                title="Paste direct URL if hosted externally"
                className="px-3 py-2 bg-white hover:bg-[#F0EBFA] border border-[#EAE7F0] hover:border-[#7655C9] text-[#7655C9] rounded-xl text-xs font-semibold transition-all shadow-2xs cursor-pointer flex items-center gap-1.5"
              >
                <Link2 size={13} />
                <span className="hidden sm:inline">{showUrlInput ? 'Hide URL' : 'Use URL'}</span>
              </button>
            </div>
          </div>

          {/* Validation Error Banner */}
          {uploadError && (
            <div className="mt-2 p-2.5 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs flex items-center gap-2 animate-in fade-in duration-150">
              <AlertCircle size={14} className="shrink-0" />
              <span>{uploadError}</span>
            </div>
          )}

          {/* Collapsible Logo URL Input for Advanced Users */}
          {showUrlInput && (
            <div className="mt-2.5 p-3.5 bg-white border border-[#EAE7F0] rounded-xl flex flex-col gap-2 animate-in fade-in duration-150">
              <div className="flex items-center gap-2">
                <input
                  type="text"
                  value={data.logoUrl}
                  onChange={(e) => {
                    onChange('logoUrl', e.target.value);
                    setFileMeta(null);
                  }}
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
                    onClick={() => {
                      onChange('logoUrl', p.url);
                      setFileMeta(null);
                    }}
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
