'use client';

import React from 'react';
import { ChevronRight, Download } from 'lucide-react';
import type { ExamTypeValue, ExaminationOption, MetaOption } from './types';

interface MarksFilterToolbarProps {
  years: MetaOption[];
  filteredTerms: MetaOption[];
  groups: MetaOption[];
  subjects: MetaOption[];
  examinations: ExaminationOption[];
  selectedYearId: string;
  selectedTermId: string;
  selectedGroupId: string;
  selectedSubjectId: string;
  selectedExaminationId: string;
  selectedStatus: 'ALL' | 'MARKED' | 'PENDING';
  stats: { total: number; marked: number; pending: number };
  newExamTitle: string;
  newExamType: ExamTypeValue;
  creatingExam: boolean;
  hasStudents: boolean;
  onYearChange: (yearId: string) => void;
  onTermChange: (termId: string) => void;
  onGroupChange: (groupId: string) => void;
  onSubjectChange: (subjectId: string) => void;
  onExaminationChange: (examId: string) => void;
  onNewExamTitleChange: (title: string) => void;
  onNewExamTypeChange: (type: ExamTypeValue) => void;
  onCreateExam: () => void;
  onStatusChange: (status: 'ALL' | 'MARKED' | 'PENDING') => void;
  onExportCsv: () => void;
}

