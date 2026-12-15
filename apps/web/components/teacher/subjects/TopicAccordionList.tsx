'use client';

import React from 'react';
import Link from 'next/link';
import { ChevronDown, Download, FileText, Folder, Pencil, Plus, Trash2 } from 'lucide-react';
import { TopicItem } from '@/components/teacher';
import { DeleteModalState } from './DeleteConfirmModal';
import { EditMaterialModalState } from './EditMaterialModal';
import { EditNameModalState } from './EditNameModal';

interface TopicAccordionListProps {
  topics: TopicItem[];
  expandedTopicIds: string[];
  activeSubjectId?: string;
  activeSubjectName?: string;
  onToggleTopic: (topicId: string) => void;
  onRequestEditName: (modal: EditNameModalState) => void;
  onRequestEditMaterial: (modal: EditMaterialModalState) => void;
  onRequestDelete: (modal: DeleteModalState) => void;
}

/** Expandable topic accordion listing subtopics, materials, and downloadable files. */
export function TopicAccordionList({
  topics,
  expandedTopicIds,
  activeSubjectId,
  activeSubjectName,
  onToggleTopic,
  onRequestEditName,
  onRequestEditMaterial,
  onRequestDelete,
}: TopicAccordionListProps) {
  if (topics.length === 0) {
    return (
      <div className="bg-white rounded-2xl border border-dashed border-[#EAE7F0] p-10 text-center max-w-md mx-auto">
        <Folder size={36} className="mx-auto text-[#777386] mb-3 opacity-60" />
        <h4 className="text-sm font-bold text-[#24212D]">No Topics Created Yet</h4>
        <p className="text-xs text-[#777386] mt-1 mb-4 leading-relaxed">
          No syllabus units or study topics exist for <strong>{activeSubjectName}</strong> yet.
        </p>
        <Link
          href={`/teacher/materials/upload?subjectId=${activeSubjectId || ''}`}
          className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[var(--brand-primary,#7655C9)] text-white text-xs font-bold hover:bg-[#6342B5] transition-all"
        >
          <Plus size={14} />
          <span>Create First Topic &amp; Upload</span>
        </Link>
      </div>
    );
  }

  return (
    <div className="space-y-3">
      {topics.map((topic) => {
        const isExpanded = expandedTopicIds.includes(topic.id);

        return (
          <div
            key={topic.id}
            className="bg-white rounded-2xl border border-[#EAE7F0] overflow-hidden shadow-xs transition-all hover:border-[#DDD4F4]"
          >
            <div
              onClick={() => onToggleTopic(topic.id)}
              className="w-full px-5 py-4 flex items-center justify-between gap-3 text-left hover:bg-[#FAF9FD] transition-colors cursor-pointer select-none"
            >
              <div className="flex items-center gap-3.5 min-w-0">
                <div
                  className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 transition-colors ${
                    isExpanded
                      ? 'bg-[var(--brand-primary,#7655C9)] text-white'
                      : 'bg-[#F0EBFA] text-[var(--brand-primary,#7655C9)]'
                  }`}
                >
                  <Folder size={18} />
                </div>

                <div className="min-w-0">
                  <h3 className="text-sm font-bold text-[#24212D] truncate">{topic.name}</h3>
                  <div className="flex items-center gap-2 text-[11px] text-[#777386] mt-0.5">
                    <span>{topic.subtopics?.length || topic.subtopicsCount || 0} subtopics</span>
                    <span>•</span>
                    <span>{topic.filesCount || 0} attached files</span>
                  </div>
                </div>
              </div>

              <div className="flex items-center gap-1.5 sm:gap-2.5 shrink-0">
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    onRequestEditName({
                      isOpen: true,
                      entityType: 'topic',
                      id: topic.id,
                      name: topic.name,
                    });
                  }}
                  className="p-1.5 text-[#777386] hover:text-[var(--brand-primary,#7655C9)] hover:bg-[#F0EBFA] rounded-lg transition-colors"
                  title="Edit Topic Name"
                >
                  <Pencil size={14} />
                </button>

                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    onRequestDelete({
                      isOpen: true,
                      type: 'topic',
                      id: topic.id,
                      title: 'Topic',
                      name: topic.name,
                    });
                  }}
                  className="p-1.5 text-[#777386] hover:text-[#DC2626] hover:bg-[#FEE2E2] rounded-lg transition-colors"
                  title="Delete Topic"
                >
                  <Trash2 size={14} />
                </button>

                <span className="hidden sm:inline-flex px-2.5 py-1 text-[11px] font-semibold rounded-lg bg-[#F7F6FA] text-[#4D495A] border border-[#EAE7F0]">
                  Unit Curriculum
                </span>

                <div
                  className={`p-1.5 rounded-lg text-[#777386] transition-transform duration-200 ${
                    isExpanded ? 'rotate-180 bg-[#F0EBFA] text-[var(--brand-primary,#7655C9)]' : ''
                  }`}
                >
                  <ChevronDown size={18} />
                </div>
              </div>
            </div>

            {isExpanded && (
              <div className="px-5 pb-5 pt-2 border-t border-[#EAE7F0]/60 bg-[#FAFAFC] space-y-4 animate-in fade-in-50 duration-150">
                {topic.subtopics && topic.subtopics.length > 0 ? (
                  topic.subtopics.map((subtopic) => (
                    <div
                      key={subtopic.id}
                      className="bg-white rounded-xl border border-[#EAE7F0] p-4 space-y-3 shadow-2xs"
                    >
                      <div className="flex items-center justify-between gap-3">
                        <div className="flex items-center gap-2 min-w-0">
                          <span className="w-2 h-2 rounded-full bg-[var(--brand-primary,#7655C9)] shrink-0" />
                          <h4 className="text-xs sm:text-sm font-bold text-[#24212D] truncate">
                            {subtopic.name}
                          </h4>
                        </div>

                        <div className="flex items-center gap-2 shrink-0">
                          <Link
                            href={`/teacher/materials/upload?subjectId=${activeSubjectId || ''}&topicName=${encodeURIComponent(
                              topic.name
                            )}&subtopicName=${encodeURIComponent(subtopic.name)}`}
                            className="text-[11px] font-bold text-[var(--brand-primary,#7655C9)] hover:underline"
                          >
                            + Add File
                          </Link>

                          <button
                            type="button"
                            onClick={() =>
                              onRequestEditName({
                                isOpen: true,
                                entityType: 'subtopic',
                                id: subtopic.id,
                                name: subtopic.name,
                              })
                            }
                            className="p-1 text-[#777386] hover:text-[var(--brand-primary,#7655C9)] rounded-md hover:bg-[#F0EBFA] transition-colors"
                            title="Edit Subtopic Name"
                          >
                            <Pencil size={13} />
                          </button>

                          <button
                            type="button"
                            onClick={() =>
                              onRequestDelete({
                                isOpen: true,
                                type: 'subtopic',
                                id: subtopic.id,
                                title: 'Subtopic',
                                name: subtopic.name,
                              })
                            }
                            className="p-1 text-[#777386] hover:text-[#DC2626] rounded-md hover:bg-[#FEE2E2] transition-colors"
                            title="Delete Subtopic"
                          >
                            <Trash2 size={13} />
                          </button>
                        </div>
                      </div>

                      {subtopic.materials && subtopic.materials.length > 0 ? (
                        subtopic.materials.map((material) => (
                          <div
                            key={material.id}
                            className="bg-[#F8F9FD] rounded-xl border border-[#EAE7F0] p-3.5 space-y-2.5"
                          >
                            <div className="flex items-start justify-between gap-3">
                              <div className="space-y-1 min-w-0">
                                <h5 className="text-xs font-bold text-[#24212D] truncate">
                                  {material.title}
                                </h5>
                                {material.description && (
                                  <p className="text-[11px] text-[#777386] leading-relaxed whitespace-pre-line">
                                    {material.description}
                                  </p>
                                )}
                              </div>

                              <div className="flex items-center gap-1 shrink-0">
                                <button
                                  type="button"
                                  onClick={() =>
                                    onRequestEditMaterial({
                                      isOpen: true,
                                      id: material.id,
                                      title: material.title,
                                      description: material.description || '',
                                    })
                                  }
                                  className="p-1.5 text-[#777386] hover:text-[var(--brand-primary,#7655C9)] hover:bg-[#F0EBFA] rounded-lg transition-colors"
                                  title="Edit Learning Material"
                                >
                                  <Pencil size={13} />
                                </button>

                                <button
                                  type="button"
                                  onClick={() =>
                                    onRequestDelete({
                                      isOpen: true,
                                      type: 'material',
                                      id: material.id,
                                      title: 'Learning Material',
                                      name: material.title,
                                    })
                                  }
                                  className="p-1.5 text-[#777386] hover:text-[#DC2626] hover:bg-[#FEE2E2] rounded-lg transition-colors"
                                  title="Delete Learning Material"
                                >
                                  <Trash2 size={13} />
                                </button>
                              </div>
                            </div>

                            {material.files && material.files.length > 0 && (
                              <div className="flex flex-col sm:flex-row flex-wrap gap-2 pt-1">
                                {material.files.map((file) => {
                                  const isPdf = file.fileName.toLowerCase().endsWith('.pdf');

                                  return (
                                    <div
                                      key={file.id}
                                      className="inline-flex items-center justify-between gap-3 px-3 py-2 rounded-lg bg-white border border-[#EAE7F0] hover:border-[#DDD4F4] transition-colors text-xs flex-1 sm:flex-initial min-w-[240px]"
                                    >
                                      <div className="flex items-center gap-2.5 min-w-0">
                                        <div
                                          className={`w-7 h-7 rounded-lg flex items-center justify-center shrink-0 ${
                                            isPdf
                                              ? 'bg-[#FEE2E2] text-[#DC2626]'
                                              : 'bg-[#EFF6FF] text-[#2563EB]'
                                          }`}
                                        >
                                          <FileText size={15} />
                                        </div>
                                        <div className="flex flex-col min-w-0">
                                          <span className="font-semibold text-[#24212D] text-xs truncate max-w-[180px]">
                                            {file.fileName}
                                          </span>
                                          <span className="text-[10px] text-[#777386]">
                                            {file.fileSizeFormatted}
                                          </span>
                                        </div>
                                      </div>

                                      <div className="flex items-center gap-1 shrink-0">
                                        <a
                                          href={file.fileUrl}
                                          download={file.fileName}
                                          className="p-1 text-[#777386] hover:text-[var(--brand-primary,#7655C9)] rounded-md hover:bg-[#F0EBFA] transition-colors"
                                          title="Download file"
                                        >
                                          <Download size={14} />
                                        </a>

                                        <button
                                          type="button"
                                          onClick={() =>
                                            onRequestDelete({
                                              isOpen: true,
                                              type: 'file',
                                              id: file.id,
                                              title: 'File',
                                              name: file.fileName,
                                            })
                                          }
                                          className="p-1 text-[#777386] hover:text-[#DC2626] rounded-md hover:bg-[#FEE2E2] transition-colors"
                                          title="Delete file"
                                        >
                                          <Trash2 size={13} />
                                        </button>
                                      </div>
                                    </div>
                                  );
                                })}
                              </div>
                            )}
                          </div>
                        ))
                      ) : (
                        <div className="text-[11px] text-[#777386] italic py-1">
                          No learning materials attached to this subtopic yet.
                        </div>
                      )}
                    </div>
                  ))
                ) : (
                  <div className="bg-white rounded-xl border border-dashed border-[#EAE7F0] p-6 text-center">
                    <p className="text-xs text-[#777386]">
                      No subtopics defined yet for this syllabus unit.
                    </p>
                  </div>
                )}

                <div className="pt-2 flex justify-end">
                  <Link
                    href={`/teacher/materials/upload?subjectId=${activeSubjectId || ''}&topicName=${encodeURIComponent(
                      topic.name
                    )}`}
                    className="inline-flex items-center gap-1.5 text-xs font-bold text-[var(--brand-primary,#7655C9)] hover:text-[#5B3BAE] transition-colors bg-white px-3.5 py-2 rounded-xl border border-[#DDD4F4] shadow-2xs hover:shadow-xs"
                  >
                    <Plus size={14} className="stroke-[2.5]" />
                    <span>Add Material to {topic.name}</span>
                  </Link>
                </div>
              </div>
            )}
          </div>
        );
      })}
    </div>
  );
}
