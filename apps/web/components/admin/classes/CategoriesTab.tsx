'use client';

import React, { useState, useEffect } from 'react';
import { Layers, Plus, Edit3, X } from 'lucide-react';
import { fetchAPI } from '@/lib/api';

export interface AcademicCategoryItem {
  id: string;
  name: string;
  cambridge_stage: 'EARLY_YEARS' | 'PRIMARY' | 'LOWER_SECONDARY' | 'UPPER_SECONDARY' | 'ADVANCED';
  qualification: string;
  age_range?: string;
  description?: string;
  sort_order: number;
  is_active: boolean;
  levels_count?: number;
  groups_count?: number;
}

const STAGE_LABELS: Record<string, { label: string; color: string }> = {
  EARLY_YEARS: { label: 'Early Years (Ages 3–6)', color: 'bg-emerald-50 text-emerald-700 border-emerald-200' },
  PRIMARY: { label: 'Primary (Ages 5–11 / KS1–2)', color: 'bg-blue-50 text-blue-700 border-blue-200' },
  LOWER_SECONDARY: { label: 'Lower Secondary (Ages 11–14 / KS3)', color: 'bg-indigo-50 text-indigo-700 border-indigo-200' },
  UPPER_SECONDARY: { label: 'Upper Secondary / IGCSE (Ages 14–16 / KS4)', color: 'bg-purple-50 text-purple-700 border-purple-200' },
  ADVANCED: { label: 'Advanced / AS & A Level (Ages 16–19 / KS5)', color: 'bg-amber-50 text-amber-800 border-amber-200' },
};