export function MarksFilterToolbar({
  years,
  filteredTerms,
  groups,
  subjects,
  examinations,
  selectedYearId,
  selectedTermId,
  selectedGroupId,
  selectedSubjectId,
  selectedExaminationId,
  selectedStatus,
  stats,
  newExamTitle,
  newExamType,
  creatingExam,
  hasStudents,
  onYearChange,
  onTermChange,
  onGroupChange,
  onSubjectChange,
  onExaminationChange,
  onNewExamTitleChange,
  onNewExamTypeChange,
  onCreateExam,
  onStatusChange,
  onExportCsv,
}: MarksFilterToolbarProps) {
  return (
    <div className="bg-white rounded-2xl p-4 sm:p-5 border border-[#EAE7F0] shadow-[0_1px_3px_rgba(0,0,0,0.02)] flex flex-wrap items-center justify-between gap-3.5">
      <div className="flex flex-wrap items-center gap-3">
        <div className="relative">
          <select
            value={selectedYearId}
            onChange={(e) => onYearChange(e.target.value)}
            className="h-10 px-3.5 pr-8 rounded-xl bg-[#F8F9FC] border border-[#EAE7F0] text-xs font-semibold text-[#1E1B4B] focus:outline-none focus:border-[#7655C9] focus:bg-white appearance-none transition-colors cursor-pointer"
          >
            {years.length === 0 ? (
              <option value="">Year: Academic Year 2026</option>
            ) : (
              years.map((y) => (
                <option key={y.id} value={y.id}>
                  Year: {y.name}
                </option>
              ))
            )}
          </select>
          <div className="pointer-events-none absolute inset-y-0 right-0 flex items-center px-2.5 text-[#64748B]">
            <ChevronRight size={13} className="rotate-90" />
          </div>
        </div>

        <div className="relative">
          <select
            value={selectedTermId}
            onChange={(e) => onTermChange(e.target.value)}
            className="h-10 px-3.5 pr-8 rounded-xl bg-[#F8F9FC] border border-[#EAE7F0] text-xs font-semibold text-[#1E1B4B] focus:outline-none focus:border-[#7655C9] focus:bg-white appearance-none transition-colors cursor-pointer"
          >
            {filteredTerms.length === 0 ? (
              <option value="">Term: Term 1</option>
            ) : (
              filteredTerms.map((t) => (
                <option key={t.id} value={t.id}>
                  Term: {t.name}
                </option>
              ))
            )}
          </select>
          <div className="pointer-events-none absolute inset-y-0 right-0 flex items-center px-2.5 text-[#64748B]">
            <ChevronRight size={13} className="rotate-90" />
          </div>
        </div>

        <div className="relative">
          <select
            value={selectedGroupId}
            onChange={(e) => onGroupChange(e.target.value)}
            className="h-10 px-3.5 pr-8 rounded-xl bg-[#F8F9FC] border border-[#EAE7F0] text-xs font-semibold text-[#1E1B4B] focus:outline-none focus:border-[#7655C9] focus:bg-white appearance-none transition-colors cursor-pointer max-w-[260px] truncate"
          >
            {groups.length === 0 ? (
              <option value="">Group: Academic Class</option>
            ) : (
              groups.map((g) => (
                <option key={g.id} value={g.id}>
                  Group: {g.name}
                </option>
              ))
            )}
          </select>
          <div className="pointer-events-none absolute inset-y-0 right-0 flex items-center px-2.5 text-[#64748B]">
            <ChevronRight size={13} className="rotate-90" />
          </div>
        </div>

        {subjects.length > 0 && (
          <div className="relative">
            <select
              value={selectedSubjectId}
              onChange={(e) => onSubjectChange(e.target.value)}
              className="h-10 px-3.5 pr-8 rounded-xl bg-[#F8F9FC] border border-[#EAE7F0] text-xs font-semibold text-[#1E1B4B] focus:outline-none focus:border-[#7655C9] focus:bg-white appearance-none transition-colors cursor-pointer max-w-[220px] truncate"
            >
              {subjects.map((s) => (
                <option key={s.id} value={s.id}>
                  Subject: {s.name}
                </option>
              ))}
            </select>
            <div className="pointer-events-none absolute inset-y-0 right-0 flex items-center px-2.5 text-[#64748B]">
              <ChevronRight size={13} className="rotate-90" />
            </div>
          </div>
        )}

        <div className="flex flex-wrap items-center gap-2">
          <div className="relative">
            <select
              value={selectedExaminationId}
              onChange={(e) => onExaminationChange(e.target.value)}
              className="h-10 px-3.5 pr-8 rounded-xl bg-[#F8F9FC] border border-[#EAE7F0] text-xs font-semibold text-[#1E1B4B] focus:outline-none focus:border-[#7655C9] focus:bg-white appearance-none transition-colors cursor-pointer max-w-[240px] truncate"
            >
              <option value="">Exam: End-of-Term (Default)</option>
              {examinations.map((ex) => (
                <option key={ex.id} value={ex.id}>
                  {ex.title} ({ex.exam_type})
                </option>
              ))}
            </select>
            <div className="pointer-events-none absolute inset-y-0 right-0 flex items-center px-2.5 text-[#64748B]">
              <ChevronRight size={13} className="rotate-90" />
            </div>
          </div>
          <input
            type="text"
            placeholder="New exam title…"
            value={newExamTitle}
            onChange={(e) => onNewExamTitleChange(e.target.value)}
            className="h-10 px-3 rounded-xl bg-[#F8F9FC] border border-[#EAE7F0] text-xs text-[#1E1B4B] focus:outline-none focus:border-[#7655C9] focus:bg-white w-40"
          />
          <select
            value={newExamType}
            onChange={(e) => onNewExamTypeChange(e.target.value as ExamTypeValue)}
            className="h-10 px-2.5 rounded-xl bg-[#F8F9FC] border border-[#EAE7F0] text-xs font-semibold text-[#1E1B4B]"
          >
            <option value="MONTHLY_TEST">Monthly</option>
            <option value="MID_TERM">Mid-Term</option>
            <option value="END_TERM">End-Term</option>
            <option value="MOCK_EXAM">Mock</option>
            <option value="PRACTICAL">Practical</option>
          </select>
          <button
            type="button"
            disabled={creatingExam || !newExamTitle.trim()}
            onClick={onCreateExam}
            className="h-10 px-3 rounded-xl bg-[var(--brand-soft,#F0EBFA)] text-[var(--brand-primary,#7655C9)] text-xs font-bold hover:bg-[#E7DFF8] disabled:opacity-50"
          >
            + Exam
          </button>
        </div>

        <div className="relative">
          <select
            value={selectedStatus}
            onChange={(e) => onStatusChange(e.target.value as 'ALL' | 'MARKED' | 'PENDING')}
            className="h-10 px-3.5 pr-8 rounded-xl bg-[#F8F9FC] border border-[#EAE7F0] text-xs font-semibold text-[#1E1B4B] focus:outline-none focus:border-[#7655C9] focus:bg-white appearance-none transition-colors cursor-pointer"
          >
            <option value="ALL">Status: All ({stats.total} Students)</option>
            <option value="MARKED">Status: Marks Entered ({stats.marked})</option>
            <option value="PENDING">Status: Pending Marks ({stats.pending})</option>
          </select>
          <div className="pointer-events-none absolute inset-y-0 right-0 flex items-center px-2.5 text-[#64748B]">
            <ChevronRight size={13} className="rotate-90" />
          </div>
        </div>
      </div>

      <button
        onClick={onExportCsv}
        disabled={!hasStudents}
        className="h-10 px-4 rounded-xl border border-[#EAE7F0] bg-white hover:bg-[#F8F9FC] text-[#334155] font-bold text-xs flex items-center gap-2 shadow-sm transition-all disabled:opacity-50"
        title="Download marks table as CSV"
      >
        <Download size={14} className="text-[#64748B]" />
        <span>Export CSV</span>
      </button>
    </div>
  );
}
