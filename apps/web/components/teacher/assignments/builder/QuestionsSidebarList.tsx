'use client';

import React from 'react';
import { Plus } from 'lucide-react';
import { isQuestionReady, type QuestionItem } from './types';

interface QuestionsSidebarListProps {
  questions: QuestionItem[];
  activeIndex: number;
  totalAllocatedMarks: number;
  onSelectQuestion: (index: number) => void;
  onAddQuestion: () => void;
}

export function QuestionsSidebarList({
  questions,
  activeIndex,
  totalAllocatedMarks,
  onSelectQuestion,
  onAddQuestion,
}: QuestionsSidebarListProps) {
  return (
    <div className="w-full lg:w-[360px] bg-white rounded-2xl border border-gray-200 p-5 shadow-2xs shrink-0 flex flex-col">
      <div className="flex items-center justify-between pb-4 border-b border-gray-100">
        <div className="flex items-center gap-2">
          <span className="text-sm font-bold text-[#1F2937]">Questions List</span>
          <span className="text-[11px] font-bold px-2 py-0.5 rounded-full bg-[#ECFDF5] text-emerald-700">
            {questions.length} Total
          </span>
        </div>
        <button
          type="button"
          onClick={onAddQuestion}
          className="px-3 py-1.5 rounded-lg bg-[#6C5CE7] hover:bg-[#5B4CD9] text-white text-xs font-semibold shadow-2xs transition-colors flex items-center gap-1"
        >
          <Plus size={13} />
          <span>Add Q</span>
        </button>
      </div>

      <div className="space-y-2.5 py-4 max-h-[580px] overflow-y-auto">
        {questions.map((q, idx) => {
          const isActive = idx === activeIndex;
          const isReady = isQuestionReady(q);
          const numStr = String(idx + 1).padStart(2, '0');
          const titleDisplay = q.title || q.titleSnippet || `Question ${numStr}`;

          return (
            <div
              key={idx}
              onClick={() => onSelectQuestion(idx)}
              className={`rounded-xl p-3 cursor-pointer transition-all flex items-center gap-3 ${
                isActive
                  ? 'border-2 border-[#6C5CE7] bg-[#FAF9FD]'
                  : 'border border-gray-200 hover:border-gray-300 bg-white'
              }`}
            >
              <div
                className={`w-7 h-7 rounded-full flex items-center justify-center text-xs font-bold shrink-0 ${
                  isActive
                    ? 'bg-[#6C5CE7] text-white'
                    : isReady
                      ? 'bg-[#ECFDF5] text-emerald-700'
                      : 'bg-amber-100 text-amber-800'
                }`}
              >
                {numStr}
              </div>

              <div className="min-w-0 flex-1">
                <div className="flex items-center justify-between gap-1">
                  <p
                    className={`text-xs font-bold truncate ${
                      isActive ? 'text-[#6C5CE7]' : 'text-[#1F2937]'
                    }`}
                  >
                    {titleDisplay}
                  </p>
                  {isReady ? (
                    <span
                      className="w-1.5 h-1.5 rounded-full bg-emerald-500 shrink-0"
                      title="Question Complete"
                    />
                  ) : (
                    <span
                      className="w-1.5 h-1.5 rounded-full bg-amber-500 shrink-0"
                      title="Question Incomplete"
                    />
                  )}
                </div>
                <p
                  className={`text-[11px] mt-0.5 ${
                    isActive ? 'text-[#6C5CE7]' : 'text-[#6B7280]'
                  }`}
                >
                  {(Number(q.allocatedMarks) || 1.0).toFixed(1)} Mark - Option {q.correctOption}
                  {isActive && ' (Editing)'}
                </p>
              </div>
            </div>
          );
        })}
      </div>

      <div className="pt-3 border-t border-gray-100 flex items-center justify-between text-xs text-[#6B7280]">
        <span>{questions.length} Questions Configured</span>
        <span className="font-bold text-[#6C5CE7]">
          {totalAllocatedMarks.toFixed(1)} Total Marks
        </span>
      </div>
    </div>
  );
}
