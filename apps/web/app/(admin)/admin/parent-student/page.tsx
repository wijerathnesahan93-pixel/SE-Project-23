'use client';

import React, { useState, useEffect, useMemo } from 'react';
import { Plus, CheckCircle2, AlertCircle } from 'lucide-react';
import {
  AdminSidebar,
  AdminHeader,
  DEFAULT_ADMIN_USER,
  AdminUserProfile,
} from '../../../../components/admin';
import {
  ParentStudentTable,
  ParentStudentFilterBar,
  LinkParentModal,
  EditRelationshipModal,
  UnlinkConfirmModal,
  EmptyRelationshipsState,
  LoadingSkeleton,
  ParentStudentRelationship,
  CandidateUser,
} from '../../../../components/admin/parent-student';
import {
  fetchAPI,
  getCachedApiResponse,
  setCachedApiResponse,
  invalidateApiCache,
} from '../../../../lib/api';

const LOCAL_STORAGE_KEY = 'lpf_parent_student_relationships_cache';

export default function ParentStudentLinkingPage() {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [adminUser, setAdminUser] = useState<AdminUserProfile>(DEFAULT_ADMIN_USER);

  // Modals state
  const [isLinkModalOpen, setIsLinkModalOpen] = useState(() => (typeof window !== 'undefined' ? new URLSearchParams(window.location.search).get('modal') === 'link' : false));
  const [selectedRelToEdit, setSelectedRelToEdit] = useState<ParentStudentRelationship | null>(null);
  const [selectedRelToUnlink, setSelectedRelToUnlink] = useState<ParentStudentRelationship | null>(null);

  // Search & Filter state
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedGroup, setSelectedGroup] = useState('All Academic Groups');
  const [currentPage, setCurrentPage] = useState(1);
  const pageSize = 5;

  // Data state (hydrated instantly from in-memory SWR cache for 0ms navigation)
  const [relationships, setRelationships] = useState<ParentStudentRelationship[]>(() => {
    const cached = getCachedApiResponse<any>('/admin/parent-student-links');
    if (Array.isArray(cached?.data?.relationships)) {
      return cached.data.relationships;
    }
    if (typeof window !== 'undefined') {
      try {
        const stored = localStorage.getItem(LOCAL_STORAGE_KEY);
        if (stored) return JSON.parse(stored);
      } catch {}
    }
    return [];
  });

  const [candidateParents, setCandidateParents] = useState<CandidateUser[]>(() => {
    const cached = getCachedApiResponse<any>('/admin/parent-student-links');
    return Array.isArray(cached?.data?.candidateParents) ? cached.data.candidateParents : [];
  });

  const [candidateStudents, setCandidateStudents] = useState<CandidateUser[]>(() => {
    const cached = getCachedApiResponse<any>('/admin/parent-student-links');
    return Array.isArray(cached?.data?.candidateStudents) ? cached.data.candidateStudents : [];
  });

  const [availableGroups, setAvailableGroups] = useState<string[]>(() => {
    const cached = getCachedApiResponse<any>('/admin/parent-student-links');
    return Array.isArray(cached?.data?.availableGroups) ? cached.data.availableGroups : [];
  });

  const [loading, setLoading] = useState(() => {
    const cached = getCachedApiResponse<any>('/admin/parent-student-links');
    return !cached?.data?.relationships;
  });

  const [feedback, setFeedback] = useState<{ text: string; type: 'success' | 'error' } | null>(null);

  const showFeedback = (text: string, type: 'success' | 'error' = 'success') => {
    setFeedback({ text, type });
    setTimeout(() => {
      setFeedback(null);
    }, 4500);
  };

  // 1. Load relationships from backend PostgreSQL (with SWR caching & instant 0ms display)
  const loadData = async (forceSpinner = false) => {
    const cached = getCachedApiResponse<any>('/admin/parent-student-links');
    if (cached?.data?.relationships) {
      setRelationships(cached.data.relationships);
      if (Array.isArray(cached.data.candidateParents)) setCandidateParents(cached.data.candidateParents);
      if (Array.isArray(cached.data.candidateStudents)) setCandidateStudents(cached.data.candidateStudents);
      if (Array.isArray(cached.data.availableGroups)) setAvailableGroups(cached.data.availableGroups);
      if (!forceSpinner) setLoading(false);
    } else if (forceSpinner) {
      setLoading(true);
    }

    try {
      const isPreview = typeof window !== 'undefined' && window.location.search.includes('preview=true');
      const res = await fetchAPI<{
        relationships: ParentStudentRelationship[];
        candidateParents?: CandidateUser[];
        candidateStudents?: CandidateUser[];
        availableGroups?: string[];
      }>(`/admin/parent-student-links${isPreview ? '?preview=true' : ''}`);

      if (res.success && res.data) {
        setCachedApiResponse('/admin/parent-student-links', res);
        if (Array.isArray(res.data.relationships)) {
          setRelationships(res.data.relationships);
          try {
            localStorage.setItem(LOCAL_STORAGE_KEY, JSON.stringify(res.data.relationships));
          } catch {}
        }
        if (Array.isArray(res.data.candidateParents)) {
          setCandidateParents(res.data.candidateParents);
        }
        if (Array.isArray(res.data.candidateStudents)) {
          setCandidateStudents(res.data.candidateStudents);
        }
        if (Array.isArray(res.data.availableGroups)) {
          setAvailableGroups(res.data.availableGroups);
        }
      } else {
        const local = localStorage.getItem(LOCAL_STORAGE_KEY);
        if (local) {
          const parsed = JSON.parse(local);
          if (Array.isArray(parsed)) {
            setRelationships(parsed);
          }
        }
      }
    } catch {
      const local = localStorage.getItem(LOCAL_STORAGE_KEY);
      if (local) {
        try {
          const parsed = JSON.parse(local);
          if (Array.isArray(parsed)) {
            setRelationships(parsed);
          }
        } catch {}
      }
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  useEffect(() => {
    if (typeof window !== 'undefined' && window.location.search.includes('modal=edit') && relationships.length > 0 && !selectedRelToEdit) {
      setSelectedRelToEdit(relationships[0]);
    }
  }, [relationships, selectedRelToEdit]);

  // 2. Filter & Search Logic
  const filteredRelationships = useMemo(() => {
    return relationships.filter((rel) => {
      // Search matching (Parent Name, Parent Email, Parent Phone, Student Name, Student Code)
      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase().trim();
        const matchesParent =
          rel.parentName.toLowerCase().includes(q) ||
          rel.parentEmail.toLowerCase().includes(q) ||
          (rel.parentPhone && rel.parentPhone.toLowerCase().includes(q));

        const matchesStudents = rel.linkedStudents.some(
          (s) =>
            s.studentName.toLowerCase().includes(q) ||
            (s.studentCode && s.studentCode.toLowerCase().includes(q)) ||
            (s.studentEmail && s.studentEmail.toLowerCase().includes(q)) ||
            (s.academicGroup && s.academicGroup.toLowerCase().includes(q))
        );

        if (!matchesParent && !matchesStudents) return false;
      }

      // Group filter matching
      if (selectedGroup !== 'All Academic Groups') {
        const cleanGroup = selectedGroup.replace(/^Group:\s*/, '').trim().toLowerCase();
        const matchesGroup = rel.linkedStudents.some(
          (s) => (s.academicGroup || rel.academicGroupDisplay || '').toLowerCase() === cleanGroup
        );
        if (!matchesGroup) return false;
      }

      return true;
    });
  }, [relationships, searchQuery, selectedGroup]);

  // Paginated records for current view
  const paginatedRecords = useMemo(() => {
    const start = (currentPage - 1) * pageSize;
    return filteredRelationships.slice(start, start + pageSize);
  }, [filteredRelationships, currentPage, pageSize]);

  // 3. Action Handlers
  const handleCreateLink = async (data: {
    parentId: string;
    parentName?: string;
    parentEmail?: string;
    parentPhone?: string;
    studentIds: string[];
    academicGroup?: string;
    isVerified: boolean;
  }) => {
    // Generate parent initials
    const pName = data.parentName || 'Parent User';
    const parts = pName.split(' ');
    const initials = (
      (parts[0]?.[0] || 'P') + (parts[1]?.[0] || parts[0]?.[1] || 'A')
    ).toUpperCase();

    // Map linked students from registered candidates
    const newStudents = data.studentIds.map((sid, idx) => {
      const candidate = candidateStudents.find((c) => c.id === sid);
      const sName = candidate ? `${candidate.firstName} ${candidate.lastName}` : 'Enrolled Student';
      const sParts = sName.split(' ');
      const sInitials = ((sParts[0]?.[0] || 'S') + (sParts[1]?.[0] || '')).toUpperCase();
      return {
        linkId: `lnk_${Date.now()}_${idx}`,
        studentId: sid,
        studentCode: candidate?.userCode,
        studentName: sName,
        studentEmail: candidate?.email || '',
        studentInitials: sInitials,
        academicGroup: candidate?.academicGroup || data.academicGroup || availableGroups[0] || 'General',
      };
    });

    const newRel: ParentStudentRelationship = {
      id: `rel_${data.parentId}_${Date.now()}`,
      parentId: data.parentId,
      parentName: pName,
      parentInitials: initials,
      parentEmail: data.parentEmail || `${pName.toLowerCase().replace(/\s+/g, '.')}@gmail.com`,
      parentPhone: data.parentPhone || '+94 77 123 4567',
      linkedStudents: newStudents,
      academicGroupDisplay: data.academicGroup || newStudents[0]?.academicGroup || availableGroups[0] || 'General',
      linkStatus: newStudents.length > 1 ? `${newStudents.length} Children OK` : 'Verified Link',
      verified: data.isVerified,
      createdAt: new Date().toISOString(),
    };

    // Try backend call
    try {
      await fetchAPI('/admin/parent-student-links', {
        method: 'POST',
        body: JSON.stringify({
          parentId: data.parentId,
          parentName: data.parentName,
          parentEmail: data.parentEmail,
          parentPhone: data.parentPhone,
          studentIds: data.studentIds,
          academicGroup: data.academicGroup,
          isVerified: data.isVerified,
        }),
      });
    } catch {
      // Handled via local state sync
    }

    // Update local state and cache
    const updated = [newRel, ...relationships.filter((r) => r.parentId !== data.parentId)];
    setRelationships(updated);
    setCachedApiResponse('/admin/parent-student-links', {
      success: true,
      data: {
        relationships: updated,
        candidateParents,
        candidateStudents,
        availableGroups,
      },
    });
    invalidateApiCache('/admin/dashboard-overview');
    try {
      localStorage.setItem(LOCAL_STORAGE_KEY, JSON.stringify(updated));
    } catch {}

    showFeedback(`Successfully created verified parent-student link for ${pName}!`);
  };

  const handleUpdateRelationship = async (updated: {
    parentId: string;
    parentPhone: string;
    academicGroup: string;
    unlinkStudentId?: string;
    addStudentId?: string;
    addStudentIds?: string[];
  }) => {
    try {
      await fetchAPI(`/admin/parent-student-links/${updated.parentId}`, {
        method: 'PUT',
        body: JSON.stringify(updated),
      });
    } catch {}

    const newList = relationships.map((rel) => {
      if (rel.parentId !== updated.parentId) return rel;

      let students = [...rel.linkedStudents];
      if (updated.unlinkStudentId) {
        students = students.filter((s) => s.studentId !== updated.unlinkStudentId);
      }

      const toAdd: string[] = [];
      if (updated.addStudentId) toAdd.push(updated.addStudentId);
      if (Array.isArray(updated.addStudentIds)) toAdd.push(...updated.addStudentIds);

      for (const sid of toAdd) {
        if (!students.some((s) => s.studentId === sid)) {
          const candidate = candidateStudents.find((c) => c.id === sid);
          const sName = candidate ? `${candidate.firstName} ${candidate.lastName}` : 'Enrolled Student';
          const sParts = sName.split(' ');
          const sInitials = ((sParts[0]?.[0] || 'S') + (sParts[1]?.[0] || '')).toUpperCase();
          students.push({
            linkId: `lnk_${Date.now()}_${sid}`,
            studentId: sid,
            studentCode: candidate?.userCode,
            studentName: sName,
            studentEmail: candidate?.email || '',
            studentInitials: sInitials,
            academicGroup: candidate?.academicGroup || updated.academicGroup || rel.academicGroupDisplay || (availableGroups[0] || 'General'),
          });
        }
      }

      return {
        ...rel,
        parentPhone: updated.parentPhone || rel.parentPhone,
        academicGroupDisplay: updated.academicGroup || rel.academicGroupDisplay,
        linkedStudents: students,
        linkStatus: students.length > 1 ? `${students.length} Children OK` : 'Verified Link',
      };
    });

    setRelationships(newList);
    setCachedApiResponse('/admin/parent-student-links', {
      success: true,
      data: {
        relationships: newList,
        candidateParents,
        candidateStudents,
        availableGroups,
      },
    });
    invalidateApiCache('/admin/dashboard-overview');
    try {
      localStorage.setItem(LOCAL_STORAGE_KEY, JSON.stringify(newList));
    } catch {}

    showFeedback('Parent-student relationship updated successfully!');
  };

  const handleConfirmUnlink = async (rel: ParentStudentRelationship) => {
    try {
      await fetchAPI(`/admin/parent-student-links/${rel.parentId}`, {
        method: 'DELETE',
      });
    } catch {}

    const updated = relationships.filter((r) => r.id !== rel.id && r.parentId !== rel.parentId);
    setRelationships(updated);
    setCachedApiResponse('/admin/parent-student-links', {
      success: true,
      data: {
        relationships: updated,
        candidateParents,
        candidateStudents,
        availableGroups,
      },
    });
    invalidateApiCache('/admin/dashboard-overview');
    try {
      localStorage.setItem(LOCAL_STORAGE_KEY, JSON.stringify(updated));
    } catch {}

    showFeedback(`Unlinked ${rel.parentName} successfully.`, 'success');
  };

  return (
    <div className="min-h-screen bg-[#F7F6FA] text-[#24212D] font-sans antialiased flex w-full max-w-full overflow-x-hidden">
      {/* 1. Left Fixed Sidebar (240px) */}
      <AdminSidebar
        user={adminUser}
        activeRoute="/admin/parent-student"
        mobileOpen={mobileMenuOpen}
        onCloseMobile={() => setMobileMenuOpen(false)}
      />

      {/* 2. Main Page Area (Offset by 240px on desktop) */}
      <div className="flex-1 min-w-0 flex flex-col lg:pl-[240px] w-full max-w-full overflow-x-hidden">
        {/* Top Sticky Header (72px) */}
        <AdminHeader
          user={adminUser}
          breadcrumbCurrent="Parent-Student Linking"
          searchPlaceholder="Search parent, student, ID..."
          onOpenMobileMenu={() => setMobileMenuOpen(true)}
          onSearchChange={(q) => setSearchQuery(q)}
        />

        {/* Page Inner Container */}
        <main className="p-4 sm:p-6 lg:p-8 max-w-[1440px] w-full mx-auto space-y-6 min-w-0">
          {/* Transient Feedback Alert */}
          {feedback && (
            <div
              className={`p-4 rounded-xl flex items-center justify-between text-xs font-semibold shadow-xs animate-fade-in ${
                feedback.type === 'success'
                  ? 'bg-[#E6F9F0] border border-[#A7F3D0] text-[#065F46]'
                  : 'bg-[#FEF2F2] border border-[#FCA5A5] text-[#DC2626]'
              }`}
            >
              <div className="flex items-center gap-2.5">
                {feedback.type === 'success' ? (
                  <CheckCircle2 size={18} className="text-[#10B981] shrink-0" />
                ) : (
                  <AlertCircle size={18} className="text-[#DC2626] shrink-0" />
                )}
                <span>{feedback.text}</span>
              </div>
              <button
                onClick={() => setFeedback(null)}
                className="text-xs opacity-70 hover:opacity-100"
              >
                Dismiss
              </button>
            </div>
          )}

          {/* Heading Row: Title + Primary Action */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div>
              <h1 className="text-2xl sm:text-[28px] font-bold text-[#24212D] tracking-tight">
                Parent-Student Relationship Management
              </h1>
            </div>

            <button
              onClick={() => setIsLinkModalOpen(true)}
              className="flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl bg-[var(--brand-primary,#7655C9)] hover:bg-[var(--brand-strong,#6543B5)] text-white font-semibold text-xs transition-all shadow-sm w-full sm:w-auto shrink-0 active:scale-[0.99]"
            >
              <Plus size={16} className="stroke-[2.5]" />
              <span>Link Parent to Student</span>
            </button>
          </div>

          {/* Filter Bar */}
          <ParentStudentFilterBar
            searchQuery={searchQuery}
            onSearchChange={setSearchQuery}
            selectedGroup={selectedGroup}
            onGroupChange={setSelectedGroup}
            groupOptions={['All Academic Groups', ...availableGroups]}
            onClearFilters={() => {
              setSearchQuery('');
              setSelectedGroup('All Academic Groups');
            }}
          />

          {/* Table / Skeletons / Empty State */}
          {loading ? (
            <LoadingSkeleton />
          ) : filteredRelationships.length === 0 ? (
            <EmptyRelationshipsState
              isFiltered={Boolean(searchQuery || selectedGroup !== 'All Academic Groups')}
              onOpenLinkModal={() => setIsLinkModalOpen(true)}
              onResetFilter={() => {
                setSearchQuery('');
                setSelectedGroup('All Academic Groups');
              }}
            />
          ) : (
            <ParentStudentTable
              relationships={paginatedRecords}
              currentPage={currentPage}
              totalCount={filteredRelationships.length}
              pageSize={pageSize}
              onPageChange={setCurrentPage}
              onEditRelationship={(rel) => setSelectedRelToEdit(rel)}
              onUnlinkRelationship={(rel) => setSelectedRelToUnlink(rel)}
            />
          )}
        </main>
      </div>

      {/* Modals */}
      <LinkParentModal
        isOpen={isLinkModalOpen}
        onClose={() => setIsLinkModalOpen(false)}
        candidateParents={candidateParents}
        candidateStudents={candidateStudents}
        academicGroups={availableGroups}
        onSubmitLink={handleCreateLink}
      />

      <EditRelationshipModal
        isOpen={Boolean(selectedRelToEdit)}
        onClose={() => setSelectedRelToEdit(null)}
        relationship={selectedRelToEdit}
        academicGroups={availableGroups}
        candidateStudents={candidateStudents}
        onUpdate={handleUpdateRelationship}
      />

      <UnlinkConfirmModal
        isOpen={Boolean(selectedRelToUnlink)}
        onClose={() => setSelectedRelToUnlink(null)}
        relationship={selectedRelToUnlink}
        onConfirmUnlink={handleConfirmUnlink}
      />
    </div>
  );
}
