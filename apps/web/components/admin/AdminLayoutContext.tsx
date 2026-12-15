'use client';

import React, { createContext, useContext } from 'react';
import { AdminUserProfile } from './types';
import { DEFAULT_ADMIN_USER } from './data';

export interface AdminHeaderConfig {
  breadcrumbCurrent?: string;
  searchPlaceholder?: string;
  onSearchChange?: (query: string) => void;
}

export interface AdminLayoutContextValue {
  adminUser: AdminUserProfile;
  academicPeriodText: string;
  setAcademicPeriodText: React.Dispatch<React.SetStateAction<string>>;
  setHeaderConfig: React.Dispatch<React.SetStateAction<AdminHeaderConfig>>;
}

export const AdminLayoutContext = createContext<AdminLayoutContextValue>({
  adminUser: DEFAULT_ADMIN_USER,
  academicPeriodText: '2026 - Term 1',
  setAcademicPeriodText: () => {},
  setHeaderConfig: () => {},
});

export function useAdminLayout(): AdminLayoutContextValue {
  return useContext(AdminLayoutContext);
}
