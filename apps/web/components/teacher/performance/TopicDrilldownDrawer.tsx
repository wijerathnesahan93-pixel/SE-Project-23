'use client';

import React from 'react';
import { X, Mail, FileSpreadsheet, CheckCircle2 } from 'lucide-react';
import type { StrugglingStudent, TopicPerformance } from './types';

interface TopicDrilldownDrawerProps {
  topic: TopicPerformance;
  exportingPdf: boolean;
  onClose: () => void;
  onExportSummaryPdf: () => void;
  onOpenAssignModal: (topic: TopicPerformance, student?: StrugglingStudent) => void;
}

export function TopicDrilldownDrawer({
  topic,
  exportingPdf,
  onClose,
  onExportSummaryPdf,
  onOpenAssignModal,
}: TopicDrilldownDrawerProps) {
  return (
    <div className="fixed inset-0 z-50 overflow-hidden">
      <div
        className="fixed inset-0 bg-black/40 backdrop-blur-sm transition-opacity"
        onClick={onClose}
      />

      <div className="fixed inset-y-0 right-0 max-w-full flex pl-10">
        <div className="w-screen max-w-xl bg-white shadow-2xl flex flex-col">
          <div className="px-6 py-5 bg-[#FAF9FD] border-b border-[#EAE7F0] flex items-center justify-between">
            <div>
              <div className="flex items-center gap-2">
                <span className="text-xs font-bold text-[#7655C9] uppercase tracking-wider">
                  Topic Diagnostic Drilldown
                </span>
                <span className="text-[#94A3B8]">•</span>
                <span className="text-xs font-semibold text-[#64748B]">{topic.diagnosticTier}</span>
              </div>
              <h3 className="text-xl font-extrabold text-[#1E1B4B] mt-1">{topic.name}</h3>
            </div>
            <button
              onClick={onClose}
              className="p-2 rounded-xl hover:bg-[#EAE7F0] text-[#64748B] hover:text-[#1E1B4B] transition-colors"
              aria-label="Close drawer"
            >
              <X size={20} />
            </button>
          </div>

          <div className="px-6 py-4 bg-white border-b border-[#EAE7F0] grid grid-cols-3 gap-4 text-center">
            <div className="p-3 bg-[#F8F9FC] rounded-xl border border-[#EAE7F0]">
              <span className="text-[11px] font-semibold text-[#64748B]">Topic Mastery</span>
              <div className="text-lg font-extrabold text-[#1E1B4B] mt-0.5">
                {topic.hasSubmissions !== false ? `${topic.masteryPercentage.toFixed(1)}%` : '0.0%'}
              </div>
            </div>
            <div className="p-3 bg-[#FEE2E2]/30 rounded-xl border border-[#FEE2E2]">
              <span className="text-[11px] font-semibold text-[#DC2626]">Below 50%</span>
              <div className="text-lg font-extrabold text-[#DC2626] mt-0.5">
                {topic.studentsBelow50Count} Students
              </div>
            </div>
            <div className="p-3 bg-[#F8F9FC] rounded-xl border border-[#EAE7F0]">
              <span className="text-[11px] font-semibold text-[#64748B]">Assessed Total</span>
              <div className="text-lg font-extrabold text-[#1E1B4B] mt-0.5">
                {topic.totalStudentsAssessed} Students
              </div>
            </div>
          </div>

          <div className="flex-1 overflow-y-auto px-6 py-5 space-y-3">
            <div className="flex items-center justify-between pb-1">
              <h4 className="text-xs font-bold text-[#1E1B4B] uppercase tracking-wider">
                Struggling Students Requiring Academic Intervention ({topic.strugglingStudents?.length || 0})
              </h4>
              <span className="text-[11px] font-medium text-[#64748B]">
                Sorted by score (lowest first)
              </span>
            </div>

            {!topic.strugglingStudents || topic.strugglingStudents.length === 0 ? (
              <div className="py-12 text-center border border-dashed border-[#EAE7F0] rounded-xl p-6">
                <CheckCircle2 size={32} className="mx-auto text-[#10B981] mb-2" />
                <p className="text-sm font-bold text-[#1E1B4B]">No Struggling Students Detected</p>
                <p className="text-xs text-[#64748B] mt-0.5">
                  {topic.hasSubmissions === false
                    ? 'No submissions have been graded for this topic yet.'
                    : 'All assessed students in this cohort are performing at or above target mastery.'}
                </p>
              </div>
            ) : (
              <div className="space-y-2.5">
                {topic.strugglingStudents.map((std) => (
                  <div
                    key={std.id}
                    className="p-3.5 rounded-xl border border-[#EAE7F0] bg-white hover:border-[#DDD4F4] transition-all flex items-center justify-between gap-3 shadow-sm"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <div className="w-9 h-9 rounded-full bg-[#7655C9] text-white font-bold text-xs flex items-center justify-center shrink-0">
                        {std.name
                          .split(' ')
                          .map((n) => n[0])
                          .join('')
                          .slice(0, 2)
                          .toUpperCase()}
                      </div>
                      <div className="min-w-0">
                        <div className="flex items-center gap-2">
                          <span className="text-xs font-bold text-[#1E1B4B] truncate">
                            {std.name}
                          </span>
                          <span className="text-[10px] font-semibold text-[#64748B] bg-[#F1F3F9] px-1.5 py-0.5 rounded">
                            {std.studentId}
                          </span>
                        </div>
                        <span className="text-[11px] text-[#64748B] truncate block">
                          {std.lastAssessment}
                        </span>
                      </div>
                    </div>

                    <div className="flex items-center gap-3 shrink-0">
                      <div className="text-right">
                        <span className="text-xs font-bold text-[#DC2626] block">
                          {std.score.toFixed(1)}%
                        </span>
                        <span className="text-[10px] text-[#94A3B8]">
                          {std.completedTasks} tasks done
                        </span>
                      </div>

                      <button
                        type="button"
                        onClick={() => onOpenAssignModal(topic, std)}
                        className="px-2.5 py-1.5 rounded-lg border border-[#EAE7F0] hover:bg-[#F0EBFA] hover:text-[#7655C9] text-[#64748B] font-semibold text-xs transition-colors flex items-center gap-1"
                        title="Assign extra revision work"
                      >
                        <Mail size={12} />
                        <span className="hidden sm:inline">Assign</span>
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="px-6 py-4 bg-[#FAF9FD] border-t border-[#EAE7F0] flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <button
                type="button"
                disabled={exportingPdf}
                onClick={onExportSummaryPdf}
                className="px-4 py-2 rounded-xl bg-[#7655C9] hover:bg-[#6544B5] text-white font-bold text-xs flex items-center gap-2 shadow-sm transition-all disabled:opacity-50"
              >
                <FileSpreadsheet size={14} />
                <span>{exportingPdf ? 'Exporting...' : 'Export Diagnostic Summary'}</span>
              </button>
              <button
                type="button"
                onClick={() => onOpenAssignModal(topic)}
                className="px-3.5 py-2 rounded-xl border border-[#7655C9] bg-white hover:bg-[#F4F0FF] text-[#7655C9] font-bold text-xs transition-colors"
              >
                Assign Cohort Task
              </button>
            </div>
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-xl border border-[#EAE7F0] bg-white hover:bg-[#F8F9FC] text-[#64748B] font-bold text-xs transition-colors"
            >
              Close
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
