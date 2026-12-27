'use client';

import React from 'react';
import {
  Trash2,
  Copy,
  Save,
  Send,
  ArrowUp,
  ArrowDown,
  Tag,
  Image as ImageIcon,
  Check,
} from 'lucide-react';
import type { AssignmentDetail, QuestionItem, TopicMeta } from './types';

interface QuestionEditorCardProps {
  activeQuestion: QuestionItem;
  activeIndex: number;
  totalQuestions: number;
  assignment: AssignmentDetail | null;
  availableTopics: TopicMeta[];
  saving: boolean;
  onUpdateField: <K extends keyof QuestionItem>(field: K, val: QuestionItem[K]) => void;
  onMoveUp: () => void;
  onMoveDown: () => void;
  onDuplicate: () => void;
  onDelete: () => void;
  onImageUpload: (e: React.ChangeEvent<HTMLInputElement>) => void;
  onPrev: () => void;
  onNext: () => void;
  onSave: (publish: boolean) => void;
}

export function QuestionEditorCard({
  activeQuestion,
  activeIndex,
  totalQuestions,
  assignment,
  availableTopics,
  saving,
  onUpdateField,
  onMoveUp,
  onMoveDown,
  onDuplicate,
  onDelete,
  onImageUpload,
  onPrev,
  onNext,
  onSave,
}: QuestionEditorCardProps) {
  return (
    <div className="flex-1 w-full bg-white rounded-2xl border border-gray-200 p-7 shadow-2xs space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 pb-4 border-b border-gray-100">
        <div className="flex items-center gap-3 flex-wrap">
          <h2 className="text-base font-bold text-[#1F2937]">
            Editing Question {String(activeIndex + 1).padStart(2, '0')} of {totalQuestions}
          </h2>

          <div className="flex items-center gap-1.5 px-3 py-1 rounded-lg bg-[#F0EBFA] border border-purple-200 text-xs font-semibold text-[#6C5CE7]">
            <Tag size={12} className="shrink-0" />
            <span className="shrink-0">Topic:</span>
            <select
              value={activeQuestion.topicId || assignment?.topic?.id || ''}
              onChange={(e) => onUpdateField('topicId', e.target.value)}
              className="bg-transparent font-semibold text-[#6C5CE7] outline-none cursor-pointer max-w-[200px] truncate"
            >
              {availableTopics.length > 0 ? (
                availableTopics.map((top) => (
                  <option key={top.id} value={top.id} className="text-[#1F2937] bg-white">
                    {top.code ? `[${top.code}] ` : ''}
                    {top.name}
                  </option>
                ))
              ) : (
                <option value={assignment?.topic?.id || ''} className="text-[#1F2937] bg-white">
                  {assignment?.topic?.name || 'Atomic Structure & Bonding'}
                </option>
              )}
            </select>
          </div>
        </div>

        <div className="flex items-center gap-2 flex-wrap">
          <div className="flex items-center gap-1.5 px-3 py-1 rounded-lg border border-gray-200 text-xs font-bold text-gray-700 bg-white">
            <span className="text-gray-400 font-normal">Allocated Mark:</span>
            <input
              type="number"
              step="0.5"
              min="0.5"
              max="20"
              value={activeQuestion.allocatedMarks ?? 1.0}
              onChange={(e) =>
                onUpdateField('allocatedMarks', parseFloat(e.target.value) || 1.0)
              }
              className="w-12 text-center text-xs font-bold text-[#1F2937] border-b border-gray-300 focus:outline-none focus:border-[#6C5CE7] bg-transparent"
            />
          </div>

          <div className="flex items-center rounded-lg border border-gray-200 bg-white overflow-hidden">
            <button
              type="button"
              disabled={activeIndex === 0}
              onClick={onMoveUp}
              title="Move Question Up"
              className="p-1.5 text-gray-600 hover:bg-gray-50 disabled:opacity-30 transition-colors border-r border-gray-100"
            >
              <ArrowUp size={13} />
            </button>
            <button
              type="button"
              disabled={activeIndex === totalQuestions - 1}
              onClick={onMoveDown}
              title="Move Question Down"
              className="p-1.5 text-gray-600 hover:bg-gray-50 disabled:opacity-30 transition-colors"
            >
              <ArrowDown size={13} />
            </button>
          </div>

          <button
            type="button"
            onClick={onDuplicate}
            className="px-3 py-1 rounded-lg border border-gray-200 text-xs font-semibold text-gray-700 hover:bg-gray-50 transition-colors flex items-center gap-1"
          >
            <Copy size={12} />
            <span>Duplicate</span>
          </button>

          <button
            type="button"
            onClick={onDelete}
            className="px-3 py-1 rounded-lg bg-rose-50 text-rose-600 hover:bg-rose-100 text-xs font-semibold transition-colors flex items-center gap-1"
          >
            <Trash2 size={12} />
            <span>Delete</span>
          </button>
        </div>
      </div>

      <div className="space-y-1.5">
        <label className="block text-xs font-bold text-[#1F2937]">
          Question Title / Concept Label *{' '}
          <span className="text-[11px] font-normal text-gray-400">
            (Shown in question navigation & diagnostic report)
          </span>
        </label>
        <input
          type="text"
          value={activeQuestion.title || ''}
          onChange={(e) => onUpdateField('title', e.target.value)}
          placeholder="e.g. Real inverse on entire domain, Domain condition check..."
          className="w-full px-3.5 py-2.5 rounded-xl border border-gray-200 text-xs text-[#1F2937] font-medium focus:outline-none focus:border-[#6C5CE7] transition-all"
        />
      </div>

      <div className="space-y-1.5">
        <div className="flex items-center justify-between">
          <label className="block text-xs font-bold text-[#1F2937]">
            Question Text / Problem Statement *
          </label>
          <label className="cursor-pointer text-xs font-semibold text-[#6C5CE7] hover:text-[#5B4CD9] flex items-center gap-1 transition-colors">
            <ImageIcon size={13} />
            <span>
              {activeQuestion.imageUrl
                ? 'Change Diagram / Image'
                : '+ Attach Diagram / Image (Optional)'}
            </span>
            <input type="file" accept="image/*" onChange={onImageUpload} className="hidden" />
          </label>
        </div>
        <textarea
          rows={3}
          value={activeQuestion.questionText}
          onChange={(e) => onUpdateField('questionText', e.target.value)}
          placeholder="Enter question text or mathematical problem statement..."
          className="w-full p-3.5 rounded-xl border border-gray-200 text-xs text-[#1F2937] leading-relaxed focus:outline-none focus:border-[#6C5CE7] transition-all resize-none"
        />

        {activeQuestion.imageUrl && (
          <div className="mt-2 p-3 bg-[#FAF9FD] rounded-xl border border-purple-100 flex items-center justify-between">
            <div className="flex items-center gap-3">
              <img
                src={activeQuestion.imageUrl}
                alt="Question diagram"
                className="max-h-20 rounded-lg border border-gray-200 object-contain bg-white"
              />
              <span className="text-xs text-gray-600">Attached diagram for question</span>
            </div>
            <button
              type="button"
              onClick={() => onUpdateField('imageUrl', null)}
              className="text-xs text-rose-600 font-semibold hover:underline"
            >
              Remove Diagram
            </button>
          </div>
        )}
      </div>

      <div className="space-y-3">
        <label className="block text-xs font-bold text-[#1F2937]">
          Answer Options (4 Required) - Select the radio button for the correct key:
        </label>

        <div className="space-y-2.5">
          {(['A', 'B', 'C', 'D'] as const).map((optKey) => {
            const isCorrect = activeQuestion.correctOption === optKey;
            const fieldName = `option${optKey}` as const;

            return (
              <div
                key={optKey}
                onClick={() => onUpdateField('correctOption', optKey)}
                className={`rounded-xl border p-2.5 flex items-center gap-3 cursor-pointer transition-all ${
                  isCorrect
                    ? 'border-2 border-[#6C5CE7] bg-white shadow-2xs'
                    : 'border-gray-200 hover:border-gray-300 bg-[#FAF9FD]'
                }`}
              >
                <div
                  className={`w-5 h-5 rounded-full border-2 flex items-center justify-center shrink-0 transition-colors ${
                    isCorrect ? 'border-[#6C5CE7] bg-[#6C5CE7]' : 'border-gray-300 bg-white'
                  }`}
                >
                  {isCorrect && <div className="w-2 h-2 rounded-full bg-white" />}
                </div>

                <span className="text-xs font-bold text-[#374151] w-16 shrink-0">
                  Option {optKey}
                </span>

                <input
                  type="text"
                  value={activeQuestion[fieldName] || ''}
                  onChange={(e) => onUpdateField(fieldName, e.target.value)}
                  onClick={(e) => e.stopPropagation()}
                  placeholder={`Enter text for Option ${optKey}...`}
                  className="flex-1 text-xs text-[#1F2937] px-3 py-1.5 rounded-lg border border-transparent focus:border-gray-300 focus:outline-none bg-transparent"
                />

                {isCorrect && (
                  <span className="text-xs font-bold text-emerald-600 flex items-center gap-1 shrink-0 px-2 bg-emerald-50 py-1 rounded-md">
                    <Check size={13} />
                    <span>Correct Key</span>
                  </span>
                )}
              </div>
            );
          })}
        </div>
      </div>

      <div className="space-y-1.5">
        <label className="block text-xs font-bold text-[#1F2937]">
          Solution Rationale (Displayed to students in post-assessment review)
        </label>
        <textarea
          rows={2}
          value={activeQuestion.solutionRationale}
          onChange={(e) => onUpdateField('solutionRationale', e.target.value)}
          placeholder="Explain why the key is correct and provide step-by-step guidance for student learning..."
          className="w-full p-3 rounded-xl border border-gray-200 text-xs text-[#374151] bg-[#FAF9FD] focus:outline-none focus:border-[#6C5CE7] transition-all resize-none"
        />
      </div>

      <div className="pt-4 border-t border-gray-100 flex flex-col sm:flex-row items-center justify-between gap-4">
        <div className="flex items-center gap-2">
          <button
            type="button"
            disabled={activeIndex === 0}
            onClick={onPrev}
            className="px-4 py-2 rounded-xl border border-gray-200 text-xs font-bold text-gray-700 hover:bg-gray-50 disabled:opacity-40 transition-colors"
          >
            ◂ Previous (Q{String(activeIndex).padStart(2, '0')})
          </button>

          <button
            type="button"
            disabled={activeIndex === totalQuestions - 1}
            onClick={onNext}
            className="px-4 py-2 rounded-xl border border-gray-200 text-xs font-bold text-gray-700 hover:bg-gray-50 disabled:opacity-40 transition-colors"
          >
            Next (Q{String(activeIndex + 2).padStart(2, '0')}) ▸
          </button>
        </div>

        <div className="flex items-center gap-3">
          <button
            type="button"
            disabled={saving}
            onClick={() => onSave(false)}
            className="px-6 py-2.5 rounded-xl border border-gray-200 text-xs font-bold text-gray-800 hover:bg-gray-50 transition-colors flex items-center gap-1.5"
          >
            <Save size={13} />
            <span>Save Draft</span>
          </button>

          <button
            type="button"
            disabled={saving}
            onClick={() => onSave(true)}
            className="px-7 py-2.5 rounded-xl bg-[#6C5CE7] hover:bg-[#5B4CD9] text-white text-xs font-bold shadow-xs transition-colors flex items-center gap-1.5"
          >
            <Send size={13} />
            <span>Publish Assessment</span>
          </button>
        </div>
      </div>
    </div>
  );
}