export const CategoriesTab: React.FC = () => {
  const [categories, setCategories] = useState<AcademicCategoryItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingCategory, setEditingCategory] = useState<AcademicCategoryItem | null>(null);

  // Form state
  const [name, setName] = useState('');
  const [cambridgeStage, setCambridgeStage] = useState<'EARLY_YEARS' | 'PRIMARY' | 'LOWER_SECONDARY' | 'UPPER_SECONDARY' | 'ADVANCED'>('UPPER_SECONDARY');
  const [qualification, setQualification] = useState('');
  const [ageRange, setAgeRange] = useState('');
  const [description, setDescription] = useState('');
  const [formError, setFormError] = useState('');
  const [saving, setSaving] = useState(false);

  const loadCategories = async () => {
    setLoading(true);
    try {
      const res = await fetchAPI<{ categories: AcademicCategoryItem[] }>('/admin/academic-categories');
      if (res.success && Array.isArray(res.data?.categories)) {
        setCategories(res.data.categories);
      }
    } catch (err) {
      console.warn('Could not load categories:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadCategories();
  }, []);

  const openCreateModal = () => {
    setEditingCategory(null);
    setName('');
    setCambridgeStage('UPPER_SECONDARY');
    setQualification('Cambridge IGCSE');
    setAgeRange('Ages 14–16');
    setDescription('');
    setFormError('');
    setIsModalOpen(true);
  };

  const openEditModal = (cat: AcademicCategoryItem) => {
    setEditingCategory(cat);
    setName(cat.name);
    setCambridgeStage(cat.cambridge_stage);
    setQualification(cat.qualification);
    setAgeRange(cat.age_range || '');
    setDescription(cat.description || '');
    setFormError('');
    setIsModalOpen(true);
  };

  const handleToggleStatus = async (cat: AcademicCategoryItem) => {
    const nextStatus = !cat.is_active;
    try {
      await fetchAPI(`/admin/academic-categories/${cat.id}/status`, {
        method: 'PATCH',
        body: JSON.stringify({ isActive: nextStatus }),
      });
      setCategories((prev) =>
        prev.map((c) => (c.id === cat.id ? { ...c, is_active: nextStatus } : c))
      );
    } catch (err: unknown) {
      alert(err instanceof Error ? err.message : 'Failed to toggle status.');
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim() || !qualification.trim()) {
      setFormError('Name and Qualification are required.');
      return;
    }
    setSaving(true);
    setFormError('');

    try {
      if (editingCategory) {
        const res = await fetchAPI<unknown>(`/admin/academic-categories/${editingCategory.id}`, {
          method: 'PUT',
          body: JSON.stringify({
            name: name.trim(),
            cambridgeStage,
            qualification: qualification.trim(),
            ageRange: ageRange.trim(),
            description: description.trim(),
          }),
        });
        if (res.success) {
          setIsModalOpen(false);
          loadCategories();
        } else {
          setFormError(res.error?.message || 'Failed to update category.');
        }
      } else {
        const res = await fetchAPI<unknown>('/admin/academic-categories', {
          method: 'POST',
          body: JSON.stringify({
            name: name.trim(),
            cambridgeStage,
            qualification: qualification.trim(),
            ageRange: ageRange.trim(),
            description: description.trim(),
          }),
        });
        if (res.success) {
          setIsModalOpen(false);
          loadCategories();
        } else {
          setFormError(res.error?.message || 'Failed to create category.');
        }
      }
    } catch (err: unknown) {
      setFormError(err instanceof Error ? err.message : 'Request failed.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6 animate-in fade-in duration-200">
      {/* Top Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-white p-6 rounded-2xl border border-[#EAE7F0] shadow-2xs">
        <div>
          <div className="flex items-center gap-2">
            <span className="w-8 h-8 rounded-xl bg-[var(--brand-soft,#F0EBFA)] text-[var(--brand-primary,#7655C9)] flex items-center justify-center font-bold">
              <Layers size={18} />
            </span>
            <h2 className="text-lg font-bold text-[#24212D]">
              Cambridge Pathway Stages & Academic Categories
            </h2>
          </div>
          <p className="text-xs text-[#777386] mt-1">
            Configure the 5 official Cambridge education stages, qualifications (IGCSE, O Level, AS & A Level), and academy category policies.
          </p>
        </div>

        <button
          type="button"
          onClick={openCreateModal}
          className="flex items-center gap-1.5 px-4 py-2.5 bg-[var(--brand-primary,#7655C9)] hover:bg-[var(--brand-strong,#6543B5)] text-white text-xs font-bold rounded-xl transition-all shadow-2xs shrink-0 cursor-pointer"
        >
          <Plus size={16} />
          <span>Add Academic Category</span>
        </button>
      </div>

      {/* Categories Grid */}
      {loading ? (
        <div className="p-12 text-center text-xs text-[#777386] bg-white rounded-2xl border border-[#EAE7F0]">
          Loading Cambridge Academic Categories...
        </div>
      ) : categories.length === 0 ? (
        <div className="p-12 text-center bg-white rounded-2xl border border-[#EAE7F0]">
          <p className="text-xs font-bold text-[#24212D]">No Academic Categories Found</p>
          <p className="text-xs text-[#777386] mt-1">Click &ldquo;Add Academic Category&rdquo; to define your first Cambridge stage category.</p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {categories.map((cat) => {
            const stageMeta = STAGE_LABELS[cat.cambridge_stage] || {
              label: cat.cambridge_stage,
              color: 'bg-gray-50 text-gray-700 border-gray-200',
            };

            return (
              <div
                key={cat.id}
                className={`bg-white rounded-2xl p-5 border transition-all flex flex-col justify-between shadow-2xs ${
                  cat.is_active ? 'border-[#EAE7F0] hover:border-[var(--brand-primary,#7655C9)]/40' : 'border-gray-200 opacity-60 bg-gray-50/50'
                }`}
              >
                <div>
                  <div className="flex items-start justify-between gap-2 mb-3">
                    <span className={`text-[10px] font-bold px-2 py-0.5 rounded-lg border ${stageMeta.color}`}>
                      {stageMeta.label}
                    </span>
                    <button
                      type="button"
                      onClick={() => handleToggleStatus(cat)}
                      className={`text-[10px] font-bold px-2 py-0.5 rounded-full border transition-colors cursor-pointer ${
                        cat.is_active
                          ? 'bg-emerald-50 text-emerald-700 border-emerald-200 hover:bg-emerald-100'
                          : 'bg-gray-100 text-gray-600 border-gray-300 hover:bg-gray-200'
                      }`}
                    >
                      {cat.is_active ? 'Active' : 'Inactive'}
                    </button>
                  </div>

                  <h3 className="text-sm font-bold text-[#24212D] leading-snug">
                    {cat.name}
                  </h3>

                  <div className="flex items-center gap-2 mt-1">
                    <span className="text-[11px] font-semibold text-[var(--brand-primary,#7655C9)]">
                      {cat.qualification}
                    </span>
                    {cat.age_range && (
                      <>
                        <span className="text-gray-300">•</span>
                        <span className="text-[11px] text-[#777386]">{cat.age_range}</span>
                      </>
                    )}
                  </div>

                  {cat.description && (
                    <p className="text-xs text-[#777386] mt-2.5 line-clamp-2 leading-relaxed">
                      {cat.description}
                    </p>
                  )}
                </div>

                <div className="pt-4 mt-4 border-t border-[#F0EDF5] flex items-center justify-between">
                  <div className="flex items-center gap-3 text-[11px] text-[#777386]">
                    <span>
                      <strong className="text-[#24212D]">{cat.levels_count || 0}</strong> Levels
                    </span>
                    <span>•</span>
                    <span>
                      <strong className="text-[#24212D]">{cat.groups_count || 0}</strong> Cohorts
                    </span>
                  </div>

                  <button
                    type="button"
                    onClick={() => openEditModal(cat)}
                    className="p-1.5 text-[#777386] hover:text-[var(--brand-primary,#7655C9)] hover:bg-[#F7F6FA] rounded-lg transition-colors cursor-pointer"
                    title="Edit Category"
                  >
                    <Edit3 size={15} />
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Create / Edit Modal */}
      {isModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/40 backdrop-blur-xs animate-in fade-in duration-200">
          <div className="bg-white rounded-2xl w-full max-w-lg shadow-2xl border border-[#EAE7F0] overflow-hidden">
            <div className="flex items-center justify-between px-6 py-4 border-b border-[#EAE7F0]">
              <div className="flex items-center gap-2.5">
                <div className="w-8 h-8 rounded-xl bg-[var(--brand-soft,#F0EBFA)] text-[var(--brand-primary,#7655C9)] flex items-center justify-center font-bold">
                  <Layers size={16} />
                </div>
                <h3 className="text-sm font-bold text-[#24212D]">
                  {editingCategory ? 'Edit Academic Category' : 'Create Academic Category'}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setIsModalOpen(false)}
                className="p-1.5 text-[#777386] hover:text-[#24212D] rounded-lg"
              >
                <X size={16} />
              </button>
            </div>

            <form onSubmit={handleSubmit} className="p-6 space-y-4">
              {formError && (
                <div className="p-3 bg-red-50 border border-red-200 rounded-xl text-xs text-red-600 font-medium">
                  {formError}
                </div>
              )}

              <div>
                <label className="block text-xs font-bold text-[#24212D] mb-1.5 uppercase tracking-wider">
                  Cambridge Pathway Stage *
                </label>
                <select
                  value={cambridgeStage}
                  onChange={(e) => setCambridgeStage(e.target.value as AcademicCategoryItem['cambridge_stage'])}
                  className="w-full px-3.5 py-2 text-xs font-semibold text-[#24212D] bg-[#F7F6FA] border border-[#EAE7F0] rounded-xl outline-none focus:bg-white focus:border-[var(--brand-primary,#7655C9)]"
                >
                  <option value="EARLY_YEARS">Cambridge Early Years (Ages 3–6)</option>
                  <option value="PRIMARY">Cambridge Primary (Ages 5–11 / Key Stage 1 & 2)</option>
                  <option value="LOWER_SECONDARY">Cambridge Lower Secondary (Ages 11–14 / Key Stage 3)</option>
                  <option value="UPPER_SECONDARY">Cambridge Upper Secondary (Ages 14–16 / IGCSE & O Level)</option>
                  <option value="ADVANCED">Cambridge Advanced / Sixth Form (Ages 16–19 / AS & A Level)</option>
                </select>
              </div>

              <div>
                <label className="block text-xs font-bold text-[#24212D] mb-1.5 uppercase tracking-wider">
                  Category Name *
                </label>
                <input
                  type="text"
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="e.g. Cambridge Upper Secondary – IGCSE"
                  className="w-full px-3.5 py-2 text-xs text-[#24212D] bg-[#F7F6FA] border border-[#EAE7F0] rounded-xl outline-none focus:bg-white focus:border-[var(--brand-primary,#7655C9)]"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold text-[#24212D] mb-1.5 uppercase tracking-wider">
                    Qualification / Programme *
                  </label>
                  <input
                    type="text"
                    required
                    value={qualification}
                    onChange={(e) => setQualification(e.target.value)}
                    placeholder="e.g. Cambridge IGCSE"
                    className="w-full px-3.5 py-2 text-xs text-[#24212D] bg-[#F7F6FA] border border-[#EAE7F0] rounded-xl outline-none focus:bg-white focus:border-[var(--brand-primary,#7655C9)]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-[#24212D] mb-1.5 uppercase tracking-wider">
                    Age / Year Range
                  </label>
                  <input
                    type="text"
                    value={ageRange}
                    onChange={(e) => setAgeRange(e.target.value)}
                    placeholder="e.g. Ages 14–16 (Years 10–11)"
                    className="w-full px-3.5 py-2 text-xs text-[#24212D] bg-[#F7F6FA] border border-[#EAE7F0] rounded-xl outline-none focus:bg-white focus:border-[var(--brand-primary,#7655C9)]"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-[#24212D] mb-1.5 uppercase tracking-wider">
                  Description
                </label>
                <textarea
                  rows={2}
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder="Brief summary of syllabus frameworks and learning outcomes..."
                  className="w-full px-3.5 py-2 text-xs text-[#24212D] bg-[#F7F6FA] border border-[#EAE7F0] rounded-xl outline-none focus:bg-white focus:border-[var(--brand-primary,#7655C9)] resize-none"
                />
              </div>

              <div className="flex items-center justify-end gap-3 pt-3 border-t border-[#EAE7F0]">
                <button
                  type="button"
                  onClick={() => setIsModalOpen(false)}
                  className="px-4 py-2 text-xs font-semibold text-[#777386] hover:bg-[#F7F6FA] rounded-xl transition-colors cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="px-5 py-2 bg-[var(--brand-primary,#7655C9)] hover:bg-[var(--brand-strong,#6543B5)] text-white text-xs font-bold rounded-xl transition-all shadow-xs cursor-pointer disabled:opacity-50"
                >
                  {saving ? 'Saving...' : editingCategory ? 'Update Category' : 'Create Category'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};

export default CategoriesTab;
