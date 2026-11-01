'use client';

import React, { createContext, useContext } from 'react';

export interface StudentLayoutContextValue {
  mobileOpen: boolean;
  setMobileOpen: (open: boolean) => void;
  toggleMobileOpen: () => void;
}

export const StudentLayoutContext = createContext<StudentLayoutContextValue>({
  mobileOpen: false,
  setMobileOpen: () => {},
  toggleMobileOpen: () => {},
});

export const useStudentLayout = () => useContext(StudentLayoutContext);
