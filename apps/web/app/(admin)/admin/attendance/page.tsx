'use client';

import React, { useState, useEffect, useCallback } from 'react';
import dynamic from 'next/dynamic';
import { useRouter } from 'next/navigation';
import { 
  AdminSidebar 
} from '@/components/admin/AdminSidebar';
import { 
  AdminHeader 
} from '@/components/admin/AdminHeader';
import { ClassSelectorSidebar } from '@/components/admin/attendance/ClassSelectorSidebar';
import { AttendanceKpiStats } from '@/components/admin/attendance/AttendanceKpiStats';
import { StudentAttendanceTable } from '@/components/admin/attendance/StudentAttendanceTable';
import type {
  AcademicClass,
  StudentAttendance,
  AcademicTerm
} from '@/components/admin/attendance/types';

const StudentAttendanceLogModal = dynamic(
  () => import('@/components/admin/attendance/StudentAttendanceLogModal').then((m) => m.StudentAttendanceLogModal),
  { ssr: false }
);
const ManualAttendanceModal = dynamic(
  () => import('@/components/admin/attendance/ManualAttendanceModal').then((m) => m.ManualAttendanceModal),
  { ssr: false }
);
const WebcamScannerModal = dynamic(
  () => import('@/components/admin/attendance/WebcamScannerModal').then((m) => m.WebcamScannerModal),
  { ssr: false }
);
const StudentQrBadgeModal = dynamic(
  () => import('@/components/admin/attendance/StudentQrBadgeModal').then((m) => m.StudentQrBadgeModal),
  { ssr: false }
);
import { getStoredToken, getStoredUser, clearAuthSession } from '@/lib/auth';
import { fetchAPI, getCachedApiResponse, setCachedApiResponse } from '@/lib/api';
import { 
  GraduationCap, 
  Radio, 
  Calendar, 
  ChevronDown, 
  ShieldCheck, 
  RefreshCw,
  Camera,
  QrCode
} from 'lucide-react';

