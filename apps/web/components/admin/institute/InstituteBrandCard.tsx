'use client';

import React, { useState, useRef } from 'react';
import dynamic from 'next/dynamic';
import { School, Upload, Check, Trash2, Sparkles, RefreshCw, AlertCircle, Palette } from 'lucide-react';
import { InstituteProfile } from './types';

const PhotoshopColorPickerModal = dynamic(
  () => import('./PhotoshopColorPickerModal').then((m) => m.PhotoshopColorPickerModal),
  { ssr: false }
);

interface InstituteBrandCardProps {
  data: InstituteProfile;
  onChange: (field: keyof InstituteProfile, value: string) => void;
}

/**
 * High-performance client-side image background removal.
 * Samples edge pixels to detect background color (white, light gray, or solid)
 * and uses a BFS flood fill from outer boundaries to convert the outer background into transparent alpha.
 */
function removeImageBackground(dataUrl: string): Promise<string> {
  return new Promise((resolve) => {
    if (typeof window === 'undefined') {
      resolve(dataUrl);
      return;
    }

    const img = new Image();
    img.crossOrigin = 'anonymous';

    img.onload = () => {
      try {
        const canvas = document.createElement('canvas');
        const maxDimension = 320;
        let width = img.naturalWidth || img.width;
        let height = img.naturalHeight || img.height;

        if (width > maxDimension || height > maxDimension) {
          if (width > height) {
            height = Math.round((height * maxDimension) / width);
            width = maxDimension;
          } else {
            width = Math.round((width * maxDimension) / height);
            height = maxDimension;
          }
        }

        canvas.width = width;
        canvas.height = height;

        const ctx = canvas.getContext('2d', { willReadFrequently: true });
        if (!ctx) {
          resolve(dataUrl);
          return;
        }

        ctx.drawImage(img, 0, 0, width, height);
        const imgData = ctx.getImageData(0, 0, width, height);
        const pixels = imgData.data;

        // Sample border coordinates to detect dominant background color
        const samples: [number, number][] = [
          [0, 0],
          [width - 1, 0],
          [0, height - 1],
          [width - 1, height - 1],
          [Math.floor(width / 2), 0],
          [0, Math.floor(height / 2)],
          [width - 1, Math.floor(height / 2)],
          [Math.floor(width / 2), height - 1],
          [Math.floor(width / 4), 0],
          [Math.floor((3 * width) / 4), 0],
          [0, Math.floor(height / 4)],
          [0, Math.floor((3 * height) / 4)],
        ];

        let bgR = 0;
        let bgG = 0;
        let bgB = 0;
        let validSamples = 0;

        for (const [x, y] of samples) {
          const idx = (y * width + x) * 4;
          const a = pixels[idx + 3];
          if (a > 60) {
            bgR += pixels[idx];
            bgG += pixels[idx + 1];
            bgB += pixels[idx + 2];
            validSamples++;
          }
        }

        if (validSamples > 0) {
          bgR = Math.round(bgR / validSamples);
          bgG = Math.round(bgG / validSamples);
          bgB = Math.round(bgB / validSamples);
        } else {
          bgR = 255;
          bgG = 255;
          bgB = 255;
        }

        // Color distance thresholds
        const tolerance = 42;
        const feather = 20;

        // BFS flood fill starting from outer perimeter pixels
        const totalPixels = width * height;
        const visited = new Uint8Array(totalPixels);
        const queue: number[] = [];

        // Seed all border pixels
        for (let x = 0; x < width; x++) {
          const top = x;
          const btm = (height - 1) * width + x;
          queue.push(top, btm);
          visited[top] = 1;
          visited[btm] = 1;
        }
        for (let y = 1; y < height - 1; y++) {
          const left = y * width;
          const right = y * width + (width - 1);
          queue.push(left, right);
          visited[left] = 1;
          visited[right] = 1;
        }

        let qIdx = 0;
        while (qIdx < queue.length) {
          const p = queue[qIdx++];
          const px = p % width;
          const py = Math.floor(p / width);
          const offset = p * 4;

          const r = pixels[offset];
          const g = pixels[offset + 1];
          const b = pixels[offset + 2];
          const a = pixels[offset + 3];

          if (a === 0) continue;

          const diffR = Math.abs(r - bgR);
          const diffG = Math.abs(g - bgG);
          const diffB = Math.abs(b - bgB);
          const maxDiff = Math.max(diffR, diffG, diffB);

          const isWhiteOrNearWhite = r >= 238 && g >= 238 && b >= 238;
          const isMatchingBg =
            maxDiff <= tolerance || (isWhiteOrNearWhite && bgR >= 230 && bgG >= 230 && bgB >= 230);

          if (isMatchingBg) {
            pixels[offset + 3] = 0; // Transparent
          } else if (maxDiff < tolerance + feather) {
            // Smooth anti-aliased edge feathering
            const factor = (maxDiff - tolerance) / feather;
            pixels[offset + 3] = Math.round(a * factor);
          } else {
            // Hit foreground logo boundary
            continue;
          }

          // 4-directional traversal
          if (px > 0 && !visited[p - 1]) {
            visited[p - 1] = 1;
            queue.push(p - 1);
          }
          if (px < width - 1 && !visited[p + 1]) {
            visited[p + 1] = 1;
            queue.push(p + 1);
          }
          if (py > 0 && !visited[p - width]) {
            visited[p - width] = 1;
            queue.push(p - width);
          }
          if (py < height - 1 && !visited[p + width]) {
            visited[p + width] = 1;
            queue.push(p + width);
          }
        }

        ctx.putImageData(imgData, 0, 0);
        resolve(canvas.toDataURL('image/png'));
      } catch (err) {
        console.error('Failed to remove image background:', err);
        resolve(dataUrl);
      }
    };

    img.onerror = () => resolve(dataUrl);
    img.src = dataUrl;
  });
}

