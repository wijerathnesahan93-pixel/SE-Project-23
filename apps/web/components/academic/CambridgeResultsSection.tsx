'use client';

import React from 'react';
import { Award, ShieldCheck } from 'lucide-react';

export interface CambridgeQualificationResultItem {
  id: string;
  seriesId: string;
  seriesName: string;
  seriesCode: string;
  optionId: string;
  optionCode: string;
  optionTitle: string;
  qualificationType: string;
  tier?: string | null;
  maxGradeCap?: string | null;
  subjectId: string;
  subjectName: string;
  syllabusCode: string;
  awardedGrade: string;
  totalWeightedMark: number | null;
  pumScore: number | null;
  isUngraded: boolean;
  fallbackAsAwarded: boolean;
  releasedAt?: string | null;
}

interface CambridgeResultsSectionProps {
  results: CambridgeQualificationResultItem[];
  title?: string;
  subtitle?: string;
}

const QUAL_LABELS: Record<string, string> = {
  PRIMARY: 'Cambridge Primary',
  LOWER_SECONDARY: 'Lower Secondary',
  IGCSE: 'Cambridge IGCSE',
  O_LEVEL: 'Cambridge O Level',
  AS_LEVEL: 'Cambridge AS Level',
  A_LEVEL: 'Cambridge A Level',
};

export const CambridgeResultsSection: React.FC<CambridgeResultsSectionProps> = ({
  results,
  title = 'Official Cambridge Series Results',
  subtitle = 'Certified examination series results evaluated from weighted paper components and series-specific Cambridge grade thresholds (separated from internal academy term marks).',
}) => {
  if (!results || results.length === 0) {
    return null;
  }

  return (
    <section className="bg-white rounded-3xl border border-[#EAE7F0] shadow-2xs overflow-hidden">
      <div className="p-5 sm:p-6 border-b border-[#EAE7F0] bg-[#FAF9FD] flex flex-col sm:flex-row sm:items-center justify-between gap-2">
        <div>
          <h3 className="text-base sm:text-lg font-bold text-[#1F2937] flex items-center gap-2">
            <Award size={18} className="text-[#7655C9]" />
            <span>{title}</span>
          </h3>
          <p className="text-xs text-[#6B7280] mt-0.5">{subtitle}</p>
        </div>
        <span className="inline-flex items-center gap-1.5 text-[11px] font-bold text-emerald-700 bg-emerald-50 border border-emerald-200 px-3 py-1 rounded-full self-start sm:self-auto">
          <ShieldCheck size={13} />
          <span>Snapshot Certified</span>
        </span>
      </div>

      <div className="overflow-x-auto">
        <table className="w-full text-left border-collapse text-xs">
          <thead>
            <tr className="border-b border-[#EAE7F0] bg-[#F8F9FC] text-[11px] font-bold text-gray-500 uppercase tracking-wider">
              <th className="py-3 px-4 sm:px-6">Syllabus &amp; Qualification</th>
              <th className="py-3 px-4">Exam Series</th>
              <th className="py-3 px-4">Option / Route</th>
              <th className="py-3 px-4 text-center">Weighted Mark</th>
              <th className="py-3 px-4 text-center">Awarded Grade</th>
              <th className="py-3 px-4 text-center">PUM</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#EAE7F0]">
            {results.map((r) => (
              <tr key={r.id} className="hover:bg-[#FAF9FD]/60">
                <td className="py-3.5 px-4 sm:px-6">
                  <div className="flex items-center gap-2 mb-0.5">
                    <span className="text-[10px] font-mono font-bold text-[#7655C9] bg-[#F4F0FF] px-2 py-0.5 rounded">
                      {r.syllabusCode}
                    </span>
                    <span className="text-[10px] font-bold text-gray-600 bg-gray-100 px-2 py-0.5 rounded">
                      {QUAL_LABELS[r.qualificationType] || r.qualificationType}
                    </span>
                  </div>
                  <div className="font-bold text-[#1F2937] text-sm">{r.subjectName}</div>
                </td>
                <td className="py-3.5 px-4 font-semibold text-gray-700">
                  {r.seriesName}
                  <div className="text-[10px] font-mono text-gray-400">{r.seriesCode}</div>
                </td>
                <td className="py-3.5 px-4 text-gray-600">
                  <span className="font-mono font-bold">{r.optionCode}</span>
                  {r.tier ? ` (${r.tier})` : ''}
                  {r.maxGradeCap && (
                    <span className="block text-[10px] text-amber-700 font-semibold">
                      Capped at {r.maxGradeCap}
                    </span>
                  )}
                </td>
                <td className="py-3.5 px-4 text-center font-mono font-bold text-gray-800">
                  {r.totalWeightedMark !== null ? r.totalWeightedMark : '—'}
                </td>
                <td className="py-3.5 px-4 text-center">
                  <span
                    className={`inline-block px-3 py-1 rounded-lg font-extrabold text-xs border ${
                      r.isUngraded
                        ? 'bg-rose-50 text-rose-700 border-rose-200'
                        : 'bg-emerald-50 text-emerald-700 border-emerald-200'
                    }`}
                  >
                    {r.awardedGrade}
                  </span>
                  {r.fallbackAsAwarded && (
                    <span className="block text-[10px] text-indigo-700 font-bold mt-0.5">
                      AS Fallback Awarded
                    </span>
                  )}
                </td>
                <td className="py-3.5 px-4 text-center font-mono font-bold text-[#7655C9]">
                  {r.pumScore !== null ? `${r.pumScore}` : 'N/A'}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  );
};

export default CambridgeResultsSection;
