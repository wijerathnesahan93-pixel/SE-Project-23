'use client';

import React, { createContext, useContext, useState, useEffect, useCallback, useMemo, ReactNode } from 'react';
import { fetchAPI } from '@/lib/api';
import { applyThemeVariables } from '@/lib/colorUtils';

export interface InstituteBranding {
  id?: string;
  name: string;
  logoUrl: string | null;
  primaryColor?: string;
  motto?: string;
  address?: string;
  telephone?: string;
  hotline?: string;
  email?: string;
  website?: string;
}

interface InstituteContextType {
  institute: InstituteBranding;
  isLoading: boolean;
  refreshInstitute: () => Promise<void>;
  updateInstituteBranding: (data: Partial<InstituteBranding>) => void;
}

const STORAGE_KEY = 'lpf_institute_branding';
const STORAGE_TS_KEY = 'lpf_institute_branding_ts';
const BRANDING_REVALIDATE_MS = 30 * 1000;
const UPDATE_EVENT_KEY = 'lpf:institute-updated';

const DEFAULT_BRANDING: InstituteBranding = {
  name: 'LPF Academy',
  logoUrl: null,
  primaryColor: '#7655C9',
  motto: 'Inspiring Academic Excellence, Fostering Global Competence',
};

const InstituteContext = createContext<InstituteContextType>({
  institute: DEFAULT_BRANDING,
  isLoading: false,
  refreshInstitute: async () => {},
  updateInstituteBranding: () => {},
});

export const InstituteProvider: React.FC<{ children: ReactNode }> = ({ children }) => {
  // Always initialize with DEFAULT_BRANDING on both server and initial client render to prevent hydration mismatches
  const [institute, setInstitute] = useState<InstituteBranding>(DEFAULT_BRANDING);
  const [isLoading, setIsLoading] = useState(false);

  const fetchBranding = useCallback(async () => {
    try {
      setIsLoading(true);
      const res = await fetchAPI<InstituteBranding>('/auth/institute', { cache: 'no-store' });
      if (res.success && res.data) {
        setInstitute(res.data);
        if (res.data.primaryColor) {
          applyThemeVariables(res.data.primaryColor);
        }
        if (typeof window !== 'undefined') {
          try {
            localStorage.setItem(STORAGE_KEY, JSON.stringify(res.data));
            localStorage.setItem(STORAGE_TS_KEY, String(Date.now()));
          } catch {}
        }
      }
    } catch {
      // Graceful fallback to default/cached branding
    } finally {
      setIsLoading(false);
    }
  }, []);

  const updateInstituteBranding = useCallback((data: Partial<InstituteBranding>) => {
    setInstitute((prev) => {
      const updated = { ...prev, ...data };
      if (updated.primaryColor) {
        applyThemeVariables(updated.primaryColor);
      }
      if (typeof window !== 'undefined') {
        try {
          localStorage.setItem(STORAGE_KEY, JSON.stringify(updated));
          localStorage.setItem(STORAGE_TS_KEY, String(Date.now()));
        } catch {}
        window.dispatchEvent(
          new CustomEvent(UPDATE_EVENT_KEY, { detail: updated })
        );
      }
      return updated;
    });
  }, []);

  useEffect(() => {
    // Client-side only cache restoration to prevent SSR hydration errors
    let hasCache = false;
    try {
      const cached = localStorage.getItem(STORAGE_KEY);
      if (cached) {
        const parsed = JSON.parse(cached);
        const initialColor = parsed.primaryColor || DEFAULT_BRANDING.primaryColor;
        applyThemeVariables(initialColor!);
        setInstitute({ ...DEFAULT_BRANDING, ...parsed });
        hasCache = true;
      } else {
        applyThemeVariables(DEFAULT_BRANDING.primaryColor!);
      }
    } catch {
      // Fallback
    }

    // Revalidate in background if missing or stale (>5 min)
    let isStale = true;
    try {
      const ts = Number(localStorage.getItem(STORAGE_TS_KEY) || '0');
      isStale = !hasCache || Date.now() - ts > BRANDING_REVALIDATE_MS;
    } catch {}
    if (isStale) {
      fetchBranding();
    }

    const handleCustomUpdate = (event: Event) => {
      const customEvent = event as CustomEvent<InstituteBranding>;
      if (customEvent.detail) {
        setInstitute(customEvent.detail);
        if (customEvent.detail.primaryColor) {
          applyThemeVariables(customEvent.detail.primaryColor);
        }
      }
    };

    const handleStorageUpdate = (event: StorageEvent) => {
      if (event.key === STORAGE_KEY && event.newValue) {
        try {
          const updated = JSON.parse(event.newValue);
          setInstitute(updated);
          if (updated.primaryColor) {
            applyThemeVariables(updated.primaryColor);
          }
        } catch {
          // Ignore invalid JSON in storage event
        }
      }
    };

    window.addEventListener(UPDATE_EVENT_KEY, handleCustomUpdate);
    window.addEventListener('storage', handleStorageUpdate);

    return () => {
      window.removeEventListener(UPDATE_EVENT_KEY, handleCustomUpdate);
      window.removeEventListener('storage', handleStorageUpdate);
    };
  }, [fetchBranding]);

  const contextValue = useMemo(
    () => ({
      institute,
      isLoading,
      refreshInstitute: fetchBranding,
      updateInstituteBranding,
    }),
    [institute, isLoading, fetchBranding, updateInstituteBranding]
  );

  return (
    <InstituteContext.Provider value={contextValue}>
      {children}
    </InstituteContext.Provider>
  );
};

export const useInstitute = () => useContext(InstituteContext);
