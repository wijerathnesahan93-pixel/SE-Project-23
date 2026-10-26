'use client';

import React, { useState, useEffect, Suspense } from 'react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import {
  Plus,
  Search,
  Filter,
  Calendar,
  Clock,
  CheckCircle2,
  AlertCircle,
  FileText,
  BarChart2,
  ChevronRight,
  Trash2,
  BookOpen,
  Users,
  Check,
  HelpCircle,
  ExternalLink,
  Sparkles,
} from 'lucide-react';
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
    totalEnrolled: number;
  };
  topic: {
    id: string;
    name: string;
  };
  submissionsCount: number;
  gradedCount: number;
  pendingGradingCount: number;
  autoMarked: boolean;
  status: 'Active' | 'Done' | 'Draft' | 'Closed';
}

function TeacherAssignmentsContent() {
  const searchParams = useSearchParams();
  const [teacher, setTeacher] = useState<TeacherProfile>({
    id: 'usr_teacher',
    firstName: 'Nuwan',
    lastName: 'Pradeep',
    fullName: 'Nuwan Pradeep',
    email: 'nuwan.pradeep@teacher.lpf.lk',
    initials: 'NP',
    roleTitle: 'Teacher Account',
  });

  const [assignments, setAssignments] = useState<AssignmentItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedGroup, setSelectedGroup] = useState('ALL');
  const [selectedType, setSelectedType] = useState('ALL');
  const [selectedStatus, setSelectedStatus] = useState('ALL');

  // Delete modal state
  const [deleteModal, setDeleteModal] = useState<{
    isOpen: boolean;
    assignmentId: string;
    title: string;
  }>({
    isOpen: false,
    assignmentId: '',
    title: '',
  });

  const [toastMessage, setToastMessage] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  // Load teacher profile
  useEffect(() => {
    const user = getStoredUser();
    if (user) {
      const firstName = user.firstName || 'Nuwan';
      const lastName = user.lastName || 'Pradeep';
      setTeacher({
        id: user.id || 'usr_teacher',
        firstName,
        lastName,
        fullName: `${firstName} ${lastName}`.trim(),
        email: user.email || 'nuwan.pradeep@teacher.lpf.lk',
        initials: `${firstName[0] || 'N'}${lastName[0] || 'P'}`.toUpperCase(),
        roleTitle: user.role === 'ADMIN' ? 'Administrator' : 'Teacher Account',
      });
    }
  }, []);

  // Fetch assignments from API
  const loadAssignments = async () => {
    try {
      setLoading(true);
      const res = await fetchAPI<AssignmentItem[]>('/teacher/assignments');
      if (res.success && Array.isArray(res.data)) {
        setAssignments(res.data);
      } else {
        setAssignments([]);
      }
    } catch (err: any) {
      console.error('Failed to load assignments:', err);
      setErrorMessage('Failed to load assignments. Please check your connection.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadAssignments();
  }, []);

  // Show toast notification
  const showToast = (msg: string) => {
    setToastMessage(msg);
    setTimeout(() => setToastMessage(null), 4000);
  };

  // Delete assignment
  const handleDeleteAssignment = async () => {
    if (!deleteModal.assignmentId) return;
    try {
      const res = await fetchAPI(`/teacher/assignments/${deleteModal.assignmentId}`, {
        method: 'DELETE',
      });
      if (res.success) {
        showToast(`Assignment "${deleteModal.title}" has been deleted.`);
        setDeleteModal({ isOpen: false, assignmentId: '', title: '' });
        loadAssignments();
      } else {
        setErrorMessage(res.error?.message || 'Failed to delete assignment.');
      }
    } catch (err: any) {
      setErrorMessage(err.message || 'Error occurred while deleting assignment.');
    }
  };

  // Filter assignments
  const filteredAssignments = assignments.filter((item) => {
    // Search query
    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase().trim();
      const matchTitle = item.title.toLowerCase().includes(q);
      const matchTopic = item.topic?.name.toLowerCase().includes(q);
      const matchSubject = item.subject?.name.toLowerCase().includes(q);
      const matchGroup = item.academicGroup?.name.toLowerCase().includes(q);
      if (!matchTitle && !matchTopic && !matchSubject && !matchGroup) {
        return false;
      }
    }

    // Group filter
    if (selectedGroup !== 'ALL' && item.academicGroup?.id !== selectedGroup) {
      return false;
    }

    // Type filter
    if (selectedType !== 'ALL' && item.assignmentType !== selectedType) {
      return false;
    }

    // Status filter
    if (selectedStatus !== 'ALL' && item.status.toLowerCase() !== selectedStatus.toLowerCase()) {
      return false;
    }

    return true;
  });

  // Extract unique groups for dropdown
  const uniqueGroups = Array.from(
    new Map(
      assignments
        .filter((a) => a.academicGroup?.id)
        .map((a) => [a.academicGroup.id, a.academicGroup.name])
    ).entries()
  );

  // Compute summary stats
  const totalActive = assignments.filter((a) => a.status === 'Active').length;
  const totalPendingGrading = assignments.reduce((acc, curr) => acc + (curr.pendingGradingCount || 0), 0);
  const totalMCQs = assignments.filter((a) => a.assignmentType === 'MCQ').length;

  return (
    <>
      <TeacherHeader
        teacher={teacher}
        breadcrumbCurrent="Assignments Hub"
        searchPlaceholder="Search assignments, topics, or classes..."
        onSearchChange={(q) => setSearchQuery(q)}
      />

      <main className="p-4 sm:p-6 lg:p-8 space-y-6 max-w-7xl w-full mx-auto">
        {/* Toast Notification */}
        {toastMessage && (
          <div className="fixed bottom-6 right-6 z-50 flex items-center gap-3 px-5 py-3.5 bg-[#24212D] text-white rounded-xl shadow-2xl border border-white/10 animate-fade-in text-sm font-medium">
            <CheckCircle2 size={18} className="text-emerald-400 shrink-0" />
            <span>{toastMessage}</span>
          </div>
        )}

        {/* Error Notification */}
        {errorMessage && (
          <div className="p-4 rounded-xl bg-rose-50 border border-rose-200 text-rose-800 text-sm flex items-center justify-between">
            <div className="flex items-center gap-2">
              <AlertCircle size={18} className="shrink-0 text-rose-600" />
              <span>{errorMessage}</span>
            </div>
            <button
              onClick={() => setErrorMessage(null)}
              className="text-xs font-semibold uppercase hover:underline ml-4"
            >
              Dismiss
            </button>
          </div>
        )}

        {/* Top Header & Action CTAs */}
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div>
            <h1 className="text-2xl sm:text-3xl font-bold text-[#24212D] tracking-tight">
              Assignments Hub
            </h1>
            <p className="text-sm text-[#777386] mt-1">
              Create, monitor and evaluate Cambridge coursework and timed assessments.
            </p>
          </div>

          <div className="flex items-center gap-3 shrink-0 flex-wrap">
            <Link
              href="/teacher/assignments/create?type=MCQ"
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#7655C9] text-white text-sm font-medium hover:bg-[#6042A8] transition-colors shadow-sm"
            >
              <Plus size={16} />
              <span>Create MCQ Assignment</span>
            </Link>

            <Link
              href="/teacher/assignments/create?type=ESSAY"
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl border border-[#7655C9] text-[#7655C9] bg-white text-sm font-medium hover:bg-[#F0EBFA] transition-colors shadow-sm"
            >
              <Plus size={16} />
              <span>Create Essay Assignment</span>
            </Link>
          </div>
        </div>

        {/* Stat Glance Counters */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <div className="bg-white border border-[#EAE7F0] rounded-2xl p-4.5 flex items-center gap-3.5 shadow-xs">
            <div className="w-11 h-11 rounded-xl bg-[#F0EBFA] flex items-center justify-center text-[#7655C9] shrink-0">
              <FileText size={20} />
            </div>
            <div>
              <p className="text-xs font-medium text-[#777386]">Live Assessments</p>
              <p className="text-xl font-bold text-[#24212D]">{totalActive} Active</p>
            </div>
          </div>

          <div className="bg-white border border-[#EAE7F0] rounded-2xl p-4.5 flex items-center gap-3.5 shadow-xs">
            <div className="w-11 h-11 rounded-xl bg-amber-50 flex items-center justify-center text-amber-600 shrink-0">
              <AlertCircle size={20} />
            </div>
            <div>
              <p className="text-xs font-medium text-[#777386]">Grading Queue</p>
              <p className="text-xl font-bold text-amber-600">
                {totalPendingGrading} Pending Marking
              </p>
            </div>
          </div>

          <div className="bg-white border border-[#EAE7F0] rounded-2xl p-4.5 flex items-center gap-3.5 shadow-xs">
            <div className="w-11 h-11 rounded-xl bg-emerald-50 flex items-center justify-center text-emerald-600 shrink-0">
              <CheckCircle2 size={20} />
            </div>
            <div>
              <p className="text-xs font-medium text-[#777386]">Auto-Evaluated Quizzes</p>
              <p className="text-xl font-bold text-[#24212D]">{totalMCQs} Configured</p>
            </div>
          </div>
        </div>

        {/* Filter & Search Toolbar */}
        <div className="bg-white border border-[#EAE7F0] rounded-2xl p-4 shadow-xs">
          <div className="flex flex-col md:flex-row items-stretch md:items-center gap-3">
            {/* Search Input */}
            <div className="relative flex-1">
              <Search
                size={16}
                className="absolute left-3.5 top-1/2 -translate-y-1/2 text-[#777386]"
              />
              <input
                type="text"
                placeholder="Search assignments or syllabus topics..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="w-full pl-10 pr-4 py-2.5 rounded-xl border border-[#EAE7F0] text-sm text-[#24212D] placeholder-[#777386]/60 focus:outline-none focus:border-[#7655C9] focus:ring-1 focus:ring-[#7655C9] bg-white transition-all"
              />
            </div>

            {/* Target Group Dropdown */}
            <div className="w-full md:w-56">
              <select
                value={selectedGroup}
                onChange={(e) => setSelectedGroup(e.target.value)}
                className="w-full px-3 py-2.5 rounded-xl border border-[#EAE7F0] text-xs font-medium text-[#24212D] focus:outline-none focus:border-[#7655C9] bg-white"
              >
                <option value="ALL">All Target Groups</option>
                {uniqueGroups.map(([id, name]) => (
                  <option key={id} value={id}>
                    {name}
                  </option>
                ))}
              </select>
            </div>

            {/* Assessment Type Dropdown */}
            <div className="w-full md:w-48">
              <select
                value={selectedType}
                onChange={(e) => setSelectedType(e.target.value)}
                className="w-full px-3 py-2.5 rounded-xl border border-[#EAE7F0] text-xs font-medium text-[#24212D] focus:outline-none focus:border-[#7655C9] bg-white"
              >
                <option value="ALL">All Assessment Types</option>
                <option value="MCQ">MCQ Assessment</option>
                <option value="ESSAY">Essay / File Work</option>
              </select>
            </div>

            {/* Status Dropdown */}
            <div className="w-full md:w-36">
              <select
                value={selectedStatus}
                onChange={(e) => setSelectedStatus(e.target.value)}
                className="w-full px-3 py-2.5 rounded-xl border border-[#EAE7F0] text-xs font-medium text-[#24212D] focus:outline-none focus:border-[#7655C9] bg-white"
              >
                <option value="ALL">All Statuses</option>
                <option value="Active">Active</option>
                <option value="Draft">Draft</option>
                <option value="Done">Done</option>
                <option value="Closed">Closed</option>
              </select>
            </div>

            {/* Clear filters button */}
            {(searchQuery || selectedGroup !== 'ALL' || selectedType !== 'ALL' || selectedStatus !== 'ALL') && (
              <button
                onClick={() => {
                  setSearchQuery('');
                  setSelectedGroup('ALL');
                  setSelectedType('ALL');
                  setSelectedStatus('ALL');
                }}
                className="px-3 py-2.5 text-xs text-[#777386] hover:text-[#24212D] hover:bg-[#F7F6FA] rounded-xl transition-colors font-medium text-center shrink-0"
              >
                Reset
              </button>
            )}
          </div>
        </div>

        {/* Assignments Table & Cards */}
        <div className="bg-white border border-[#EAE7F0] rounded-2xl overflow-hidden shadow-xs">
          {loading ? (
            <div className="p-12 text-center text-[#777386] text-sm flex flex-col items-center justify-center gap-3">
              <div className="w-8 h-8 border-2 border-[#7655C9] border-t-transparent rounded-full animate-spin" />
              <span>Loading assignments and grading metrics...</span>
            </div>
          ) : filteredAssignments.length === 0 ? (
            <div className="p-16 text-center max-w-md mx-auto space-y-4">
              <div className="w-14 h-14 rounded-2xl bg-[#F0EBFA] text-[#7655C9] flex items-center justify-center mx-auto">
                <FileText size={26} />
              </div>
              <h3 className="text-base font-semibold text-[#24212D]">No assignments found</h3>
              <p className="text-xs text-[#777386] leading-relaxed">
                {assignments.length === 0
                  ? 'Get started by creating your first Cambridge MCQ Quiz or Essay assignment for your classes.'
                  : 'No assignments match the selected filters. Try resetting search or filter options.'}
              </p>
              {assignments.length === 0 && (
                <div className="pt-2 flex justify-center gap-3">
                  <Link
                    href="/teacher/assignments/create?type=MCQ"
                    className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#7655C9] text-white text-xs font-medium hover:bg-[#6042A8]"
                  >
                    <Plus size={14} /> Create MCQ
                  </Link>
                  <Link
                    href="/teacher/assignments/create?type=ESSAY"
                    className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl border border-[#7655C9] text-[#7655C9] text-xs font-medium hover:bg-[#F0EBFA]"
                  >
                    <Plus size={14} /> Create Essay
                  </Link>
                </div>
              )}
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="bg-[#FAF9FC] border-b border-[#EAE7F0] text-[#777386] font-semibold tracking-wider uppercase">
                    <th className="py-3.5 px-5 min-w-[260px]">Assignment Title & Topic</th>
                    <th className="py-3.5 px-4 min-w-[170px]">Academic Group</th>
                    <th className="py-3.5 px-4 min-w-[130px]">Type</th>
                    <th className="py-3.5 px-4 min-w-[210px]">Submissions & Marking</th>
                    <th className="py-3.5 px-4 min-w-[150px]">Deadline</th>
                    <th className="py-3.5 px-3 min-w-[90px]">Status</th>
                    <th className="py-3.5 px-5 text-right min-w-[160px]">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#EAE7F0]">
                  {filteredAssignments.map((asg) => {
                    const isMCQ = asg.assignmentType === 'MCQ';
                    const deadlineFormatted = new Date(asg.deadline).toLocaleDateString('en-US', {
                      month: 'short',
                      day: 'numeric',
                      year: 'numeric',
                      hour: '2-digit',
                      minute: '2-digit',
                    });

                    return (
                      <tr
                        key={asg.id}
                        className="hover:bg-[#FAF9FD] transition-colors group"
                      >
                        {/* Title & Topic */}
                        <td className="py-4 px-5">
                          <div className="space-y-1">
                            <div className="flex items-center gap-2">
                              <span className="font-semibold text-sm text-[#24212D] group-hover:text-[#7655C9] transition-colors">
                                {asg.title}
                              </span>
                              <span className="text-[10px] font-semibold px-2 py-0.5 rounded-md bg-[#F0EBFA] text-[#7655C9]">
                                {asg.subject?.code}
                              </span>
                            </div>
                            <div className="flex items-center gap-1.5 text-xs text-[#777386]">
                              <BookOpen size={12} className="text-[#7655C9] shrink-0" />
                              <span className="truncate max-w-[240px]">
                                {asg.topic?.name || 'General Curriculum'}
                              </span>
                            </div>
                          </div>
                        </td>

                        {/* Academic Group */}
                        <td className="py-4 px-4">
                          <div className="font-medium text-[#24212D]">
                            {asg.academicGroup?.name}
                          </div>
                          <div className="text-[11px] text-[#777386] flex items-center gap-1 mt-0.5">
                            <Users size={11} className="text-[#777386]/60" />
                            <span>{asg.academicGroup?.totalEnrolled || 42} Enrolled</span>
                          </div>
                        </td>

                        {/* Type Badge */}
                        <td className="py-4 px-4">
                          {isMCQ ? (
                            <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-medium bg-[#F0EBFA] text-[#7655C9] border border-[#7655C9]/20">
                              <Sparkles size={11} />
                              MCQ Assessment
                            </span>
                          ) : (
                            <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-medium bg-amber-50 text-amber-800 border border-amber-200">
                              <FileText size={11} />
                              Essay / File Work
                            </span>
                          )}
                        </td>

                        {/* Submissions & Marking */}
                        <td className="py-4 px-4">
                          {isMCQ ? (
                            <div>
                              <div className="font-semibold text-[#24212D] text-xs">
                                {asg.submissionsCount} / {asg.academicGroup?.totalEnrolled || 42} Completed
                              </div>
                              <div className="text-[11px] text-emerald-600 flex items-center gap-1 mt-0.5 font-medium">
                                <Check size={11} />
                                <span>Auto-marked by backend</span>
                              </div>
                            </div>
                          ) : (
                            <div>
                              <div className="font-semibold text-[#24212D] text-xs">
                                {asg.submissionsCount} Submitted
                              </div>
                              {asg.pendingGradingCount > 0 ? (
                                <div className="text-[11px] text-amber-700 font-medium flex items-center gap-1 mt-0.5">
                                  <AlertCircle size={11} />
                                  <span>{asg.pendingGradingCount} Pending Grading</span>
                                </div>
                              ) : asg.submissionsCount > 0 ? (
                                <div className="text-[11px] text-emerald-600 font-medium flex items-center gap-1 mt-0.5">
                                  <Check size={11} />
                                  <span>All graded</span>
                                </div>
                              ) : (
                                <div className="text-[11px] text-[#777386] mt-0.5">
                                  No submissions yet
                                </div>
                              )}
                            </div>
                          )}
                        </td>

                        {/* Deadline */}
                        <td className="py-4 px-4">
                          <div className="flex items-center gap-1.5 text-xs text-[#24212D] font-medium">
                            <Clock size={12} className="text-[#777386]" />
                            <span>{deadlineFormatted}</span>
                          </div>
                          <div className="text-[10px] text-[#777386] mt-0.5">
                            Max: {asg.maxMark} Marks
                          </div>
                        </td>

                        {/* Status */}
                        <td className="py-4 px-3">
                          {asg.status === 'Active' ? (
                            <span className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full text-[11px] font-semibold bg-emerald-50 text-emerald-700 border border-emerald-200">
                              <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" />
                              Active
                            </span>
                          ) : asg.status === 'Draft' ? (
                            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-semibold bg-slate-100 text-slate-700 border border-slate-200">
                              Draft
                            </span>
                          ) : (
                            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-semibold bg-purple-50 text-purple-700 border border-purple-200">
                              Done
                            </span>
                          )}
                        </td>

                        {/* Actions */}
                        <td className="py-4 px-5 text-right">
                          <div className="flex items-center justify-end gap-2">
                            {/* Route depending on type & status */}
                            {isMCQ ? (
                              asg.status === 'Draft' ? (
                                <Link
                                  href={`/teacher/assignments/${asg.id}/builder`}
                                  className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-[#7655C9] text-white text-xs font-medium hover:bg-[#6042A8] transition-colors"
                                >
                                  <span>Edit Builder</span>
                                  <ChevronRight size={13} />
                                </Link>
                              ) : (
                                <Link
                                  href={`/teacher/assignments/${asg.id}/analytics`}
                                  className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-[#F0EBFA] text-[#7655C9] text-xs font-semibold hover:bg-[#E2D8F7] transition-colors"
                                >
                                  <BarChart2 size={13} />
                                  <span>Analytics</span>
                                  <ChevronRight size={13} />
                                </Link>
                              )
                            ) : (
                              <Link
                                href={`/teacher/assignments/${asg.id}/grade`}
                                className={`inline-flex items-center gap-1 px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors ${
                                  asg.pendingGradingCount > 0
                                    ? 'bg-amber-500 text-white hover:bg-amber-600'
                                    : 'bg-[#F0EBFA] text-[#7655C9] hover:bg-[#E2D8F7]'
                                }`}
                              >
                                <span>Grading Hub</span>
                                <ChevronRight size={13} />
                              </Link>
                            )}

                            {/* Delete assignment button */}
                            <button
                              onClick={() =>
                                setDeleteModal({
                                  isOpen: true,
                                  assignmentId: asg.id,
                                  title: asg.title,
                                })
                              }
                              title="Delete assignment"
                              className="p-1.5 text-[#777386] hover:text-rose-600 hover:bg-rose-50 rounded-lg transition-colors"
                            >
                              <Trash2 size={14} />
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </main>

      {/* Delete Confirmation Modal */}
      {deleteModal.isOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/40 backdrop-blur-xs animate-fade-in">
          <div className="bg-white rounded-2xl max-w-md w-full p-6 shadow-2xl border border-[#EAE7F0] space-y-4">
            <div className="w-12 h-12 rounded-xl bg-rose-50 text-rose-600 flex items-center justify-center">
              <Trash2 size={24} />
            </div>

            <div>
              <h3 className="text-lg font-bold text-[#24212D]">Delete Assignment</h3>
              <p className="text-xs text-[#777386] mt-1.5 leading-relaxed">
                Are you sure you want to delete{' '}
                <strong className="text-[#24212D]">"{deleteModal.title}"</strong>? All
                associated questions, submissions, and student grading marks will be
                permanently removed. This action cannot be reversed.
              </p>
            </div>

            <div className="flex items-center justify-end gap-3 pt-3">
              <button
                type="button"
                onClick={() => setDeleteModal({ isOpen: false, assignmentId: '', title: '' })}
                className="px-4 py-2 text-xs font-semibold text-[#777386] hover:text-[#24212D] hover:bg-[#F7F6FA] rounded-xl transition-colors"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleDeleteAssignment}
                className="px-4 py-2 text-xs font-semibold text-white bg-rose-600 hover:bg-rose-700 rounded-xl transition-colors shadow-xs"
              >
                Yes, Delete Assignment
              </button>
            </div>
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
          <div className="w-8 h-8 border-2 border-[#7655C9] border-t-transparent rounded-full animate-spin" />
        </div>
      }
    >
      <TeacherAssignmentsContent />
    </Suspense>
  );
}
