'use client';

import React, { useState, useEffect, useCallback } from 'react';
import { Award, Lock, RefreshCw, Save, AlertTriangle } from 'lucide-react';
import { fetchAPI } from '@/lib/api';

interface CambridgeComponentDef {
  id: string;
  componentCode: string;
  title: string;
  maxRawMark: number;
  weightFactor: number;
  weightedMaxMark: number;
  isOptional: boolean;
}

interface CambridgeOptionMeta {
  id: string;
  subjectId: string;
  subjectName: string;
  subjectCode: string;
  qualificationType: string;
  optionCode: string;
  title: string;
  maxGradeCap?: string | null;
  pumEligible: boolean;
  schemeCode: string;
  components: CambridgeComponentDef[];
}

interface CambridgeMetaResponse {
  groups: { id: string; name: string }[];
  series: { id: string; name: string; series_code: string; status: string }[];
  options: CambridgeOptionMeta[];
}

interface CambridgeStudentEntry {
  studentId: string;
  fullName: string;
  email: string;
  entryId: string | null;
  resultStatus: string;
  isLocked: boolean;
  awardedGrade: string;
  totalWeightedMark: number | null;
  pumScore: number | null;
  fallbackAsAwarded: boolean;
  evaluationStatus: string;
  carryForwardValid: boolean;
  carryForwardWarning?: string;
  components: {
    componentId: string;
    componentCode: string;
    maxRawMark: number;
    weightFactor: number;
    rawMark: number | null;
    weightedMark: number | null;
    isAbsent: boolean;
  }[];
}

interface CambridgeRosterResponse {
  option: CambridgeOptionMeta;
  components: CambridgeComponentDef[];
  thresholdsConfigured: boolean;
  students: CambridgeStudentEntry[];
}