export default function AdminAttendancePage() {
  const router = useRouter();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  // Prevent SSR/CSR hydration mismatch for dynamic selects
  const [isMounted, setIsMounted] = useState(false);
  useEffect(() => { setIsMounted(true); }, []);

  // Data states initialized consistently for SSR parity, then hydrated from dual-tier cache
  const [classes, setClasses] = useState<AcademicClass[]>([]);
  const [terms, setTerms] = useState<AcademicTerm[]>([]);
  const [selectedTermId, setSelectedTermId] = useState<string>('all_year');
  const [selectedClassId, setSelectedClassId] = useState<string>('');
  
  // Selected class data
  const [selectedClassInfo, setSelectedClassInfo] = useState<any>(null);
  const [students, setStudents] = useState<StudentAttendance[]>([]);
  
  // Filtering & Modal states
  const [activeFilter, setActiveFilter] = useState<'ALL' | 'ELIGIBLE' | 'AT_RISK'>('ALL');
  const [isLoadingClasses, setIsLoadingClasses] = useState(true);
  const [isLoadingRoster, setIsLoadingRoster] = useState(false);
  const [selectedStudentForLog, setSelectedStudentForLog] = useState<StudentAttendance | null>(null);
  const [selectedStudentForExcuse, setSelectedStudentForExcuse] = useState<StudentAttendance | null>(null);
  const [isLogModalOpen, setIsLogModalOpen] = useState(false);
  const [isExcuseModalOpen, setIsExcuseModalOpen] = useState(false);
  const [isScannerModalOpen, setIsScannerModalOpen] = useState(false);
  const [selectedStudentForQrBadge, setSelectedStudentForQrBadge] = useState<StudentAttendance | null>(null);
  const [isQrBadgeModalOpen, setIsQrBadgeModalOpen] = useState(false);

  const handleLogout = async () => {
    try {
      await fetchAPI('/auth/logout', { method: 'POST' });
    } catch {
      // Ignore network errors on signout
    }
    clearAuthSession();
    router.replace('/login');
  };

  // 1. Fetch Classes List and Academic Terms
  const loadClasses = useCallback(async () => {
    try {
      const res = await fetchAPI<any>('/admin/attendance/classes?preview=true');
      if (res.success && res.data?.classes) {
        setClasses(res.data.classes);
        if (res.data.terms?.length) {
          setTerms(res.data.terms);
          setSelectedTermId((prev) => prev || res.data.terms[0].id);
        }
        // Auto-select first class if none selected
        if (res.data.classes.length > 0) {
          setSelectedClassId((prev) => prev || res.data.classes[0].id);
        }
      }
    } catch (err) {
      console.error('Failed to load classes from API:', err);
    } finally {
      setIsLoadingClasses(false);
    }
  }, []);

  // 2. Fetch Selected Class Roster and Detailed Attendance
  const loadClassRoster = useCallback(async (classId: string) => {
    if (!classId) return;
    try {
      const res = await fetchAPI<any>(`/admin/attendance/class/${classId}?preview=true`);
      if (res.success && res.data) {
        setSelectedClassInfo(res.data.classInfo);
        setStudents(res.data.students || []);
      }
    } catch (err) {
      console.error('Failed to load class roster from API:', err);
    } finally {
      setIsLoadingRoster(false);
    }
  }, []);

  // Initial load: Hydrate immediately from persistent cache post-hydration, then revalidate via API
  useEffect(() => {
    const cachedClasses = getCachedApiResponse<any>('/admin/attendance/classes?preview=true', { allowLocalStorage: true }) 
      || getCachedApiResponse<any>('/admin/attendance/classes', { allowLocalStorage: true });
    
    if (cachedClasses?.data?.classes && Array.isArray(cachedClasses.data.classes)) {
      setClasses(cachedClasses.data.classes);
      setIsLoadingClasses(false);
      if (cachedClasses.data.terms?.length) {
        setTerms(cachedClasses.data.terms);
        setSelectedTermId(cachedClasses.data.terms[0].id);
      }
      const firstClassId = cachedClasses.data.classes[0]?.id;
      if (firstClassId) {
        setSelectedClassId(firstClassId);
        const cachedRoster = getCachedApiResponse<any>(`/admin/attendance/class/${firstClassId}?preview=true`, { allowLocalStorage: true })
          || getCachedApiResponse<any>(`/admin/attendance/class/${firstClassId}`, { allowLocalStorage: true });
        if (cachedRoster?.data) {
          setSelectedClassInfo(cachedRoster.data.classInfo);
          setStudents(cachedRoster.data.students || []);
        }
      }
    }

    loadClasses();
  }, [loadClasses]);

  // Load roster whenever selected class changes
  useEffect(() => {
    if (selectedClassId) {
      loadClassRoster(selectedClassId);
    }
  }, [selectedClassId, loadClassRoster]);

  // Support opening modal via query param for automated testing & deep preview
  useEffect(() => {
    if (typeof window !== 'undefined' && students.length > 0) {
      const urlParams = new URLSearchParams(window.location.search);
      const modalParam = urlParams.get('openModal');
      if (modalParam === 'log' && !isLogModalOpen) {
        setSelectedStudentForLog(students[0]);
        setIsLogModalOpen(true);
      } else if (modalParam === 'scanner' && !isScannerModalOpen) {
        setIsScannerModalOpen(true);
      }
    }
  }, [students, isLogModalOpen, isScannerModalOpen]);

  // Active selected class object
  const currentClass = classes.find((c) => c.id === selectedClassId) || classes[0] || null;

  // Quick status toggle for Viva demonstration & testing
  const handleToggleStatus = async (student: StudentAttendance) => {
    try {
      const nextStatus = student.today_status === 'PRESENT' ? 'ABSENT' : 'PRESENT';
      await fetchAPI('/admin/attendance/mark', {
        method: 'POST',
        body: JSON.stringify({
          studentId: student.student_id,
          status: nextStatus,
          source: 'MANUAL_ADMIN',
          remarks: `Quick status toggle to ${nextStatus}`,
        }),
      });
      if (selectedClassId) {
        loadClassRoster(selectedClassId);
        loadClasses();
      }
    } catch (err) {
      console.error('Failed to toggle status:', err);
    }
  };

  return (
    <div className="min-h-screen bg-[#F7F6FA] w-full max-w-full overflow-x-clip">
      {/* 1. Global Navigation Sidebar */}
      <AdminSidebar
        mobileOpen={mobileMenuOpen}
        onCloseMobile={() => setMobileMenuOpen(false)}
        activeRoute="/admin/attendance"
        onLogout={handleLogout}
      />

      <div className="lg:pl-[240px] flex flex-col min-h-screen w-full max-w-full min-w-0">
        {/* 2. Global Header */}
        <AdminHeader
          user={{
            initials: 'AD',
            fullName: 'A. Dharmasiri',
            roleTitle: 'System Administrator',
            portalRole: 'Admin',
          }}
          breadcrumbCurrent="Class Attendance"
          onOpenMobileMenu={() => setMobileMenuOpen(true)}
        />

        {/* 3. Main Attendance Dashboard Content */}
        <main className="flex-1 p-4 sm:p-7 max-w-7xl w-full mx-auto flex flex-col gap-6 min-w-0">
          {/* Page Title */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div>
              <h1 className="text-2xl sm:text-3xl font-extrabold text-[#24212D] tracking-tight">
                Class Attendance & Turnout Management
              </h1>
            </div>

            {/* Right Controls: Academic Term, Scanner & Live Status */}
            <div className="flex flex-col sm:flex-row sm:items-center gap-2.5 w-full sm:w-auto">
              <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2 w-full sm:w-auto">
                {/* Term Selector */}
                <div className="relative w-full sm:w-auto">
                  <div className="flex items-center gap-1.5 bg-white px-3 py-2 rounded-xl border border-[#EAE7F0] shadow-2xs text-xs font-bold text-[#24212D] w-full sm:w-auto">
                    <Calendar size={13} className="text-[#777386] shrink-0" />
                    <select
                      value={selectedTermId}
                      onChange={(e) => setSelectedTermId(e.target.value)}
                      className="bg-transparent text-xs font-bold text-[#24212D] focus:outline-none cursor-pointer pr-1 w-full truncate"
                    >
                      <option value="all_year">Full Academic Year 2026</option>
                      {isMounted && terms.map((t) => (
                        <option key={t.id} value={t.id}>
                          {t.name} (2026 Academic Year)
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                {/* 📷 Scan Student QR Button */}
                <button
                  type="button"
                  onClick={() => setIsScannerModalOpen(true)}
                  className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2.5 sm:py-2 rounded-xl bg-[var(--brand-primary,#7655C9)] text-white text-xs font-bold hover:opacity-90 transition-all shadow-xs active:scale-95 w-full sm:w-auto shrink-0"
                >
                  <Camera size={14} className="shrink-0" />
                  <span>Scan Student QR</span>
                </button>
              </div>

              {/* Status & Refresh in a mobile-friendly row */}
              <div className="flex items-center justify-between sm:justify-start gap-2 w-full sm:w-auto">
                {/* Live Gate Status Pill */}
                <div className="inline-flex items-center justify-center sm:justify-start gap-2 px-3 py-2 rounded-xl bg-white border border-[#EAE7F0] text-xs font-semibold text-[#24212D] shadow-2xs flex-1 sm:flex-initial">
                  <span className="relative flex h-2.5 w-2.5">
                    <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75"></span>
                    <span className="relative inline-flex rounded-full h-2.5 w-2.5 bg-emerald-500"></span>
                  </span>
                  <span className="text-emerald-700 font-bold">QR Gate Active</span>
                </div>

                {/* Refresh Button */}
                <button
                  type="button"
                  onClick={() => {
                    loadClasses();
                    if (selectedClassId) loadClassRoster(selectedClassId);
                  }}
                  title="Refresh Attendance Feeds"
                  className="w-9 h-9 rounded-xl bg-white border border-[#EAE7F0] text-[#777386] hover:text-[#24212D] hover:bg-[#FAF9FD] transition-colors flex items-center justify-center shadow-2xs shrink-0"
                >
                  <RefreshCw size={14} />
                </button>
              </div>
            </div>
          </div>

          {/* Master-Detail Layout */}
          <div className="flex flex-col lg:flex-row gap-6 items-start w-full max-w-full min-w-0">
            {/* Left Column: Class Selector (320px on desktop) */}
            <div className="w-full lg:w-80 shrink-0 sticky top-24">
              <ClassSelectorSidebar
                classes={classes}
                selectedClassId={selectedClassId}
                onSelectClass={(id) => {
                  setSelectedClassId(id);
                  setActiveFilter('ALL');
                }}
                isLoading={isLoadingClasses}
              />
            </div>

            {/* Right Column: Attendance Detail Panel (Fluid width) */}
            <div className="flex-1 min-w-0 max-w-full w-full flex flex-col gap-6">
              {currentClass ? (
                <>
                  {/* Selected Class Header Summary */}
                  <div className="bg-white rounded-2xl border border-[#EAE7F0] p-4 sm:p-5 shadow-2xs flex flex-col sm:flex-row sm:items-center justify-between gap-4 w-full max-w-full min-w-0">
                    <div className="flex items-center gap-3.5 min-w-0 flex-1">
                      <div className="w-12 h-12 rounded-xl bg-[var(--brand-soft,#F0EBFA)] text-[var(--brand-primary,#7655C9)] flex items-center justify-center shrink-0 border border-[var(--brand-border,#E0D5F7)]">
                        <GraduationCap size={24} />
                      </div>
                      <div>
                        <span className="text-[11px] font-bold text-[#777386] uppercase tracking-wide block truncate">
                          {currentClass.level_name}
                        </span>
                        <h2 className="text-lg font-extrabold text-[#24212D] tracking-tight truncate">
                          {currentClass.name}
                        </h2>
                      </div>
                    </div>

                    <div className="flex items-center gap-3">
                      <div className="text-right sm:border-r border-[#F0EDF5] sm:pr-4">
                        <div className="text-[11px] text-[#777386] font-medium">Batch Turnout Average</div>
                        <div className={`text-lg font-black ${
                          currentClass.average_percentage >= 80 ? 'text-emerald-600' : 'text-amber-600'
                        }`}>
                          {currentClass.average_percentage}%
                        </div>
                      </div>
                      <div className="text-right">
                        <div className="text-[11px] text-[#777386] font-medium">Enrolled Cohort</div>
                        <div className="text-lg font-black text-[#24212D]">
                          {currentClass.student_count} Students
                        </div>
                      </div>
                    </div>
                  </div>

                  {/* 4 KPI Summary Cards with Quick Filter Activation */}
                  <AttendanceKpiStats
                    totalStudents={currentClass.student_count}
                    presentToday={currentClass.present_today_count}
                    eligibleCount={currentClass.eligible_count}
                    atRiskCount={currentClass.at_risk_count}
                    activeFilter={activeFilter}
                    onFilterChange={setActiveFilter}
                  />

                  {/* Student Roster Table with Turnouts & Eligibility */}
                  <StudentAttendanceTable
                    students={students}
                    classId={selectedClassId}
                    classNameTitle={currentClass.name}
                    activeFilter={activeFilter}
                    onFilterChange={setActiveFilter}
                    onViewStudentLog={(student) => {
                      setSelectedStudentForLog(student);
                      setIsLogModalOpen(true);
                    }}
                    onRecordExcuse={(student) => {
                      setSelectedStudentForExcuse(student);
                      setIsExcuseModalOpen(true);
                    }}
                    onShowQrBadge={(student) => {
                      setSelectedStudentForQrBadge(student);
                      setIsQrBadgeModalOpen(true);
                    }}
                    onToggleStatus={handleToggleStatus}
                    isLoading={isLoadingRoster}
                  />
                </>
              ) : (
                <div className="bg-white rounded-2xl border border-[#EAE7F0] p-12 text-center text-[#777386]">
                  No academic classes configured yet. Create a class cohort in Classes &amp; Enrolments to track attendance.
                </div>
              )}
            </div>
          </div>
        </main>
      </div>

      {/* Student Daily Attendance Log Modal */}
      <StudentAttendanceLogModal
        isOpen={isLogModalOpen}
        onClose={() => {
          setIsLogModalOpen(false);
          setSelectedStudentForLog(null);
        }}
        student={selectedStudentForLog}
      />

      {/* Manual Attendance & Medical Excuse Modal */}
      <ManualAttendanceModal
        isOpen={isExcuseModalOpen}
        onClose={() => {
          setIsExcuseModalOpen(false);
          setSelectedStudentForExcuse(null);
        }}
        student={selectedStudentForExcuse}
        onRecordSaved={() => {
          if (selectedClassId) {
            loadClassRoster(selectedClassId);
            loadClasses();
          }
        }}
      />

      {/* Live Webcam QR Scanner Modal */}
      <WebcamScannerModal
        isOpen={isScannerModalOpen}
        onClose={() => setIsScannerModalOpen(false)}
        students={students}
        onAttendanceMarked={() => {
          if (selectedClassId) {
            loadClassRoster(selectedClassId);
            loadClasses();
          }
        }}
      />

      {/* Student Printable QR Badge Modal */}
      <StudentQrBadgeModal
        isOpen={isQrBadgeModalOpen}
        onClose={() => {
          setIsQrBadgeModalOpen(false);
          setSelectedStudentForQrBadge(null);
        }}
        student={selectedStudentForQrBadge}
        classNameTitle={currentClass?.name}
        onSimulateScan={async (student) => {
          try {
            await fetchAPI<any>('/admin/attendance/mark', {
              method: 'POST',
              body: JSON.stringify({
                studentId: student.student_id,
                qrCode: student.rfid_card_uid,
                status: 'PRESENT',
                source: 'QR_WEBCAM',
                remarks: `Student QR Badge Simulation (${student.rfid_card_uid})`,
              }),
            });
            if (selectedClassId) {
              loadClassRoster(selectedClassId);
              loadClasses();
            }
          } catch (err) {
            console.error('Failed to log simulated scan:', err);
          }
        }}
      />
    </div>
  );
}
