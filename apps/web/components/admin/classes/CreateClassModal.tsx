'use client';

import React, { useState } from 'react';
import { X, Layers, Plus } from 'lucide-react';
import { CreateClassPayload } from './types';

interface CreateClassModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSubmit: (payload: CreateClassPayload) => void;
}

export const CreateClassModal: React.FC<CreateClassModalProps> = ({
  isOpen,
  onClose,
  onSubmit,
}) => {
  const [name, setName] = useState('');
  const [classCode, setClassCode] = useState('');
  const [stream, setStream] = useState('Physical Science');
  const [levelName, setLevelName] = useState('Senior Secondary');
  const [error, setError] = useState('');

  if (!isOpen) return null;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim() || !classCode.trim()) {
      setError('Please provide both Class Name and Class Code.');
      return;
    }
    setError('');
    onSubmit({
      name: name.trim(),
      classCode: classCode.trim().toUpperCase(),
      stream,
      levelName,
    });
    // Reset
    setName('');
    setClassCode('');
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/40 backdrop-blur-xs animate-in fade-in duration-200">
      <div className="bg-white rounded-2xl w-full max-w-lg shadow-xl border border-[#EAE7F0] overflow-hidden">
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-[#EAE7F0]">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-[#F0EBFA] text-[#7655C9] flex items-center justify-center font-bold">
              <Layers size={18} />
            </div>
            <div>
              <h3 className="text-base font-bold text-[#24212D]">
                Create New LMS Class
              </h3>
              <p className="text-xs text-[#777386]">
                Configure an academic class cohort and assign stream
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
        <form onSubmit={handleSubmit} className="p-6 space-y-4">
          {error && (
            <div className="p-3 bg-red-50 border border-red-200 rounded-xl text-xs text-red-600 font-medium">
              {error}
            </div>
          )}

          <div>
            <label className="block text-xs font-bold text-[#24212D] mb-1.5 uppercase tracking-wider">
              Class Cohort Name *
            </label>
            <input
              type="text"
              required
              placeholder="e.g. 2026 Combined Maths Batch"
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="w-full px-3.5 py-2.5 text-xs text-[#24212D] bg-[#F7F6FA] border border-[#EAE7F0] rounded-xl focus:bg-white focus:border-[#7655C9] focus:ring-2 focus:ring-[#7655C9]/10 outline-none transition-all"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-bold text-[#24212D] mb-1.5 uppercase tracking-wider">
                Class Code *
              </label>
              <input
                type="text"
                required
                placeholder="e.g. LPF-CLS-07"
                value={classCode}
                onChange={(e) => setClassCode(e.target.value)}
                className="w-full px-3.5 py-2.5 text-xs text-[#24212D] bg-[#F7F6FA] border border-[#EAE7F0] rounded-xl focus:bg-white focus:border-[#7655C9] focus:ring-2 focus:ring-[#7655C9]/10 outline-none transition-all font-mono"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-[#24212D] mb-1.5 uppercase tracking-wider">
                Academic Stream *
              </label>
              <select
                value={stream}
                onChange={(e) => setStream(e.target.value)}
                className="w-full px-3.5 py-2.5 text-xs text-[#24212D] bg-[#F7F6FA] border border-[#EAE7F0] rounded-xl focus:bg-white focus:border-[#7655C9] focus:ring-2 focus:ring-[#7655C9]/10 outline-none transition-all"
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
            <label className="block text-xs font-bold text-[#24212D] mb-1.5 uppercase tracking-wider">
              Academic Level
            </label>
            <input
              type="text"
              value={levelName}
              onChange={(e) => setLevelName(e.target.value)}
              placeholder="e.g. Senior Secondary / GCE A/L"
              className="w-full px-3.5 py-2.5 text-xs text-[#24212D] bg-[#F7F6FA] border border-[#EAE7F0] rounded-xl focus:bg-white focus:border-[#7655C9] focus:ring-2 focus:ring-[#7655C9]/10 outline-none transition-all"
            />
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
              className="flex items-center gap-1.5 px-5 py-2.5 bg-[#7655C9] text-white hover:bg-[#6543B5] rounded-xl text-xs font-bold transition-all shadow-xs"
            >
              <Plus size={16} />
              <span>Create Class Cohort</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
