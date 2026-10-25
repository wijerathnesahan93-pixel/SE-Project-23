'use client';

import React, { useState, useEffect, useRef, useCallback } from 'react';
import { X, Check, Palette } from 'lucide-react';
import {
  HSV,
  RGB,
  hsvToRgb,
  rgbToHsv,
  rgbToHex,
  hexToRgb,
  hexToHsv,
  hsvToHex,
} from '@/lib/colorUtils';

interface PhotoshopColorPickerModalProps {
  isOpen: boolean;
  initialColor: string;
  onSave: (color: string) => void;
  onClose: () => void;
}

const PRESET_SWATCHES = [
  { name: 'LPF Royal Purple', hex: '#7655C9' },
  { name: 'Cambridge Emerald', hex: '#059669' },
  { name: 'Oxford Navy', hex: '#1E3A8A' },
  { name: 'Royal Crimson', hex: '#991B1B' },
  { name: 'Electric Indigo', hex: '#4F46E5' },
  { name: 'Deep Teal', hex: '#0D9488' },
  { name: 'Amber Gold', hex: '#D97706' },
  { name: 'Modern Slate', hex: '#334155' },
  { name: 'Sky Blue', hex: '#0284C7' },
  { name: 'Rose Ruby', hex: '#E11D48' },
];

