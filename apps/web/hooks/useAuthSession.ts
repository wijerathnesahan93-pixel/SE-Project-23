'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import { AuthUser, clearAuthSession, getStoredToken, getStoredUser, performLogout } from '@/lib/auth';

export function useAuthSession(
  allowedRoles: AuthUser['role'][],
  recheckKey?: string
): {
  user: AuthUser | null;
  logout: (skipRemoteLogout?: boolean) => void;
} {
  const router = useRouter();
  const [user, setUser] = useState<AuthUser | null>(null);
  const allowedRolesRef = useRef(allowedRoles);
  allowedRolesRef.current = allowedRoles;

  useEffect(() => {
    const token = getStoredToken();
    const storedUser = getStoredUser();

    if (!token || !storedUser || !allowedRolesRef.current.includes(storedUser.role)) {
      clearAuthSession(true);
      void performLogout('/login').catch(() => {
        router.replace('/login');
      });
      return;
    }

    setUser(storedUser);
  }, [router, recheckKey]);

  const logout = useCallback(
    (skipRemoteLogout = false) => {
      if (skipRemoteLogout) {
        clearAuthSession(true);
        window.location.replace('/login');
        return;
      }
      void performLogout('/login');
    },
    []
  );

  return { user, logout };
}
