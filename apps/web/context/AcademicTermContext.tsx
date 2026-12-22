'use client';

import React, { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import { fetchAPI } from '@/lib/api';
import { getStoredToken } from '@/lib/auth';

interface CurrentAcademicTerm {
  id: string | null;
  name: string | null;
  year: number | null;
  label: string | null;
}

const AcademicTermContext = createContext<string>('');

export function AcademicTermProvider({ children }: { children: React.ReactNode }) {
  const [label, setLabel] = useState('Loading current term…');
  const lastFetchedAt = useRef(0);

  const refreshAcademicTerm = useCallback(async (force = false) => {
    if (!getStoredToken()) {
      setLabel('No current term selected');
      return;
    }

    const now = Date.now();
    if (now - lastFetchedAt.current < (force ? 2_500 : 60_000)) return;
    lastFetchedAt.current = now;

    try {
      const response = await fetchAPI<CurrentAcademicTerm>('/auth/current-term');
      setLabel(response.success ? response.data?.label || 'No current term selected' : 'Current term unavailable');
    } catch {
      setLabel('Current term unavailable');
    }
  }, []);

  useEffect(() => {
    void refreshAcademicTerm();

    const handleFocus = () => {
      void refreshAcademicTerm(true);
    };

    const refreshInterval = window.setInterval(() => {
      void refreshAcademicTerm(true);
    }, 60_000);

    window.addEventListener('focus', handleFocus);
    window.addEventListener('lpf:academic-term-updated', handleFocus);
    return () => {
      window.clearInterval(refreshInterval);
      window.removeEventListener('focus', handleFocus);
      window.removeEventListener('lpf:academic-term-updated', handleFocus);
    };
  }, [refreshAcademicTerm]);

  return (
    <AcademicTermContext.Provider value={label}>
      {children}
    </AcademicTermContext.Provider>
  );
}

export function useAcademicTerm(): string {
  return useContext(AcademicTermContext);
}
