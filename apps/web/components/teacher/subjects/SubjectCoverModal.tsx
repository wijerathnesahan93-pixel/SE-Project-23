'use client';

import React from 'react';
import { CheckCircle2, Image as ImageIcon, Upload, X } from 'lucide-react';

export interface CoverModalState {
  isOpen: boolean;
  subjectId: string;
  subjectName: string;
  currentCoverUrl?: string | null;
}

interface SubjectCoverModalProps {
  modal: CoverModalState;
  coverPreview: string | null;
  selectedCoverFile: File | null;
  uploadingCover: boolean;
  onClose: () => void;
  onCoverFileChange: (e: React.ChangeEvent<HTMLInputElement>) => void;
  onSaveCoverImage: () => void;
}

/** Modal dialog for uploading or replacing a square subject cover image. */
export function SubjectCoverModal({
  modal,
  coverPreview,
  selectedCoverFile,
  uploadingCover,
  onClose,
  onCoverFileChange,
  onSaveCoverImage,
}: SubjectCoverModalProps) {
  if (!modal.isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-xs p-4 animate-in fade-in duration-150">
      <div className="bg-white rounded-3xl max-w-md w-full p-6 shadow-2xl border border-gray-100 space-y-5 animate-in zoom-in-95 duration-150">
        <div className="flex items-center justify-between border-b border-gray-100 pb-3">
          <div>
            <h3 className="text-base font-bold text-[#1F2937]">Upload Subject Cover Image</h3>
            <p className="text-xs text-gray-500 mt-0.5 truncate max-w-xs">{modal.subjectName}</p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="w-8 h-8 rounded-full text-gray-400 hover:text-gray-600 hover:bg-gray-100 flex items-center justify-center transition-colors cursor-pointer"
          >
            <X size={18} />
          </button>
        </div>

        <div className="space-y-3">
          <div className="flex items-center justify-between">
            <label className="text-xs font-bold text-gray-700 block">Cover Preview (Square 1:1)</label>
            <span className="text-[10px] text-gray-400">Visible to all enrolled students</span>
          </div>
          <div className="w-full aspect-square max-w-[220px] mx-auto rounded-2xl overflow-hidden bg-gray-50 border-2 border-dashed border-[#DDD6FE] flex items-center justify-center relative shadow-inner">
            {coverPreview ? (
              <img src={coverPreview} alt="Preview" className="w-full h-full object-cover" />
            ) : modal.currentCoverUrl ? (
              <img src={modal.currentCoverUrl} alt="Current Cover" className="w-full h-full object-cover" />
            ) : (
              <div className="text-center p-4">
                <div className="w-12 h-12 rounded-xl bg-[#F4F0FF] text-[#7655C9] flex items-center justify-center mx-auto mb-2">
                  <ImageIcon size={24} />
                </div>
                <p className="text-xs font-semibold text-gray-600">No image selected</p>
                <p className="text-[10px] text-gray-400 mt-0.5">PNG, JPG, or WebP</p>
              </div>
            )}
          </div>

          <div className="text-center pt-1">
            <input
              id="subject-cover-file-input"
              type="file"
              accept="image/png,image/jpeg,image/jpg,image/webp"
              className="hidden"
              onChange={onCoverFileChange}
            />
            <label
              htmlFor="subject-cover-file-input"
              className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-[#F4F0FF] text-[#7655C9] hover:bg-[#EDE8FB] text-xs font-bold cursor-pointer transition-all border border-[#DDD6FE]"
            >
              <Upload size={14} />
              <span>{coverPreview ? 'Choose Another Image' : 'Select Image File'}</span>
            </label>
            {selectedCoverFile && (
              <p className="text-[11px] text-gray-500 mt-1.5 truncate max-w-xs mx-auto">
                {selectedCoverFile.name} ({(selectedCoverFile.size / 1024).toFixed(0)} KB)
              </p>
            )}
          </div>
        </div>

        <div className="flex items-center justify-end gap-2.5 pt-3 border-t border-gray-100">
          <button
            type="button"
            disabled={uploadingCover}
            onClick={onClose}
            className="px-4 py-2 rounded-xl border border-gray-200 text-xs font-bold text-gray-600 hover:bg-gray-50 transition-all cursor-pointer"
          >
            Cancel
          </button>
          <button
            type="button"
            disabled={!coverPreview || uploadingCover}
            onClick={onSaveCoverImage}
            className="px-5 py-2 rounded-xl bg-[#7655C9] hover:bg-[#6442B5] text-white text-xs font-bold transition-all shadow-xs disabled:opacity-50 disabled:cursor-not-allowed flex items-center gap-1.5 cursor-pointer"
          >
            {uploadingCover ? (
              <span>Uploading...</span>
            ) : (
              <>
                <CheckCircle2 size={14} />
                <span>Save Cover Image</span>
              </>
            )}
          </button>
        </div>
      </div>
    </div>
  );
}
