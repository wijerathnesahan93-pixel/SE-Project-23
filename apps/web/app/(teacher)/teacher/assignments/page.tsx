'use client';

import React, { useState, useEffect, Suspense, useMemo } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  Search,
  Plus,
  ChevronDown,
  ChevronRight,
  Trash2,
  Edit3,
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
  const router = useRouter();
  const [teacher, setTeacher] = useState<TeacherProfile>({
    id: 'usr_teacher',
    firstName: 'Eng. D.',
    lastName: 'Ranasinghe',
    fullName: 'Eng. D. Ranasinghe',
    email: 'd.ranasinghe@teacher.lpf.lk',
    initials: 'DR',
    roleTitle: 'Teacher Account',
  });

  const [assignments, setAssignments] = useState<AssignmentItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedGroup, setSelectedGroup] = useState('ALL');
  const [selectedType, setSelectedType] = useState('ALL');
  const [selectedStatus, setSelectedStatus] = useState('ALL');
  const [currentPage, setCurrentPage] = useState(1);

  // Load teacher
  useEffect(() => {
    const user = getStoredUser();
    if (user) {
      const firstName = user.firstName || 'Eng. D.';
      const lastName = user.lastName || 'Ranasinghe';
      setTeacher({
        id: user.id || 'usr_teacher',
        firstName,
        lastName,
        fullName: `${firstName} ${lastName}`.trim(),
        email: user.email || 'd.ranasinghe@teacher.lpf.lk',
        initials: 'DR',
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

  const handleDeleteAssignment = async (e: React.MouseEvent, id: string) => {
    e.stopPropagation();
    if (!confirm('Are you sure you want to delete this assignment?')) return;
    try {
      const res = await fetchAPI<any>(`/teacher/assignments/${id}`, {
        method: 'DELETE',
      });
      if (res.success) {
        setAssignments((prev) => prev.filter((a) => a.id !== id));
      }
    } catch (err) {
      console.error('Failed to delete assignment:', err);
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

        {/* Search & Filter Toolbar - Exactly matching media_1793030333185_b66e1446.png */}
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

          {/* Vertical Divider */}
          <div className="hidden md:block h-6 w-[1px] bg-gray-200 shrink-0" />

          {/* Group Dropdown */}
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

          {/* Vertical Divider */}
          <div className="hidden md:block h-6 w-[1px] bg-gray-200 shrink-0" />

          {/* Type Dropdown */}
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

          {/* Vertical Divider */}
          <div className="hidden md:block h-6 w-[1px] bg-gray-200 shrink-0" />

          {/* Status Dropdown */}
          <div className="relative px-2">
            <select
              value={selectedStatus}
              onChange={(e) => setSelectedStatus(e.target.value)}
              className="w-full md:w-auto text-xs text-[#4B5563] font-medium bg-transparent border-none focus:outline-none pr-6 cursor-pointer"
            >
              <option value="ALL">Status: All Statuses</option>
              <option value="Active">Active</option>
              <option value="Done">Done</option>
              <option value="Draft">Draft</option>
            </select>
          </div>

          {/* Filter Button */}
          <button
            type="button"
            className="px-6 py-2 rounded-lg bg-[#F0EBFA] hover:bg-[#E5DCF8] text-[#6C5CE7] text-xs font-semibold transition-colors shrink-0"
          >
            Filter
          </button>
        </div>

        {/* Assignments Table List */}
        <div className="space-y-3">
          {/* Header Row */}
          <div className="bg-[#F8F9FA] rounded-xl px-6 py-3 text-[11px] font-bold text-[#6B7280] uppercase tracking-wider hidden md:grid grid-cols-12 gap-4">
            <div className="col-span-3">ASSIGNMENT TITLE AND TOPIC</div>
            <div className="col-span-2">ACADEMIC GROUP</div>
            <div className="col-span-2">TYPE</div>
            <div className="col-span-2">SUBMISSIONS</div>
            <div className="col-span-2">DEADLINE</div>
            <div className="col-span-1 text-right">STATUS</div>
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
            filteredAssignments.map((asg) => {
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
                  <div className="md:col-span-1 flex items-center justify-end gap-2">
                    {asg.status === 'Active' ? (
                      <span className="inline-block px-3.5 py-1 rounded-full text-xs font-bold bg-[#ECFDF5] text-emerald-700">
                        Active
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

                    {asg.status === 'Draft' && (
                      <button
                        type="button"
                        onClick={(e) => handleDeleteAssignment(e, asg.id)}
                        title="Delete Draft"
                        className="p-1 text-gray-400 hover:text-rose-600 rounded-lg hover:bg-rose-50 transition-colors"
                      >
                        <Trash2 size={14} />
                      </button>
                    )}
                  </div>
                </div>
              );
            })
          )}
        </div>

        {/* Pagination */}
        <div className="pt-2 flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-[#6B7280]">
          <p>
            Showing {filteredAssignments.length === 0 ? 0 : 1} to {filteredAssignments.length} of {assignments.length} assignments
          </p>

          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => setCurrentPage(1)}
              className={`w-8 h-8 rounded-lg text-xs font-bold transition-colors ${
                currentPage === 1
                  ? 'bg-[#6C5CE7] text-white shadow-xs'
                  : 'bg-white border border-gray-200 text-gray-700 hover:bg-gray-50'
              }`}
            >
              1
            </button>
            <button
              type="button"
              onClick={() => setCurrentPage(2)}
              className={`w-8 h-8 rounded-lg text-xs font-bold transition-colors ${
                currentPage === 2
                  ? 'bg-[#6C5CE7] text-white shadow-xs'
                  : 'bg-white border border-gray-200 text-gray-700 hover:bg-gray-50'
              }`}
            >
              2
            </button>
            <button
              type="button"
              className="w-8 h-8 rounded-lg bg-white border border-gray-200 text-gray-700 hover:bg-gray-50 text-xs font-bold flex items-center justify-center transition-colors"
            >
              <ChevronRight size={14} />
            </button>
          </div>
        </div>
      </main>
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
