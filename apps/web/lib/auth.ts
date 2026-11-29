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

export function saveAuthSession(token: string, user: AuthUser): void {
  if (typeof window === 'undefined') return;
  const previousUser = getStoredUser();
  if (!previousUser || previousUser.id !== user.id || previousUser.role !== user.role) {
    clearPortalScopedCaches();
  }
  const isSecure = window.location.protocol === 'https:';
  const secureFlag = isSecure ? '; Secure' : '';
  localStorage.setItem('lpf_auth_token', token);
  localStorage.setItem('lpf_auth_user', JSON.stringify(user));
  document.cookie = `lpf_auth_token=${encodeURIComponent(token)}; path=/; max-age=604800; SameSite=Lax${secureFlag}`;
  document.cookie = `lpf_auth_role=${encodeURIComponent(user.role)}; path=/; max-age=604800; SameSite=Lax${secureFlag}`;
}

export function clearAuthSession(): void {
  if (typeof window === 'undefined') return;
  const isSecure = window.location.protocol === 'https:';
  const secureFlag = isSecure ? '; Secure' : '';
  localStorage.removeItem('lpf_auth_token');
  localStorage.removeItem('lpf_auth_user');
  clearPortalScopedCaches();
  document.cookie = `lpf_auth_token=; path=/; max-age=0; SameSite=Lax${secureFlag}`;
  document.cookie = `lpf_auth_role=; path=/; max-age=0; SameSite=Lax${secureFlag}`;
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
  if (typeof window === 'undefined') return null;
  return localStorage.getItem('lpf_auth_token');
}

export function isAuthenticated(): boolean {
  return !!getStoredToken();
}
