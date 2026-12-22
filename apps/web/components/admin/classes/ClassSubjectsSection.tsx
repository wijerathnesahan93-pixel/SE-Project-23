'use client';

import React from 'react';
import { BookOpen, UserCheck, Plus, Trash2, UserPlus, AlertCircle, Users } from 'lucide-react';
import { ClassSubjectItem } from './types';

interface ClassSubjectsSectionProps {
  subjects?: ClassSubjectItem[];
  classTitle: string;
  totalStudentsCount?: number;
  onAddSubject: () => void;
  onAssignTeacher: (subject: ClassSubjectItem) => void;
  onManageStudents?: (subject: ClassSubjectItem) => void;
  onRemoveSubject: (subject: ClassSubjectItem) => void;
}

export const ClassSubjectsSection: React.FC<ClassSubjectsSectionProps> = ({
  subjects = [],
  classTitle,
  totalStudentsCount = 0,
  onAddSubject,
  onAssignTeacher,
  onManageStudents,
  onRemoveSubject,
}) => {
  return (
    <div className="mt-8 pt-8 border-t border-[#EAE7F0]">
      {/* Section Header */}
      <div className="flex flex-col xl:flex-row xl:items-center justify-between gap-3 mb-4">
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-2">
            <h3 className="text-base font-bold text-[#24212D]">
              Class Subjects & Assigned Teachers
            </h3>
            <span className="px-2 py-0.5 rounded-full text-[11px] font-bold bg-[var(--brand-soft,#F0EBFA)] text-[var(--brand-primary,#7655C9)]">
              {subjects.length} Subjects
            </span>
          </div>
          <p className="text-[11px] text-[#777386] mt-1">
            Subjects assigned here apply to this class cohort. Click <strong>Students</strong> on any subject card to choose optional groups (e.g. IT vs Chemistry).
          </p>
        </div>

        <button
          type="button"
          onClick={onAddSubject}
          className="flex items-center gap-1.5 px-3.5 py-2 bg-[var(--brand-primary,#7655C9)] hover:bg-[var(--brand-strong,#6543B5)] text-white rounded-xl text-xs font-bold transition-all shadow-2xs shrink-0 self-start xl:self-auto cursor-pointer"
        >
          <Plus size={15} />
          <span>Add Subject to Class</span>
        </button>
      </div>

      {/* Subjects List */}
      {subjects.length === 0 ? (
        <div className="bg-[#FAF9FD] border border-dashed border-[#D1CADF] rounded-2xl p-8 text-center flex flex-col items-center justify-center">
          <div className="w-12 h-12 rounded-2xl bg-[var(--brand-soft,#F0EBFA)] text-[var(--brand-primary,#7655C9)] flex items-center justify-center mb-2">
            <BookOpen size={22} />
          </div>
          <h4 className="text-sm font-bold text-[#24212D]">No Subjects Assigned to this Class Yet</h4>
          <p className="text-xs text-[#777386] max-w-sm mt-1">
            Add subjects to <strong>{classTitle}</strong> and assign teaching faculty.
          </p>
          <button
            type="button"
            onClick={onAddSubject}
            className="mt-4 flex items-center gap-1.5 px-4 py-2 bg-white border border-[#EAE7F0] hover:border-[var(--brand-primary,#7655C9)] text-[var(--brand-primary,#7655C9)] rounded-xl text-xs font-bold transition-all shadow-2xs"
          >
            <Plus size={14} />
            <span>Add First Subject</span>
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
          {subjects.map((sbj) => {
            const hasTeacher = Boolean(sbj.teacherName?.trim());

            return (
              <div
                key={sbj.id}
                className="bg-white border border-[#EAE7F0] hover:border-[#D1CADF] rounded-2xl p-4.5 flex flex-col justify-between shadow-2xs transition-all gap-3.5"
              >
                {/* Subject Header */}
                <div className="flex items-start justify-between gap-2">
                  <div className="flex items-start gap-2.5 min-w-0">
                    <span className="font-mono text-xs font-extrabold px-2 py-1 rounded-lg bg-[var(--brand-soft,#F0EBFA)] text-[var(--brand-primary,#7655C9)] shrink-0">
                      {sbj.code}
                    </span>
                    <div className="min-w-0">
                      <h4 className="text-xs font-bold text-[#24212D] truncate" title={sbj.name}>
                        {sbj.name}
                      </h4>
                      <div className="flex items-center gap-2 mt-1">
                        <span className="text-[10px] font-semibold text-[#777386]">
                          {sbj.examBoard || 'CAIE'}
                        </span>
                        <span className="text-[10px] text-[#777386]">•</span>
                        <span className="text-[10px] font-semibold text-[var(--brand-primary,#7655C9)]">
                          {sbj.keyStage || 'KS4'}
                        </span>
                        {sbj.pathway && (
                          <>
                            <span className="text-[10px] text-[#777386]">•</span>
                            <span className="text-[10px] text-[#777386] truncate max-w-[120px]">
                              {sbj.pathway}
                            </span>
                          </>
                        )}
                      </div>
                    </div>
                  </div>

                  {/* Remove Button */}
                  <button
                    type="button"
                    onClick={() => onRemoveSubject(sbj)}
                    className="p-1.5 text-[#777386] hover:text-rose-600 hover:bg-rose-50 rounded-lg transition-colors shrink-0"
                    title="Remove subject from this class"
                  >
                    <Trash2 size={15} />
                  </button>
                </div>

                {/* Assigned Teacher Card */}
                <div className="pt-3 border-t border-[#F0EDF5] flex items-center justify-between gap-2">
                  {hasTeacher ? (
                    <div className="flex items-center gap-2.5 min-w-0">
                      <div className="w-8 h-8 rounded-full bg-[var(--brand-soft,#F0EBFA)] text-[var(--brand-primary,#7655C9)] font-bold text-xs flex items-center justify-center shrink-0">
                        {sbj.teacherName
                          ?.split(' ')
                          .map((n) => n[0])
                          .slice(0, 2)
                          .join('')
                          .toUpperCase() || 'TR'}
                      </div>
                      <div className="min-w-0">
                        <div className="flex items-center gap-1.5">
                          <span className="text-xs font-bold text-[#24212D] truncate">
                            {sbj.teacherName}
                          </span>
                          <UserCheck size={13} className="text-emerald-600 shrink-0" />
                        </div>
                        <p className="text-[10px] text-[#777386] truncate">
                          {sbj.teacherEmail || 'Assigned Faculty'}
                        </p>
                      </div>
                    </div>
                  ) : (
                    <div className="flex items-center gap-2 text-amber-700 bg-amber-50 px-2.5 py-1.5 rounded-xl border border-amber-200">
                      <AlertCircle size={14} className="shrink-0" />
                      <span className="text-[11px] font-semibold">No Teacher Allocated</span>
                    </div>
                  )}

                  <div className="flex items-center gap-1.5 shrink-0">
                    {onManageStudents && (
                      <button
                        type="button"
                        onClick={() => onManageStudents(sbj)}
                        className="flex items-center gap-1 px-2.5 py-1.5 rounded-xl text-xs font-bold bg-[var(--brand-soft,#F0EBFA)] text-[var(--brand-primary,#7655C9)] hover:bg-[#E7DFF8] transition-all shrink-0 cursor-pointer"
                        title="Choose which students in this class study this subject"
                      >
                        <Users size={13} />
                        <span>
                          Students ({sbj.enrolledCount ?? 0}/{totalStudentsCount})
                        </span>
                      </button>
                    )}

                    <button
                      type="button"
                      onClick={() => onAssignTeacher(sbj)}
                      className={`flex items-center gap-1 px-3 py-1.5 rounded-xl text-xs font-bold transition-all shrink-0 cursor-pointer ${
                        hasTeacher
                          ? 'bg-[#F7F6FA] text-[#24212D] hover:bg-[#EAE7F0]'
                          : 'bg-[var(--brand-primary,#7655C9)] text-white hover:bg-[var(--brand-strong,#6543B5)] shadow-2xs'
                      }`}
                    >
                      <UserPlus size={13} />
                      <span>{hasTeacher ? 'Reassign' : 'Assign'}</span>
                    </button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};

export default ClassSubjectsSection;
