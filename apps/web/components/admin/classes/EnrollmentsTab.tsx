'use client';

import React, { useState, useEffect, useMemo } from 'react';
import { GraduationCap, Plus, Search, Filter, AlertTriangle, RotateCcw, X, CheckCircle2 } from 'lucide-react';
import { fetchAPI } from '@/lib/api';

interface EnrollmentRow {
  id: string;
  student_id: string;
  subject_id: string;
  academic_year_id: string;
  status: 'ACTIVE' | 'WITHDRAWN';
  withdrawn_at?: string;
  created_at: string;
  first_name: string;
  last_name: string;
  email: string;
  subject_name: string;
  subject_code: string;
  key_stage?: string;
  class_id?: string;
  class_name?: string;
  year_name?: string;
}

export const EnrollmentsTab: React.FC = () => {
  const [enrollments, setEnrollments] = useState<EnrollmentRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<'ALL' | 'ACTIVE' | 'WITHDRAWN'>('ALL');

  // Enrol modal state
  const [isEnrolModalOpen, setIsEnrolModalOpen] = useState(false);
  const [allStudents, setAllStudents] = useState<any[]>([]);
  const [allSubjects, setAllSubjects] = useState<any[]>([]);
  const [selectedStudentId, setSelectedStudentId] = useState('');
  const [selectedSubjectId, setSelectedSubjectId] = useState('');
  const [enrolError, setEnrolError] = useState('');
  const [enrolSuccess, setEnrolSuccess] = useState('');
  const [savingEnrol, setSavingEnrol] = useState(false);

  // Withdraw confirm modal
  const [withdrawingRow, setWithdrawingRow] = useState<EnrollmentRow | null>(null);
  const [withdrawing, setWithdrawing] = useState(false);

  const loadEnrollments = async () => {
    setLoading(true);
    try {
      const res = await fetchAPI<{ enrollments: EnrollmentRow[] }>('/admin/enrollments');
      if (res.success && Array.isArray(res.data?.enrollments)) {
        setEnrollments(res.data.enrollments);
      }
    } catch (err) {
      console.warn('Failed to load enrollments:', err);
    } finally {
      setLoading(false);
    }
  };

  const loadMeta = async () => {
    try {
      const [stuRes, subRes] = await Promise.all([
        fetchAPI<any>('/admin/users?role=STUDENT'),
        fetchAPI<any>('/admin/subjects'),
      ]);
      if (stuRes.success && Array.isArray(stuRes.data?.users)) {
        setAllStudents(stuRes.data.users);
      }
      if (subRes.success && Array.isArray(subRes.data?.subjects)) {
        setAllSubjects(subRes.data.subjects);
      }
    } catch (err) {
      console.warn('Failed to load metadata:', err);
    }
  };

  useEffect(() => {
    loadEnrollments();
    loadMeta();
  }, []);

  const handleEnrolSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedStudentId || !selectedSubjectId) {
      setEnrolError('Please select both a student and a subject.');
      return;
    }
    setSavingEnrol(true);
    setEnrolError('');

    try {
      const res = await fetchAPI<any>('/admin/enrollments/enrol', {
        method: 'POST',
        body: JSON.stringify({
          studentId: selectedStudentId,
          subjectId: selectedSubjectId,
        }),
      });

      if (res.success) {
        setIsEnrolModalOpen(false);
        setSelectedStudentId('');
        setSelectedSubjectId('');
        loadEnrollments();
      } else {
        setEnrolError(res.error?.message || 'Failed to enrol student.');
      }
    } catch (err: any) {
      setEnrolError(err.message || 'Request failed.');
    } finally {
      setSavingEnrol(false);
    }
  };

  const handleWithdrawConfirm = async () => {
    if (!withdrawingRow) return;
    setWithdrawing(true);

    try {
      const res = await fetchAPI<any>('/admin/enrollments/withdraw', {
        method: 'POST',
        body: JSON.stringify({
          studentId: withdrawingRow.student_id,
          subjectId: withdrawingRow.subject_id,
        }),
      });

      if (res.success) {
        setWithdrawingRow(null);
        loadEnrollments();
      } else {
        alert(res.error?.message || 'Withdrawal failed.');
      }
    } catch (err: any) {
      alert(err.message || 'Withdrawal request failed.');
    } finally {
      setWithdrawing(false);
    }
  };

  const handleReactivate = async (row: EnrollmentRow) => {
    try {
      const res = await fetchAPI<any>('/admin/enrollments/enrol', {
        method: 'POST',
        body: JSON.stringify({
          studentId: row.student_id,
          subjectId: row.subject_id,
        }),
      });
      if (res.success) {
        loadEnrollments();
      }
    } catch (err: any) {
      alert(err.message || 'Reactivation failed.');
    }
  };

  const filteredEnrollments = useMemo(() => {
    return enrollments.filter((r) => {
      const q = search.toLowerCase().trim();
      const matchSearch =
        !q ||
        r.first_name.toLowerCase().includes(q) ||
        r.last_name.toLowerCase().includes(q) ||
        r.email.toLowerCase().includes(q) ||
        r.subject_name.toLowerCase().includes(q) ||
        r.subject_code.toLowerCase().includes(q) ||
        (r.class_name && r.class_name.toLowerCase().includes(q));

      const matchStatus =
        statusFilter === 'ALL' || r.status === statusFilter;

      return matchSearch && matchStatus;
    });
  }, [enrollments, search, statusFilter]);

  return (
    <div className="space-y-6 animate-in fade-in duration-200">
      {/* Top Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-white p-6 rounded-2xl border border-[#EAE7F0] shadow-2xs">
        <div>
          <div className="flex items-center gap-2">
            <span className="w-8 h-8 rounded-xl bg-[var(--brand-soft,#F0EBFA)] text-[var(--brand-primary,#7655C9)] flex items-center justify-center font-bold">
              <GraduationCap size={18} />
            </span>
            <h2 className="text-lg font-bold text-[#24212D]">
              Student Subject Enrollments & Rosters
            </h2>
          </div>
          <p className="text-xs text-[#777386] mt-1">
            Individually manage subject enrollments per student. Students only access enrolled subjects; withdrawals preserve all past marks and history.
          </p>
        </div>

        <button
          type="button"
          onClick={() => {
            setIsEnrolModalOpen(true);
            setEnrolError('');
          }}
          className="flex items-center gap-1.5 px-4 py-2.5 bg-[var(--brand-primary,#7655C9)] hover:bg-[var(--brand-strong,#6543B5)] text-white text-xs font-bold rounded-xl transition-all shadow-2xs shrink-0 cursor-pointer"
        >
          <Plus size={16} />
          <span>Enrol Student in Subject</span>
        </button>
      </div>

      {/* Filters Bar */}
      <div className="flex flex-col sm:flex-row items-center gap-3 bg-white p-4 rounded-2xl border border-[#EAE7F0] shadow-2xs">
        <div className="w-full sm:flex-1 flex items-center gap-2 px-3.5 py-2 bg-[#F7F6FA] border border-[#EAE7F0] rounded-xl focus-within:bg-white focus-within:border-[var(--brand-primary,#7655C9)] transition-all">
          <Search size={15} className="text-[#777386]" />
          <input
            type="text"
            placeholder="Search by student name, email, subject, or cohort..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="w-full bg-transparent border-none outline-none text-xs text-[#24212D] placeholder-[#777386]"
          />
        </div>

        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value as any)}
          className="px-3 py-2 bg-[#F7F6FA] border border-[#EAE7F0] rounded-xl text-xs font-semibold text-[#24212D] outline-none"
        >
          <option value="ALL">All Status</option>
          <option value="ACTIVE">Active Enrollments</option>
          <option value="WITHDRAWN">Withdrawn Students</option>
        </select>
      </div>

      {/* Enrollments Table */}
      <div className="bg-white rounded-2xl border border-[#EAE7F0] overflow-hidden shadow-2xs">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-[#FAF9FD] border-b border-[#EAE7F0] text-[11px] font-bold uppercase tracking-wider text-[#777386]">
                <th className="py-3 px-4">Student</th>
                <th className="py-3 px-4">Subject & Code</th>
                <th className="py-3 px-4">Class Cohort</th>
                <th className="py-3 px-4">Status</th>
                <th className="py-3 px-4">Enrolled On</th>
                <th className="py-3 px-4 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#F0EDF5] text-xs">
              {loading ? (
                <tr>
                  <td colSpan={6} className="text-center py-10 text-[#777386]">
                    Loading student enrollments...
                  </td>
                </tr>
              ) : filteredEnrollments.length === 0 ? (
                <tr>
                  <td colSpan={6} className="text-center py-10 text-[#777386]">
                    No subject enrollments found. Click &ldquo;Enrol Student in Subject&rdquo; to begin.
                  </td>
                </tr>
              ) : (
                filteredEnrollments.map((row) => (
                  <tr key={row.id} className="hover:bg-[#FAF9FD] transition-colors">
                    <td className="py-3 px-4">
                      <p className="font-bold text-[#24212D]">
                        {row.first_name} {row.last_name}
                      </p>
                      <p className="text-[11px] text-[#777386]">{row.email}</p>
                    </td>
                    <td className="py-3 px-4">
                      <div className="flex items-center gap-1.5">
                        <span className="font-mono text-[10px] font-extrabold px-1.5 py-0.5 rounded bg-[var(--brand-soft,#F0EBFA)] text-[var(--brand-primary,#7655C9)]">
                          {row.subject_code}
                        </span>
                        <span className="font-semibold text-[#24212D]">{row.subject_name}</span>
                      </div>
                    </td>
                    <td className="py-3 px-4">
                      <span className="text-xs text-[#777386]">
                        {row.class_name || 'Unassigned Cohort'}
                      </span>
                    </td>
                    <td className="py-3 px-4">
                      {row.status === 'ACTIVE' ? (
                        <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-50 text-emerald-700 border border-emerald-200">
                          Active Enrolled
                        </span>
                      ) : (
                        <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-rose-50 text-rose-700 border border-rose-200">
                          Withdrawn
                        </span>
                      )}
                    </td>
                    <td className="py-3 px-4 text-[#777386] text-[11px]">
                      {row.created_at ? new Date(row.created_at).toLocaleDateString() : '—'}
                    </td>
                    <td className="py-3 px-4 text-right">
                      {row.status === 'ACTIVE' ? (
                        <button
                          type="button"
                          onClick={() => setWithdrawingRow(row)}
                          className="px-2.5 py-1 text-[11px] font-bold text-rose-600 hover:bg-rose-50 rounded-lg transition-colors cursor-pointer"
                        >
                          Withdraw
                        </button>
                      ) : (
                        <button
                          type="button"
                          onClick={() => handleReactivate(row)}
                          className="inline-flex items-center gap-1 px-2.5 py-1 text-[11px] font-bold text-emerald-700 hover:bg-emerald-50 rounded-lg transition-colors cursor-pointer"
                        >
                          <RotateCcw size={12} />
                          <span>Reactivate</span>
                        </button>
                      )}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Enrol Modal */}
      {isEnrolModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/40 backdrop-blur-xs animate-in fade-in duration-200">
          <div className="bg-white rounded-2xl w-full max-w-md shadow-2xl border border-[#EAE7F0] overflow-hidden">
            <div className="flex items-center justify-between px-6 py-4 border-b border-[#EAE7F0]">
              <div className="flex items-center gap-2">
                <div className="w-8 h-8 rounded-xl bg-[var(--brand-soft,#F0EBFA)] text-[var(--brand-primary,#7655C9)] flex items-center justify-center font-bold">
                  <GraduationCap size={16} />
                </div>
                <h3 className="text-sm font-bold text-[#24212D]">Enrol Student in Subject</h3>
              </div>
              <button
                type="button"
                onClick={() => setIsEnrolModalOpen(false)}
                className="p-1.5 text-[#777386] hover:text-[#24212D] rounded-lg"
              >
                <X size={16} />
              </button>
            </div>

            <form onSubmit={handleEnrolSubmit} className="p-6 space-y-4">
              {enrolError && (
                <div className="p-3 bg-red-50 border border-red-200 rounded-xl text-xs text-red-600 font-medium">
                  {enrolError}
                </div>
              )}

              <div>
                <label className="block text-xs font-bold text-[#24212D] mb-1.5 uppercase tracking-wider">
                  Select Student *
                </label>
                <select
                  required
                  value={selectedStudentId}
                  onChange={(e) => setSelectedStudentId(e.target.value)}
                  className="w-full px-3.5 py-2.5 text-xs font-semibold text-[#24212D] bg-[#F7F6FA] border border-[#EAE7F0] rounded-xl outline-none focus:bg-white focus:border-[var(--brand-primary,#7655C9)]"
                >
                  <option value="">-- Choose a student --</option>
                  {allStudents.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.firstName} {s.lastName} ({s.email})
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-bold text-[#24212D] mb-1.5 uppercase tracking-wider">
                  Select Subject *
                </label>
                <select
                  required
                  value={selectedSubjectId}
                  onChange={(e) => setSelectedSubjectId(e.target.value)}
                  className="w-full px-3.5 py-2.5 text-xs font-semibold text-[#24212D] bg-[#F7F6FA] border border-[#EAE7F0] rounded-xl outline-none focus:bg-white focus:border-[var(--brand-primary,#7655C9)]"
                >
                  <option value="">-- Choose a subject --</option>
                  {allSubjects.map((sb) => (
                    <option key={sb.id} value={sb.id}>
                      {sb.code} — {sb.name} ({sb.key_stage || 'CAIE'})
                    </option>
                  ))}
                </select>
              </div>

              <div className="p-3 bg-[#FAF9FD] rounded-xl border border-[#EAE7F0] text-[11px] text-[#777386]">
                ℹ️ The student will gain immediate access to topics, weekly materials, and assignments for this subject.
              </div>

              <div className="flex items-center justify-end gap-3 pt-3 border-t border-[#EAE7F0]">
                <button
                  type="button"
                  onClick={() => setIsEnrolModalOpen(false)}
                  className="px-4 py-2 text-xs font-semibold text-[#777386] hover:bg-[#F7F6FA] rounded-xl cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={savingEnrol}
                  className="px-5 py-2 bg-[var(--brand-primary,#7655C9)] hover:bg-[var(--brand-strong,#6543B5)] text-white text-xs font-bold rounded-xl transition-all shadow-xs cursor-pointer disabled:opacity-50"
                >
                  {savingEnrol ? 'Enrolling...' : 'Confirm Enrollment'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Withdraw Confirmation Modal */}
      {withdrawingRow && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/40 backdrop-blur-xs animate-in fade-in duration-200">
          <div className="bg-white rounded-2xl w-full max-w-md shadow-2xl border border-rose-100 overflow-hidden">
            <div className="p-6 text-center">
              <div className="w-12 h-12 rounded-2xl bg-rose-50 text-rose-600 flex items-center justify-center mx-auto mb-4">
                <AlertTriangle size={24} />
              </div>
              <h3 className="text-sm font-bold text-[#24212D]">Confirm Subject Withdrawal</h3>
              <p className="text-xs text-[#777386] mt-2 leading-relaxed">
                Are you sure you want to withdraw <strong>{withdrawingRow.first_name} {withdrawingRow.last_name}</strong> from <strong>{withdrawingRow.subject_name} ({withdrawingRow.subject_code})</strong>?
              </p>

              <div className="mt-4 p-3 bg-amber-50 rounded-xl border border-amber-200 text-left text-[11px] text-amber-900 leading-normal">
                ✓ <strong>Historical Protection:</strong> The student will no longer see new materials or submit assignments for this subject, but all previous assignment attempts, marks, and attendance records are permanently preserved.
              </div>

              <div className="flex items-center justify-center gap-3 mt-6">
                <button
                  type="button"
                  disabled={withdrawing}
                  onClick={() => setWithdrawingRow(null)}
                  className="px-4 py-2 text-xs font-semibold text-[#777386] hover:bg-[#F7F6FA] rounded-xl cursor-pointer"
                >
                  Keep Enrolled
                </button>
                <button
                  type="button"
                  disabled={withdrawing}
                  onClick={handleWithdrawConfirm}
                  className="px-5 py-2 bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold rounded-xl transition-all shadow-xs cursor-pointer disabled:opacity-50"
                >
                  {withdrawing ? 'Withdrawing...' : 'Confirm Withdrawal'}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default EnrollmentsTab;