export const CambridgeMarksPanel: React.FC = () => {
  const [meta, setMeta] = useState<CambridgeMetaResponse>({ groups: [], series: [], options: [] });
  const [seriesId, setSeriesId] = useState('');
  const [optionId, setOptionId] = useState('');
  const [groupId, setGroupId] = useState('');
  const [roster, setRoster] = useState<CambridgeRosterResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [notice, setNotice] = useState<{ text: string; type: 'ok' | 'err' } | null>(null);

  // studentId -> componentId -> { rawMark: string, isAbsent: boolean }
  const [draftMarks, setDraftMarks] = useState<
    Record<string, Record<string, { rawMark: string; isAbsent: boolean }>>
  >({});

  const showNotice = (text: string, type: 'ok' | 'err' = 'ok') => {
    setNotice({ text, type });
    setTimeout(() => setNotice(null), 4500);
  };

  useEffect(() => {
    fetchAPI<CambridgeMetaResponse>('/teacher/marks/cambridge/meta')
      .then((res) => {
        if (res.success && res.data) {
          setMeta(res.data);
          if (res.data.series[0]) setSeriesId(res.data.series[0].id);
          if (res.data.options[0]) setOptionId(res.data.options[0].id);
          if (res.data.groups[0]) setGroupId(res.data.groups[0].id);
        }
      })
      .finally(() => setLoading(false));
  }, []);

  const hydrateDrafts = (students: CambridgeStudentEntry[]) => {
    const next: Record<string, Record<string, { rawMark: string; isAbsent: boolean }>> = {};
    for (const st of students) {
      next[st.studentId] = {};
      for (const c of st.components) {
        next[st.studentId][c.componentId] = {
          rawMark: c.rawMark !== null && c.rawMark !== undefined ? String(c.rawMark) : '',
          isAbsent: Boolean(c.isAbsent),
        };
      }
    }
    setDraftMarks(next);
  };

  const loadRoster = useCallback(async () => {
    if (!seriesId || !optionId || !groupId) {
      setRoster(null);
      return;
    }
    setLoading(true);
    try {
      const res = await fetchAPI<CambridgeRosterResponse>(
        `/teacher/marks/cambridge?seriesId=${encodeURIComponent(seriesId)}&optionId=${encodeURIComponent(optionId)}&groupId=${encodeURIComponent(groupId)}`
      );
      if (res.success && res.data) {
        setRoster(res.data);
        hydrateDrafts(res.data.students);
      } else {
        setRoster(null);
        showNotice(res.error?.message || 'Unable to load Cambridge candidate roster.', 'err');
      }
    } catch (err) {
      setRoster(null);
      showNotice(
        err instanceof Error ? err.message : 'Network error loading Cambridge candidate roster.',
        'err'
      );
    } finally {
      setLoading(false);
    }
  }, [groupId, optionId, seriesId]);

  useEffect(() => {
    loadRoster();
  }, [loadRoster]);

  const handleSave = async () => {
    if (!roster || !seriesId || !optionId || !groupId) return;
    const unlockedStudents = roster.students.filter((s) => !s.isLocked);
    if (unlockedStudents.length === 0) {
      showNotice('All candidates in this roster have locked/released results.', 'err');
      return;
    }

    for (const s of unlockedStudents) {
      const stuDraft = draftMarks[s.studentId] || {};
      for (const c of roster.components) {
        const cell = stuDraft[c.id];
        if (!cell || cell.isAbsent || cell.rawMark.trim() === '') continue;
        const parsed = Number(cell.rawMark);
        if (!Number.isFinite(parsed) || parsed < 0 || parsed > c.maxRawMark) {
          showNotice(
            `${s.fullName} (${c.componentCode}): mark must be between 0 and ${c.maxRawMark}.`,
            'err'
          );
          return;
        }
      }
    }

    const entries = unlockedStudents
      .map((s) => {
        const stuDraft = draftMarks[s.studentId] || {};
        const components = roster.components
          .map((c) => {
            const cell = stuDraft[c.id];
            if (!cell) return null;
            if (!cell.isAbsent && cell.rawMark.trim() === '') return null;
            return {
              componentId: c.id,
              rawMark: cell.isAbsent ? null : Number(cell.rawMark),
              isAbsent: Boolean(cell.isAbsent),
            };
          })
          .filter(Boolean);
        return components.length > 0 ? { studentId: s.studentId, components } : null;
      })
      .filter(Boolean);

    if (entries.length === 0) {
      showNotice('Enter at least one component mark or absence flag before saving.', 'err');
      return;
    }

    setSaving(true);
    try {
      const res = await fetchAPI<{ message?: string; roster?: CambridgeRosterResponse }>(
        '/teacher/marks/cambridge',
        {
          method: 'POST',
          body: JSON.stringify({
            examinationSeriesId: seriesId,
            syllabusOptionId: optionId,
            academicGroupId: groupId,
            entries,
          }),
        }
      );
      if (res.success) {
        showNotice(res.data?.message || 'Cambridge component marks saved.');
        if (res.data?.roster) {
          setRoster(res.data.roster);
          hydrateDrafts(res.data.roster.students);
        } else {
          await loadRoster();
        }
      } else {
        showNotice(res.error?.message || 'Failed to save Cambridge component marks.', 'err');
      }
    } catch (err) {
      showNotice(
        err instanceof Error ? err.message : 'Network error saving Cambridge component marks.',
        'err'
      );
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-5">
      {notice && (
        <div
          className={`px-4 py-3 rounded-xl text-xs font-semibold border ${
            notice.type === 'err'
              ? 'bg-rose-50 border-rose-200 text-rose-800'
              : 'bg-emerald-50 border-emerald-200 text-emerald-800'
          }`}
        >
          {notice.text}
        </div>
      )}

      {/* Filter Bar */}
      <div className="bg-white rounded-2xl p-4 sm:p-5 border border-[#EAE7F0] shadow-2xs grid grid-cols-1 sm:grid-cols-4 gap-3 items-end">
        <div>
          <label className="block text-[10px] font-bold uppercase text-[#64748B] mb-1">
            Examination Series
          </label>
          <select
            value={seriesId}
            onChange={(e) => setSeriesId(e.target.value)}
            className="w-full h-10 px-3 rounded-xl bg-[#F8F9FC] border border-[#EAE7F0] text-xs font-semibold text-[#1E1B4B]"
          >
            {meta.series.length === 0 ? (
              <option value="">No Examination Series Configured</option>
            ) : (
              meta.series.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.name} ({s.series_code})
                </option>
              ))
            )}
          </select>
        </div>

        <div className="sm:col-span-2">
          <label className="block text-[10px] font-bold uppercase text-[#64748B] mb-1">
            Cambridge Syllabus Option
          </label>
          <select
            value={optionId}
            onChange={(e) => setOptionId(e.target.value)}
            className="w-full h-10 px-3 rounded-xl bg-[#F8F9FC] border border-[#EAE7F0] text-xs font-semibold text-[#1E1B4B]"
          >
            {meta.options.length === 0 ? (
              <option value="">No Syllabus Options Assigned</option>
            ) : (
              meta.options.map((o) => (
                <option key={o.id} value={o.id}>
                  {o.subjectCode} • {o.qualificationType} [{o.optionCode}] — {o.title}
                </option>
              ))
            )}
          </select>
        </div>

        <div>
          <label className="block text-[10px] font-bold uppercase text-[#64748B] mb-1">
            Class Cohort
          </label>
          <select
            value={groupId}
            onChange={(e) => setGroupId(e.target.value)}
            className="w-full h-10 px-3 rounded-xl bg-[#F8F9FC] border border-[#EAE7F0] text-xs font-semibold text-[#1E1B4B]"
          >
            {meta.groups.length === 0 ? (
              <option value="">No Assigned Groups</option>
            ) : (
              meta.groups.map((g) => (
                <option key={g.id} value={g.id}>
                  {g.name}
                </option>
              ))
            )}
          </select>
        </div>
      </div>

      {/* Status Notice on Official Thresholds */}
      {roster && !roster.thresholdsConfigured && (
        <div className="p-3.5 rounded-xl bg-amber-50 border border-amber-200 text-xs text-amber-900 flex items-center gap-2.5">
          <AlertTriangle size={16} className="text-amber-600 shrink-0" />
          <span>
            Official Cambridge grade thresholds are not yet configured for this examination series and option. Component raw/weighted marks save safely as <strong>PENDING</strong> until Admin enters the official series thresholds.
          </span>
        </div>
      )}

      {/* Component Entry Grid */}
      <div className="bg-white rounded-2xl p-5 border border-[#EAE7F0] shadow-2xs space-y-4">
        {loading ? (
          <div className="py-12 text-center text-xs text-[#64748B] flex items-center justify-center gap-2">
            <RefreshCw size={16} className="animate-spin text-[#7655C9]" />
            <span>Loading Cambridge candidate papers...</span>
          </div>
        ) : !roster ? (
          <div className="py-12 text-center text-xs text-[#64748B]">
            Select an Examination Series, Syllabus Option, and assigned Class Cohort above.
          </div>
        ) : roster.components.length === 0 ? (
          <div className="py-12 text-center text-xs text-[#64748B]">
            Admin has not defined assessment components (papers) for <strong>{roster.option.title}</strong> yet.
          </div>
        ) : roster.students.length === 0 ? (
          <div className="py-12 text-center text-xs text-[#64748B]">
            No active students enrolled in this class cohort.
          </div>
        ) : (
          <>
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="bg-[#FAF9FD] text-[11px] font-bold uppercase text-[#7655C9] border-b border-[#EAE7F0]">
                    <th className="py-3 px-3">Candidate</th>
                    {roster.components.map((c) => (
                      <th key={c.id} className="py-3 px-3 text-center">
                        <div>Paper {c.componentCode}</div>
                        <div className="text-[10px] font-normal text-[#64748B]">
                          /{c.maxRawMark} (×{c.weightFactor})
                        </div>
                      </th>
                    ))}
                    <th className="py-3 px-3 text-center">Weighted</th>
                    <th className="py-3 px-3 text-center">Grade</th>
                    <th className="py-3 px-3 text-center">PUM</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#F0EDF5]">
                  {roster.students.map((st) => (
                    <tr key={st.studentId} className="hover:bg-[#FAF9FD]">
                      <td className="py-3 px-3">
                        <div className="font-bold text-[#1E1B4B] flex items-center gap-1.5">
                          <span>{st.fullName}</span>
                          {st.isLocked && (
                            <span title="Released & Locked">
                              <Lock size={12} className="text-emerald-600" />
                            </span>
                          )}
                        </div>
                        <div className="text-[10px] text-[#64748B]">{st.email}</div>
                        {!st.carryForwardValid && st.carryForwardWarning && (
                          <div className="text-[10px] text-rose-600 font-semibold mt-0.5">
                            {st.carryForwardWarning}
                          </div>
                        )}
                      </td>

                      {roster.components.map((c) => {
                        const cell = draftMarks[st.studentId]?.[c.id] || {
                          rawMark: '',
                          isAbsent: false,
                        };
                        return (
                          <td key={c.id} className="py-3 px-3 text-center">
                            <div className="flex flex-col items-center gap-1">
                              <input
                                type="number"
                                min={0}
                                max={c.maxRawMark}
                                step="0.5"
                                disabled={st.isLocked || cell.isAbsent}
                                value={cell.isAbsent ? '' : cell.rawMark}
                                onChange={(e) =>
                                  setDraftMarks((prev) => ({
                                    ...prev,
                                    [st.studentId]: {
                                      ...(prev[st.studentId] || {}),
                                      [c.id]: { ...cell, rawMark: e.target.value },
                                    },
                                  }))
                                }
                                placeholder={cell.isAbsent ? 'ABS' : `0-${c.maxRawMark}`}
                                className="w-20 h-8 px-2 text-center rounded-lg border border-[#EAE7F0] bg-[#FAF9FD] font-bold text-xs disabled:opacity-50"
                              />
                              <label className="inline-flex items-center gap-1 text-[10px] text-[#64748B] cursor-pointer">
                                <input
                                  type="checkbox"
                                  disabled={st.isLocked}
                                  checked={cell.isAbsent}
                                  onChange={(e) =>
                                    setDraftMarks((prev) => ({
                                      ...prev,
                                      [st.studentId]: {
                                        ...(prev[st.studentId] || {}),
                                        [c.id]: {
                                          rawMark: e.target.checked ? '' : cell.rawMark,
                                          isAbsent: e.target.checked,
                                        },
                                      },
                                    }))
                                  }
                                />
                                <span>Absent</span>
                              </label>
                            </div>
                          </td>
                        );
                      })}

                      <td className="py-3 px-3 text-center font-mono font-bold text-[#1E1B4B]">
                        {st.totalWeightedMark !== null ? st.totalWeightedMark : '—'}
                      </td>
                      <td className="py-3 px-3 text-center">
                        <span
                          className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-extrabold ${
                            st.awardedGrade === 'U'
                              ? 'bg-rose-100 text-rose-700'
                              : st.awardedGrade === 'PENDING'
                                ? 'bg-slate-100 text-slate-600'
                                : 'bg-emerald-100 text-emerald-800'
                          }`}
                        >
                          <Award size={11} />
                          <span>
                            {st.awardedGrade}
                            {st.fallbackAsAwarded ? ' (AS)' : ''}
                          </span>
                        </span>
                      </td>
                      <td className="py-3 px-3 text-center font-mono font-bold text-[#7655C9]">
                        {st.pumScore !== null ? st.pumScore : '—'}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <div className="flex justify-end pt-3 border-t border-[#F0EDF5]">
              <button
                type="button"
                disabled={saving}
                onClick={handleSave}
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#7655C9] hover:bg-[#6543B5] text-white text-xs font-bold shadow-sm disabled:opacity-50"
              >
                {saving ? <RefreshCw size={14} className="animate-spin" /> : <Save size={14} />}
                <span>{saving ? 'Saving Components...' : 'Save Cambridge Component Marks'}</span>
              </button>
            </div>
          </>
        )}
      </div>
    </div>
  );
};

export default CambridgeMarksPanel;
