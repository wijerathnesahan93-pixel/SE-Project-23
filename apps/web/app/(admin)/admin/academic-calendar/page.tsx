'use client';

import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Calendar, CheckCircle2, ArrowRightCircle, Plus, RefreshCw, AlertCircle, Trash2 } from 'lucide-react';
import { fetchAPI } from '@/lib/api';

interface AcademicYearRow {
  id: string;
  year_name: string;
  start_date: string | null;
  end_date: string | null;
  is_active: boolean;
  terms_count: number;
}

interface AcademicTermRow {
  id: string;
  academic_year_id: string;
  name: string;
  start_date: string;
  end_date: string;
  status: string;
  cycle_code: string | null;
  date_note: string | null;
  is_current_session: boolean;
  year_name: string;
}

interface ClassCohortSummary {
  id: string;
  name: string;
  students?: Array<{ id: string; firstName?: string; lastName?: string; fullName?: string; email?: string }>;
}

interface PromotionRecord {
  id: string;
  student_name: string;
  from_year_name: string;
  to_year_name: string;
  from_group_name: string;
  to_group_name: string | null;
  outcome: string;
  promoted_at: string;
}

export default function AdminAcademicCalendarPage() {
  const [activeTab, setActiveTab] = useState<'calendar' | 'promotions'>('calendar');
  const [years, setYears] = useState<AcademicYearRow[]>([]);
  const [terms, setTerms] = useState<AcademicTermRow[]>([]);
  const [classes, setClasses] = useState<ClassCohortSummary[]>([]);
  const [promotions, setPromotions] = useState<PromotionRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [notice, setNotice] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  // Create Academic Year form
  const [yearName, setYearName] = useState('');
  const [yearStart, setYearStart] = useState('');
  const [yearEnd, setYearEnd] = useState('');
  const [savingYear, setSavingYear] = useState(false);

  // Create Institutional Term form
  const [selectedYearId, setSelectedYearId] = useState('');
  const [termName, setTermName] = useState('Term 1');
  const [termStart, setTermStart] = useState('');
  const [termEnd, setTermEnd] = useState('');
  const [termCycle, setTermCycle] = useState('');
  const [savingTerm, setSavingTerm] = useState(false);

  // Batch Promotion form
  const [fromYearId, setFromYearId] = useState('');
  const [toYearId, setToYearId] = useState('');
  const [fromGroupId, setFromGroupId] = useState('');
  const [toGroupId, setToGroupId] = useState('');
  const [outcome, setOutcome] = useState<'PROMOTED' | 'RETAINED' | 'GRADUATED'>('PROMOTED');
  const [selectedStudentIds, setSelectedStudentIds] = useState<string[]>([]);
  const [submittingPromo, setSubmittingPromo] = useState(false);

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const [calRes, clsRes, prmRes] = await Promise.all([
        fetchAPI<{ academicYears: AcademicYearRow[]; terms: AcademicTermRow[] }>('/admin/academic-calendar'),
        fetchAPI<{ cohorts?: ClassCohortSummary[]; classes?: ClassCohortSummary[] } | ClassCohortSummary[]>('/admin/classes'),
        fetchAPI<{ promotions: PromotionRecord[] }>('/admin/promotions'),
      ]);

      if (calRes.success && calRes.data) {
        const loadedYears = Array.isArray(calRes.data.academicYears) ? calRes.data.academicYears : [];
        const loadedTerms = Array.isArray(calRes.data.terms) ? calRes.data.terms : [];
        setYears(loadedYears);
        setTerms(loadedTerms);

        const activeYear = loadedYears.find((y) => y.is_active) || loadedYears[0];
        if (activeYear) {
          setSelectedYearId((prev) => prev || activeYear.id);
          setFromYearId((prev) => prev || activeYear.id);
        }
        const otherYear = loadedYears.find((y) => y.id !== activeYear?.id);
        if (otherYear) {
          setToYearId((prev) => prev || otherYear.id);
        }
      }

      if (clsRes.success && clsRes.data) {
        const classList = Array.isArray(clsRes.data)
          ? clsRes.data
          : Array.isArray(clsRes.data.cohorts)
            ? clsRes.data.cohorts
            : Array.isArray(clsRes.data.classes)
              ? clsRes.data.classes
              : [];
        setClasses(classList);
        if (classList.length > 0) {
          setFromGroupId((prev) => prev || classList[0].id);
        }
      }

      if (prmRes.success && prmRes.data?.promotions) {
        setPromotions(prmRes.data.promotions);
      }
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  const filteredTerms = useMemo(
    () => terms.filter((t) => !selectedYearId || t.academic_year_id === selectedYearId),
    [terms, selectedYearId]
  );

  const sourceStudents = useMemo(() => {
    const grp = classes.find((c) => c.id === fromGroupId);
    return grp?.students || [];
  }, [classes, fromGroupId]);

  const handleCreateYear = async (e: React.FormEvent) => {
    e.preventDefault();
    setNotice(null);
    if (!yearStart || !yearEnd || new Date(yearStart) >= new Date(yearEnd)) {
      setNotice({ type: 'error', text: 'Academic year start date must be earlier than end date.' });
      return;
    }
    setSavingYear(true);
    try {
      const res = await fetchAPI('/admin/academic-years', {
        method: 'POST',
        body: JSON.stringify({ yearName, startDate: yearStart, endDate: yearEnd }),
      });
      if (!res.success) {
        setNotice({ type: 'error', text: res.error?.message || 'Failed to create academic year.' });
        return;
      }
      setYearName('');
      setYearStart('');
      setYearEnd('');
      setNotice({ type: 'success', text: 'Academic year created successfully.' });
      await loadData();
    } finally {
      setSavingYear(false);
    }
  };

  const handleActivateYear = async (id: string) => {
    setNotice(null);
    const res = await fetchAPI(`/admin/academic-years/${id}/active`, { method: 'PATCH', body: JSON.stringify({}) });
    if (!res.success) {
      setNotice({ type: 'error', text: res.error?.message || 'Failed to activate academic year.' });
      return;
    }
    window.dispatchEvent(new Event('lpf:academic-term-updated'));
    setNotice({ type: 'success', text: 'Active academic year updated.' });
    await loadData();
  };

  const handleDeleteYear = async (year: AcademicYearRow) => {
    if (!window.confirm(`Delete academic year "${year.year_name}"? Only empty, inactive years can be deleted.`)) {
      return;
    }
    setNotice(null);
    const res = await fetchAPI(`/admin/academic-years/${year.id}`, { method: 'DELETE' });
    if (!res.success) {
      setNotice({ type: 'error', text: res.error?.message || 'Failed to delete academic year.' });
      return;
    }
    if (selectedYearId === year.id) setSelectedYearId('');
    setNotice({ type: 'success', text: `Academic year "${year.year_name}" deleted.` });
    await loadData();
  };

  const handleCreateTerm = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedYearId) return;
    setNotice(null);
    if (!termStart || !termEnd || new Date(termStart) >= new Date(termEnd)) {
      setNotice({ type: 'error', text: 'Term start date must be earlier than end date.' });
      return;
    }
    setSavingTerm(true);
    try {
      const res = await fetchAPI(`/admin/academic-years/${selectedYearId}/terms`, {
        method: 'POST',
        body: JSON.stringify({
          name: termName,
          startDate: termStart,
          endDate: termEnd,
          cycleCode: termCycle || null,
        }),
      });
      if (!res.success) {
        setNotice({ type: 'error', text: res.error?.message || 'Failed to create institutional term.' });
        return;
      }
      setTermStart('');
      setTermEnd('');
      setTermCycle('');
      setNotice({ type: 'success', text: 'Institutional term created for all classes.' });
      await loadData();
    } finally {
      setSavingTerm(false);
    }
  };

  const handleActivateTerm = async (id: string) => {
    setNotice(null);
    const res = await fetchAPI(`/admin/academic-terms/${id}/active`, { method: 'PATCH', body: JSON.stringify({}) });
    if (!res.success) {
      setNotice({ type: 'error', text: res.error?.message || 'Failed to activate term.' });
      return;
    }
    window.dispatchEvent(new Event('lpf:academic-term-updated'));
    setNotice({ type: 'success', text: 'Active institutional term updated.' });
    await loadData();
  };

  const handleDeleteTerm = async (term: AcademicTermRow) => {
    if (!window.confirm(`Delete "${term.name}"? This is only allowed if no assignments, exam marks, or term reports use it.`)) {
      return;
    }
    setNotice(null);
    const res = await fetchAPI(`/admin/academic-terms/${term.id}`, { method: 'DELETE' });
    if (!res.success) {
      setNotice({ type: 'error', text: res.error?.message || 'Failed to delete term.' });
      return;
    }
    window.dispatchEvent(new Event('lpf:academic-term-updated'));
    setNotice({ type: 'success', text: `Term "${term.name}" deleted successfully.` });
    await loadData();
  };

  const toggleStudent = (id: string) => {
    setSelectedStudentIds((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));
  };

  const handlePromoteSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!fromYearId || !toYearId || !fromGroupId || selectedStudentIds.length === 0) {
      setNotice({ type: 'error', text: 'Select source/target academic years, source class, and at least one student.' });
      return;
    }
    setNotice(null);
    setSubmittingPromo(true);
    try {
      const res = await fetchAPI<{ message?: string }>('/admin/promotions', {
        method: 'POST',
        body: JSON.stringify({
          fromAcademicYearId: fromYearId,
          toAcademicYearId: toYearId,
          fromGroupId,
          toGroupId: outcome === 'GRADUATED' ? null : toGroupId || null,
          decisions: selectedStudentIds.map((studentId) => ({
            studentId,
            outcome,
            toGroupId: outcome === 'GRADUATED' ? null : toGroupId || null,
          })),
        }),
      });
      if (!res.success) {
        setNotice({ type: 'error', text: res.error?.message || 'Promotion failed.' });
        return;
      }
      setSelectedStudentIds([]);
      setNotice({ type: 'success', text: res.data?.message || 'Students promoted successfully.' });
      await loadData();
    } finally {
      setSubmittingPromo(false);
    }
  };

  return (
    <div className="p-4 sm:p-6 max-w-6xl mx-auto space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold text-[#24212D] flex items-center gap-2">
            <Calendar className="w-5 h-5 text-[var(--brand-primary,#7655C9)]" />
            Academic Calendar &amp; Promotions
          </h1>
          <p className="text-xs text-[#777386] mt-0.5">
            Manage shared institutional academic years, terms (Term 1–3 for all classes), and year-end batch student promotions.
          </p>
        </div>
        <button
          type="button"
          onClick={() => void loadData()}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-[#EAE7F0] bg-white text-xs font-medium text-[#24212D] hover:bg-[#F7F6FA]"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
          Refresh
        </button>
      </div>

      {notice && (
        <div
          className={`flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs font-medium border ${
            notice.type === 'success'
              ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
              : 'bg-rose-50 border-rose-200 text-rose-800'
          }`}
        >
          {notice.type === 'success' ? <CheckCircle2 className="w-4 h-4 shrink-0" /> : <AlertCircle className="w-4 h-4 shrink-0" />}
          <span>{notice.text}</span>
        </div>
      )}

      <div className="flex gap-2 border-b border-[#EAE7F0]">
        <button
          type="button"
          onClick={() => setActiveTab('calendar')}
          className={`px-4 py-2 text-xs font-semibold border-b-2 transition-colors ${
            activeTab === 'calendar'
              ? 'border-[var(--brand-primary,#7655C9)] text-[var(--brand-primary,#7655C9)]'
              : 'border-transparent text-[#777386] hover:text-[#24212D]'
          }`}
        >
          Academic Years &amp; Shared Terms
        </button>
        <button
          type="button"
          onClick={() => setActiveTab('promotions')}
          className={`px-4 py-2 text-xs font-semibold border-b-2 transition-colors ${
            activeTab === 'promotions'
              ? 'border-[var(--brand-primary,#7655C9)] text-[var(--brand-primary,#7655C9)]'
              : 'border-transparent text-[#777386] hover:text-[#24212D]'
          }`}
        >
          Batch Student Promotions
        </button>
      </div>

      {activeTab === 'calendar' ? (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          {/* Academic Years Card */}
          <div className="bg-white border border-[#EAE7F0] rounded-2xl p-5 space-y-4">
            <h2 className="text-sm font-bold text-[#24212D]">Academic Years</h2>

            <form onSubmit={handleCreateYear} className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
              <input
                type="text"
                required
                placeholder="e.g. Academic Year 2027"
                value={yearName}
                onChange={(e) => setYearName(e.target.value)}
                className="sm:col-span-3 px-3 py-2 text-xs rounded-lg border border-[#EAE7F0] focus:outline-none focus:ring-2 focus:ring-[var(--brand-primary,#7655C9)]/30"
              />
              <input
                type="date"
                required
                value={yearStart}
                onChange={(e) => setYearStart(e.target.value)}
                className="px-3 py-2 text-xs rounded-lg border border-[#EAE7F0]"
              />
              <input
                type="date"
                required
                value={yearEnd}
                onChange={(e) => setYearEnd(e.target.value)}
                className="px-3 py-2 text-xs rounded-lg border border-[#EAE7F0]"
              />
              <button
                type="submit"
                disabled={savingYear}
                className="inline-flex items-center justify-center gap-1 px-3 py-2 rounded-lg bg-[var(--brand-primary,#7655C9)] text-white text-xs font-semibold hover:opacity-90 disabled:opacity-60"
              >
                <Plus className="w-3.5 h-3.5" />
                Add Year
              </button>
            </form>

            <div className="space-y-2 pt-2">
              {years.map((y) => (
                <div
                  key={y.id}
                  onClick={() => setSelectedYearId(y.id)}
                  className={`flex items-center justify-between gap-2 p-3 rounded-xl border cursor-pointer transition-colors ${
                    selectedYearId === y.id
                      ? 'border-[var(--brand-primary,#7655C9)] bg-[var(--brand-soft,#F0EBFA)]/50'
                      : 'border-[#EAE7F0] hover:bg-[#F7F6FA]'
                  }`}
                >
                  <div>
                    <p className="text-xs font-bold text-[#24212D]">{y.year_name}</p>
                    <p className="text-[11px] text-[#777386]">
                      {y.start_date || '—'} to {y.end_date || '—'} · {y.terms_count} terms
                    </p>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    {y.is_active ? (
                      <span className="px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-700 text-[10px] font-bold">
                        ACTIVE
                      </span>
                    ) : (
                      <>
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            void handleActivateYear(y.id);
                          }}
                          className="px-2.5 py-1 rounded-lg border border-[#EAE7F0] bg-white text-[10px] font-semibold text-[#24212D] hover:border-[var(--brand-primary,#7655C9)]"
                        >
                          Set Active
                        </button>
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            void handleDeleteYear(y);
                          }}
                          title={`Delete ${y.year_name}`}
                          aria-label={`Delete ${y.year_name}`}
                          className="p-1.5 rounded-lg border border-[#EAE7F0] bg-white text-[#777386] hover:text-rose-600 hover:border-rose-200 hover:bg-rose-50 transition-colors"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </>
                    )}
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Institutional Terms Card */}
          <div className="bg-white border border-[#EAE7F0] rounded-2xl p-5 space-y-4">
            <h2 className="text-sm font-bold text-[#24212D]">Shared Institutional Terms</h2>
            <p className="text-[11px] text-[#777386]">
              Terms created here apply automatically to all classes inside the selected academic year.
            </p>

            <form onSubmit={handleCreateTerm} className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              <input
                type="text"
                required
                placeholder="Term 1 / Term 2 / Term 3"
                value={termName}
                onChange={(e) => setTermName(e.target.value)}
                className="px-3 py-2 text-xs rounded-lg border border-[#EAE7F0]"
              />
              <input
                type="text"
                placeholder="Cycle Code (optional)"
                value={termCycle}
                onChange={(e) => setTermCycle(e.target.value)}
                className="px-3 py-2 text-xs rounded-lg border border-[#EAE7F0]"
              />
              <input
                type="date"
                required
                value={termStart}
                onChange={(e) => setTermStart(e.target.value)}
                className="px-3 py-2 text-xs rounded-lg border border-[#EAE7F0]"
              />
              <input
                type="date"
                required
                value={termEnd}
                onChange={(e) => setTermEnd(e.target.value)}
                className="px-3 py-2 text-xs rounded-lg border border-[#EAE7F0]"
              />
              <button
                type="submit"
                disabled={savingTerm || !selectedYearId}
                className="sm:col-span-2 inline-flex items-center justify-center gap-1 px-3 py-2 rounded-lg bg-[var(--brand-primary,#7655C9)] text-white text-xs font-semibold hover:opacity-90 disabled:opacity-60"
              >
                <Plus className="w-3.5 h-3.5" />
                Add Shared Term
              </button>
            </form>

            <div className="space-y-2 pt-2">
              {filteredTerms.length === 0 ? (
                <p className="text-xs text-[#777386] text-center py-4">No terms configured for this year yet.</p>
              ) : (
                filteredTerms.map((t) => (
                  <div key={t.id} className="flex items-center justify-between gap-2 p-3 rounded-xl border border-[#EAE7F0]">
                    <div>
                      <p className="text-xs font-bold text-[#24212D]">{t.name}</p>
                      <p className="text-[11px] text-[#777386]">
                        {t.start_date} – {t.end_date} ({t.status})
                      </p>
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      {t.is_current_session ? (
                        <span className="px-2 py-0.5 rounded-full bg-purple-100 text-[var(--brand-primary,#7655C9)] text-[10px] font-bold">
                          CURRENT
                        </span>
                      ) : (
                        <button
                          type="button"
                          onClick={() => void handleActivateTerm(t.id)}
                          className="px-2.5 py-1 rounded-lg border border-[#EAE7F0] bg-white text-[10px] font-semibold text-[#24212D] hover:border-[var(--brand-primary,#7655C9)]"
                        >
                          Set Current
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => void handleDeleteTerm(t)}
                        title={`Delete ${t.name}`}
                        aria-label={`Delete ${t.name}`}
                        className="p-1.5 rounded-lg border border-[#EAE7F0] bg-white text-[#777386] hover:text-rose-600 hover:border-rose-200 hover:bg-rose-50 transition-colors"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      ) : (
        <div className="space-y-6">
          <form onSubmit={handlePromoteSubmit} className="bg-white border border-[#EAE7F0] rounded-2xl p-5 space-y-4">
            <h2 className="text-sm font-bold text-[#24212D] flex items-center gap-2">
              <ArrowRightCircle className="w-4 h-4 text-[var(--brand-primary,#7655C9)]" />
              Promote Students to Next Academic Year
            </h2>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
              <select
                value={fromYearId}
                onChange={(e) => setFromYearId(e.target.value)}
                className="px-3 py-2 text-xs rounded-lg border border-[#EAE7F0] bg-white"
              >
                <option value="">From Year…</option>
                {years.map((y) => (
                  <option key={y.id} value={y.id}>{y.year_name}</option>
                ))}
              </select>

              <select
                value={fromGroupId}
                onChange={(e) => {
                  setFromGroupId(e.target.value);
                  setSelectedStudentIds([]);
                }}
                className="px-3 py-2 text-xs rounded-lg border border-[#EAE7F0] bg-white"
              >
                <option value="">From Class…</option>
                {classes.map((c) => (
                  <option key={c.id} value={c.id}>{c.name}</option>
                ))}
              </select>

              <select
                value={toYearId}
                onChange={(e) => setToYearId(e.target.value)}
                className="px-3 py-2 text-xs rounded-lg border border-[#EAE7F0] bg-white"
              >
                <option value="">To Year…</option>
                {years.map((y) => (
                  <option key={y.id} value={y.id}>{y.year_name}</option>
                ))}
              </select>

              <select
                value={outcome}
                onChange={(e) => setOutcome(e.target.value as 'PROMOTED' | 'RETAINED' | 'GRADUATED')}
                className="px-3 py-2 text-xs rounded-lg border border-[#EAE7F0] bg-white"
              >
                <option value="PROMOTED">Promote</option>
                <option value="RETAINED">Retain / Repeat</option>
                <option value="GRADUATED">Graduate</option>
              </select>

              <select
                disabled={outcome === 'GRADUATED'}
                value={toGroupId}
                onChange={(e) => setToGroupId(e.target.value)}
                className="px-3 py-2 text-xs rounded-lg border border-[#EAE7F0] bg-white disabled:opacity-50"
              >
                <option value="">To Class…</option>
                {classes.map((c) => (
                  <option key={c.id} value={c.id}>{c.name}</option>
                ))}
              </select>
            </div>

            <div className="border border-[#EAE7F0] rounded-xl p-3 max-h-60 overflow-y-auto space-y-1.5">
              {sourceStudents.length === 0 ? (
                <p className="text-xs text-[#777386] text-center py-4">No active students in the selected source class.</p>
              ) : (
                sourceStudents.map((st) => {
                  const name = st.fullName || `${st.firstName || ''} ${st.lastName || ''}`.trim() || st.email || st.id;
                  return (
                    <label key={st.id} className="flex items-center gap-2.5 p-2 rounded-lg hover:bg-[#F7F6FA] cursor-pointer text-xs">
                      <input
                        type="checkbox"
                        checked={selectedStudentIds.includes(st.id)}
                        onChange={() => toggleStudent(st.id)}
                      />
                      <span className="font-medium text-[#24212D]">{name}</span>
                      {st.email && <span className="text-[#777386] text-[11px]">{st.email}</span>}
                    </label>
                  );
                })
              )}
            </div>

            <button
              type="submit"
              disabled={submittingPromo || selectedStudentIds.length === 0}
              className="px-4 py-2 rounded-lg bg-[var(--brand-primary,#7655C9)] text-white text-xs font-semibold hover:opacity-90 disabled:opacity-60"
            >
              Execute Batch Promotion ({selectedStudentIds.length} selected)
            </button>
          </form>

          <div className="bg-white border border-[#EAE7F0] rounded-2xl p-5">
            <h3 className="text-sm font-bold text-[#24212D] mb-3">Recent Promotion History</h3>
            {promotions.length === 0 ? (
              <p className="text-xs text-[#777386]">No promotion records yet.</p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-xs">
                  <thead>
                    <tr className="text-left text-[#777386] border-b border-[#EAE7F0]">
                      <th className="py-2 pr-3">Student</th>
                      <th className="py-2 pr-3">From</th>
                      <th className="py-2 pr-3">To</th>
                      <th className="py-2 pr-3">Outcome</th>
                    </tr>
                  </thead>
                  <tbody>
                    {promotions.map((p) => (
                      <tr key={p.id} className="border-b border-[#EAE7F0]/60">
                        <td className="py-2 pr-3 font-medium text-[#24212D]">{p.student_name}</td>
                        <td className="py-2 pr-3 text-[#777386]">{p.from_year_name} · {p.from_group_name}</td>
                        <td className="py-2 pr-3 text-[#777386]">{p.to_year_name} · {p.to_group_name || '—'}</td>
                        <td className="py-2 pr-3 font-semibold">{p.outcome}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
