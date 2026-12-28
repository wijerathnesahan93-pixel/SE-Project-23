'use client';

import React from 'react';
import { FileCheck, Lock, RefreshCw } from 'lucide-react';
import type { ClassCohort } from './types';

interface TermReportReleaseCardProps {
  terms: { id: string; name: string; status: string }[];
  cohorts: ClassCohort[];
  releaseTermId: string;
  releaseGroupId: string;
  releasingReport: boolean;
  loading: boolean;
  onTermChange: (termId: string) => void;
  onGroupChange: (groupId: string) => void;
  onRefresh: () => void;
  onRelease: () => void;
}

export function TermReportReleaseCard({
  terms,
  cohorts,
  releaseTermId,
  releaseGroupId,
  releasingReport,
  loading,
  onTermChange,
  onGroupChange,
  onRefresh,
  onRelease,
}: TermReportReleaseCardProps) {
  return (
    <div className="bg-white border border-[#EAE7F0] rounded-2xl p-5 shadow-2xs space-y-4">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h2 className="text-base font-extrabold text-[#24212D] flex items-center gap-2">
            <FileCheck size={18} className="text-[#7655C9]" />
            <span>Release Official Internal Term Reports (Snapshot Lock)</span>
          </h2>
          <p className="text-xs text-[#777386] mt-0.5">
            Compiles internal term composites using the configured A*–U scale, freezes institute branding &amp; attendance snapshots, and locks term physical exam marks.
          </p>
        </div>
        <button
          type="button"
          onClick={onRefresh}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-[#EAE7F0] text-xs font-semibold text-[#5A5568] hover:bg-[#FAF9FD]"
        >
          <RefreshCw size={13} className={loading ? 'animate-spin' : ''} />
          <span>Refresh</span>
        </button>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 items-end">
        <div>
          <label className="block text-[11px] font-bold uppercase text-[#6D677E] mb-1">
            Academic Term *
          </label>
          <select
            value={releaseTermId}
            onChange={(e) => onTermChange(e.target.value)}
            className="w-full px-3 py-2 text-xs bg-[#F7F6FA] border border-[#EAE7F0] rounded-xl font-semibold text-[#24212D]"
          >
            {terms.map((t) => (
              <option key={t.id} value={t.id}>
                {t.name} ({t.status})
              </option>
            ))}
          </select>
        </div>
        <div>
          <label className="block text-[11px] font-bold uppercase text-[#6D677E] mb-1">
            Target Class Cohort (Optional)
          </label>
          <select
            value={releaseGroupId}
            onChange={(e) => onGroupChange(e.target.value)}
            className="w-full px-3 py-2 text-xs bg-[#F7F6FA] border border-[#EAE7F0] rounded-xl font-semibold text-[#24212D]"
          >
            <option value="">All Active Student Cohorts</option>
            {cohorts.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name} ({c.classCode})
              </option>
            ))}
          </select>
        </div>
        <button
          type="button"
          disabled={!releaseTermId || releasingReport}
          onClick={onRelease}
          className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-[#7655C9] hover:bg-[#6543B5] text-white text-xs font-bold disabled:opacity-50"
        >
          <Lock size={14} />
          <span>{releasingReport ? 'Releasing Reports...' : 'Certify & Release Term Reports'}</span>
        </button>
      </div>
    </div>
  );
}
