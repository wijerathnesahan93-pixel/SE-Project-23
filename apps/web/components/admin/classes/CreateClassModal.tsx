'use client';

import { fetchAPI } from '@/lib/api';

import React, { useState, useEffect, useMemo } from 'react';
import { X, Layers, Plus, BookOpen, Check, School } from 'lucide-react';
import { CreateClassPayload, CambridgeStage } from './types';

interface SubjectOption {
  id: string;
  name: string;
  code: string;
  keyStage?: string;
  examBoard?: string;
  pathway?: string;
}

interface CreateClassModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSubmit: (payload: CreateClassPayload) => void;
  availableSubjects?: SubjectOption[];
}

const STAGE_YEARS: Record<CambridgeStage, string[]> = {
  PRIMARY: ['Year 1', 'Year 2', 'Year 3', 'Year 4', 'Year 5', 'Year 6'],
  LOWER_SECONDARY: ['Year 7', 'Year 8', 'Year 9'],
  IGCSE: ['Year 10 (IGCSE Year 1)', 'Year 11 (IGCSE Final)'],
  ADVANCED: ['Year 12 (AS Level)', 'Year 13 (A2 Level)'],
};

const STAGE_STREAMS: Record<CambridgeStage, string[]> = {
  PRIMARY: ['General Foundation (No Stream)'],
  LOWER_SECONDARY: ['General Bridging (No Stream)'],
  IGCSE: ['Cambridge ICE Curriculum', 'Extended Academic Stream', 'Core Foundation Stream'],
  ADVANCED: [
    'STEM & Physical Sciences',
    'Biological & Medical Sciences',
    'Business & Commerce',
    'Computing & Technology',
    'Humanities & Social Sciences',
  ],
};

const STAGE_LEVEL_NAMES: Record<CambridgeStage, string> = {
  PRIMARY: 'Cambridge Primary (Years 1–6)',
  LOWER_SECONDARY: 'Cambridge Lower Secondary (Years 7–9)',
  IGCSE: 'Cambridge Upper Secondary / IGCSE (Years 10–11)',
  ADVANCED: 'Cambridge Advanced / Sixth Form (Years 12–13)',
};

