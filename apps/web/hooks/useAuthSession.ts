'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import { AuthUser, clearAuthSession, getStoredToken, getStoredUser } from '@/lib/auth';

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
      clearAuthSession();
      router.replace('/login');
      return;
    }

    setUser(storedUser);
  }, [router, recheckKey]);

  const logout = useCallback(
    (skipRemoteLogout = false) => {
      clearAuthSession(skipRemoteLogout);
      router.replace('/login');
    },
    [router]
  );

  return { user, logout };
}
