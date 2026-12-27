'use client';

import React, { useState, useEffect, useCallback } from 'react';
import { Award, CheckCircle2 } from 'lucide-react';
import { fetchAPI } from '@/lib/api';
import type { ClassCohort } from './types';
import { CreateSeriesBar } from './CreateSeriesBar';
import { TermReportReleaseCard } from './TermReportReleaseCard';
import { GradingSchemesPanel } from './GradingSchemesPanel';
import { SyllabusOptionForm } from './SyllabusOptionForm';
import type {
  CandidateEntryRow,
  ExamSeriesItem,
  GradingBoundary,
  GradingSchemeItem,
  SyllabusOptionItem,
  ThresholdRow,
} from './cambridge.types';

interface CambridgeAssessmentTabProps {
  cohorts: ClassCohort[];
  subjects: { id: string; name: string; code: string; keyStage?: string }[];
}

export const CambridgeAssessmentTab: React.FC<CambridgeAssessmentTabProps> = ({
  cohorts,
  subjects,
}) => {
  const [schemes, setSchemes] = useState<GradingSchemeItem[]>([]);
  const [options, setOptions] = useState<SyllabusOptionItem[]>([]);
  const [seriesList, setSeriesList] = useState<ExamSeriesItem[]>([]);
  const [years, setYears] = useState<{ id: string; year_name: string; is_active: boolean }[]>([]);
  const [terms, setTerms] = useState<{ id: string; name: string; status: string }[]>([]);
  const [loading, setLoading] = useState(true);
  const [notice, setNotice] = useState<{ text: string; type: 'success' | 'error' } | null>(null);

  const [selectedSeriesId, setSelectedSeriesId] = useState('');
  const [selectedOptionId, setSelectedOptionId] = useState('');
  const [thresholds, setThresholds] = useState<ThresholdRow[]>([]);
  const [thresholdVersion, setThresholdVersion] = useState<number | null>(null);
  const [entries, setEntries] = useState<CandidateEntryRow[]>([]);

  const [releaseTermId, setReleaseTermId] = useState('');
  const [releaseGroupId, setReleaseGroupId] = useState('');
  const [releasingReport, setReleasingReport] = useState(false);

  const [newCompCode, setNewCompCode] = useState('');
  const [newCompTitle, setNewCompTitle] = useState('');
  const [newCompMax, setNewCompMax] = useState('80');
  const [newCompWeight, setNewCompWeight] = useState('1.0');

  const [editingSchemeId, setEditingSchemeId] = useState<string | null>(null);
  const [editedBoundaries, setEditedBoundaries] = useState<GradingBoundary[]>([]);

  const showMsg = (text: string, type: 'success' | 'error' = 'success') => {
    setNotice({ text, type });
    setTimeout(() => setNotice(null), 5000);
  };

  const loadAll = useCallback(async () => {
    setLoading(true);
    try {
      const [scRes, opRes, seRes, calRes] = await Promise.all([
        fetchAPI<{ schemes: GradingSchemeItem[] }>('/admin/cambridge/grading-schemes'),
        fetchAPI<{ options: SyllabusOptionItem[] }>('/admin/cambridge/syllabus-options'),
        fetchAPI<{ series: ExamSeriesItem[] }>('/admin/cambridge/series'),
        fetchAPI<{
          academicYears?: { id: string; year_name: string; is_active: boolean }[];
          years?: { id: string; year_name: string; is_active: boolean }[];
          terms?: { id: string; name: string; status: string }[];
        }>('/admin/academic-calendar'),
      ]);

      if (scRes.success && scRes.data?.schemes) {
        setSchemes(scRes.data.schemes);
      }
      if (opRes.success && opRes.data?.options) {
        const fetchedOpts = opRes.data.options;
        setOptions(fetchedOpts);
        if (fetchedOpts.length > 0) {
          setSelectedOptionId((prev) => prev || fetchedOpts[0].id);
        }
      }
      if (seRes.success && seRes.data?.series) {
        const fetchedSeries = seRes.data.series;
        setSeriesList(fetchedSeries);
        if (fetchedSeries.length > 0) {
          setSelectedSeriesId((prev) => prev || fetchedSeries[0].id);
        }
      }
      if (calRes.success && calRes.data) {
        const calYears = Array.isArray(calRes.data.academicYears)
          ? calRes.data.academicYears
          : Array.isArray(calRes.data.years)
            ? calRes.data.years
            : [];
        if (calYears.length > 0) setYears(calYears);
        if (Array.isArray(calRes.data.terms)) {
          const fetchedTerms = calRes.data.terms;
          setTerms(fetchedTerms);
          if (fetchedTerms.length > 0) {
            setReleaseTermId((prev) => prev || fetchedTerms[0].id);
          }
        }
      }
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  const loadThresholdsAndEntries = useCallback(async () => {
    if (!selectedSeriesId || !selectedOptionId) {
      setThresholds([]);
      setEntries([]);
      return;
    }
    const [thRes, enRes] = await Promise.all([
      fetchAPI<{ thresholds: ThresholdRow[] }>(
        `/admin/cambridge/thresholds?seriesId=${encodeURIComponent(selectedSeriesId)}&optionId=${encodeURIComponent(selectedOptionId)}`
      ),
      fetchAPI<{ entries: CandidateEntryRow[] }>(
        `/admin/cambridge/entries?seriesId=${encodeURIComponent(selectedSeriesId)}&optionId=${encodeURIComponent(selectedOptionId)}`
      ),
    ]);
    if (thRes.success && thRes.data?.thresholds) {
      if (thRes.data.thresholds.length > 0) {
        setThresholds(thRes.data.thresholds);
        setThresholdVersion(thRes.data.thresholds[0].thresholdVersion ?? 1);
      } else {
        const chosenOpt = options.find((o) => o.id === selectedOptionId);
        const refScheme = schemes.find((s) => s.id === chosenOpt?.gradingSchemeId);
        setThresholdVersion(null);
        setThresholds(
          (refScheme?.boundaries || [])
            .filter((b) => b.gradeLabel !== 'U')
            .map((b) => ({
              gradeLabel: b.gradeLabel,
              minMark: 0,
              pumMin: b.pumMin ?? null,
              pumMax: b.pumMax ?? null,
            }))
        );
      }
    }
    if (enRes.success && enRes.data?.entries) {
      setEntries(enRes.data.entries);
    }
  }, [options, schemes, selectedOptionId, selectedSeriesId]);

  useEffect(() => {
    loadThresholdsAndEntries();
  }, [loadThresholdsAndEntries]);

  const handleSaveInternalScheme = async () => {
    if (!editingSchemeId) return;
    const res = await fetchAPI<{ message?: string }>(
      `/admin/cambridge/grading-schemes/${editingSchemeId}/boundaries`,
      {
        method: 'PUT',
        body: JSON.stringify({
          boundaries: editedBoundaries.map((b, idx) => ({
            gradeLabel: b.gradeLabel,
            minPercentage: Number(b.minPercentage ?? 0),
            maxPercentage: b.maxPercentage ?? null,
            pumMin: b.pumMin ?? null,
            pumMax: b.pumMax ?? null,
            gradePoints: Number(b.gradePoints ?? 0),
            isPassing: Boolean(b.isPassing),
            descriptor: b.descriptor || b.gradeLabel,
            sortOrder: idx + 1,
          })),
        }),
      }
    );
    if (res.success) {
      showMsg(res.data?.message || 'Internal grading scheme updated with new version.');
      setEditingSchemeId(null);
      await loadAll();
    } else {
      showMsg(res.error?.message || 'Failed to update grading scheme.', 'error');
    }
  };

  const handleAddComponentToSelectedOption = async () => {
    if (!selectedOptionId || !newCompCode.trim() || !newCompTitle.trim()) return;
    const res = await fetchAPI(`/admin/cambridge/syllabus-options/${selectedOptionId}/components`, {
      method: 'POST',
      body: JSON.stringify({
        componentCode: newCompCode.trim().toUpperCase(),
        title: newCompTitle.trim(),
        maxRawMark: Number(newCompMax) || 100,
        weightFactor: Number(newCompWeight) || 1,
        componentType: 'WRITTEN',
        isOptional: false,
        isStagedAsComponent: false,
      }),
    });
    if (res.success) {
      setNewCompCode('');
      setNewCompTitle('');
      showMsg('Assessment component added to syllabus option.');
      await loadAll();
    } else {
      showMsg(res.error?.message || 'Failed to add component.', 'error');
    }
  };

  const handleSaveThresholds = async () => {
    if (!selectedSeriesId || !selectedOptionId || thresholds.length === 0) return;
    const res = await fetchAPI<{ data?: { thresholdVersion?: number }; message?: string }>(
      '/admin/cambridge/thresholds',
      {
        method: 'PUT',
        body: JSON.stringify({
          examinationSeriesId: selectedSeriesId,
          syllabusOptionId: selectedOptionId,
          scopeKey: 'OVERALL',
          isOfficial: true,
          thresholds: thresholds.map((t) => ({
            gradeLabel: t.gradeLabel,
            minMark: Number(t.minMark) || 0,
            pumMin: t.pumMin ?? null,
            pumMax: t.pumMax ?? null,
          })),
        }),
      }
    );
    if (res.success) {
      showMsg(
        res.data?.message || 'Official series thresholds saved (existing released results stay locked).'
      );
      await loadThresholdsAndEntries();
    } else {
      showMsg(res.error?.message || 'Failed to save thresholds.', 'error');
    }
  };

  const handleReleaseCambridge = async () => {
    if (!selectedSeriesId || !selectedOptionId) return;
    const res = await fetchAPI<{ message?: string }>('/admin/cambridge/results/release', {
      method: 'POST',
      body: JSON.stringify({
        examinationSeriesId: selectedSeriesId,
        syllabusOptionId: selectedOptionId,
      }),
    });
    if (res.success) {
      showMsg(res.data?.message || 'Cambridge series results released and locked.');
      await loadThresholdsAndEntries();
    } else {
      showMsg(res.error?.message || 'Unable to release Cambridge results.', 'error');
    }
  };

  const handleReleaseTermReports = async () => {
    if (!releaseTermId) return;
    setReleasingReport(true);
    try {
      const res = await fetchAPI<{ processedCount?: number }>('/student/reports/release', {
        method: 'POST',
        body: JSON.stringify({
          academicTermId: releaseTermId,
          academicGroupId: releaseGroupId || null,
          status: 'RELEASED',
        }),
      });
      if (res.success) {
        showMsg(
          `Released & snapshot-locked official Term Academic Reports for ${res.data?.processedCount ?? 0} student(s). Physical term marks are now locked.`
        );
      } else {
        showMsg(res.error?.message || 'Failed to release term reports.', 'error');
      }
    } finally {
      setReleasingReport(false);
    }
  };

  const selectedOption = options.find((o) => o.id === selectedOptionId) || null;

  return (
    <div className="space-y-6">
      {notice && (
        <div
          className={`px-4 py-3 rounded-xl text-xs font-semibold border ${
            notice.type === 'error'
              ? 'bg-rose-50 border-rose-200 text-rose-800'
              : 'bg-emerald-50 border-emerald-200 text-emerald-800'
          }`}
        >
          {notice.text}
        </div>
      )}

      <TermReportReleaseCard
        terms={terms}
        cohorts={cohorts}
        releaseTermId={releaseTermId}
        releaseGroupId={releaseGroupId}
        releasingReport={releasingReport}
        loading={loading}
        onTermChange={setReleaseTermId}
        onGroupChange={setReleaseGroupId}
        onRefresh={loadAll}
        onRelease={handleReleaseTermReports}
      />

      <GradingSchemesPanel
        schemes={schemes}
        editingSchemeId={editingSchemeId}
        editedBoundaries={editedBoundaries}
        onStartEdit={(sc) => {
          setEditingSchemeId(sc.id);
          setEditedBoundaries(sc.boundaries.map((b) => ({ ...b })));
        }}
        onCancelEdit={() => setEditingSchemeId(null)}
        onBoundariesChange={setEditedBoundaries}
        onSaveScheme={handleSaveInternalScheme}
      />

      <div className="bg-white border border-[#EAE7F0] rounded-2xl p-5 shadow-2xs space-y-5">
        <h2 className="text-base font-extrabold text-[#24212D] flex items-center gap-2">
          <Award size={18} className="text-[#7655C9]" />
          <span>Cambridge Examination Series, Grade Thresholds &amp; Result Release</span>
        </h2>

        <CreateSeriesBar years={years} onCreated={loadAll} onNotify={showMsg} />

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="block text-[11px] font-bold uppercase text-[#6D677E] mb-1">
              Select Examination Series
            </label>
            <select
              value={selectedSeriesId}
              onChange={(e) => setSelectedSeriesId(e.target.value)}
              className="w-full px-3 py-2 text-xs font-semibold bg-[#F7F6FA] border border-[#EAE7F0] rounded-xl"
            >
              <option value="">-- Choose Series ({seriesList.length}) --</option>
              {seriesList.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.name} ({s.seriesCode}) — {s.status}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-[11px] font-bold uppercase text-[#6D677E] mb-1">
              Select Syllabus Option
            </label>
            <select
              value={selectedOptionId}
              onChange={(e) => setSelectedOptionId(e.target.value)}
              className="w-full px-3 py-2 text-xs font-semibold bg-[#F7F6FA] border border-[#EAE7F0] rounded-xl"
            >
              <option value="">-- Choose Syllabus Option ({options.length}) --</option>
              {options.map((o) => (
                <option key={o.id} value={o.id}>
                  {o.subjectCode} {o.qualificationType} [{o.optionCode}] — {o.title}
                </option>
              ))}
            </select>
          </div>
        </div>

        {selectedOption && (
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            <div className="p-4 rounded-xl border border-[#EAE7F0] space-y-3">
              <div className="flex items-center justify-between">
                <h3 className="text-xs font-extrabold uppercase tracking-wider text-[#24212D]">
                  Assessment Components ({selectedOption.components.length})
                </h3>
                <span className="text-[10px] font-semibold text-[#777386]">
                  Scale: {selectedOption.schemeCode}
                  {selectedOption.maxGradeCap ? ` • Max Cap: ${selectedOption.maxGradeCap}` : ''}
                </span>
              </div>
              {selectedOption.components.length === 0 ? (
                <p className="text-xs text-[#777386]">
                  No weighted papers configured yet for this option. Add Paper components below.
                </p>
              ) : (
                <div className="space-y-1.5">
                  {selectedOption.components.map((c) => (
                    <div
                      key={c.id}
                      className="flex items-center justify-between px-3 py-2 rounded-lg bg-[#FAF9FD] border border-[#EAE7F0] text-xs"
                    >
                      <span className="font-semibold text-[#24212D]">
                        Paper {c.componentCode}: {c.title}
                      </span>
                      <span className="font-mono text-[11px] text-[#7655C9] font-bold">
                        Max {c.maxRawMark} × {c.weightFactor} = {c.weightedMaxMark}
                      </span>
                    </div>
                  ))}
                </div>
              )}

              <div className="grid grid-cols-4 gap-2 pt-2 border-t border-[#F0EDF5]">
                <input
                  type="text"
                  value={newCompCode}
                  onChange={(e) => setNewCompCode(e.target.value)}
                  placeholder="Paper (e.g. 22)"
                  className="px-2.5 py-1.5 text-xs border border-[#EAE7F0] rounded-lg"
                />
                <input
                  type="text"
                  value={newCompTitle}
                  onChange={(e) => setNewCompTitle(e.target.value)}
                  placeholder="Component Title"
                  className="px-2.5 py-1.5 text-xs border border-[#EAE7F0] rounded-lg"
                />
                <input
                  type="number"
                  value={newCompMax}
                  onChange={(e) => setNewCompMax(e.target.value)}
                  placeholder="Max"
                  className="px-2.5 py-1.5 text-xs border border-[#EAE7F0] rounded-lg"
                />
                <div className="flex gap-1">
                  <input
                    type="number"
                    step="0.01"
                    value={newCompWeight}
                    onChange={(e) => setNewCompWeight(e.target.value)}
                    placeholder="Weight"
                    className="w-16 px-2 py-1.5 text-xs border border-[#EAE7F0] rounded-lg"
                  />
                  <button
                    type="button"
                    onClick={handleAddComponentToSelectedOption}
                    className="px-2.5 py-1.5 rounded-lg bg-[#7655C9] text-white text-[11px] font-bold"
                  >
                    +
                  </button>
                </div>
              </div>
            </div>

            <div className="p-4 rounded-xl border border-[#EAE7F0] space-y-3">
              <div className="flex items-center justify-between">
                <h3 className="text-xs font-extrabold uppercase tracking-wider text-[#24212D]">
                  Series Grade Thresholds{' '}
                  {thresholdVersion !== null ? `(v${thresholdVersion})` : '(Not Saved Yet)'}
                </h3>
                <div className="flex gap-2">
                  <button
                    type="button"
                    disabled={!selectedSeriesId || !selectedOptionId || thresholds.length === 0}
                    onClick={handleSaveThresholds}
                    className="px-3 py-1 rounded-lg bg-white border border-[#7655C9] text-[#7655C9] text-[11px] font-bold hover:bg-[#F4F0FF] disabled:opacity-40"
                  >
                    Save Thresholds
                  </button>
                  <button
                    type="button"
                    disabled={!selectedSeriesId || !selectedOptionId || entries.length === 0}
                    onClick={handleReleaseCambridge}
                    className="inline-flex items-center gap-1 px-3 py-1 rounded-lg bg-emerald-600 text-white text-[11px] font-bold hover:bg-emerald-700 disabled:opacity-40"
                  >
                    <CheckCircle2 size={12} />
                    <span>Release Results ({entries.length})</span>
                  </button>
                </div>
              </div>

              {thresholds.length === 0 ? (
                <p className="text-xs text-[#777386]">
                  Checkpoint (0–50 Rasch bands) or unconfigured option selected.
                </p>
              ) : (
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                  {thresholds.map((t, idx) => (
                    <div
                      key={t.gradeLabel}
                      className="p-2 rounded-lg bg-[#FAF9FD] border border-[#EAE7F0]"
                    >
                      <div className="text-[11px] font-extrabold text-[#24212D] mb-1">
                        Grade {t.gradeLabel}
                      </div>
                      <input
                        type="number"
                        step="0.5"
                        min={0}
                        value={t.minMark}
                        onChange={(e) => {
                          const next = [...thresholds];
                          next[idx] = { ...t, minMark: Number(e.target.value) };
                          setThresholds(next);
                        }}
                        className="w-full px-2 py-1 text-xs bg-white border border-[#EAE7F0] rounded-md font-mono"
                      />
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        )}

        <SyllabusOptionForm
          subjects={subjects}
          schemes={schemes}
          onCreated={loadAll}
          onNotify={showMsg}
        />
      </div>
    </div>
  );
};

export default CambridgeAssessmentTab;
