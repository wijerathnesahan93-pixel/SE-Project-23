import { UserRole } from '@lpf/shared';

export interface AuthUser {
  id: string;
  email: string;
  firstName: string;
  lastName: string;
  role: UserRole;
}

export function saveAuthSession(token: string, user: AuthUser): void {
  if (typeof window === 'undefined') return;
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
