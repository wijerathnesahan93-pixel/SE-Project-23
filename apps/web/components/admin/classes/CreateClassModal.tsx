'use client';

import React, { useState, useEffect } from 'react';
import { X, Plus, School } from 'lucide-react';
import { CreateClassPayload, CambridgeStage } from './types';

interface CreateClassModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSubmit: (payload: CreateClassPayload) => void | boolean | Promise<void | boolean>;
}

const STAGE_YEARS: Record<string, string[]> = {
  PRIMARY: ['Year 1', 'Year 2', 'Year 3', 'Year 4', 'Year 5', 'Year 6'],
  LOWER_SECONDARY: ['Year 7', 'Year 8', 'Year 9'],
  UPPER_SECONDARY: ['Year 10 (IGCSE / O Level)', 'Year 11 (IGCSE / O Level Final)'],
  IGCSE: ['Year 10 (IGCSE Year 1)', 'Year 11 (IGCSE Final)'],
  O_LEVEL: ['Year 10 (O Level Year 1)', 'Year 11 (O Level Final)'],
  ADVANCED: ['Year 12 (AS Level)', 'Year 13 (A2 Level)'],
};

const STAGE_STREAMS: Record<string, string[]> = {
  PRIMARY: ['General Foundation (No Stream)'],
  LOWER_SECONDARY: ['General Bridging (No Stream)'],
  UPPER_SECONDARY: [
    'Cambridge ICE Curriculum',
    'Cambridge O Level Pathway',
    'Extended Academic Stream',
    'Core Foundation Stream',
  ],
  IGCSE: ['Cambridge ICE Curriculum', 'Extended Academic Stream', 'Core Foundation Stream'],
  O_LEVEL: ['Cambridge O Level Pathway', 'Extended Academic Stream', 'Core Foundation Stream'],
  ADVANCED: [
    'STEM & Physical Sciences',
    'Biological & Medical Sciences',
    'Business & Commerce',
    'Computing & Technology',
    'Humanities & Social Sciences',
  ],
};

const STAGE_LEVEL_NAMES: Record<string, string> = {
  PRIMARY: 'Cambridge Primary (Years 1–6)',
  LOWER_SECONDARY: 'Cambridge Lower Secondary (Years 7–9)',
  UPPER_SECONDARY: 'Cambridge Upper Secondary / IGCSE (Years 10–11)',
  IGCSE: 'Cambridge Upper Secondary / IGCSE (Years 10–11)',
  O_LEVEL: 'Cambridge O Level (Years 10–11)',
  ADVANCED: 'Cambridge Advanced / Sixth Form (Years 12–13)',
};

/** Extract the leading year number from a year-group string.
 *  "Year 10 (IGCSE Year 1)" → "10"
 *  "Year 7"               → "7"
 *  "Year 1"               → "1"
 */
function extractYearNumber(yearLabel: string): string {
  const match = yearLabel.match(/Year\s+(\d+)/i);
  return match ? match[1] : '1';
}

