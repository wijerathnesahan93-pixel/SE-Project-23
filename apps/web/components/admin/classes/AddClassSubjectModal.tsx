'use client';

import React, { useState } from 'react';
import { X, BookOpen, Plus, UserCheck } from 'lucide-react';
import { ClassSubjectItem } from './types';
import { fetchAPI } from '@/lib/api';

interface TeacherOption {
  id: string;
  name: string;
  email: string;
}

interface AddClassSubjectModalProps {
  isOpen: boolean;
  classCohortName: string;
  allSubjects: { id: string; name: string; code: string; keyStage?: string; examBoard?: string }[];
  alreadyAssignedIds: string[];
  teachers: TeacherOption[];
  onClose: () => void;
  onSubmit: (payload: { subjectId: string; teacherId?: string }) => void;
}

export const AddClassSubjectModal: React.FC<AddClassSubjectModalProps> = ({
  isOpen,
  classCohortName,
  allSubjects = [],
  alreadyAssignedIds = [],
  teachers = [],
  onClose,
  onSubmit,
}) => {
  const [selectedSubjectId, setSelectedSubjectId] = useState('');
  const [selectedTeacherId, setSelectedTeacherId] = useState('');
  const [error, setError] = useState('');
  const [extraSubjects, setExtraSubjects] = useState<{ id: string; name: string; code: string; keyStage?: string; examBoard?: string }[]>([]);
  const [isAddingCustom, setIsAddingCustom] = useState(false);
  const [customName, setCustomName] = useState('');
  const [customCode, setCustomCode] = useState('');
  const [customLoading, setCustomLoading] = useState(false);
  const [customError, setCustomError] = useState('');

  if (!isOpen) return null;

  const combinedSubjects = [...allSubjects, ...extraSubjects];
  const availableToAdd = combinedSubjects.filter((s) => !alreadyAssignedIds.includes(s.id));

  const handleCreateCustom = async () => {
    if (!customName.trim() || !customCode.trim()) {
      setCustomError('Subject name and code are required.');
      return;
    }
    setCustomLoading(true);
    setCustomError('');
    try {
      const res = await fetchAPI<any>('/admin/subjects', {
        method: 'POST',
        body: JSON.stringify({
          name: customName.trim(),
          code: customCode.trim().toUpperCase(),
          keyStage: 'KS1_KS2',
          examBoard: 'CUSTOM',
        }),
      });

      if (res.success && res.data) {
        const newSbj = {
          id: res.data.id,
          name: res.data.name,
          code: res.data.code,
          keyStage: res.data.key_stage,
          examBoard: res.data.exam_board,
        };
        setExtraSubjects((prev) => [...prev, newSbj]);
        setSelectedSubjectId(newSbj.id);
        setCustomName('');
        setCustomCode('');
        setIsAddingCustom(false);
      } else {
        setCustomError(res.error?.message || 'Failed to create subject.');
      }
    } catch (err: any) {
      setCustomError(err.message || 'Error creating subject.');
    } finally {
      setCustomLoading(false);
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedSubjectId) {
      setError('Please select a Cambridge subject to add.');
      return;
    }
    setError('');

    onSubmit({
      subjectId: selectedSubjectId,
      teacherId: selectedTeacherId || undefined,
    });

    setSelectedSubjectId('');
    setSelectedTeacherId('');
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/40 backdrop-blur-xs animate-in fade-in duration-200">
      <div className="bg-white rounded-2xl w-full max-w-md shadow-2xl border border-[#EAE7F0] overflow-hidden">
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-[#EAE7F0]">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-[var(--brand-soft,#F0EBFA)] text-[var(--brand-primary,#7655C9)] flex items-center justify-center">
              <BookOpen size={18} />
            </div>
            <div>
              <h3 className="text-base font-bold text-[#24212D]">
                Add Subject to Class
              </h3>
              <p className="text-xs text-[#777386]">
                Target: <strong className="text-[#24212D]">{classCohortName}</strong>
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

          {/* Subject Dropdown */}
          <div>
            <div className="flex items-center justify-between mb-1.5">
              <label className="block text-xs font-bold text-[#24212D] uppercase tracking-wider">
                Select Cambridge Subject *
              </label>
              <button
                type="button"
                onClick={() => setIsAddingCustom((prev) => !prev)}
                className="text-xs text-[var(--brand-primary,#7655C9)] font-bold hover:underline flex items-center gap-1 cursor-pointer"
              >
                <Plus size={13} />
                <span>{isAddingCustom ? 'Close Form' : '+ Create New Subject'}</span>
              </button>
            </div>

            {/* Inline Custom Creator */}
            {isAddingCustom && (
              <div className="mb-3 p-3 bg-[var(--brand-soft,#F0EBFA)]/70 border border-[#D1CADF] rounded-xl flex flex-col gap-2">
                <span className="text-[11px] font-extrabold text-[var(--brand-primary,#7655C9)] uppercase tracking-wider">
                  Create & Add New Subject
                </span>
                {customError && <p className="text-xs text-rose-600 font-semibold">{customError}</p>}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  <input
                    type="text"
                    value={customName}
                    onChange={(e) => setCustomName(e.target.value)}
                    placeholder="Subject Name (e.g. Robotics)"
                    className="px-3 py-1.5 bg-white border border-[#EAE7F0] rounded-lg text-xs outline-none focus:border-[var(--brand-primary,#7655C9)]"
                  />
                  <input
                    type="text"
                    value={customCode}
                    onChange={(e) => setCustomCode(e.target.value)}
                    placeholder="Subject Code (e.g. ROB-01)"
                    className="px-3 py-1.5 bg-white border border-[#EAE7F0] rounded-lg text-xs outline-none focus:border-[var(--brand-primary,#7655C9)] font-mono"
                  />
                </div>
                <div className="flex justify-end gap-2 pt-1">
                  <button
                    type="button"
                    onClick={() => setIsAddingCustom(false)}
                    className="px-3 py-1 text-xs font-semibold text-[#777386] hover:bg-white rounded-lg transition-colors cursor-pointer"
                  >
                    Cancel
                  </button>
                  <button
                    type="button"
                    onClick={handleCreateCustom}
                    disabled={customLoading}
                    className="px-4 py-1 bg-[var(--brand-primary,#7655C9)] text-white rounded-lg text-xs font-bold hover:bg-[var(--brand-strong,#6543B5)] transition-colors shadow-2xs cursor-pointer disabled:opacity-50"
                  >
                    {customLoading ? 'Saving...' : 'Save & Select'}
                  </button>
                </div>
              </div>
            )}
            {availableToAdd.length > 0 ? (
              <select
                value={selectedSubjectId}
                onChange={(e) => setSelectedSubjectId(e.target.value)}
                className="w-full px-3.5 py-2.5 text-xs font-semibold text-[#24212D] bg-[#F7F6FA] border border-[#EAE7F0] rounded-xl focus:bg-white focus:border-[var(--brand-primary,#7655C9)] outline-none transition-all"
              >
                <option value="">-- Choose Cambridge Syllabus --</option>
                {availableToAdd.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.name} ({s.code} - {s.keyStage || 'CAIE'})
                  </option>
                ))}
              </select>
            ) : (
              <p className="text-xs text-[#777386] p-3 bg-[#F7F6FA] rounded-xl border border-[#EAE7F0]">
                All standard subjects are already allocated to this class.
              </p>
            )}
          </div>

          {/* Teacher Assignment Dropdown (Optional on creation) */}
          <div>
            <label className="block text-xs font-bold text-[#24212D] mb-1.5 uppercase tracking-wider">
              Assign Teacher (Optional)
            </label>
            <select
              value={selectedTeacherId}
              onChange={(e) => setSelectedTeacherId(e.target.value)}
              className="w-full px-3.5 py-2.5 text-xs font-semibold text-[#24212D] bg-[#F7F6FA] border border-[#EAE7F0] rounded-xl focus:bg-white focus:border-[var(--brand-primary,#7655C9)] outline-none transition-all"
            >
              <option value="">-- Assign Teacher Later --</option>
              {teachers.map((t) => (
                <option key={t.id} value={t.id}>
                  {t.name} ({t.email})
                </option>
              ))}
            </select>
            <p className="text-[11px] text-[#777386] mt-1">
              Active teachers registered via User Management. Teachers can teach multiple subjects.
            </p>
          </div>

          {/* Actions */}
          <div className="flex items-center justify-end gap-3 pt-3 border-t border-[#EAE7F0]">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 text-xs font-semibold text-[#777386] hover:text-[#24212D] hover:bg-[#F7F6FA] rounded-xl transition-colors"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={availableToAdd.length === 0}
              className="flex items-center gap-1.5 px-5 py-2.5 bg-[var(--brand-primary,#7655C9)] hover:bg-[var(--brand-strong,#6543B5)] disabled:opacity-50 text-white rounded-xl text-xs font-bold transition-all shadow-xs"
            >
              <Plus size={15} />
              <span>Add to Class</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};

export default AddClassSubjectModal;
