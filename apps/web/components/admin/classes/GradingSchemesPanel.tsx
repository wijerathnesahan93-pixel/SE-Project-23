'use client';

import React from 'react';
import { Sliders } from 'lucide-react';
import type { GradingBoundary, GradingSchemeItem } from './cambridge.types';

interface GradingSchemesPanelProps {
  schemes: GradingSchemeItem[];
  editingSchemeId: string | null;
  editedBoundaries: GradingBoundary[];
  onStartEdit: (scheme: GradingSchemeItem) => void;
  onCancelEdit: () => void;
  onBoundariesChange: (next: GradingBoundary[]) => void;
  onSaveScheme: () => void;
}

export function GradingSchemesPanel({
  schemes,
  editingSchemeId,
  editedBoundaries,
  onStartEdit,
  onCancelEdit,
  onBoundariesChange,
  onSaveScheme,
}: GradingSchemesPanelProps) {
  return (
    <div className="bg-white border border-[#EAE7F0] rounded-2xl p-5 shadow-2xs space-y-4">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-base font-extrabold text-[#24212D] flex items-center gap-2">
            <Sliders size={18} className="text-[#7655C9]" />
            <span>Grading Schemes (Separated Internal vs Official CAIE Scales)</span>
          </h2>
          <p className="text-xs text-[#777386]">
            Internal exam/report boundaries are versioned here. Official Cambridge raw boundaries are entered strictly per Examination Series below.
          </p>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {schemes.map((sc) => {
          const isEditing = editingSchemeId === sc.id;
          return (
            <div
              key={sc.id}
              className="p-4 rounded-xl border border-[#EAE7F0] bg-[#FAF9FD]/50 space-y-3"
            >
              <div className="flex items-start justify-between gap-2">
                <div>
                  <div className="flex items-center gap-2">
                    <span
                      className={`text-[10px] font-bold px-2 py-0.5 rounded-full border ${
                        sc.scope === 'INTERNAL'
                          ? 'bg-purple-50 text-purple-700 border-purple-200'
                          : 'bg-blue-50 text-blue-700 border-blue-200'
                      }`}
                    >
                      {sc.scope} v{sc.version}
                    </span>
                    <span className="text-[10px] font-mono text-[#777386]">{sc.code}</span>
                  </div>
                  <h3 className="text-sm font-bold text-[#24212D] mt-1">{sc.name}</h3>
                  <p className="text-[11px] text-[#777386]">{sc.description}</p>
                </div>
                {sc.scope === 'INTERNAL' && !isEditing && (
                  <button
                    type="button"
                    onClick={() => onStartEdit(sc)}
                    className="px-2.5 py-1 rounded-lg bg-white border border-[#EAE7F0] text-[11px] font-bold text-[#7655C9] hover:bg-[#F4F0FF]"
                  >
                    Edit Cutoffs
                  </button>
                )}
              </div>

              {isEditing ? (
                <div className="space-y-2 bg-white p-3 rounded-xl border border-[#EAE7F0]">
                  {editedBoundaries.map((b, i) => (
                    <div key={b.gradeLabel} className="grid grid-cols-4 gap-2 items-center text-xs">
                      <span className="font-bold text-[#24212D]">{b.gradeLabel}</span>
                      <input
                        type="number"
                        min={0}
                        max={100}
                        value={b.minPercentage ?? 0}
                        onChange={(e) => {
                          const next = [...editedBoundaries];
                          next[i] = { ...b, minPercentage: Number(e.target.value) };
                          onBoundariesChange(next);
                        }}
                        className="px-2 py-1 border border-[#EAE7F0] rounded-lg text-xs"
                        placeholder="Min %"
                      />
                      <input
                        type="text"
                        value={b.descriptor || ''}
                        onChange={(e) => {
                          const next = [...editedBoundaries];
                          next[i] = { ...b, descriptor: e.target.value };
                          onBoundariesChange(next);
                        }}
                        className="col-span-2 px-2 py-1 border border-[#EAE7F0] rounded-lg text-xs"
                      />
                    </div>
                  ))}
                  <div className="flex justify-end gap-2 pt-2">
                    <button
                      type="button"
                      onClick={onCancelEdit}
                      className="px-3 py-1 text-xs font-semibold text-[#777386]"
                    >
                      Cancel
                    </button>
                    <button
                      type="button"
                      onClick={onSaveScheme}
                      className="px-3 py-1 bg-[#7655C9] text-white rounded-lg text-xs font-bold"
                    >
                      Save New Version
                    </button>
                  </div>
                </div>
              ) : (
                <div className="flex flex-wrap gap-1.5">
                  {sc.boundaries.slice(0, 9).map((b) => (
                    <span
                      key={b.gradeLabel}
                      className="px-2 py-0.5 rounded-md bg-white border border-[#EAE7F0] text-[10px] font-semibold text-[#3C374C]"
                    >
                      {b.gradeLabel}:{' '}
                      {b.minPercentage !== null
                        ? `${b.minPercentage}%+`
                        : b.pumMin !== null
                          ? `PUM ${b.pumMin}-${b.pumMax}`
                          : 'Threshold'}
                    </span>
                  ))}
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}