export const InstituteBrandCard: React.FC<InstituteBrandCardProps> = ({ data, onChange }) => {
  const [isDragging, setIsDragging] = useState(false);
  const [isProcessing, setIsProcessing] = useState(false);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const [fileMeta, setFileMeta] = useState<{ name: string; size: string } | null>(null);
  const [originalBase64, setOriginalBase64] = useState<string | null>(null);
  const [transparentBase64, setTransparentBase64] = useState<string | null>(null);
  const [bgRemovedActive, setBgRemovedActive] = useState(true);
  const [previewLoadError, setPreviewLoadError] = useState(false);

  React.useEffect(() => {
    setPreviewLoadError(false);
  }, [data.logoUrl]);
  const [isColorPickerOpen, setIsColorPickerOpen] = useState(() => {
    if (typeof window !== 'undefined' && window.location.search.includes('picker=true')) {
      return true;
    }
    return false;
  });

  const fileInputRef = useRef<HTMLInputElement>(null);

  const handleProcessFile = (file: File) => {
    setUploadError(null);
    const allowedMimeTypes = new Set(['image/png', 'image/jpeg', 'image/jpg', 'image/webp']);
    if (!allowedMimeTypes.has(file.type.toLowerCase())) {
      setUploadError('Please select a valid raster image file (PNG, JPG, WEBP). SVG is disabled for security.');
      return;
    }

    if (file.size > 5 * 1024 * 1024) {
      setUploadError('Image size exceeds 5MB limit. Please upload a smaller image.');
      return;
    }

    setIsProcessing(true);
    const reader = new FileReader();

    reader.onload = async (e) => {
      const raw = e.target?.result as string;
      if (raw) {
        setOriginalBase64(raw);
        try {
          // Automatically remove background and generate clean transparent PNG
          const transparent = await removeImageBackground(raw);
          setTransparentBase64(transparent);
          setBgRemovedActive(true);
          onChange('logoUrl', transparent);

          setFileMeta({
            name: file.name,
            size: `${(file.size / 1024).toFixed(1)} KB`,
          });
        } catch {
          onChange('logoUrl', raw);
          setFileMeta({
            name: file.name,
            size: `${(file.size / 1024).toFixed(1)} KB`,
          });
        } finally {
          setIsProcessing(false);
        }
      }
    };

    reader.onerror = () => {
      setUploadError('Failed to read image file. Please try again.');
      setIsProcessing(false);
    };

    reader.readAsDataURL(file);
  };

  const handleToggleBackgroundRemoval = () => {
    if (bgRemovedActive && originalBase64) {
      // Revert to original
      onChange('logoUrl', originalBase64);
      setBgRemovedActive(false);
    } else if (!bgRemovedActive && transparentBase64) {
      // Re-apply transparent
      onChange('logoUrl', transparentBase64);
      setBgRemovedActive(true);
    }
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
    setOriginalBase64(null);
    setTransparentBase64(null);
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
        <div
          className="w-10 h-10 rounded-xl flex items-center justify-center shrink-0"
          style={{
            backgroundColor: 'var(--brand-soft, #F0EBFA)',
            color: 'var(--brand-primary, #7655C9)',
          }}
        >
          <School size={20} />
        </div>
        <div>
          <h3 className="font-extrabold text-base text-[#24212D]">
            Brand Identity & System-Wide Appearance
          </h3>
          <p className="text-xs text-[#777386]">
            Synchronizes across Login Screen, Admin Sidebar, and Transcripts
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
              value={data.name ?? ''}
              onChange={(e) => onChange('name', e.target.value)}
              placeholder="e.g. LPF Academy of Higher Education"
              className="w-full px-3.5 py-2.5 bg-[#F7F6FA] border border-[#EAE7F0] rounded-xl text-xs sm:text-sm font-semibold text-[#24212D] outline-none focus:bg-white focus:border-[var(--brand-primary,#7655C9)] focus:ring-2 focus:ring-[var(--brand-ring,rgba(118,85,201,0.2))] transition-all"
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
                value={data.registrationNumber ?? ''}
                onChange={(e) => onChange('registrationNumber', e.target.value)}
                placeholder="e.g. W/GA/2021/489 (LK-042)"
                className="w-full px-3.5 py-2.5 bg-[#F7F6FA] border border-[#EAE7F0] rounded-xl text-xs font-mono font-bold text-[#24212D] outline-none focus:bg-white focus:border-[var(--brand-primary,#7655C9)] transition-all"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-bold text-[#24212D] mb-1.5 uppercase tracking-wider">
              Institutional Motto / Slogan
            </label>
            <input
              type="text"
              value={data.motto ?? ''}
              onChange={(e) => onChange('motto', e.target.value)}
              placeholder="e.g. Inspiring Excellence, Fostering Innovation"
              className="w-full px-3.5 py-2.5 bg-[#F7F6FA] border border-[#EAE7F0] rounded-xl text-xs text-[#24212D] outline-none focus:bg-white focus:border-[var(--brand-primary,#7655C9)] transition-all italic"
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
            className={`p-5 rounded-2xl border-2 transition-all flex flex-col md:flex-row md:items-center justify-between gap-5 ${
              isDragging
                ? 'bg-[var(--brand-soft,#F0EBFA)] border-[var(--brand-primary,#7655C9)] border-dashed ring-4 ring-[var(--brand-ring,#7655C9)]/10'
                : 'bg-[#FAF9FD] border-[#D1CADF] border-solid'
            }`}
          >
            {/* Left: Preview + Details */}
            <div className="flex items-center gap-4 sm:gap-5 min-w-0 flex-1">
              {/* Preview Avatar with Transparency Checkerboard */}
              <div
                onClick={() => fileInputRef.current?.click()}
                title="Click to choose a logo file"
                className="w-28 h-28 sm:w-32 sm:h-32 min-w-[112px] min-h-[112px] max-w-[128px] max-h-[128px] rounded-2xl border-2 border-white shadow-md shrink-0 overflow-hidden relative cursor-pointer hover:opacity-95 transition-opacity flex items-center justify-center bg-white aspect-square"
                style={{
                  backgroundImage:
                    'linear-gradient(45deg, #F0EDF5 25%, transparent 25%), linear-gradient(-45deg, #F0EDF5 25%, transparent 25%), linear-gradient(45deg, transparent 75%, #F0EDF5 75%), linear-gradient(-45deg, transparent 75%, #F0EDF5 75%)',
                  backgroundSize: '12px 12px',
                  backgroundPosition: '0 0, 0 6px, 6px -6px, -6px 0px',
                }}
              >
                {data.logoUrl && !previewLoadError ? (
                  <img
                    src={data.logoUrl}
                    alt={data.name || 'Institute Logo'}
                    className="w-full h-full object-contain p-2 drop-shadow-sm"
                    onError={() => setPreviewLoadError(true)}
                  />
                ) : (
                  <div
                    className="w-full h-full text-white flex items-center justify-center font-extrabold text-2xl"
                    style={{
                      background:
                        'linear-gradient(135deg, var(--brand-primary, #7655C9) 0%, var(--brand-strong, var(--brand-strong,#6344B0)) 100%)',
                    }}
                  >
                    <span>{data.name ? data.name.trim().slice(0, 3).toUpperCase() : 'LPF'}</span>
                  </div>
                )}
              </div>

              {/* Text Info */}
              <div className="min-w-0 flex-1 flex flex-col justify-center">
                <div className="flex flex-wrap items-center gap-2 mb-1.5">
                  <span className="font-bold text-sm text-[#24212D] truncate block">
                    {fileMeta?.name || (data.logoUrl ? 'Official Institutional Seal' : 'No Logo Uploaded Yet')}
                  </span>
                  {data.logoUrl && (
                    <span className="inline-flex items-center gap-1 text-[10px] font-bold text-[#218358] bg-[#EAF5EE] px-2.5 py-0.5 rounded-full shrink-0">
                      <Check size={11} /> Ready
                    </span>
                  )}
                  {data.logoUrl && bgRemovedActive && (
                    <span
                      className="inline-flex items-center gap-1 text-[10px] font-extrabold px-2.5 py-0.5 rounded-full shrink-0"
                      style={{
                        backgroundColor: 'var(--brand-soft, #F0EBFA)',
                        color: 'var(--brand-primary, #7655C9)',
                      }}
                    >
                      <Sparkles size={11} /> Transparent Background
                    </span>
                  )}
                </div>

                <p className="text-xs text-[#777386]">
                  {fileMeta
                    ? `Size: ${fileMeta.size} • Transparent PNG output`
                    : 'Upload PNG, JPG, or SVG (Max 5MB)'}
                </p>

                {/* Background Removal Revert Option */}
                {originalBase64 && transparentBase64 && (
                  <button
                    type="button"
                    onClick={handleToggleBackgroundRemoval}
                    className="mt-2 text-xs font-semibold hover:underline flex items-center gap-1.5 cursor-pointer self-start"
                    style={{ color: 'var(--brand-primary, #7655C9)' }}
                  >
                    <RefreshCw size={12} />
                    <span>
                      {bgRemovedActive ? 'Use original background instead' : 'Re-apply transparent background'}
                    </span>
                  </button>
                )}
              </div>
            </div>

            {/* Right: Action Buttons */}
            <div className="flex items-center gap-2 shrink-0 self-start md:self-center">
              <button
                type="button"
                disabled={isProcessing}
                onClick={() => fileInputRef.current?.click()}
                style={{ backgroundColor: 'var(--brand-primary, #7655C9)' }}
                className="px-4 py-2.5 hover:opacity-90 text-white rounded-xl text-xs font-bold transition-all shadow-sm cursor-pointer flex items-center gap-2 disabled:opacity-60 whitespace-nowrap"
              >
                <Upload size={14} className={isProcessing ? 'animate-bounce' : ''} />
                <span>{isProcessing ? 'Processing Background...' : 'Upload Logo File'}</span>
              </button>

              {data.logoUrl && (
                <button
                  type="button"
                  onClick={handleClearLogo}
                  title="Remove logo"
                  className="p-2.5 bg-white hover:bg-rose-50 border border-[#EAE7F0] hover:border-rose-200 text-[#777386] hover:text-rose-600 rounded-xl text-xs font-bold transition-all shadow-2xs cursor-pointer flex items-center shrink-0"
                >
                  <Trash2 size={14} />
                </button>
              )}
            </div>
          </div>

          {/* Validation Error Banner */}
          {uploadError && (
            <div className="mt-2 p-2.5 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs flex items-center gap-2 animate-in fade-in duration-150">
              <AlertCircle size={14} className="shrink-0" />
              <span>{uploadError}</span>
            </div>
          )}
        </div>

        {/* Primary Institutional Theme Color */}
        <div className="pt-3 border-t border-[#F0EDF5]">
          <label className="block text-xs font-bold text-[#24212D] mb-1.5 uppercase tracking-wider">
            Primary Institutional Theme Color *
          </label>
          <div className="p-4 sm:p-5 rounded-2xl border border-[#EAE7F0] bg-[#FAF9FD] flex flex-col sm:flex-row items-center justify-between gap-4">
            <div className="flex items-center gap-3.5 min-w-0 w-full sm:w-auto">
              <div
                onClick={() => setIsColorPickerOpen(true)}
                title="Click to open Photoshop Color Picker"
                className="w-13 h-13 rounded-2xl shadow-md border-2 border-white cursor-pointer hover:scale-105 transition-transform shrink-0 flex items-center justify-center aspect-square"
                style={{ backgroundColor: data.primaryColor || '#7655C9' }}
              >
                <Palette size={18} className="text-white drop-shadow-md" />
              </div>
              <div className="min-w-0">
                <div className="flex items-center gap-2">
                  <span className="font-mono text-xs font-bold text-[#24212D] px-2.5 py-0.5 rounded-md bg-white border border-[#EAE7F0] uppercase">
                    {data.primaryColor || '#7655C9'}
                  </span>
                  <span
                    className="text-[10px] font-bold px-2 py-0.5 rounded-full"
                    style={{
                      backgroundColor: 'var(--brand-soft)',
                      color: 'var(--brand-primary)',
                    }}
                  >
                    Active System Theme
                  </span>
                </div>
                <p className="text-[11px] text-[#777386] mt-1">
                  Applies to buttons, active navigation indicators, and accents
                </p>
              </div>
            </div>

            <div className="flex items-center gap-2 shrink-0 w-full sm:w-auto justify-end">
              <button
                type="button"
                id="open-color-picker-btn"
                onClick={() => setIsColorPickerOpen(true)}
                style={{
                  color: 'var(--brand-primary, #7655C9)',
                }}
                className="px-4 py-2.5 bg-white hover:bg-[var(--brand-soft)] border border-[#EAE7F0] hover:border-[var(--brand-primary)] rounded-xl text-xs font-bold transition-all shadow-2xs cursor-pointer flex items-center gap-2"
              >
                <Palette size={14} />
                <span>Open Photoshop Color Picker</span>
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* Photoshop Color Picker Modal */}
      <PhotoshopColorPickerModal
        isOpen={isColorPickerOpen}
        initialColor={data.primaryColor || '#7655C9'}
        onSave={(hex) => onChange('primaryColor', hex)}
        onClose={() => setIsColorPickerOpen(false)}
      />
    </div>
  );
};

export default InstituteBrandCard;
