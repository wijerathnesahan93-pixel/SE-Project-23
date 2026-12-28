'use client';

import React, { useState } from 'react';
import { Plus } from 'lucide-react';
import { fetchAPI } from '@/lib/api';

interface CreateSeriesBarProps {
  years: Array<{ id: string; year_name: string; is_active: boolean }>;
  onCreated: () => Promise<void>;
  onNotify: (text: string, type?: 'success' | 'error') => void;
}

export const CreateSeriesBar: React.FC<CreateSeriesBarProps> = ({
  years,
  onCreated,
  onNotify,
}) => {
  const [seriesName, setSeriesName] = useState('');
  const [seriesCode, setSeriesCode] = useState('');
  const [seriesDate, setSeriesDate] = useState('2026-06-15');

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const activeYear = years.find((y) => y.is_active) || years[0];
    if (!activeYear) {
      onNotify('Create or activate an academic year first.', 'error');
      return;
    }
    const res = await fetchAPI('/admin/cambridge/series', {
      method: 'POST',
      body: JSON.stringify({
        academicYearId: activeYear.id,
        name: seriesName.trim(),
        seriesCode: seriesCode.trim().toUpperCase(),
        seriesDate,
        status: 'OPEN',
      }),
    });
    if (res.success) {
      setSeriesName('');
      setSeriesCode('');
      onNotify('Examination series created successfully.');
      await onCreated();
    } else {
      onNotify(res.error?.message || 'Failed to create examination series.', 'error');
    }
  };

  return (
    <form
      onSubmit={handleSubmit}
      className="grid grid-cols-1 sm:grid-cols-4 gap-3 p-3.5 rounded-xl bg-[#FAF9FD] border border-[#EAE7F0] items-end"
    >
      <div>
        <label className="block text-[10px] font-bold uppercase text-[#6D677E] mb-1">
          New Series Name
        </label>
        <input
          type="text"
          required
          value={seriesName}
          onChange={(e) => setSeriesName(e.target.value)}
          placeholder="e.g. May / June 2026 Series"
          className="w-full px-3 py-2 text-xs bg-white border border-[#EAE7F0] rounded-xl"
        />
      </div>
      <div>
        <label className="block text-[10px] font-bold uppercase text-[#6D677E] mb-1">
          Series Code
        </label>
        <input
          type="text"
          required
          value={seriesCode}
          onChange={(e) => setSeriesCode(e.target.value)}
          placeholder="e.g. MJ2026"
          className="w-full px-3 py-2 text-xs bg-white border border-[#EAE7F0] rounded-xl font-mono"
        />
      </div>
      <div>
        <label className="block text-[10px] font-bold uppercase text-[#6D677E] mb-1">
          Series Date
        </label>
        <input
          type="date"
          required
          value={seriesDate}
          onChange={(e) => setSeriesDate(e.target.value)}
          className="w-full px-3 py-2 text-xs bg-white border border-[#EAE7F0] rounded-xl"
        />
      </div>
      <button
        type="submit"
        className="inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-xl bg-[#7655C9] text-white text-xs font-bold hover:bg-[#6543B5]"
      >
        <Plus size={14} />
        <span>Create Series</span>
      </button>
    </form>
  );
};
