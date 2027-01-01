'use client';

import React, { useState, useEffect, Suspense, useMemo } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  Search,
  Plus,
  ChevronRight,
  Trash2,
  Edit3,
  X,
  CheckCircle2,
  ExternalLink,
} from 'lucide-react';
import { getLocalDateString } from '@lpf/shared';
import { TeacherHeader, TeacherProfile } from '@/components/teacher';
import { fetchAPI } from '@/lib/api';
import { getStoredUser } from '@/lib/auth';

interface AssignmentItem {
  id: string;
  title: string;
  instructions: string;
  assignmentType: 'MCQ' | 'ESSAY';
  deadline: string;
  maxMark: number;
  isPublished: boolean;
  publishedAt?: string;
  createdAt: string;
  questionPaperName?: string;
  questionPaperUrl?: string;
  questionPaperSize?: number;
  subject: {
    id: string;
    name: string;
    code: string;
  };
  academicGroup: {
    id: string;
    name: string;
    totalEnrolled?: number;
  };
  topic: {
    id: string;
    name: string;
  };
  submissionsCount: number;
  gradedCount: number;
  pendingGradingCount: number;
  autoMarked: boolean;
  status: 'Active' | 'Draft' | 'Closed' | 'Done';
}

function TeacherAssignmentsContent() {
  const router = useRouter();

  const [teacher, setTeacher] = useState<TeacherProfile>({
    id: 'usr_teacher',
    firstName: 'Faculty',
    lastName: 'Member',
    fullName: 'Faculty Member',
    email: 'teacher@lpf.lk',
    initials: 'FM',
    roleTitle: 'Teacher Account',
  });

  const [assignments, setAssignments] = useState<AssignmentItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedGroup, setSelectedGroup] = useState('ALL');
  const [selectedType, setSelectedType] = useState('ALL');
  const [selectedStatus, setSelectedStatus] = useState('ALL');
  const [currentPage, setCurrentPage] = useState(1);
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  // Edit Assignment Modal State
  const [editingAssignment, setEditingAssignment] = useState<AssignmentItem | null>(null);
  const [editTitle, setEditTitle] = useState('');
  const [editInstructions, setEditInstructions] = useState('');
  const [editDeadlineDate, setEditDeadlineDate] = useState('');
  const [editDeadlineTime, setEditDeadlineTime] = useState('17:00');
  const [editMaxMark, setEditMaxMark] = useState('100');
  const [savingEdit, setSavingEdit] = useState(false);

  // Load teacher
  useEffect(() => {
    const user = getStoredUser();
    if (user) {
      const firstName = user.firstName || 'Faculty';
      const lastName = user.lastName || 'Member';
      setTeacher({
        id: user.id || 'usr_teacher',
        firstName,
        lastName,
        fullName: `${firstName} ${lastName}`.trim(),
        email: user.email || 'teacher@lpf.lk',
        initials: `${firstName[0] || 'F'}${lastName[0] || 'M'}`.toUpperCase(),
        roleTitle: user.role === 'ADMIN' ? 'Administrator' : 'Teacher Account',
      });
    }
  }, []);

  // Fetch assignments
  const loadAssignments = async () => {
    try {
      setLoading(true);
      const res = await fetchAPI<AssignmentItem[]>('/teacher/assignments');
      if (res.success && Array.isArray(res.data)) {
        setAssignments(res.data);
      }
    } catch (err) {
      console.error('Failed to load assignments:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadAssignments();
  }, []);

  // Filtered assignments
  const filteredAssignments = useMemo(() => {
    return assignments.filter((item) => {
      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase().trim();
        const matchTitle = item.title.toLowerCase().includes(q);
        const matchTopic = item.topic?.name.toLowerCase().includes(q);
        if (!matchTitle && !matchTopic) return false;
      }
      if (selectedGroup !== 'ALL' && item.academicGroup?.id !== selectedGroup && item.academicGroup?.name !== selectedGroup) {
        return false;
      }
      if (selectedType !== 'ALL' && item.assignmentType !== selectedType) {
        return false;
      }
      if (selectedStatus !== 'ALL' && item.status.toLowerCase() !== selectedStatus.toLowerCase()) {
        return false;
      }
      return true;
    });
  }, [assignments, searchQuery, selectedGroup, selectedType, selectedStatus]);

  const pageSize = 10;
  const totalPages = Math.max(1, Math.ceil(filteredAssignments.length / pageSize));
  const safePage = Math.min(currentPage, totalPages);
  const paginatedAssignments = useMemo(() => {
    const start = (safePage - 1) * pageSize;
    return filteredAssignments.slice(start, start + pageSize);
  }, [filteredAssignments, safePage]);

  // Extract unique groups
  const uniqueGroups = useMemo(() => {
    return Array.from(
      new Map(
        assignments
          .filter((a) => a.academicGroup?.id)
          .map((a) => [a.academicGroup.id, a.academicGroup.name])
      ).entries()
    );
  }, [assignments]);

  // Handle clicking on an assignment card
  const handleCardClick = (asg: AssignmentItem) => {
    if (asg.assignmentType === 'MCQ') {
      if (asg.status === 'Draft') {
        router.push(`/teacher/assignments/${asg.id}/builder`);
      } else {
        router.push(`/teacher/assignments/${asg.id}/analytics`);
      }
    } else {
      router.push(`/teacher/assignments/${asg.id}/grade`);
    }
  };

  // Delete Assignment Handler (for ANY assignment)
  const handleDeleteAssignment = async (e: React.MouseEvent, asg: AssignmentItem) => {
    e.stopPropagation();
    if (!confirm(`Are you sure you want to delete assignment "${asg.title}"? This cannot be undone.`)) return;
    try {
      const res = await fetchAPI<unknown>(`/teacher/assignments/${asg.id}`, {
        method: 'DELETE',
      });
      if (res.success) {
        setAssignments((prev) => prev.filter((a) => a.id !== asg.id));
        setToastMessage(`Assignment "${asg.title}" deleted.`);
        setTimeout(() => setToastMessage(null), 3000);
      }
    } catch (err) {
      console.error('Failed to delete assignment:', err);
    }
  };

  // Open Edit Modal
  const openEditModal = (e: React.MouseEvent, asg: AssignmentItem) => {
    e.stopPropagation();
    setEditingAssignment(asg);
    setEditTitle(asg.title);
    setEditInstructions(asg.instructions || '');
    try {
      const d = new Date(asg.deadline);
      setEditDeadlineDate(getLocalDateString(d));
      setEditDeadlineTime(d.toTimeString().slice(0, 5));
    } catch {
      setEditDeadlineDate(getLocalDateString());
      setEditDeadlineTime('17:00');
    }
    setEditMaxMark(String(asg.maxMark || (asg.assignmentType === 'MCQ' ? 20 : 100)));
  };

  // Save Edit Assignment
  const handleSaveEdit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingAssignment) return;
    if (!editTitle.trim()) {
      alert('Please enter an assignment title.');
      return;
    }

    try {
      setSavingEdit(true);
      const fullDeadline = `${editDeadlineDate}T${editDeadlineTime}:00`;
      const res = await fetchAPI<unknown>(`/teacher/assignments/${editingAssignment.id}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          title: editTitle.trim(),
          instructions: editInstructions.trim(),
          deadline: fullDeadline,
          maxMark: parseFloat(editMaxMark) || 100,
        }),
      });

      if (res.success) {
        setAssignments((prev) =>
          prev.map((a) =>
            a.id === editingAssignment.id
              ? {
                  ...a,
                  title: editTitle.trim(),
                  instructions: editInstructions.trim(),
                  deadline: fullDeadline,
                  maxMark: parseFloat(editMaxMark) || 100,
                }
              : a
          )
        );
        setToastMessage('Assignment updated successfully.');
        setTimeout(() => setToastMessage(null), 3000);
        setEditingAssignment(null);
      } else {
        alert(res.error?.message || 'Failed to update assignment.');
      }
    } catch (err: unknown) {
      alert(err instanceof Error ? err.message : 'Error updating assignment.');
    } finally {
      setSavingEdit(false);
    }
  };

  return (
    <>
      <TeacherHeader
        teacher={teacher}
        breadcrumbCurrent="Assignments"
        searchPlaceholder="Search assignments..."
      />

      <main className="p-6 sm:p-8 max-w-[1400px] w-full mx-auto space-y-6 select-none">
        {/* Toast */}
        {toastMessage && (
          <div className="fixed bottom-6 right-6 z-50 flex items-center gap-2 px-4 py-3 bg-[#1F2937] text-white text-xs font-semibold rounded-xl shadow-xl animate-fade-in">
            <CheckCircle2 size={16} className="text-emerald-400" />
            <span>{toastMessage}</span>
          </div>
        )}

        {/* Top Header Row */}
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div>
            <h1 className="text-2xl font-bold text-[#1F2937] tracking-tight">
              Assignments
            </h1>
            <p className="text-sm text-[#6B7280] mt-1">
              Single unified module for MCQ assessments and Essay/File coursework submissions
            </p>
          </div>

          <div className="flex items-center gap-3 shrink-0">
            <Link
              href="/teacher/assignments/create?type=MCQ"
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#6C5CE7] hover:bg-[#5B4CD9] text-white text-sm font-semibold shadow-xs transition-colors"
            >
              <Plus size={16} />
              <span>Create MCQ Assignment</span>
            </Link>

            <Link
              href="/teacher/assignments/create?type=ESSAY"
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#6C5CE7] hover:bg-[#5B4CD9] text-white text-sm font-semibold shadow-xs transition-colors"
            >
              <Plus size={16} />
              <span>Create Essay Assignment</span>
            </Link>
          </div>
        </div>

        {/* Search & Filter Toolbar */}
        <div className="bg-white rounded-xl border border-gray-200 p-2 shadow-2xs flex flex-col md:flex-row items-stretch md:items-center gap-2">
          {/* Search Input */}
          <div className="flex items-center gap-2.5 flex-1 px-3 py-1.5">
            <Search size={16} className="text-[#9CA3AF] shrink-0" />
            <input
              type="text"
              placeholder="Search by assignment title, topic..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full text-xs text-[#1F2937] placeholder-[#9CA3AF] bg-transparent focus:outline-none"
            />
          </div>

          <div className="hidden md:block h-6 w-[1px] bg-gray-200 shrink-0" />

          {/* Group Filter */}
          <div className="relative px-2">
            <select
              value={selectedGroup}
              onChange={(e) => setSelectedGroup(e.target.value)}
              className="w-full md:w-auto text-xs text-[#4B5563] font-medium bg-transparent border-none focus:outline-none pr-6 cursor-pointer"
            >
              <option value="ALL">Group: All Assigned Groups</option>
              {uniqueGroups.map(([id, name]) => (
                <option key={id} value={id}>
                  {name}
                </option>
              ))}
            </select>
          </div>

          <div className="hidden md:block h-6 w-[1px] bg-gray-200 shrink-0" />

          {/* Type Filter */}
          <div className="relative px-2">
            <select
              value={selectedType}
              onChange={(e) => setSelectedType(e.target.value)}
              className="w-full md:w-auto text-xs text-[#4B5563] font-medium bg-transparent border-none focus:outline-none pr-6 cursor-pointer"
            >
              <option value="ALL">Type: All (MCQ and Essay)</option>
              <option value="MCQ">MCQ Assessment</option>
              <option value="ESSAY">Essay / File Work</option>
            </select>
          </div>

          <div className="hidden md:block h-6 w-[1px] bg-gray-200 shrink-0" />

          {/* Status Filter */}
          <div className="relative px-2">
            <select
              value={selectedStatus}
              onChange={(e) => setSelectedStatus(e.target.value)}
              className="w-full md:w-auto text-xs text-[#4B5563] font-medium bg-transparent border-none focus:outline-none pr-6 cursor-pointer"
            >
              <option value="ALL">Status: All Statuses</option>
              <option value="Active">Active</option>
              <option value="Draft">Draft</option>
              <option value="Done">Done</option>
            </select>
          </div>

          {/* Filter Button */}
          <button
            type="button"
            onClick={() => loadAssignments()}
            className="px-4 py-2 rounded-lg bg-[#F0EBFA] hover:bg-[#E4DCF9] text-[#6C5CE7] text-xs font-semibold transition-colors shrink-0"
          >
            Filter
          </button>
        </div>

        {/* Assignments Table / Card Rows */}
        <div className="space-y-3">
          {/* Table Header */}
          <div className="hidden md:grid grid-cols-12 gap-4 px-5 py-2 text-[11px] font-bold text-[#6B7280] uppercase tracking-wider">
            <div className="col-span-3">ASSIGNMENT TITLE AND TOPIC</div>
            <div className="col-span-2">ACADEMIC GROUP</div>
            <div className="col-span-2">TYPE</div>
            <div className="col-span-2">SUBMISSIONS</div>
            <div className="col-span-2">DEADLINE</div>
            <div className="col-span-1 text-right">STATUS / ACTION</div>
          </div>

          {/* Card Rows */}
          {loading ? (
            <div className="bg-white rounded-xl border border-gray-200 p-12 text-center text-xs text-gray-500">
              Loading assignments...
            </div>
          ) : filteredAssignments.length === 0 ? (
            <div className="bg-white rounded-xl border border-gray-200 p-16 text-center space-y-3">
              <p className="text-sm font-semibold text-gray-800">No assignments created yet</p>
              <p className="text-xs text-gray-500">
                Click &quot;Create MCQ Assignment&quot; or &quot;Create Essay Assignment&quot; to get started.
              </p>
            </div>
          ) : (
            paginatedAssignments.map((asg) => {
              const isMCQ = asg.assignmentType === 'MCQ';
              const deadlineDate = new Date(asg.deadline);
              const deadlineStr = deadlineDate.toLocaleDateString('en-GB', {
                day: '2-digit',
                month: 'short',
                year: 'numeric',
              });
              const deadlineTimeStr = deadlineDate.toLocaleTimeString('en-US', {
                hour: '2-digit',
                minute: '2-digit',
                hour12: true,
              });

              return (
                <div
                  key={asg.id}
                  onClick={() => handleCardClick(asg)}
                  className="bg-white rounded-xl border border-gray-200 p-4.5 shadow-2xs hover:shadow-xs transition-all grid grid-cols-1 md:grid-cols-12 gap-4 items-center border-l-[4px] border-l-[#6C5CE7] cursor-pointer group"
                >
                  {/* Title & Topic */}
                  <div className="md:col-span-3">
                    <p className="text-sm font-bold text-[#1F2937] group-hover:text-[#6C5CE7] transition-colors">
                      {asg.title}
                    </p>
                    <p className="text-xs text-[#6B7280] mt-0.5">
                      Topic: {asg.topic?.name || 'General Curriculum'}
                    </p>
                  </div>

                  {/* Academic Group */}
                  <div className="md:col-span-2">
                    <p className="text-sm font-bold text-[#1F2937]">
                      {asg.academicGroup?.name || 'Assigned Group'}
                    </p>
                    <p className="text-xs text-[#6B7280] mt-0.5">
                      {asg.academicGroup?.totalEnrolled ?? 0} Students Enrolled
                    </p>
                  </div>

                  {/* Type */}
                  <div className="md:col-span-2">
                    {isMCQ ? (
                      <span className="inline-block px-3 py-1 rounded-full text-xs font-semibold bg-[#F0EBFA] text-[#6C5CE7]">
                        MCQ Assessment
                      </span>
                    ) : (
                      <span className="inline-block px-3 py-1 rounded-full text-xs font-semibold bg-[#FEF3C7] text-[#D97706]">
                        Essay / File Work
                      </span>
                    )}
                  </div>

                  {/* Submissions */}
                  <div className="md:col-span-2">
                    {isMCQ ? (
                      <div>
                        <p className="text-sm font-bold text-emerald-600">
                          {asg.submissionsCount ?? 0} / {asg.academicGroup?.totalEnrolled ?? 0} Completed
                        </p>
                        <p className="text-xs text-[#6B7280] mt-0.5">
                          Auto-marked by backend
                        </p>
                      </div>
                    ) : (
                      <div>
                        <p className="text-sm font-bold text-[#D97706]">
                          {asg.submissionsCount ?? 0} Submitted
                        </p>
                        <p className="text-xs text-[#D97706] mt-0.5">
                          {asg.pendingGradingCount ?? 0} Pending Grading
                        </p>
                      </div>
                    )}
                  </div>

                  {/* Deadline */}
                  <div className="md:col-span-2">
                    <p className="text-sm font-bold text-[#1F2937]">
                      {deadlineStr}
                    </p>
                    <p className="text-xs text-[#6B7280] mt-0.5">
                      {deadlineTimeStr}
                    </p>
                  </div>

                  {/* Status & Actions */}
                  <div className="md:col-span-1 flex items-center justify-end gap-1.5">
                    {asg.status === 'Active' ? (
                      <span className="inline-block px-3.5 py-1 rounded-full text-xs font-bold bg-[#ECFDF5] text-emerald-700">
                        Active
                      </span>
                    ) : asg.status === 'Closed' ? (
                      <span className="inline-block px-3.5 py-1 rounded-full text-xs font-bold bg-[#FEF3C7] text-[#D97706]">
                        Closed
                      </span>
                    ) : asg.status === 'Done' ? (
                      <span className="inline-block px-3.5 py-1 rounded-full text-xs font-bold bg-[#F3F4F6] text-[#6B7280]">
                        Done
                      </span>
                    ) : (
                      <span className="inline-block px-3.5 py-1 rounded-full text-xs font-bold bg-[#F0EBFA] text-[#6C5CE7]">
                        Draft
                      </span>
                    )}

                    {/* Edit Button */}
                    <button
                      type="button"
                      onClick={(e) => openEditModal(e, asg)}
                      title="Edit Assignment"
                      className="p-1.5 text-gray-500 hover:text-[#6C5CE7] hover:bg-[#F0EBFA] rounded-lg transition-colors"
                    >
                      <Edit3 size={14} />
                    </button>

                    {/* Delete Button for ANY assignment */}
                    <button
                      type="button"
                      onClick={(e) => handleDeleteAssignment(e, asg)}
                      title="Delete Assignment"
                      className="p-1.5 text-gray-400 hover:text-rose-600 hover:bg-rose-50 rounded-lg transition-colors"
                    >
                      <Trash2 size={14} />
                    </button>
                  </div>
                </div>
              );
            })
          )}
        </div>

        {/* Pagination */}
        <div className="pt-2 flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-[#6B7280]">
          <p>
            Showing {filteredAssignments.length === 0 ? 0 : (safePage - 1) * pageSize + 1} to{' '}
            {Math.min(safePage * pageSize, filteredAssignments.length)} of {filteredAssignments.length} assignments
          </p>

          <div className="flex items-center gap-1.5">
            {Array.from({ length: totalPages }, (_, idx) => idx + 1).map((pageNum) => (
              <button
                key={pageNum}
                type="button"
                onClick={() => setCurrentPage(pageNum)}
                className={`w-8 h-8 rounded-lg text-xs font-bold transition-colors ${
                  safePage === pageNum
                    ? 'bg-[#6C5CE7] text-white shadow-xs'
                    : 'bg-white border border-gray-200 text-gray-700 hover:bg-gray-50'
                }`}
              >
                {pageNum}
              </button>
            ))}
            <button
              type="button"
              onClick={() => setCurrentPage(Math.min(totalPages, safePage + 1))}
              disabled={safePage >= totalPages}
              className="w-8 h-8 rounded-lg border border-gray-200 text-gray-700 hover:bg-gray-50 flex items-center justify-center transition-colors disabled:opacity-40 disabled:cursor-not-allowed"
            >
              <ChevronRight size={14} />
            </button>
          </div>
        </div>
      </main>

      {/* Edit Assignment Modal */}
      {editingAssignment && (
        <div className="fixed inset-0 z-50 bg-black/40 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl border border-gray-200 shadow-2xl max-w-lg w-full p-6 space-y-5 animate-fade-in">
            {/* Header */}
            <div className="flex items-center justify-between pb-3 border-b border-gray-100">
              <div>
                <h3 className="text-base font-bold text-[#1F2937]">Edit Assignment</h3>
                <p className="text-xs text-gray-500">
                  {editingAssignment.assignmentType === 'MCQ' ? 'MCQ Assessment' : 'Essay / File Work'} • {editingAssignment.academicGroup.name}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setEditingAssignment(null)}
                className="p-1.5 text-gray-400 hover:text-gray-700 rounded-lg transition-colors"
              >
                <X size={18} />
              </button>
            </div>

            {/* Quick action to Builder if MCQ */}
            {editingAssignment.assignmentType === 'MCQ' && (
              <div className="p-3 bg-[#F0EBFA] rounded-xl flex items-center justify-between gap-3 text-xs">
                <div>
                  <span className="font-bold text-[#6C5CE7]">Need to edit MCQ Questions?</span>
                  <p className="text-[11px] text-[#6C5CE7]/80">Manage options, correct keys, and topic tags in Question Builder.</p>
                </div>
                <button
                  type="button"
                  onClick={() => router.push(`/teacher/assignments/${editingAssignment.id}/builder`)}
                  className="px-3 py-1.5 rounded-lg bg-[#6C5CE7] text-white font-semibold text-xs shadow-2xs hover:bg-[#5B4CD9] flex items-center gap-1 shrink-0"
                >
                  <span>Open Builder</span>
                  <ExternalLink size={12} />
                </button>
              </div>
            )}

            {/* Form */}
            <form onSubmit={handleSaveEdit} className="space-y-4">
              <div className="space-y-1">
                <label className="block text-xs font-bold text-[#1F2937]">Assignment Title *</label>
                <input
                  type="text"
                  value={editTitle}
                  onChange={(e) => setEditTitle(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-gray-200 text-xs font-medium text-[#1F2937] focus:outline-none focus:border-[#6C5CE7]"
                  required
                />
              </div>

              <div className="space-y-1">
                <label className="block text-xs font-bold text-[#1F2937]">Instructions</label>
                <textarea
                  rows={3}
                  value={editInstructions}
                  onChange={(e) => setEditInstructions(e.target.value)}
                  className="w-full p-3 rounded-xl border border-gray-200 text-xs text-[#1F2937] focus:outline-none focus:border-[#6C5CE7] resize-none"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1">
                  <label className="block text-xs font-bold text-[#1F2937]">Deadline Date</label>
                  <input
                    type="date"
                    value={editDeadlineDate}
                    onChange={(e) => setEditDeadlineDate(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl border border-gray-200 text-xs text-[#1F2937] focus:outline-none focus:border-[#6C5CE7]"
                  />
                </div>
                <div className="space-y-1">
                  <label className="block text-xs font-bold text-[#1F2937]">Deadline Time</label>
                  <input
                    type="time"
                    value={editDeadlineTime}
                    onChange={(e) => setEditDeadlineTime(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl border border-gray-200 text-xs text-[#1F2937] focus:outline-none focus:border-[#6C5CE7]"
                  />
                </div>
              </div>

              <div className="space-y-1">
                <label className="block text-xs font-bold text-[#1F2937]">Maximum Mark</label>
                <input
                  type="number"
                  value={editMaxMark}
                  onChange={(e) => setEditMaxMark(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-gray-200 text-xs text-[#1F2937] focus:outline-none focus:border-[#6C5CE7]"
                />
              </div>

              {/* Actions */}
              <div className="pt-3 border-t border-gray-100 flex items-center justify-end gap-3">
                <button
                  type="button"
                  onClick={() => setEditingAssignment(null)}
                  className="px-4 py-2 rounded-xl border border-gray-200 text-xs font-semibold text-gray-700 hover:bg-gray-50 transition-colors"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={savingEdit}
                  className="px-5 py-2 rounded-xl bg-[#6C5CE7] hover:bg-[#5B4CD9] text-white text-xs font-bold shadow-xs transition-colors"
                >
                  {savingEdit ? 'Saving...' : 'Save Changes'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </>
  );
}

export default function TeacherAssignmentsPage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen bg-[#F8F9FC] flex items-center justify-center">
          <div className="w-8 h-8 border-2 border-[#6C5CE7] border-t-transparent rounded-full animate-spin" />
        </div>
      }
    >
      <TeacherAssignmentsContent />
    </Suspense>
  );
}
