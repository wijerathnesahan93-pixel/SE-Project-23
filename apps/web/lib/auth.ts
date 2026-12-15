import { UserRole } from '@lpf/shared';
import { invalidateApiCache } from './api';

export interface AuthUser {
  id: string;
  email: string;
  firstName: string;
  lastName: string;
  role: UserRole;
}

function clearPortalScopedCaches(): void {
  if (typeof window === 'undefined') return;
  invalidateApiCache();
  try {
    localStorage.removeItem('lpf_parent_selected_child_id');
    localStorage.removeItem('lms_classes_cohorts_v1');
    localStorage.removeItem('lpf_parent_student_relationships_cache');
  } catch {}
}

export function saveAuthSession(_token: string, user: AuthUser): void {
  if (typeof window === 'undefined') return;
  const previousUser = getStoredUser();
  if (!previousUser || previousUser.id !== user.id || previousUser.role !== user.role) {
    clearPortalScopedCaches();
  }
  // Security: JWT is stored exclusively in the HttpOnly cookie set by the API (/auth/login).
  // Never persist raw JWTs in localStorage or non-HttpOnly document.cookie (XSS protection).
  localStorage.removeItem('lpf_auth_token');
  localStorage.setItem('lpf_auth_user', JSON.stringify(user));
}

export function clearAuthSession(skipRemoteLogout = false): void {
  if (typeof window === 'undefined') return;
  localStorage.removeItem('lpf_auth_token');
  localStorage.removeItem('lpf_auth_user');
  clearPortalScopedCaches();
  const isSecure = window.location.protocol === 'https:';
  const secureFlag = isSecure ? '; Secure' : '';
  document.cookie = `lpf_auth_role=; path=/; max-age=0; SameSite=Lax${secureFlag}`;
  if (!skipRemoteLogout) {
    void fetch('/api/v1/auth/logout', { method: 'POST', credentials: 'include' }).catch((err) => {
      console.warn('[auth] Remote logout request failed during session clear:', err);
    });
  }
}

export function getStoredUser(): AuthUser | null {
  if (typeof window === 'undefined') return null;
  const stored = localStorage.getItem('lpf_auth_user');
  if (!stored) return null;
  try {
    return JSON.parse(stored) as AuthUser;
  } catch {
    return null;
  }
}

export function getStoredToken(): string | null {
  return getStoredUser() ? 'httponly-cookie' : null;
}

export function isAuthenticated(): boolean {
  return !!getStoredUser();
}