export const CreateClassModal: React.FC<CreateClassModalProps> = ({
  isOpen,
  onClose,
  onSubmit,
  availableSubjects = [],
}) => {
  const [stage, setStage] = useState<CambridgeStage>('IGCSE');
  const [yearGroup, setYearGroup] = useState<string>('Year 10 (IGCSE Year 1)');
  const [stream, setStream] = useState<string>('Cambridge ICE Curriculum');
  const [name, setName] = useState('');
  const [classCode, setClassCode] = useState('');
  const [selectedSubjectIds, setSelectedSubjectIds] = useState<string[]>([]);
  const [error, setError] = useState('');
  const [createdSubjects, setCreatedSubjects] = useState<SubjectOption[]>([]);
  const [isAddingCustomSubject, setIsAddingCustomSubject] = useState(false);
  const [customSubjectName, setCustomSubjectName] = useState('');
  const [customSubjectCode, setCustomSubjectCode] = useState('');
  const [customSubjectLoading, setCustomSubjectLoading] = useState(false);
  const [customSubjectError, setCustomSubjectError] = useState('');

  // Update year and stream defaults when stage changes
  useEffect(() => {
    const years = STAGE_YEARS[stage] || [];
    const streams = STAGE_STREAMS[stage] || [];
    setYearGroup(years[0] || 'Year 1');
    setStream(streams[0] || 'General');

    // Auto-suggest class name and code
    const shortStage = stage === 'PRIMARY' ? 'Pri' : stage === 'LOWER_SECONDARY' ? 'LS' : stage === 'IGCSE' ? 'IGCSE' : 'AL';
    const cleanYear = (years[0] || 'Y1').replace(/[^0-9]/g, '');
    setName(`${years[0]?.split(' ')[0] || 'Year'} ${cleanYear || '1'}-A (${shortStage})`);
    setClassCode(`LPF-${shortStage}-${cleanYear || '1'}A`);
  }, [stage]);

  // Combine available subjects with any newly created custom subjects
  const allSubjs = useMemo(() => {
    return [...availableSubjects, ...createdSubjects];
  }, [availableSubjects, createdSubjects]);

  // Filter subjects matching current key stage
  const relevantSubjects = useMemo(() => {
    const targetKeyStage =
      stage === 'PRIMARY' ? 'KS1_KS2' : stage === 'LOWER_SECONDARY' ? 'KS3' : stage === 'IGCSE' ? 'KS4' : 'KS5';
    const filtered = allSubjs.filter((s) => s.keyStage === targetKeyStage);
    return filtered.length > 0 ? filtered : allSubjs;
  }, [stage, allSubjs]);

  const handleCreateCustomSubject = async () => {
    if (!customSubjectName.trim() || !customSubjectCode.trim()) {
      setCustomSubjectError('Subject name and code are required.');
      return;
    }
    setCustomSubjectLoading(true);
    setCustomSubjectError('');
    try {
      const targetKeyStage =
        stage === 'PRIMARY' ? 'KS1_KS2' : stage === 'LOWER_SECONDARY' ? 'KS3' : stage === 'IGCSE' ? 'KS4' : 'KS5';
      const res = await fetchAPI<any>('/admin/subjects', {
        method: 'POST',
        body: JSON.stringify({
          name: customSubjectName.trim(),
          code: customSubjectCode.trim().toUpperCase(),
          keyStage: targetKeyStage,
          examBoard: 'CUSTOM',
        }),
      });

      if (res.success && res.data) {
        const newSubj: SubjectOption = {
          id: res.data.id,
          name: res.data.name,
          code: res.data.code,
          keyStage: res.data.key_stage || targetKeyStage,
          examBoard: res.data.exam_board || 'CUSTOM',
        };
        setCreatedSubjects((prev) => [...prev, newSubj]);
        setSelectedSubjectIds((prev) => [...prev, newSubj.id]);
        setCustomSubjectName('');
        setCustomSubjectCode('');
        setIsAddingCustomSubject(false);
      } else {
        setCustomSubjectError(res.error?.message || 'Failed to create subject.');
      }
    } catch (err: any) {
      setCustomSubjectError(err.message || 'Error creating subject.');
    } finally {
      setCustomSubjectLoading(false);
    }
  };

  // Pre-select first 3-4 standard subjects for convenience
  useEffect(() => {
    if (relevantSubjects.length > 0) {
      setSelectedSubjectIds(relevantSubjects.slice(0, 4).map((s) => s.id));
    } else {
      setSelectedSubjectIds([]);
    }
  }, [relevantSubjects]);

  if (!isOpen) return null;

  const toggleSubject = (subjId: string) => {
    setSelectedSubjectIds((prev) =>
      prev.includes(subjId) ? prev.filter((id) => id !== subjId) : [...prev, subjId]
    );
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim() || !classCode.trim()) {
      setError('Please provide both Class Cohort Name and Class Code.');
      return;
    }
    setError('');

    onSubmit({
      name: name.trim(),
      classCode: classCode.trim().toUpperCase(),
      stream,
      levelName: STAGE_LEVEL_NAMES[stage],
      cambridgeStage: stage,
      yearGroup,
      selectedSubjectIds,
    });

    onClose();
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
              <p className="text-xs text-[#777386]">
                Configure class under Cambridge CAIE curriculum with initial subjects
              </p>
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
        <form onSubmit={handleSubmit} className="p-6 space-y-4 max-h-[80vh] overflow-y-auto">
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
                { key: 'ADVANCED', title: 'Advanced / Sixth Form', desc: 'Years 12–13 (Ages 16–19)' },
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
                {STAGE_STREAMS[stage].map((s) => (
                  <option key={s} value={s}>
                    {s}
                  </option>
                ))}
              </select>
            </div>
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

          {/* Subjects Inclusion for this Class */}
          <div>
            <div className="flex items-center justify-between mb-1.5">
              <label className="flex items-center gap-1.5 text-xs font-bold text-[#24212D] uppercase tracking-wider">
                <BookOpen size={13} className="text-[var(--brand-primary,#7655C9)]" />
                Initial Class Subjects ({selectedSubjectIds.length} Selected)
              </label>
              <button
                type="button"
                onClick={() => setIsAddingCustomSubject((prev) => !prev)}
                className="text-xs text-[var(--brand-primary,#7655C9)] font-bold hover:underline flex items-center gap-1 cursor-pointer"
              >
                <Plus size={13} />
                <span>{isAddingCustomSubject ? 'Close Form' : '+ Create New Subject'}</span>
              </button>
            </div>

            {/* Inline Custom Subject Creator */}
            {isAddingCustomSubject && (
              <div className="mb-2 p-3 bg-[var(--brand-soft,#F0EBFA)]/70 border border-[#D1CADF] rounded-xl flex flex-col gap-2">
                <div className="flex items-center justify-between">
                  <span className="text-[11px] font-extrabold text-[var(--brand-primary,#7655C9)] uppercase tracking-wider">
                    Define New Subject for this Curriculum Stage
                  </span>
                  <button
                    type="button"
                    onClick={() => setIsAddingCustomSubject(false)}
                    className="text-[#777386] hover:text-[#24212D] text-xs"
                  >
                    ✕
                  </button>
                </div>
                {customSubjectError && (
                  <p className="text-xs text-rose-600 font-semibold">{customSubjectError}</p>
                )}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  <input
                    type="text"
                    value={customSubjectName}
                    onChange={(e) => setCustomSubjectName(e.target.value)}
                    placeholder="Subject Name (e.g. Robotics & AI)"
                    className="px-3 py-1.5 bg-white border border-[#EAE7F0] rounded-lg text-xs outline-none focus:border-[var(--brand-primary,#7655C9)]"
                  />
                  <input
                    type="text"
                    value={customSubjectCode}
                    onChange={(e) => setCustomSubjectCode(e.target.value)}
                    placeholder="Subject Code (e.g. ROB-01)"
                    className="px-3 py-1.5 bg-white border border-[#EAE7F0] rounded-lg text-xs outline-none focus:border-[var(--brand-primary,#7655C9)] font-mono"
                  />
                </div>
                <div className="flex justify-end gap-2 pt-1">
                  <button
                    type="button"
                    onClick={() => setIsAddingCustomSubject(false)}
                    className="px-3 py-1 text-xs font-semibold text-[#777386] hover:bg-white rounded-lg transition-colors cursor-pointer"
                  >
                    Cancel
                  </button>
                  <button
                    type="button"
                    onClick={handleCreateCustomSubject}
                    disabled={customSubjectLoading}
                    className="px-4 py-1 bg-[var(--brand-primary,#7655C9)] text-white rounded-lg text-xs font-bold hover:bg-[var(--brand-strong,#6543B5)] transition-colors shadow-2xs cursor-pointer disabled:opacity-50"
                  >
                    {customSubjectLoading ? 'Saving...' : 'Save & Select Subject'}
                  </button>
                </div>
              </div>
            )}
            <div className="max-h-48 overflow-y-auto border border-[#EAE7F0] rounded-xl p-2 bg-[#F7F6FA] space-y-1.5">
              {relevantSubjects.length === 0 ? (
                <p className="text-xs text-[#777386] p-3 text-center">
                  Loading Cambridge subjects...
                </p>
              ) : (
                relevantSubjects.map((sbj) => {
                  const isChecked = selectedSubjectIds.includes(sbj.id);
                  return (
                    <label
                      key={sbj.id}
                      onClick={() => toggleSubject(sbj.id)}
                      className={`flex items-center justify-between p-2 rounded-lg cursor-pointer transition-colors ${
                        isChecked ? 'bg-white shadow-2xs border border-[var(--brand-primary,#7655C9)]/30' : 'hover:bg-white/60'
                      }`}
                    >
                      <div className="flex items-center gap-2">
                        <div
                          className={`w-4 h-4 rounded flex items-center justify-center border transition-colors ${
                            isChecked
                              ? 'bg-[var(--brand-primary,#7655C9)] border-[var(--brand-primary,#7655C9)] text-white'
                              : 'border-[#D1CADF] bg-white'
                          }`}
                        >
                          {isChecked && <Check size={12} strokeWidth={3} />}
                        </div>
                        <span className="text-xs font-bold text-[#24212D]">{sbj.name}</span>
                      </div>
                      <div className="flex items-center gap-1.5">
                        <span className="font-mono text-[10px] px-1.5 py-0.5 rounded bg-[var(--brand-soft,#F0EBFA)] text-[var(--brand-primary,#7655C9)] font-bold">
                          {sbj.code}
                        </span>
                        <span className="text-[10px] text-[#777386]">
                          {sbj.keyStage || 'CAIE'}
                        </span>
                      </div>
                    </label>
                  );
                })
              )}
            </div>
            <p className="text-[11px] text-[#777386] mt-1">
              You can also add more subjects or assign teachers anytime from the class detail panel.
            </p>
          </div>

          {/* Action Footer */}
          <div className="flex items-center justify-end gap-3 pt-4 border-t border-[#EAE7F0]">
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