export const CreateClassModal: React.FC<CreateClassModalProps> = ({
  isOpen,
  onClose,
  onSubmit,
}) => {
  const [stage, setStage] = useState<CambridgeStage>('IGCSE');
  const [yearGroup, setYearGroup] = useState<string>('Year 10 (IGCSE Year 1)');
  const [stream, setStream] = useState<string>('Cambridge ICE Curriculum');
  const [levelName, setLevelName] = useState<string>(STAGE_LEVEL_NAMES.IGCSE);
  const [name, setName] = useState('');
  const [classCode, setClassCode] = useState('');
  const [error, setError] = useState('');

  // Reset year/stream and auto-suggest name + code when stage changes
  useEffect(() => {
    const years = STAGE_YEARS[stage] || [];
    const streams = STAGE_STREAMS[stage] || [];
    const firstYear = years[0] || 'Year 1';
    setYearGroup(firstYear);
    setStream(streams[0] || 'General');
    setLevelName(STAGE_LEVEL_NAMES[stage] || 'Cambridge Programme');

    const shortStage =
      stage === 'PRIMARY'
        ? 'Pri'
        : stage === 'LOWER_SECONDARY'
        ? 'LS'
        : stage === 'O_LEVEL'
        ? 'OL'
        : stage === 'IGCSE' || stage === 'UPPER_SECONDARY'
        ? 'IGCSE'
        : 'AL';

    const yearNum = extractYearNumber(firstYear);
    setName(`Year ${yearNum}-A (${shortStage})`);
    setClassCode(`LPF-${shortStage}-${yearNum}A`);
  }, [stage]);

  if (!isOpen) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim() || !classCode.trim()) {
      setError('Please provide both Class Cohort Name and Class Code.');
      return;
    }
    setError('');

    try {
      const normalizedBackendStage: CambridgeStage =
        stage === 'IGCSE' || stage === 'O_LEVEL' ? 'UPPER_SECONDARY' : stage;
      const result = await onSubmit({
        name: name.trim(),
        classCode: classCode.trim().toUpperCase(),
        stream,
        levelName: levelName.trim() || STAGE_LEVEL_NAMES[stage],
        cambridgeStage: normalizedBackendStage,
        yearGroup,
        selectedSubjectIds: [],
      });
      if (result === false) {
        setError('Failed to save class cohort to database. Please try again.');
        return;
      }
      onClose();
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Failed to create class cohort.');
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/40 backdrop-blur-xs animate-in fade-in duration-200 overflow-y-auto">
      <div className="bg-white rounded-2xl w-full max-w-xl shadow-2xl border border-[#EAE7F0] overflow-hidden my-8">
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-[#EAE7F0]">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-[var(--brand-soft,#F0EBFA)] text-[var(--brand-primary,#7655C9)] flex items-center justify-center font-bold">
              <School size={18} />
            </div>
            <div>
              <h3 className="text-base font-bold text-[#24212D]">
                Create Cambridge Class Cohort
              </h3>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-2 text-[#777386] hover:text-[#24212D] hover:bg-[#F7F6FA] rounded-xl transition-colors"
          >
            <X size={18} />
          </button>
        </div>

        {/* Form */}
        <form onSubmit={handleSubmit} className="p-6 space-y-4">
          {error && (
            <div className="p-3 bg-red-50 border border-red-200 rounded-xl text-xs text-red-600 font-medium">
              {error}
            </div>
          )}

          {/* Cambridge Stage Selector (4 Sequential Tiers) */}
          <div>
            <label className="block text-xs font-bold text-[#24212D] mb-1.5 uppercase tracking-wider">
              1. Cambridge Stage *
            </label>
            <div className="grid grid-cols-2 gap-2">
              {[
                { key: 'PRIMARY', title: 'Primary', desc: 'Years 1–6 (Ages 5–11)' },
                { key: 'LOWER_SECONDARY', title: 'Lower Secondary', desc: 'Years 7–9 (Ages 11–14)' },
                { key: 'IGCSE', title: 'Upper Secondary / IGCSE', desc: 'Years 10–11 (Ages 14–16)' },
                { key: 'O_LEVEL', title: 'Cambridge O Level', desc: 'Years 10–11 (Syllabus A*–E)' },
                { key: 'ADVANCED', title: 'Advanced / Sixth Form', desc: 'Years 12–13 (AS & A Level)' },
              ].map((stg) => {
                const isSelected = stage === stg.key;
                return (
                  <button
                    key={stg.key}
                    type="button"
                    onClick={() => setStage(stg.key as CambridgeStage)}
                    className={`flex flex-col items-start p-3 rounded-xl border text-left transition-all ${
                      isSelected
                        ? 'border-[var(--brand-primary,#7655C9)] bg-[var(--brand-soft,#F0EBFA)]/50 ring-1 ring-[#7655C9]'
                        : 'border-[#EAE7F0] bg-white hover:border-[#D1CADF] hover:bg-[#FAF9FD]'
                    }`}
                  >
                    <span className="text-xs font-bold text-[#24212D]">{stg.title}</span>
                    <span className="text-[10px] text-[#777386] mt-0.5">{stg.desc}</span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Year Group & Stream / Pathway */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-bold text-[#24212D] mb-1.5 uppercase tracking-wider">
                Year Group *
              </label>
              <select
                value={yearGroup}
                onChange={(e) => setYearGroup(e.target.value)}
                className="w-full px-3.5 py-2.5 text-xs font-semibold text-[#24212D] bg-[#F7F6FA] border border-[#EAE7F0] rounded-xl focus:bg-white focus:border-[var(--brand-primary,#7655C9)] outline-none transition-all"
              >
                {STAGE_YEARS[stage].map((y) => (
                  <option key={y} value={y}>
                    {y}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-bold text-[#24212D] mb-1.5 uppercase tracking-wider">
                Stream / Pathway *
              </label>
              <select
                value={stream}
                onChange={(e) => setStream(e.target.value)}
                className="w-full px-3.5 py-2.5 text-xs font-semibold text-[#24212D] bg-[#F7F6FA] border border-[#EAE7F0] rounded-xl focus:bg-white focus:border-[var(--brand-primary,#7655C9)] outline-none transition-all"
              >
                {(STAGE_STREAMS[stage] || []).map((s) => (
                  <option key={s} value={s}>
                    {s}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div>
            <label className="block text-xs font-bold text-[#24212D] mb-1.5 uppercase tracking-wider">
              Academic Level Label
            </label>
            <input
              type="text"
              value={levelName}
              onChange={(e) => setLevelName(e.target.value)}
              placeholder="e.g. Cambridge Upper Secondary / IGCSE (Years 10–11)"
              className="w-full px-3.5 py-2 text-xs text-[#24212D] bg-[#F7F6FA] border border-[#EAE7F0] rounded-xl focus:bg-white focus:border-[var(--brand-primary,#7655C9)] outline-none transition-all"
            />
          </div>

          {/* Class Cohort Name & Code */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-bold text-[#24212D] mb-1.5 uppercase tracking-wider">
                Class Cohort Name *
              </label>
              <input
                type="text"
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="e.g. Year 10-A (IGCSE)"
                className="w-full px-3.5 py-2 text-xs text-[#24212D] bg-[#F7F6FA] border border-[#EAE7F0] rounded-xl focus:bg-white focus:border-[var(--brand-primary,#7655C9)] outline-none transition-all"
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-[#24212D] mb-1.5 uppercase tracking-wider">
                Class Code *
              </label>
              <input
                type="text"
                required
                value={classCode}
                onChange={(e) => setClassCode(e.target.value)}
                placeholder="e.g. LPF-IGCSE-10A"
                className="w-full px-3.5 py-2 text-xs text-[#24212D] bg-[#F7F6FA] border border-[#EAE7F0] rounded-xl focus:bg-white focus:border-[var(--brand-primary,#7655C9)] outline-none transition-all font-mono"
              />
            </div>
          </div>

          {/* Info note */}
          <div className="flex items-start gap-2 p-3 bg-[#F7F6FA] border border-[#EAE7F0] rounded-xl">
            <span className="text-[var(--brand-primary,#7655C9)] mt-0.5">ℹ️</span>
            <p className="text-[11px] text-[#777386] leading-relaxed">
              <span className="font-semibold text-[#24212D]">Subjects & teachers</span> can be assigned
              from the class dashboard after creation using the{' '}
              <span className="font-semibold text-[#24212D]">"Class Subjects & Assigned Teachers"</span> section.
            </p>
          </div>

          {/* Action Footer */}
          <div className="flex items-center justify-end gap-3 pt-2 border-t border-[#EAE7F0]">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 text-xs font-semibold text-[#777386] hover:text-[#24212D] hover:bg-[#F7F6FA] rounded-xl transition-colors"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="flex items-center gap-1.5 px-5 py-2.5 bg-[var(--brand-primary,#7655C9)] text-white hover:bg-[var(--brand-strong,#6543B5)] rounded-xl text-xs font-bold transition-all shadow-xs"
            >
              <Plus size={16} />
              <span>Create Cambridge Class</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};

export default CreateClassModal;