export const PhotoshopColorPickerModal: React.FC<PhotoshopColorPickerModalProps> = ({
  isOpen,
  initialColor = '#7655C9',
  onSave,
  onClose,
}) => {
  const [currentColor, setCurrentColor] = useState<string>(initialColor);
  const [hsv, setHsv] = useState<HSV>(() => hexToHsv(initialColor));
  const [rgb, setRgb] = useState<RGB>(() => hexToRgb(initialColor));
  const [hexInput, setHexInput] = useState<string>(initialColor.replace('#', ''));
  const [showSwatches, setShowSwatches] = useState(false);

  const satBoxRef = useRef<HTMLDivElement>(null);
  const hueSliderRef = useRef<HTMLDivElement>(null);
  const isDraggingSat = useRef(false);
  const isDraggingHue = useRef(false);

  // Sync state when modal opens
  useEffect(() => {
    if (isOpen) {
      const clean = initialColor.startsWith('#') ? initialColor : `#${initialColor}`;
      setCurrentColor(clean);
      const newHsv = hexToHsv(clean);
      setHsv(newHsv);
      setRgb(hexToRgb(clean));
      setHexInput(clean.replace('#', ''));
    }
  }, [isOpen, initialColor]);

  // Derived current color preview
  const newHex = rgbToHex(rgb.r, rgb.g, rgb.b);

  // Update from HSV
  const updateFromHsv = useCallback((newHsv: HSV) => {
    setHsv(newHsv);
    const newRgb = hsvToRgb(newHsv.h, newHsv.s, newHsv.v);
    setRgb(newRgb);
    const hex = rgbToHex(newRgb.r, newRgb.g, newRgb.b);
    setHexInput(hex.replace('#', ''));
  }, []);

  // Update from RGB
  const updateFromRgb = useCallback((newRgb: RGB) => {
    setRgb(newRgb);
    const newHsv = rgbToHsv(newRgb.r, newRgb.g, newRgb.b);
    setHsv(newHsv);
    const hex = rgbToHex(newRgb.r, newRgb.g, newRgb.b);
    setHexInput(hex.replace('#', ''));
  }, []);

  // Dragging Saturation & Brightness (2D Box)
  const handleSatMouseDown = (e: React.MouseEvent<HTMLDivElement>) => {
    isDraggingSat.current = true;
    handleSatMove(e.clientX, e.clientY);
  };

  const handleSatMove = useCallback(
    (clientX: number, clientY: number) => {
      if (!satBoxRef.current) return;
      const rect = satBoxRef.current.getBoundingClientRect();
      const x = Math.max(0, Math.min(rect.width, clientX - rect.left));
      const y = Math.max(0, Math.min(rect.height, clientY - rect.top));

      const s = Math.round((x / rect.width) * 100);
      const v = Math.round((1 - y / rect.height) * 100);

      updateFromHsv({ ...hsv, s, v });
    },
    [hsv, updateFromHsv]
  );

  // Dragging Hue (Vertical Slider)
  const handleHueMouseDown = (e: React.MouseEvent<HTMLDivElement>) => {
    isDraggingHue.current = true;
    handleHueMove(e.clientY);
  };

  const handleHueMove = useCallback(
    (clientY: number) => {
      if (!hueSliderRef.current) return;
      const rect = hueSliderRef.current.getBoundingClientRect();
      const y = Math.max(0, Math.min(rect.height, clientY - rect.top));

      const h = Math.round((y / rect.height) * 360);
      updateFromHsv({ ...hsv, h: h >= 360 ? 0 : h });
    },
    [hsv, updateFromHsv]
  );

  // Global mousemove and mouseup listeners
  useEffect(() => {
    const onMouseMove = (e: MouseEvent) => {
      if (isDraggingSat.current) {
        handleSatMove(e.clientX, e.clientY);
      } else if (isDraggingHue.current) {
        handleHueMove(e.clientY);
      }
    };

    const onMouseUp = () => {
      isDraggingSat.current = false;
      isDraggingHue.current = false;
    };

    window.addEventListener('mousemove', onMouseMove);
    window.addEventListener('mouseup', onMouseUp);

    return () => {
      window.removeEventListener('mousemove', onMouseMove);
      window.removeEventListener('mouseup', onMouseUp);
    };
  }, [handleSatMove, handleHueMove]);

  // Hex input change
  const handleHexInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const val = e.target.value.replace('#', '').slice(0, 6);
    setHexInput(val);
    if (val.length === 6 && /^[0-9A-Fa-f]{6}$/.test(val)) {
      const parsedRgb = hexToRgb(val);
      setRgb(parsedRgb);
      setHsv(rgbToHsv(parsedRgb.r, parsedRgb.g, parsedRgb.b));
    }
  };

  const handleApply = () => {
    onSave(newHex);
    onClose();
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs animate-in fade-in duration-150">
      <div className="relative bg-[#2B2B2B] text-[#CCCCCC] rounded-lg shadow-2xl border border-[#404040] w-full max-w-[560px] font-sans text-xs select-none overflow-hidden">
        {/* Title Bar (Classic Adobe Style) */}
        <div className="flex items-center justify-between px-3.5 py-2.5 bg-[#1F1F1F] border-b border-[#3D3D3D]">
          <div className="flex items-center gap-2">
            <Palette size={14} className="text-[#A0A0A0]" />
            <span className="font-semibold text-[13px] text-[#EDEDED] tracking-tight">
              Color Picker (Solid Color)
            </span>
          </div>
          <button
            onClick={onClose}
            className="p-1 rounded text-[#999999] hover:text-white hover:bg-[#383838] transition-colors cursor-pointer"
            aria-label="Close"
          >
            <X size={15} />
          </button>
        </div>

        {/* Modal Main Body */}
        <div className="p-4 sm:p-5 flex flex-col sm:flex-row gap-5 items-start">
          {/* Left Column: 2D Saturation/Brightness Box + Vertical Hue Slider */}
          <div className="flex gap-3.5 shrink-0 mx-auto sm:mx-0">
            {/* 2D Saturation-Brightness Canvas Field */}
            <div
              ref={satBoxRef}
              onMouseDown={handleSatMouseDown}
              className="relative w-[230px] h-[230px] rounded cursor-crosshair overflow-hidden border border-[#555555] shadow-inner"
              style={{
                backgroundColor: `hsl(${hsv.h}, 100%, 50%)`,
              }}
            >
              {/* White horizontal gradient overlay */}
              <div
                className="absolute inset-0"
                style={{
                  background: 'linear-gradient(to right, #FFFFFF, transparent)',
                }}
              />
              {/* Black vertical gradient overlay */}
              <div
                className="absolute inset-0"
                style={{
                  background: 'linear-gradient(to bottom, transparent, #000000)',
                }}
              />
              {/* Draggable Circle Crosshair Selector */}
              <div
                className="absolute w-3.5 h-3.5 rounded-full border-2 border-white pointer-events-none -translate-x-1/2 -translate-y-1/2 shadow-xs"
                style={{
                  left: `${hsv.s}%`,
                  top: `${100 - hsv.v}%`,
                  boxShadow: '0 0 0 1px rgba(0,0,0,0.8), 0 1px 3px rgba(0,0,0,0.5)',
                }}
              />
            </div>

            {/* Vertical Hue Rainbow Slider Strip */}
            <div
              ref={hueSliderRef}
              onMouseDown={handleHueMouseDown}
              className="relative w-8 h-[230px] rounded border border-[#555555] cursor-pointer"
              style={{
                background:
                  'linear-gradient(to bottom, #FF0000 0%, #FFFF00 17%, #00FF00 33%, #00FFFF 50%, #0000FF 67%, #FF00FF 83%, #FF0000 100%)',
              }}
            >
              {/* Left and Right Slider Thumbs */}
              <div
                className="absolute -left-1.5 -right-1.5 h-2 -translate-y-1/2 pointer-events-none flex justify-between items-center"
                style={{ top: `${(hsv.h / 360) * 100}%` }}
              >
                {/* Left Arrow */}
                <div
                  className="w-0 h-0 border-y-[4px] border-y-transparent border-l-[6px] border-l-white"
                  style={{ filter: 'drop-shadow(1px 1px 1px rgba(0,0,0,0.8))' }}
                />
                {/* Right Arrow */}
                <div
                  className="w-0 h-0 border-y-[4px] border-y-transparent border-r-[6px] border-r-white"
                  style={{ filter: 'drop-shadow(-1px 1px 1px rgba(0,0,0,0.8))' }}
                />
              </div>
            </div>
          </div>

          {/* Right Column: Comparison Swatches, Buttons & Value Fields */}
          <div className="flex-1 flex flex-col justify-between w-full min-w-[200px] gap-4">
            {/* Top Row: New vs Current Swatches & Action Buttons */}
            <div className="flex items-start justify-between gap-3">
              {/* Split Swatch (new / current) */}
              <div className="flex flex-col items-center">
                <span className="text-[10px] text-[#9E9E9E] mb-1 font-mono">new</span>
                <div className="w-16 h-16 rounded border border-[#505050] overflow-hidden flex flex-col shadow-inner">
                  {/* New Color */}
                  <div
                    className="flex-1 w-full"
                    style={{ backgroundColor: newHex }}
                    title={`New: ${newHex}`}
                  />
                  {/* Current Color */}
                  <div
                    className="flex-1 w-full"
                    style={{ backgroundColor: currentColor }}
                    title={`Current: ${currentColor}`}
                  />
                </div>
                <span className="text-[10px] text-[#9E9E9E] mt-1 font-mono">current</span>
              </div>

              {/* Action Buttons */}
              <div className="flex flex-col gap-2 flex-1 max-w-[120px]">
                <button
                  type="button"
                  onClick={handleApply}
                  className="w-full py-1.5 px-3 rounded-sm bg-[#3B82F6] hover:bg-[#2563EB] text-white font-semibold text-xs transition-colors shadow-xs cursor-pointer flex items-center justify-center gap-1.5"
                >
                  <Check size={13} />
                  <span>OK</span>
                </button>
                <button
                  type="button"
                  onClick={onClose}
                  className="w-full py-1.5 px-3 rounded-sm bg-[#4A4A4A] hover:bg-[#5A5A5A] text-[#E0E0E0] font-semibold text-xs transition-colors cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={() => setShowSwatches(!showSwatches)}
                  className="w-full py-1 px-2 rounded-sm bg-[#383838] hover:bg-[#484848] text-[#B0B0B0] text-[11px] transition-colors border border-[#484848] cursor-pointer"
                >
                  {showSwatches ? 'Hide Library' : 'Color Libraries'}
                </button>
              </div>
            </div>

            {/* Quick Swatches Palette (Color Libraries) */}
            {showSwatches && (
              <div className="p-2.5 bg-[#202020] rounded border border-[#3E3E3E] flex flex-wrap gap-1.5 animate-in fade-in duration-100">
                {PRESET_SWATCHES.map((swatch) => (
                  <button
                    key={swatch.name}
                    type="button"
                    title={`${swatch.name} (${swatch.hex})`}
                    onClick={() => {
                      const newRgb = hexToRgb(swatch.hex);
                      updateFromRgb(newRgb);
                    }}
                    className="w-5 h-5 rounded-xs border border-white/20 hover:scale-115 transition-transform cursor-pointer"
                    style={{ backgroundColor: swatch.hex }}
                  />
                ))}
              </div>
            )}

            {/* Numerical Values (HSB, RGB & Hex) */}
            <div className="grid grid-cols-2 gap-x-4 gap-y-1.5 pt-2 border-t border-[#3E3E3E]">
              {/* HSB Section */}
              <div className="space-y-1">
                <div className="flex items-center justify-between gap-1 text-[11px]">
                  <span className="font-mono text-[#A0A0A0]">H:</span>
                  <div className="flex items-center gap-0.5">
                    <input
                      type="number"
                      min={0}
                      max={360}
                      value={hsv.h}
                      onChange={(e) =>
                        updateFromHsv({ ...hsv, h: Number(e.target.value) || 0 })
                      }
                      className="w-13 px-1.5 py-0.5 bg-[#1C1C1C] border border-[#484848] rounded-xs text-right font-mono text-white text-[11px] outline-none focus:border-[#3B82F6]"
                    />
                    <span className="text-[#888]">&deg;</span>
                  </div>
                </div>

                <div className="flex items-center justify-between gap-1 text-[11px]">
                  <span className="font-mono text-[#A0A0A0]">S:</span>
                  <div className="flex items-center gap-0.5">
                    <input
                      type="number"
                      min={0}
                      max={100}
                      value={hsv.s}
                      onChange={(e) =>
                        updateFromHsv({ ...hsv, s: Number(e.target.value) || 0 })
                      }
                      className="w-13 px-1.5 py-0.5 bg-[#1C1C1C] border border-[#484848] rounded-xs text-right font-mono text-white text-[11px] outline-none focus:border-[#3B82F6]"
                    />
                    <span className="text-[#888]">%</span>
                  </div>
                </div>

                <div className="flex items-center justify-between gap-1 text-[11px]">
                  <span className="font-mono text-[#A0A0A0]">B:</span>
                  <div className="flex items-center gap-0.5">
                    <input
                      type="number"
                      min={0}
                      max={100}
                      value={hsv.v}
                      onChange={(e) =>
                        updateFromHsv({ ...hsv, v: Number(e.target.value) || 0 })
                      }
                      className="w-13 px-1.5 py-0.5 bg-[#1C1C1C] border border-[#484848] rounded-xs text-right font-mono text-white text-[11px] outline-none focus:border-[#3B82F6]"
                    />
                    <span className="text-[#888]">%</span>
                  </div>
                </div>
              </div>

              {/* RGB Section */}
              <div className="space-y-1">
                <div className="flex items-center justify-between gap-1 text-[11px]">
                  <span className="font-mono text-[#A0A0A0]">R:</span>
                  <input
                    type="number"
                    min={0}
                    max={255}
                    value={rgb.r}
                    onChange={(e) =>
                      updateFromRgb({ ...rgb, r: Number(e.target.value) || 0 })
                    }
                    className="w-13 px-1.5 py-0.5 bg-[#1C1C1C] border border-[#484848] rounded-xs text-right font-mono text-white text-[11px] outline-none focus:border-[#3B82F6]"
                  />
                </div>

                <div className="flex items-center justify-between gap-1 text-[11px]">
                  <span className="font-mono text-[#A0A0A0]">G:</span>
                  <input
                    type="number"
                    min={0}
                    max={255}
                    value={rgb.g}
                    onChange={(e) =>
                      updateFromRgb({ ...rgb, g: Number(e.target.value) || 0 })
                    }
                    className="w-13 px-1.5 py-0.5 bg-[#1C1C1C] border border-[#484848] rounded-xs text-right font-mono text-white text-[11px] outline-none focus:border-[#3B82F6]"
                  />
                </div>

                <div className="flex items-center justify-between gap-1 text-[11px]">
                  <span className="font-mono text-[#A0A0A0]">B:</span>
                  <input
                    type="number"
                    min={0}
                    max={255}
                    value={rgb.b}
                    onChange={(e) =>
                      updateFromRgb({ ...rgb, b: Number(e.target.value) || 0 })
                    }
                    className="w-13 px-1.5 py-0.5 bg-[#1C1C1C] border border-[#484848] rounded-xs text-right font-mono text-white text-[11px] outline-none focus:border-[#3B82F6]"
                  />
                </div>
              </div>
            </div>

            {/* Hex Code Input (Classic # prompt) */}
            <div className="flex items-center justify-between pt-1 border-t border-[#3E3E3E]">
              <span className="font-mono font-bold text-xs text-[#E0E0E0]">#</span>
              <div className="relative">
                <input
                  type="text"
                  maxLength={6}
                  value={hexInput}
                  onChange={handleHexInputChange}
                  placeholder="7655C9"
                  className="w-28 px-2 py-1 bg-[#1C1C1C] border border-[#555555] rounded-xs text-center font-mono font-bold text-white text-xs outline-none focus:border-[#3B82F6] uppercase tracking-wider"
                />
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export default PhotoshopColorPickerModal;
