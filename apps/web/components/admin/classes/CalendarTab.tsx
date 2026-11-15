'use client';

import React, { useState, useEffect } from 'react';
import { Calendar as CalendarIcon, Plus, CheckCircle2, AlertCircle, X, Clock, ArrowRight } from 'lucide-react';
import { fetchAPI } from '@/lib/api';

interface AcademicYearItem {
  id: string;
  year_name: string;
  start_date?: string;
  end_date?: string;
  is_active: boolean;
  terms_count: number;
}

interface TermItem {
  id: string;
  academic_year_id: string;
  name: string;
  start_date: string;
  end_date: string;
  status: string;
  cycle_code?: string;
  date_note?: string;
  is_current_session: boolean;
  year_name: string;
}

export const CalendarTab: React.FC = () => {
  const [years, setYears] = useState<AcademicYearItem[]>([]);
  const [terms, setTerms] = useState<TermItem[]>([]);
  const [loading, setLoading] = useState(true);

  // Selected year for terms view
  const [selectedYearId, setSelectedYearId] = useState<string>('');

  // Modals
  const [isYearModalOpen, setIsYearModalOpen] = useState(false);
  const [yearName, setYearName] = useState('');
  const [yearStart, setYearStart] = useState('2026-01-05');
  const [yearEnd, setYearEnd] = useState('2026-12-18');
  const [yearError, setYearError] = useState('');
  const [savingYear, setSavingYear] = useState(false);

  const [isTermModalOpen, setIsTermModalOpen] = useState(false);
  const [termName, setTermName] = useState('');
  const [termCycleCode, setTermCycleCode] = useState('');
  const [termStart, setTermStart] = useState('');
  const [termEnd, setTermEnd] = useState('');
  const [termDateNote, setTermDateNote] = useState('Term Opening to Vacation');
  const [termError, setTermError] = useState('');
  const [savingTerm, setSavingTerm] = useState(false);

  const loadCalendar = async () => {
    setLoading(true);
    try {
      const res = await fetchAPI<{ academicYears: AcademicYearItem[]; terms: TermItem[] }>('/admin/academic-calendar');
      const data = res.data;
      if (res.success && data) {
        setYears(data.academicYears || []);
        setTerms(data.terms || []);
        if (data.academicYears && data.academicYears.length > 0 && data.academicYears[0]) {
          setSelectedYearId((prev) => prev || data.academicYears[0].id);
        }
      }
    } catch (err) {
      console.warn('Failed to load academic calendar:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadCalendar();
  }, []);

  const handleSetActiveYear = async (yearId: string) => {
    try {
      const res = await fetchAPI<any>(`/admin/academic-years/${yearId}/active`, { method: 'PATCH' });
      if (res.success) {
        setYears((prev) => prev.map((y) => ({ ...y, is_active: y.id === yearId })));
      }
    } catch (err: any) {
      alert(err.message || 'Failed to set active year.');
    }
  };

  const handleSetActiveTerm = async (termId: string) => {
    try {
      const res = await fetchAPI<any>(`/admin/academic-terms/${termId}/active`, { method: 'PATCH' });
      if (res.success) {
        setTerms((prev) => prev.map((t) => ({ ...t, is_current_session: t.id === termId, status: t.id === termId ? 'in-progress' : t.status })));
      }
    } catch (err: any) {
      alert(err.message || 'Failed to set active term.');
    }
  };

  const handleCreateYear = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!yearName.trim() || !yearStart || !yearEnd) {
      setYearError('All fields are required.');
      return;
    }
    setSavingYear(true);
    setYearError('');

    try {
      const res = await fetchAPI<any>('/admin/academic-years', {
        method: 'POST',
        body: JSON.stringify({
          yearName: yearName.trim(),
          startDate: yearStart,
          endDate: yearEnd,
        }),
      });

      if (res.success) {
        setIsYearModalOpen(false);
        setYearName('');
        loadCalendar();
      } else {
        setYearError(res.error?.message || 'Failed to create academic year.');
      }
    } catch (err: any) {
      setYearError(err.message || 'Request failed.');
    } finally {
      setSavingYear(false);
    }
  };

  const handleCreateTerm = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!termName.trim() || !termStart || !termEnd) {
      setTermError('Term name, start date, and end date are required.');
      return;
    }
    setSavingTerm(true);
    setTermError('');

    try {
      const res = await fetchAPI<any>(`/admin/academic-years/${selectedYearId}/terms`, {
        method: 'POST',
        body: JSON.stringify({
          name: termName.trim(),
          startDate: termStart,
          endDate: termEnd,
          cycleCode: termCycleCode.trim() || null,
          dateNote: termDateNote.trim() || null,
        }),
      });

      if (res.success) {
        setIsTermModalOpen(false);
        setTermName('');
        setTermCycleCode('');
        setTermStart('');
        setTermEnd('');
        loadCalendar();
      } else {
        setTermError(res.error?.message || 'Failed to create term.');
      }
    } catch (err: any) {
      setTermError(err.message || 'Request failed.');
    } finally {
      setSavingTerm(false);
    }
  };

  const selectedYear = years.find((y) => y.id === selectedYearId) || years[0];
  const yearTerms = terms.filter((t) => t.academic_year_id === selectedYearId);

  return (
    <div className="space-y-6 animate-in fade-in duration-200">
      {/* Top Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-white p-6 rounded-2xl border border-[#EAE7F0] shadow-2xs">
        <div>
          <div className="flex items-center gap-2">
            <span className="w-8 h-8 rounded-xl bg-[var(--brand-soft,#F0EBFA)] text-[var(--brand-primary,#7655C9)] flex items-center justify-center font-bold">
              <CalendarIcon size={18} />
            </span>
            <h2 className="text-lg font-bold text-[#24212D]">
              Academic Calendar Management
            </h2>
          </div>
          <p className="text-xs text-[#777386] mt-1">
            Configure Academic Years, date boundaries, and Academic Terms with date overlap validation. Set the active session across all LMS modules.
          </p>
        </div>

        <button
          type="button"
          onClick={() => {
            setIsYearModalOpen(true);
            setYearError('');
          }}
          className="flex items-center gap-1.5 px-4 py-2.5 bg-[var(--brand-primary,#7655C9)] hover:bg-[var(--brand-strong,#6543B5)] text-white text-xs font-bold rounded-xl transition-all shadow-2xs shrink-0 cursor-pointer"
        >
          <Plus size={16} />
          <span>Add Academic Year</span>
        </button>
      </div>

      {/* Main Layout: Years List + Terms Panel */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Left Column: Academic Years */}
        <div className="bg-white rounded-2xl border border-[#EAE7F0] p-5 shadow-2xs space-y-3">
          <h3 className="text-xs font-bold uppercase tracking-wider text-[#24212D] flex items-center justify-between">
            <span>Academic Years</span>
            <span className="text-[11px] font-semibold text-[#777386]">{years.length} Total</span>
          </h3>

          <div className="space-y-2 pt-1">
            {years.map((y) => {
              const isSelected = y.id === selectedYearId;
              return (
                <div
                  key={y.id}
                  onClick={() => setSelectedYearId(y.id)}
                  className={`p-3.5 rounded-xl border transition-all cursor-pointer ${
                    isSelected
                      ? 'border-[var(--brand-primary,#7655C9)] bg-[var(--brand-soft,#F0EBFA)]/40 shadow-2xs'
                      : 'border-[#EAE7F0] hover:border-[#D1CADF] bg-white'
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <h4 className="text-xs font-bold text-[#24212D]">{y.year_name}</h4>
                      <p className="text-[10px] text-[#777386] mt-0.5">
                        {y.start_date && y.end_date ? `${y.start_date} → ${y.end_date}` : 'Calendar Dates Set'}
                      </p>
                    </div>

                    {y.is_active ? (
                      <span className="px-2 py-0.5 rounded-full text-[9px] font-bold bg-emerald-50 text-emerald-700 border border-emerald-200">
                        Current Active
                      </span>
                    ) : (
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          handleSetActiveYear(y.id);
                        }}
                        className="text-[10px] font-bold text-[var(--brand-primary,#7655C9)] hover:underline cursor-pointer"
                      >
                        Set Active
                      </button>
                    )}
                  </div>
                  <div className="flex items-center justify-between mt-2 pt-2 border-t border-[#F0EDF5] text-[10px] text-[#777386]">
                    <span>{y.terms_count || 0} Terms configured</span>
                    <span className="font-semibold text-[var(--brand-primary,#7655C9)] flex items-center gap-0.5">
                      Select <ArrowRight size={10} />
                    </span>
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* Right Column: Terms for Selected Year */}
        <div className="lg:col-span-2 bg-white rounded-2xl border border-[#EAE7F0] p-5 shadow-2xs space-y-4">
          <div className="flex items-center justify-between border-b border-[#F0EDF5] pb-4">
            <div>
              <h3 className="text-sm font-bold text-[#24212D]">
                Terms in {selectedYear?.year_name || 'Academic Year'}
              </h3>
              <p className="text-[11px] text-[#777386] mt-0.5">
                Session dates, cycle codes, and active in-progress status.
              </p>
            </div>

            <button
              type="button"
              onClick={() => {
                setIsTermModalOpen(true);
                setTermError('');
              }}
              className="flex items-center gap-1.5 px-3 py-1.5 bg-[var(--brand-primary,#7655C9)] hover:bg-[var(--brand-strong,#6543B5)] text-white text-xs font-bold rounded-xl transition-all shadow-2xs cursor-pointer"
            >
              <Plus size={14} />
              <span>Add Term</span>
            </button>
          </div>

          {yearTerms.length === 0 ? (
            <div className="py-12 text-center text-xs text-[#777386] bg-[#FAF9FD] rounded-xl border border-dashed border-[#EAE7F0]">
              No terms configured for this academic year yet. Click &ldquo;Add Term&rdquo; to define Term 1.
            </div>
          ) : (
            <div className="space-y-3">
              {yearTerms.map((term, idx) => (
                <div
                  key={term.id}
                  className={`p-4 rounded-xl border transition-all flex flex-col sm:flex-row sm:items-center justify-between gap-3 ${
                    term.is_current_session
                      ? 'border-2 border-[var(--brand-primary,#7655C9)] bg-[#FAF9FD] shadow-2xs'
                      : 'border-[#EAE7F0] bg-white'
                  }`}
                >
                  <div className="flex items-center gap-3">
                    <div
                      className={`w-9 h-9 rounded-xl flex items-center justify-center font-bold text-xs shrink-0 ${
                        term.is_current_session
                          ? 'bg-[var(--brand-primary,#7655C9)] text-white shadow-xs'
                          : 'bg-[var(--brand-soft,#F0EBFA)] text-[var(--brand-primary,#7655C9)]'
                      }`}
                    >
                      T{idx + 1}
                    </div>
                    <div>
                      <h4 className="text-xs font-bold text-[#24212D]">{term.name}</h4>
                      <p className="text-[11px] text-[#777386]">{term.cycle_code || 'Session Code'}</p>
                    </div>
                  </div>

                  <div className="text-xs">
                    <p className="font-semibold text-[#24212D]">
                      {term.start_date} → {term.end_date}
                    </p>
                    <p className="text-[10px] text-[#777386]">{term.date_note || 'Term Dates'}</p>
                  </div>

                  <div className="flex items-center gap-2">
                    {term.is_current_session ? (
                      <span className="px-2.5 py-1 bg-amber-50 text-amber-800 border border-amber-200 text-[10px] font-bold rounded-full">
                        Active In-Progress
                      </span>
                    ) : (
                      <button
                        type="button"
                        onClick={() => handleSetActiveTerm(term.id)}
                        className="px-2.5 py-1 bg-[#F7F6FA] hover:bg-[#EAE7F0] text-[#24212D] text-[10px] font-bold rounded-xl transition-colors cursor-pointer"
                      >
                        Set as Current Term
                      </button>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Add Year Modal */}
      {isYearModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/40 backdrop-blur-xs animate-in fade-in duration-200">
          <div className="bg-white rounded-2xl w-full max-w-md shadow-2xl border border-[#EAE7F0] overflow-hidden">
            <div className="flex items-center justify-between px-6 py-4 border-b border-[#EAE7F0]">
              <h3 className="text-sm font-bold text-[#24212D]">Add Academic Year</h3>
              <button
                type="button"
                onClick={() => setIsYearModalOpen(false)}
                className="p-1.5 text-[#777386] hover:text-[#24212D] rounded-lg"
              >
                <X size={16} />
              </button>
            </div>

            <form onSubmit={handleCreateYear} className="p-6 space-y-4">
              {yearError && (
                <div className="p-3 bg-red-50 border border-red-200 rounded-xl text-xs text-red-600 font-medium">
                  {yearError}
                </div>
              )}

              <div>
                <label className="block text-xs font-bold text-[#24212D] mb-1.5 uppercase tracking-wider">
                  Academic Year Name *
                </label>
                <input
                  type="text"
                  required
                  value={yearName}
                  onChange={(e) => setYearName(e.target.value)}
                  placeholder="e.g. Academic Year 2027"
                  className="w-full px-3.5 py-2 text-xs font-semibold text-[#24212D] bg-[#F7F6FA] border border-[#EAE7F0] rounded-xl outline-none focus:bg-white focus:border-[var(--brand-primary,#7655C9)]"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold text-[#24212D] mb-1.5 uppercase tracking-wider">
                    Start Date *
                  </label>
                  <input
                    type="date"
                    required
                    value={yearStart}
                    onChange={(e) => setYearStart(e.target.value)}
                    className="w-full px-3.5 py-2 text-xs text-[#24212D] bg-[#F7F6FA] border border-[#EAE7F0] rounded-xl outline-none focus:bg-white focus:border-[var(--brand-primary,#7655C9)]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-[#24212D] mb-1.5 uppercase tracking-wider">
                    End Date *
                  </label>
                  <input
                    type="date"
                    required
                    value={yearEnd}
                    onChange={(e) => setYearEnd(e.target.value)}
                    className="w-full px-3.5 py-2 text-xs text-[#24212D] bg-[#F7F6FA] border border-[#EAE7F0] rounded-xl outline-none focus:bg-white focus:border-[var(--brand-primary,#7655C9)]"
                  />
                </div>
              </div>

              <div className="flex items-center justify-end gap-3 pt-3 border-t border-[#EAE7F0]">
                <button
                  type="button"
                  onClick={() => setIsYearModalOpen(false)}
                  className="px-4 py-2 text-xs font-semibold text-[#777386] hover:bg-[#F7F6FA] rounded-xl cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={savingYear}
                  className="px-5 py-2 bg-[var(--brand-primary,#7655C9)] hover:bg-[var(--brand-strong,#6543B5)] text-white text-xs font-bold rounded-xl transition-all shadow-xs cursor-pointer disabled:opacity-50"
                >
                  {savingYear ? 'Creating...' : 'Create Year'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Add Term Modal */}
      {isTermModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/40 backdrop-blur-xs animate-in fade-in duration-200">
          <div className="bg-white rounded-2xl w-full max-w-md shadow-2xl border border-[#EAE7F0] overflow-hidden">
            <div className="flex items-center justify-between px-6 py-4 border-b border-[#EAE7F0]">
              <h3 className="text-sm font-bold text-[#24212D]">
                Add Term to {selectedYear?.year_name}
              </h3>
              <button
                type="button"
                onClick={() => setIsTermModalOpen(false)}
                className="p-1.5 text-[#777386] hover:text-[#24212D] rounded-lg"
              >
                <X size={16} />
              </button>
            </div>

            <form onSubmit={handleCreateTerm} className="p-6 space-y-4">
              {termError && (
                <div className="p-3 bg-red-50 border border-red-200 rounded-xl text-xs text-red-600 font-medium">
                  {termError}
                </div>
              )}

              <div>
                <label className="block text-xs font-bold text-[#24212D] mb-1.5 uppercase tracking-wider">
                  Term Name *
                </label>
                <input
                  type="text"
                  required
                  value={termName}
                  onChange={(e) => setTermName(e.target.value)}
                  placeholder="e.g. Term 1 (First Term)"
                  className="w-full px-3.5 py-2 text-xs font-semibold text-[#24212D] bg-[#F7F6FA] border border-[#EAE7F0] rounded-xl outline-none focus:bg-white focus:border-[var(--brand-primary,#7655C9)]"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-[#24212D] mb-1.5 uppercase tracking-wider">
                  Cycle Code
                </label>
                <input
                  type="text"
                  value={termCycleCode}
                  onChange={(e) => setTermCycleCode(e.target.value)}
                  placeholder="e.g. Cycle Code: 2026-T1"
                  className="w-full px-3.5 py-2 text-xs text-[#24212D] bg-[#F7F6FA] border border-[#EAE7F0] rounded-xl outline-none focus:bg-white focus:border-[var(--brand-primary,#7655C9)]"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold text-[#24212D] mb-1.5 uppercase tracking-wider">
                    Start Date *
                  </label>
                  <input
                    type="date"
                    required
                    value={termStart}
                    onChange={(e) => setTermStart(e.target.value)}
                    className="w-full px-3.5 py-2 text-xs text-[#24212D] bg-[#F7F6FA] border border-[#EAE7F0] rounded-xl outline-none focus:bg-white focus:border-[var(--brand-primary,#7655C9)]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-[#24212D] mb-1.5 uppercase tracking-wider">
                    End Date *
                  </label>
                  <input
                    type="date"
                    required
                    value={termEnd}
                    onChange={(e) => setTermEnd(e.target.value)}
                    className="w-full px-3.5 py-2 text-xs text-[#24212D] bg-[#F7F6FA] border border-[#EAE7F0] rounded-xl outline-none focus:bg-white focus:border-[var(--brand-primary,#7655C9)]"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-[#24212D] mb-1.5 uppercase tracking-wider">
                  Date Note
                </label>
                <input
                  type="text"
                  value={termDateNote}
                  onChange={(e) => setTermDateNote(e.target.value)}
                  placeholder="e.g. Opening to Vacation"
                  className="w-full px-3.5 py-2 text-xs text-[#24212D] bg-[#F7F6FA] border border-[#EAE7F0] rounded-xl outline-none focus:bg-white focus:border-[var(--brand-primary,#7655C9)]"
                />
              </div>

              <div className="flex items-center justify-end gap-3 pt-3 border-t border-[#EAE7F0]">
                <button
                  type="button"
                  onClick={() => setIsTermModalOpen(false)}
                  className="px-4 py-2 text-xs font-semibold text-[#777386] hover:bg-[#F7F6FA] rounded-xl cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={savingTerm}
                  className="px-5 py-2 bg-[var(--brand-primary,#7655C9)] hover:bg-[var(--brand-strong,#6543B5)] text-white text-xs font-bold rounded-xl transition-all shadow-xs cursor-pointer disabled:opacity-50"
                >
                  {savingTerm ? 'Creating...' : 'Create Term'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};

export default CalendarTab;
