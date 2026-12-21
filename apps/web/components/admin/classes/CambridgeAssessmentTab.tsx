'use client';

import React, { useState, useEffect, useCallback } from 'react';
import {
  Award,
  CheckCircle2,
  FileCheck,
  Layers,
  Lock,
  Plus,
  RefreshCw,
  Sliders,
} from 'lucide-react';
import { fetchAPI } from '@/lib/api';
import { ClassCohort } from './types';

interface GradingBoundary {
  gradeLabel: string;
  minPercentage: number | null;
  maxPercentage?: number | null;
  pumMin?: number | null;
  pumMax?: number | null;
  gradePoints: number;
  isPassing: boolean;
  descriptor?: string;
}

interface GradingSchemeItem {
  id: string;
  code: string;
  name: string;
  scope: 'INTERNAL' | 'CAMBRIDGE';
  scaleType: string;
  version: number;
  description?: string;
  boundaries: GradingBoundary[];
}

interface SyllabusComponentItem {
  id: string;
  componentCode: string;
  title: string;
  maxRawMark: number;
  weightFactor: number;
  weightedMaxMark: number;
  componentType: string;
  isOptional: boolean;
  isStagedAsComponent: boolean;
}

interface SyllabusOptionItem {
  id: string;
  subjectId: string;
  subjectName: string;
  subjectCode: string;
  qualificationType: string;
  optionCode: string;
  title: string;
  assessmentRoute: string;
  gradingSchemeId: string;
  schemeCode: string;
  maxGradeCap?: string | null;
  pumEligible: boolean;
  components: SyllabusComponentItem[];
}

interface ExamSeriesItem {
  id: string;
  academicYearId: string;
  academicYearName?: string | null;
  name: string;
  seriesCode: string;
  seriesDate: string;
  status: string;
  entriesCount: number;
}

interface ThresholdRow {
  gradeLabel: string;
  minMark: number;
  pumMin?: number | null;
  pumMax?: number | null;
  thresholdVersion?: number;
}

interface CandidateEntryRow {
  id: string;
  student_id: string;
  first_name: string;
  last_name: string;
  email: string;
  group_name?: string | null;
  entry_status: string;
  awarded_grade?: string | null;
  total_weighted_mark?: number | null;
  pum_score?: number | null;
  result_status?: string | null;
}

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

  // Thresholds + Entries inspection
  const [selectedSeriesId, setSelectedSeriesId] = useState('');
  const [selectedOptionId, setSelectedOptionId] = useState('');
  const [thresholds, setThresholds] = useState<ThresholdRow[]>([]);
  const [thresholdVersion, setThresholdVersion] = useState<number | null>(null);
  const [entries, setEntries] = useState<CandidateEntryRow[]>([]);

  // New Series Form
  const [seriesName, setSeriesName] = useState('');
  const [seriesCode, setSeriesCode] = useState('');
  const [seriesDate, setSeriesDate] = useState('2026-06-15');

  // New Syllabus Option Form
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

  // Term Academic Report Release Form
  const [releaseTermId, setReleaseTermId] = useState('');
  const [releaseGroupId, setReleaseGroupId] = useState('');
  const [releasingReport, setReleasingReport] = useState(false);

  // New Component quick form
  const [newCompCode, setNewCompCode] = useState('');
  const [newCompTitle, setNewCompTitle] = useState('');
  const [newCompMax, setNewCompMax] = useState('80');
  const [newCompWeight, setNewCompWeight] = useState('1.0');

  // Editable internal boundary state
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
        fetchAPI<{ academicYears?: { id: string; year_name: string; is_active: boolean }[]; years?: { id: string; year_name: string; is_active: boolean }[]; terms?: { id: string; name: string; status: string }[] }>('/admin/academic-calendar'),
      ]);

      if (scRes.success && scRes.data?.schemes) {
        const fetchedSchemes = scRes.data.schemes;
        setSchemes(fetchedSchemes);
        if (fetchedSchemes.length > 0) {
          const caieScheme = fetchedSchemes.find((s) => s.scope === 'CAMBRIDGE');
          if (caieScheme) setOptSchemeId((prev) => prev || caieScheme.id);
        }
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
      if (subjects.length > 0) {
        setOptSubjectId((prev) => prev || subjects[0].id);
      }
    } finally {
      setLoading(false);
    }
  }, [subjects]);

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

  const handleCreateSeries = async (e: React.FormEvent) => {
    e.preventDefault();
    const activeYear = years.find((y) => y.is_active) || years[0];
    if (!activeYear) {
      showMsg('Create or activate an academic year first.', 'error');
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
      showMsg('Examination series created successfully.');
      await loadAll();
    } else {
      showMsg(res.error?.message || 'Failed to create examination series.', 'error');
    }
  };

  const handleCreateOption = async (e: React.FormEvent) => {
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
      showMsg('Syllabus option and component created.');
      await loadAll();
    } else {
      showMsg(res.error?.message || 'Failed to create syllabus option.', 'error');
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

      {/* Official Term Report Release Panel */}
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
            onClick={loadAll}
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
              onChange={(e) => setReleaseTermId(e.target.value)}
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
              onChange={(e) => setReleaseGroupId(e.target.value)}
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
            onClick={handleReleaseTermReports}
            className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-[#7655C9] hover:bg-[#6543B5] text-white text-xs font-bold disabled:opacity-50"
          >
            <Lock size={14} />
            <span>{releasingReport ? 'Releasing Reports...' : 'Certify & Release Term Reports'}</span>
          </button>
        </div>
      </div>

      {/* Internal & Cambridge Grading Schemes */}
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
                      onClick={() => {
                        setEditingSchemeId(sc.id);
                        setEditedBoundaries(sc.boundaries.map((b) => ({ ...b })));
                      }}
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
                            setEditedBoundaries(next);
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
                            setEditedBoundaries(next);
                          }}
                          className="col-span-2 px-2 py-1 border border-[#EAE7F0] rounded-lg text-xs"
                        />
                      </div>
                    ))}
                    <div className="flex justify-end gap-2 pt-2">
                      <button
                        type="button"
                        onClick={() => setEditingSchemeId(null)}
                        className="px-3 py-1 text-xs font-semibold text-[#777386]"
                      >
                        Cancel
                      </button>
                      <button
                        type="button"
                        onClick={handleSaveInternalScheme}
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

      {/* Examination Series & Versioned Thresholds + Release */}
      <div className="bg-white border border-[#EAE7F0] rounded-2xl p-5 shadow-2xs space-y-5">
        <h2 className="text-base font-extrabold text-[#24212D] flex items-center gap-2">
          <Award size={18} className="text-[#7655C9]" />
          <span>Cambridge Examination Series, Grade Thresholds &amp; Result Release</span>
        </h2>

        {/* Create Series Bar */}
        <form
          onSubmit={handleCreateSeries}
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

        {/* Selector Row */}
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

        {/* Selected Option Components + Thresholds */}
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

        {/* Register Custom Syllabus Option */}
        <form
          onSubmit={handleCreateOption}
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
      </div>
    </div>
  );
};

export default CambridgeAssessmentTab;
