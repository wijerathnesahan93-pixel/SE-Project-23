'use client';

import React, { useState, useEffect } from 'react';
import { Layers } from 'lucide-react';
import { fetchAPI } from '@/lib/api';
import type { GradingSchemeItem } from './cambridge.types';

interface SyllabusOptionFormProps {
  subjects: { id: string; name: string; code: string; keyStage?: string }[];
  schemes: GradingSchemeItem[];
  onCreated: () => Promise<void>;
  onNotify: (text: string, type?: 'success' | 'error') => void;
}

export function SyllabusOptionForm({
  subjects,
  schemes,
  onCreated,
  onNotify,
}: SyllabusOptionFormProps) {
  const [optSubjectId, setOptSubjectId] = useState('');
  const [optQualType, setOptQualType] = useState('IGCSE');
  const [optCode, setOptCode] = useState('');
  const [optTitle, setOptTitle] = useState('');
  const [optRoute, setOptRoute] = useState('EXTENDED');
  const [optSchemeId, setOptSchemeId] = useState('');
  const [optCap, setOptCap] = useState('');
  const [optCompCode, setOptCompCode] = useState('12');
  const [optCompTitle, setOptCompTitle] = useState('Paper 1 (Theory)');
  const [optCompMax, setOptCompMax] = useState('100');
  const [optCompWeight, setOptCompWeight] = useState('1.0');

  useEffect(() => {
    if (subjects.length > 0) {
      setOptSubjectId((prev) => prev || subjects[0].id);
    }
  }, [subjects]);

  useEffect(() => {
    const caieScheme = schemes.find((s) => s.scope === 'CAMBRIDGE');
    if (caieScheme) {
      setOptSchemeId((prev) => prev || caieScheme.id);
    }
  }, [schemes]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const res = await fetchAPI('/admin/cambridge/syllabus-options', {
      method: 'POST',
      body: JSON.stringify({
        subjectId: optSubjectId,
        qualificationType: optQualType,
        optionCode: optCode.trim().toUpperCase(),
        title: optTitle.trim(),
        assessmentRoute: optRoute,
        gradingSchemeId: optSchemeId,
        maxGradeCap: optCap.trim() || null,
        pumEligible: optSchemeId !== 'gs_caie_igcse_91' && optSchemeId !== 'gs_caie_checkpoint',
        components: optCompCode.trim()
          ? [
              {
                componentCode: optCompCode.trim().toUpperCase(),
                title: optCompTitle.trim() || `Paper ${optCompCode}`,
                maxRawMark: Number(optCompMax) || 100,
                weightFactor: Number(optCompWeight) || 1,
                componentType: 'WRITTEN',
                isOptional: false,
                isStagedAsComponent: false,
              },
            ]
          : [],
      }),
    });
    if (res.success) {
      setOptCode('');
      setOptTitle('');
      onNotify('Syllabus option and component created.');
      await onCreated();
    } else {
      onNotify(res.error?.message || 'Failed to create syllabus option.', 'error');
    }
  };

  return (
    <form
      onSubmit={handleSubmit}
      className="p-4 rounded-xl bg-[#FAF9FD] border border-[#EAE7F0] space-y-3"
    >
      <h3 className="text-xs font-extrabold uppercase tracking-wider text-[#24212D] flex items-center gap-1.5">
        <Layers size={14} className="text-[#7655C9]" />
        <span>Register Custom Syllabus Option (e.g. IGCSE 9-1, Core Cap, Staged Route)</span>
      </h3>
      <div className="grid grid-cols-1 sm:grid-cols-4 gap-2.5">
        <select
          value={optSubjectId}
          onChange={(e) => setOptSubjectId(e.target.value)}
          className="px-2.5 py-2 text-xs bg-white border border-[#EAE7F0] rounded-lg"
        >
          {subjects.map((s) => (
            <option key={s.id} value={s.id}>
              {s.name} ({s.code})
            </option>
          ))}
        </select>
        <select
          value={optQualType}
          onChange={(e) => setOptQualType(e.target.value)}
          className="px-2.5 py-2 text-xs bg-white border border-[#EAE7F0] rounded-lg"
        >
          <option value="PRIMARY">Cambridge Primary</option>
          <option value="LOWER_SECONDARY">Cambridge Lower Secondary</option>
          <option value="IGCSE">Cambridge IGCSE</option>
          <option value="O_LEVEL">Cambridge O Level</option>
          <option value="AS_LEVEL">Cambridge AS Level (a–e)</option>
          <option value="A_LEVEL">Cambridge A Level (A*–E)</option>
        </select>
        <select
          value={optRoute}
          onChange={(e) => setOptRoute(e.target.value)}
          className="px-2.5 py-2 text-xs bg-white border border-[#EAE7F0] rounded-lg"
        >
          <option value="EXTENDED">EXTENDED Route</option>
          <option value="CORE">CORE Tier (Capped)</option>
          <option value="LINEAR">LINEAR Route</option>
          <option value="STAGED">STAGED (AS + A2)</option>
          <option value="CHECKPOINT">CHECKPOINT (0–50)</option>
        </select>
        <select
          value={optSchemeId}
          onChange={(e) => setOptSchemeId(e.target.value)}
          className="px-2.5 py-2 text-xs bg-white border border-[#EAE7F0] rounded-lg"
        >
          {schemes
            .filter((s) => s.scope === 'CAMBRIDGE')
            .map((s) => (
              <option key={s.id} value={s.id}>
                {s.name}
              </option>
            ))}
        </select>
      </div>
      <div className="grid grid-cols-2 sm:grid-cols-6 gap-2.5 items-end">
        <input
          type="text"
          required
          value={optCode}
          onChange={(e) => setOptCode(e.target.value)}
          placeholder="Option (e.g. AY)"
          className="px-2.5 py-2 text-xs bg-white border border-[#EAE7F0] rounded-lg font-mono"
        />
        <input
          type="text"
          required
          value={optTitle}
          onChange={(e) => setOptTitle(e.target.value)}
          placeholder="Option Title"
          className="sm:col-span-2 px-2.5 py-2 text-xs bg-white border border-[#EAE7F0] rounded-lg"
        />
        <input
          type="text"
          value={optCap}
          onChange={(e) => setOptCap(e.target.value)}
          placeholder="Max Cap (e.g. C or 5)"
          className="px-2.5 py-2 text-xs bg-white border border-[#EAE7F0] rounded-lg"
        />
        <input
          type="text"
          value={optCompCode}
          onChange={(e) => setOptCompCode(e.target.value)}
          placeholder="Paper Code (12)"
          className="px-2.5 py-2 text-xs bg-white border border-[#EAE7F0] rounded-lg"
        />
        <input
          type="text"
          value={optCompTitle}
          onChange={(e) => setOptCompTitle(e.target.value)}
          placeholder="Paper Title"
          className="px-2.5 py-2 text-xs bg-white border border-[#EAE7F0] rounded-lg"
        />
        <input
          type="number"
          min="1"
          value={optCompMax}
          onChange={(e) => setOptCompMax(e.target.value)}
          placeholder="Max Mark (100)"
          className="px-2.5 py-2 text-xs bg-white border border-[#EAE7F0] rounded-lg"
        />
        <input
          type="number"
          step="0.01"
          min="0.01"
          value={optCompWeight}
          onChange={(e) => setOptCompWeight(e.target.value)}
          placeholder="Weight (1.0)"
          className="px-2.5 py-2 text-xs bg-white border border-[#EAE7F0] rounded-lg"
        />
        <button
          type="submit"
          className="px-3 py-2 rounded-lg bg-[#7655C9] text-white text-xs font-bold hover:bg-[#6543B5]"
        >
          Add Option
        </button>
      </div>
    </form>
  );
}
