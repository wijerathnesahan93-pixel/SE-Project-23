'use client';

import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { fetchAPI } from '@/lib/api';
import { getStoredToken, getStoredUser } from '@/lib/auth';

export interface StudentAcademicYearOption {
  academicYearId: string;
  yearName: string;
  startDate: string | null;
  endDate: string | null;
  academicGroupId: string;
  className: string;
  levelName: string | null;
  status: string;
  isActive: boolean;
  isCurrent: boolean;
}

interface StudentAcademicYearContextValue {
  years: StudentAcademicYearOption[];
  selectedYearId: string | null;
  selectedYear: StudentAcademicYearOption | null;
  isReadOnlyArchive: boolean;
  /** Query string suffix like "&academicYearId=..." or "?academicYearId=..." when viewing a non-active archive year */
  yearQueryParam: string;
  setSelectedYearId: (id: string) => void;
  resetToCurrentYear: () => void;
  loading: boolean;
}

const STORAGE_KEY = 'lpf_student_selected_academic_year';

const StudentAcademicYearContext = createContext<StudentAcademicYearContextValue>({
  years: [],
  selectedYearId: null,
  selectedYear: null,
  isReadOnlyArchive: false,
  yearQueryParam: '',
  setSelectedYearId: () => {},
  resetToCurrentYear: () => {},
  loading: false,
});

export function StudentAcademicYearProvider({ children }: { children: React.ReactNode }) {
  const [years, setYears] = useState<StudentAcademicYearOption[]>([]);
  const [selectedYearId, setSelectedYearIdState] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    const token = getStoredToken();
    const user = getStoredUser();
    if (!token || (user?.role !== 'STUDENT' && user?.role !== 'ADMIN')) {
      return;
    }

    let cancelled = false;
    setLoading(true);
    fetchAPI<{ years: StudentAcademicYearOption[] }>('/student/academic-years')
      .then((res) => {
        if (cancelled) return;
        const list = res?.success && Array.isArray(res.data?.years) ? res.data.years : [];
        setYears(list);

        if (list.length === 0) {
          setSelectedYearIdState(null);
          return;
        }

        const stored =
          typeof window !== 'undefined' ? window.sessionStorage.getItem(STORAGE_KEY) : null;
        const matchedStored = stored
          ? list.find((y) => y.academicYearId === stored)
          : undefined;
        const activeYear = list.find((y) => y.isActive) || list[0];
        setSelectedYearIdState(matchedStored ? matchedStored.academicYearId : activeYear.academicYearId);
      })
      .catch(() => {})
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, []);

  const setSelectedYearId = useCallback((id: string) => {
    setSelectedYearIdState(id);
    if (typeof window !== 'undefined') {
      window.sessionStorage.setItem(STORAGE_KEY, id);
    }
  }, []);

  const resetToCurrentYear = useCallback(() => {
    const activeYear = years.find((y) => y.isActive) || years[0];
    if (activeYear) {
      setSelectedYearId(activeYear.academicYearId);
    } else {
      setSelectedYearIdState(null);
      if (typeof window !== 'undefined') {
        window.sessionStorage.removeItem(STORAGE_KEY);
      }
    }
  }, [years, setSelectedYearId]);

  const selectedYear = useMemo(
    () => years.find((y) => y.academicYearId === selectedYearId) || years.find((y) => y.isActive) || years[0] || null,
    [years, selectedYearId]
  );

  const isReadOnlyArchive = Boolean(selectedYear && !selectedYear.isActive);
  const yearQueryParam = isReadOnlyArchive && selectedYear
    ? `academicYearId=${encodeURIComponent(selectedYear.academicYearId)}`
    : '';

  const value = useMemo<StudentAcademicYearContextValue>(
    () => ({
      years,
      selectedYearId: selectedYear?.academicYearId || null,
      selectedYear,
      isReadOnlyArchive,
      yearQueryParam,
      setSelectedYearId,
      resetToCurrentYear,
      loading,
    }),
    [years, selectedYear, isReadOnlyArchive, yearQueryParam, setSelectedYearId, resetToCurrentYear, loading]
  );

  return (
    <StudentAcademicYearContext.Provider value={value}>
      {children}
    </StudentAcademicYearContext.Provider>
  );
}

export function useStudentAcademicYear() {
  return useContext(StudentAcademicYearContext);
}
