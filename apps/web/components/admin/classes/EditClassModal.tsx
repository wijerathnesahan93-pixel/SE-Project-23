'use client';

import React, { useState, useEffect } from 'react';
import { X, Pencil, Save } from 'lucide-react';
import { ClassCohort, CreateClassPayload } from './types';

interface EditClassModalProps {
  isOpen: boolean;
  cohort: ClassCohort | null;
  onClose: () => void;
  onSubmit: (id: string, payload: CreateClassPayload) => void;
}

export const EditClassModal: React.FC<EditClassModalProps> = ({
  isOpen,
  cohort,
  onClose,
  onSubmit,
}) => {
  const [name, setName] = useState('');
  const [classCode, setClassCode] = useState('');
  const [stream, setStream] = useState('Physical Science');
  const [levelName, setLevelName] = useState('Senior Secondary');
  const [cambridgeStage, setCambridgeStage] = useState<ClassCohort['cambridgeStage']>('AS_LEVEL');
  const [error, setError] = useState('');

  useEffect(() => {
    if (cohort) {
      setName(cohort.name);
      setClassCode(cohort.classCode);
      setStream(cohort.stream);
      setLevelName(cohort.levelName || 'Senior Secondary');
      setCambridgeStage(cohort.cambridgeStage || 'AS_LEVEL');
      setError('');
    }
  }, [cohort]);

  if (!isOpen || !cohort) return null;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim() || !classCode.trim()) {
      setError('Class name and code are required.');
      return;
    }
    setError('');
    onSubmit(cohort.id, {
      name: name.trim(),
      classCode: classCode.trim().toUpperCase(),
      stream,
      levelName,
      cambridgeStage,
      yearGroup: cohort.yearGroup,
    });
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/40 backdrop-blur-xs animate-in fade-in duration-200">
      <div className="bg-white rounded-2xl w-full max-w-lg shadow-xl border border-[#EAE7F0] overflow-hidden">
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-[#EAE7F0]">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-[var(--brand-soft,#F0EBFA)] text-[var(--brand-primary,#7655C9)] flex items-center justify-center">
              <Pencil size={17} />
            </div>
            <div>
              <h3 className="text-base font-bold text-[#24212D]">Edit Class Cohort</h3>
            </div>
          </div>
          <button onClick={onClose} className="p-2 text-[#777386] hover:text-[#24212D] hover:bg-[#F7F6FA] rounded-xl transition-colors">
            <X size={18} />
          </button>
        </div>

        {/* Form */}
        <form onSubmit={handleSubmit} className="p-6 space-y-4">
          {error && (
            <div className="p-3 bg-red-50 border border-red-200 rounded-xl text-xs text-red-600 font-medium">{error}</div>
          )}

          <div>
            <label className="block text-xs font-bold text-[#24212D] mb-1.5 uppercase tracking-wider">Class Cohort Name *</label>
            <input
              type="text"
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="w-full px-3.5 py-2.5 text-xs text-[#24212D] bg-[#F7F6FA] border border-[#EAE7F0] rounded-xl focus:bg-white focus:border-[var(--brand-primary,#7655C9)] focus:ring-2 focus:ring-[var(--brand-ring,rgba(118,85,201,0.2))] outline-none transition-all"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-bold text-[#24212D] mb-1.5 uppercase tracking-wider">Class Code *</label>
              <input
                type="text"
                required
                value={classCode}
                onChange={(e) => setClassCode(e.target.value)}
                className="w-full px-3.5 py-2.5 text-xs text-[#24212D] bg-[#F7F6FA] border border-[#EAE7F0] rounded-xl focus:bg-white focus:border-[var(--brand-primary,#7655C9)] focus:ring-2 focus:ring-[var(--brand-ring,rgba(118,85,201,0.2))] outline-none transition-all font-mono"
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-[#24212D] mb-1.5 uppercase tracking-wider">Stream *</label>
              <select
                value={stream}
                onChange={(e) => setStream(e.target.value)}
                className="w-full px-3.5 py-2.5 text-xs text-[#24212D] bg-[#F7F6FA] border border-[#EAE7F0] rounded-xl focus:bg-white focus:border-[var(--brand-primary,#7655C9)] focus:ring-2 focus:ring-[var(--brand-ring,rgba(118,85,201,0.2))] outline-none transition-all"
              >
                <option value="Physical Science">Physical Science</option>
                <option value="Biological Science">Biological Science</option>
                <option value="Commerce">Commerce</option>
                <option value="Technology">Technology</option>
                <option value="Arts">Arts</option>
                <option value="General Revision">General Revision</option>
              </select>
            </div>
          </div>

          <div>
            <label className="block text-xs font-bold text-[#24212D] mb-1.5 uppercase tracking-wider">Academic Level</label>
            <input
              type="text"
              value={levelName}
              onChange={(e) => setLevelName(e.target.value)}
              placeholder="e.g. Senior Secondary / GCE A/L"
              className="w-full px-3.5 py-2.5 text-xs text-[#24212D] bg-[#F7F6FA] border border-[#EAE7F0] rounded-xl focus:bg-white focus:border-[var(--brand-primary,#7655C9)] focus:ring-2 focus:ring-[var(--brand-ring,rgba(118,85,201,0.2))] outline-none transition-all"
            />
          </div>

          <div>
            <label className="block text-xs font-bold text-[#24212D] mb-1.5 uppercase tracking-wider">Cambridge Stage / Pathway</label>
            <select
              value={cambridgeStage}
              onChange={(e) => setCambridgeStage(e.target.value as ClassCohort['cambridgeStage'])}
              className="w-full px-3.5 py-2.5 text-xs text-[#24212D] bg-[#F7F6FA] border border-[#EAE7F0] rounded-xl focus:bg-white focus:border-[var(--brand-primary,#7655C9)] focus:ring-2 focus:ring-[var(--brand-ring,rgba(118,85,201,0.2))] outline-none transition-all"
            >
              <option value="PRIMARY">Cambridge Primary (Key Stage 2)</option>
              <option value="LOWER_SECONDARY">Cambridge Lower Secondary (Key Stage 3)</option>
              <option value="UPPER_SECONDARY">Cambridge Upper Secondary / IGCSE (Key Stage 4)</option>
              <option value="IGCSE">Cambridge IGCSE (Key Stage 4)</option>
              <option value="O_LEVEL">Cambridge O Level (Key Stage 4)</option>
              <option value="AS_LEVEL">Cambridge AS Level (Key Stage 5)</option>
              <option value="A_LEVEL">Cambridge A Level (Key Stage 5)</option>
            </select>
          </div>

          <div className="flex items-center justify-end gap-3 pt-4 border-t border-[#EAE7F0]">
            <button type="button" onClick={onClose} className="px-4 py-2 text-xs font-semibold text-[#777386] hover:text-[#24212D] hover:bg-[#F7F6FA] rounded-xl transition-colors">
              Cancel
            </button>
            <button type="submit" className="flex items-center gap-1.5 px-5 py-2.5 bg-[var(--brand-primary,#7655C9)] text-white hover:bg-[var(--brand-strong,#6543B5)] rounded-xl text-xs font-bold transition-all shadow-xs">
              <Save size={15} />
              <span>Save Changes</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
