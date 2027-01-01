'use client';

import React, { useState } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import Image from 'next/image';
import { fetchAPI } from '../../../lib/api';
import { saveAuthSession, getStoredUser, clearAuthSession, type AuthUser } from '../../../lib/auth';
import { AlertCircle, CheckCircle2 } from 'lucide-react';
import { useInstitute } from '../../../context/InstituteContext';

function isSupportedRole(role: string): role is AuthUser['role'] {
  return role === 'ADMIN' || role === 'TEACHER' || role === 'STUDENT' || role === 'PARENT';
}

export default function LoginPage() {
  const router = useRouter();
  const { institute } = useInstitute();

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [errorMessage, setErrorMessage] = useState('');
  const [successRole, setSuccessRole] = useState('');

  // Verify existing session against the backend before auto-redirecting,
  // and clear stale localStorage if the HttpOnly cookie is absent/expired.
  React.useEffect(() => {
    if (typeof window === 'undefined') return;
    const storedUser = getStoredUser();
    if (!storedUser) return;

    let cancelled = false;
    void fetchAPI<{ user: AuthUser }>('/auth/me', { cache: 'no-store' }).then((res) => {
      if (cancelled) return;
      if (res.success && res.data?.user && isSupportedRole(res.data.user.role)) {
        const role = res.data.user.role;
        if (role === 'ADMIN') {
          router.replace('/admin');
        } else if (role === 'TEACHER') {
          router.replace('/teacher');
        } else if (role === 'STUDENT') {
          router.replace('/student/home');
        } else if (role === 'PARENT') {
          router.replace('/parent/dashboard');
        }
      } else {
        clearAuthSession(true);
      }
    });

    return () => {
      cancelled = true;
    };
  }, [router]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMessage('');
    setSuccessRole('');

    if (!email.trim() || !password) {
      setErrorMessage('Please enter both your email address and password.');
      return;
    }

    setLoading(true);

    try {
      const response = await fetchAPI<{
        token: string;
        user: { id: string; email: string; role: string; firstName: string; lastName: string };
      }>('/auth/login', {
        method: 'POST',
        body: JSON.stringify({ email: email.trim().toLowerCase(), password }),
      });

      if (!response.success || !response.data) {
        setErrorMessage(response.error?.message || 'Invalid email address or password.');
        setLoading(false);
        return;
      }

      const { user, token } = response.data;

      // Administrator, Teacher, Student, and Parent portals are active
      if (!isSupportedRole(user.role)) {
        setErrorMessage(
          'The ' + user.role + ' Portal is currently under active development.'
        );
        setLoading(false);
        return;
      }

      saveAuthSession(token, { ...user, role: user.role });
      setSuccessRole(user.role);

      // Smart role-based redirection (honor safe same-origin ?redirect= if allowed for user's role)
      const rolePrefixMap: Record<string, { home: string; prefix: string }> = {
        ADMIN: { home: '/admin', prefix: '/admin' },
        TEACHER: { home: '/teacher', prefix: '/teacher' },
        STUDENT: { home: '/student/home', prefix: '/student' },
        PARENT: { home: '/parent/dashboard', prefix: '/parent' },
      };
      const targetPortal = rolePrefixMap[user.role] || rolePrefixMap.ADMIN;
      const rawRedirect =
        typeof window !== 'undefined'
          ? new URLSearchParams(window.location.search).get('redirect')
          : null;
      const safeRedirect =
        rawRedirect &&
        rawRedirect.startsWith('/') &&
        !rawRedirect.startsWith('//') &&
        rawRedirect.startsWith(targetPortal.prefix)
          ? rawRedirect
          : targetPortal.home;

      setTimeout(() => {
        router.push(safeRedirect);
      }, 600);
    } catch (err: unknown) {
      setErrorMessage(
        err instanceof Error && err.message
          ? err.message
          : 'Failed to connect to the authentication server.'
      );
      setLoading(false);
    }
  };

  return (
    <>
      {/* 60fps Smooth CSS Keyframe Animations & Cross-Platform Responsive Styles */}
      <style dangerouslySetInnerHTML={{ __html: `
        /* Seamless horizontal cloud drift animations */
        @keyframes driftCloud1 {
          0% { transform: translateX(-140%) translateY(0px); }
          50% { transform: translateX(20%) translateY(-10px); }
          100% { transform: translateX(180%) translateY(0px); }
        }

        @keyframes driftCloud2 {
          0% { transform: translateX(-150%) translateY(0px); }
          50% { transform: translateX(10%) translateY(12px); }
          100% { transform: translateX(170%) translateY(0px); }
        }

        @keyframes driftCloud3 {
          0% { transform: translateX(-160%) translateY(0px); }
          50% { transform: translateX(30%) translateY(-8px); }
          100% { transform: translateX(160%) translateY(0px); }
        }

        @keyframes driftCloud4 {
          0% { transform: translateX(-130%) translateY(0px); }
          50% { transform: translateX(15%) translateY(14px); }
          100% { transform: translateX(180%) translateY(0px); }
        }

        /* ------------------------------------------------------------- */
        /* DESKTOP & LAPTOP LAYOUT (1024px and wider - Figma 1440x900)   */
        /* ------------------------------------------------------------- */
        @media (min-width: 1024px) {
          html, body {
            margin: 0 !important;
            padding: 0 !important;
            height: 100vh !important;
            max-height: 100vh !important;
            overflow: hidden !important;
            width: 100% !important;
            background: #ffffff !important;
          }

          .lpf-login-page {
            height: 100vh;
            max-height: 100vh;
            width: 100%;
            background: #ffffff;
            display: flex;
            align-items: center;
            justify-content: center;
            padding: clamp(16px, 2.8vh, 32px) clamp(24px, 4vw, 56px);
            box-sizing: border-box;
            overflow: hidden;
            font-family: Inter, -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif;
          }

          .lpf-login-container {
            width: 100%;
            max-width: 1360px;
            height: 100%;
            max-height: calc(100vh - clamp(24px, 5vh, 56px));
            display: grid;
            grid-template-columns: minmax(420px, 1fr) minmax(460px, 1.1fr);
            gap: clamp(32px, 5vw, 72px);
            align-items: center;
            box-sizing: border-box;
          }

          .lpf-desktop-sky-box {
            display: block;
            height: 100%;
            width: 100%;
            border-radius: 28px;
            position: relative;
            overflow: hidden;
            background: linear-gradient(165deg, var(--brand-primary, #612372) 0%, var(--brand-strong, #521c61) 45%, #180924 100%);
            box-shadow: 0 20px 48px rgba(97, 35, 114, 0.22), 0 4px 16px rgba(0, 0, 0, 0.08);
          }

          .lpf-mobile-cloud-banner {
            display: none !important;
          }

          .lpf-form-card {
            display: flex;
            flex-direction: column;
            justify-content: center;
            align-items: flex-start;
            max-width: 430px;
            width: 100%;
            margin: 0 auto;
            box-sizing: border-box;
          }
        }

        /* ------------------------------------------------------------- */
        /* MOBILE & TABLET LAYOUT (< 1024px - Phones & Small Tablets)     */
        /* ------------------------------------------------------------- */
        @media (max-width: 1023px) {
          html, body {
            margin: 0 !important;
            padding: 0 !important;
            min-height: 100% !important;
            height: auto !important;
            overflow-x: hidden !important;
            overflow-y: auto !important;
            width: 100% !important;
            background: #f7f5fa !important;
          }

          .lpf-login-page {
            min-height: 100dvh;
            width: 100%;
            background: #f7f5fa;
            display: flex;
            align-items: center;
            justify-content: center;
            padding: clamp(14px, 4vw, 24px) 14px;
            box-sizing: border-box;
            font-family: Inter, -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif;
          }

          .lpf-login-container {
            width: 100%;
            max-width: 440px;
            margin: 0 auto;
            display: flex;
            flex-direction: column;
            background: #ffffff;
            border-radius: 24px;
            box-shadow: 0 12px 36px rgba(97, 35, 114, 0.1), 0 2px 8px rgba(0, 0, 0, 0.04);
            overflow: hidden;
            border: 1px solid #eee8f3;
            box-sizing: border-box;
          }

          .lpf-desktop-sky-box {
            display: none !important;
          }

          .lpf-mobile-cloud-banner {
            display: block !important;
            width: 100%;
            height: 140px;
            position: relative;
            overflow: hidden;
            background: linear-gradient(165deg, #612372 0%, #521c61 40%, #3e124a 100%);
            flex-shrink: 0;
          }

          .lpf-form-card {
            display: flex;
            flex-direction: column;
            width: 100%;
            box-sizing: border-box;
            padding: 24px 22px 28px 22px;
          }
        }

        /* ------------------------------------------------------------- */
        /* EXTRA SMALL SCREENS (< 380px - Compact Phones)                */
        /* ------------------------------------------------------------- */
        @media (max-width: 380px) {
          .lpf-form-card {
            padding: 18px 16px 22px 16px !important;
          }
          .lpf-mobile-cloud-banner {
            height: 115px !important;
          }
        }
      `}} />

      <main className="lpf-login-page">
        {/* Main Split Grid (Desktop) / Unified Card (Mobile) */}
        <div className="lpf-login-container">
          
          {/* ========================================================================= */}
          {/* DESKTOP ONLY: Full Purple Sky with Floating Clouds (Figma Match)          */}
          {/* ========================================================================= */}
          <div className="lpf-desktop-sky-box">
            {/* Ambient Purple Twilight Sky Glow */}
            <div
              style={{
                position: 'absolute',
                top: '10%',
                left: '20%',
                width: '380px',
                height: '380px',
                borderRadius: '50%',
                background: 'radial-gradient(circle, rgba(162, 68, 186, 0.45) 0%, rgba(97, 35, 114, 0) 70%)',
                filter: 'blur(50px)',
                pointerEvents: 'none',
              }}
            />

            {/* Desktop Cloud 1 */}
            <div
              style={{
                position: 'absolute',
                top: '12%',
                left: '0%',
                width: '280px',
                animation: 'driftCloud1 32s linear infinite',
                opacity: 0.85,
                pointerEvents: 'none',
              }}
            >
              <svg viewBox="0 0 120 60" fill="none" style={{ width: '100%', height: 'auto', filter: 'drop-shadow(0 8px 16px rgba(45, 10, 56, 0.25))' }}>
                <path
                  d="M25 45h65c8 0 14-6 14-14s-6-14-13-14c-1-7-7-13-15-13-6 0-11 3-14 8-3-4-8-7-14-7-9 0-16 7-17 16-1 0-3 0-4 0-9 0-16 7-16 16s7 18 14 18z"
                  fill="#ffffff"
                  fillOpacity="0.88"
                />
              </svg>
            </div>

            {/* Desktop Cloud 2 */}
            <div
              style={{
                position: 'absolute',
                top: '36%',
                left: '0%',
                width: '340px',
                animation: 'driftCloud2 44s linear infinite -14s',
                opacity: 0.65,
                pointerEvents: 'none',
              }}
            >
              <svg viewBox="0 0 140 70" fill="none" style={{ width: '100%', height: 'auto', filter: 'drop-shadow(0 10px 20px rgba(45, 10, 56, 0.2))' }}>
                <path
                  d="M30 52h75c10 0 18-7 18-16s-7-16-16-16c-1-9-9-16-18-16-7 0-14 4-17 10-4-5-10-8-17-8-11 0-20 8-21 19-2 0-3 0-5 0-11 0-20 8-20 19s9 18 21 18z"
                  fill="#f4eaf8"
                  fillOpacity="0.75"
                />
              </svg>
            </div>

            {/* Desktop Cloud 3 */}
            <div
              style={{
                position: 'absolute',
                top: '58%',
                left: '0%',
                width: '400px',
                animation: 'driftCloud3 52s linear infinite -26s',
                opacity: 0.5,
                pointerEvents: 'none',
              }}
            >
              <svg viewBox="0 0 150 75" fill="none" style={{ width: '100%', height: 'auto', filter: 'drop-shadow(0 6px 14px rgba(45, 10, 56, 0.15))' }}>
                <path
                  d="M32 58h82c11 0 20-8 20-18s-8-18-18-18c-2-10-10-18-20-18-8 0-15 4-19 11-4-6-11-9-19-9-12 0-22 9-23 21-2 0-3 0-5 0-12 0-22 9-22 21s10 20 24 20z"
                  fill="#eedbf5"
                  fillOpacity="0.6"
                />
              </svg>
            </div>

            {/* Desktop Cloud 4 */}
            <div
              style={{
                position: 'absolute',
                top: '78%',
                left: '0%',
                width: '300px',
                animation: 'driftCloud4 36s linear infinite -8s',
                opacity: 0.78,
                pointerEvents: 'none',
              }}
            >
              <svg viewBox="0 0 120 60" fill="none" style={{ width: '100%', height: 'auto', filter: 'drop-shadow(0 8px 16px rgba(45, 10, 56, 0.22))' }}>
                <path
                  d="M26 46h68c8 0 15-6 15-15s-6-15-14-15c-1-8-8-14-16-14-6 0-12 3-15 9-3-5-9-8-15-8-10 0-17 7-18 17-1 0-3 0-4 0-10 0-17 7-17 17s8 19 16 19z"
                  fill="#ffffff"
                  fillOpacity="0.82"
                />
              </svg>
            </div>
          </div>

          {/* ========================================================================= */}
          {/* MOBILE ONLY: Top Cloud Banner so Phones Also Enjoy the Purple Clouds Art  */}
          {/* ========================================================================= */}
          <div className="lpf-mobile-cloud-banner">
            <div
              style={{
                position: 'absolute',
                top: '-20%',
                left: '20%',
                width: '260px',
                height: '260px',
                borderRadius: '50%',
                background: 'radial-gradient(circle, rgba(162, 68, 186, 0.45) 0%, rgba(97, 35, 114, 0) 70%)',
                filter: 'blur(35px)',
                pointerEvents: 'none',
              }}
            />
            {/* Mobile Drifting Cloud 1 */}
            <div
              style={{
                position: 'absolute',
                top: '14%',
                left: '0%',
                width: '160px',
                animation: 'driftCloud1 24s linear infinite',
                opacity: 0.85,
                pointerEvents: 'none',
              }}
            >
              <svg viewBox="0 0 120 60" fill="none" style={{ width: '100%', height: 'auto', filter: 'drop-shadow(0 4px 10px rgba(45, 10, 56, 0.2))' }}>
                <path
                  d="M25 45h65c8 0 14-6 14-14s-6-14-13-14c-1-7-7-13-15-13-6 0-11 3-14 8-3-4-8-7-14-7-9 0-16 7-17 16-1 0-3 0-4 0-9 0-16 7-16 16s7 18 14 18z"
                  fill="#ffffff"
                  fillOpacity="0.88"
                />
              </svg>
            </div>
            {/* Mobile Drifting Cloud 2 */}
            <div
              style={{
                position: 'absolute',
                top: '46%',
                left: '0%',
                width: '210px',
                animation: 'driftCloud2 32s linear infinite -10s',
                opacity: 0.65,
                pointerEvents: 'none',
              }}
            >
              <svg viewBox="0 0 140 70" fill="none" style={{ width: '100%', height: 'auto' }}>
                <path
                  d="M30 52h75c10 0 18-7 18-16s-7-16-16-16c-1-9-9-16-18-16-7 0-14 4-17 10-4-5-10-8-17-8-11 0-20 8-21 19-2 0-3 0-5 0-11 0-20 8-20 19s9 18 21 18z"
                  fill="#f4eaf8"
                  fillOpacity="0.75"
                />
              </svg>
            </div>
          </div>

          {/* ========================================================================= */}
          {/* Form Section: Desktop Column 2 / Mobile Card Content                     */}
          {/* ========================================================================= */}
          <div className="lpf-form-card">
            {/* Dynamic Institute Crest Logo */}
            <div
              style={{
                marginBottom: 'clamp(14px, 2.6vh, 24px)',
                alignSelf: 'center',
                display: 'flex',
                justifyContent: 'center',
                alignItems: 'center',
                width: '100%',
              }}
            >
              {institute.logoUrl ? (
                <img
                  src={institute.logoUrl}
                  alt={institute.name || 'LPF Academy Logo'}
                  style={{
                    objectFit: 'contain',
                    maxWidth: '280px',
                    width: 'auto',
                    height: 'clamp(100px, 15vh, 150px)',
                    maxHeight: '150px',
                    minHeight: '95px',
                    borderRadius: '12px',
                    filter: 'drop-shadow(0 4px 14px rgba(118, 85, 201, 0.12))',
                  }}
                  onError={(e) => {
                    (e.currentTarget as HTMLImageElement).src = '/logo.jpg';
                  }}
                />
              ) : (
                <Image
                  src="/logo.jpg"
                  alt="LPF Academy Logo"
                  width={180}
                  height={140}
                  priority
                  style={{
                    objectFit: 'contain',
                    width: 'auto',
                    height: 'clamp(100px, 15vh, 150px)',
                    minHeight: '95px',
                  }}
                />
              )}
            </div>

            {/* Heading */}
            <h1
              style={{
                margin: '0 0 4px 0',
                fontSize: 'clamp(20px, 2.6vh, 25px)',
                fontWeight: 700,
                color: '#111111',
                letterSpacing: '-0.3px',
                lineHeight: 1.25,
              }}
            >
              Welcome to {institute.name || 'LPF Academy'}
            </h1>

            {/* Subtitle */}
            <h2
              style={{
                margin: '0 0 clamp(14px, 2.2vh, 22px) 0',
                fontSize: 'clamp(15px, 2vh, 18px)',
                fontWeight: 500,
                color: '#8E8E93',
                letterSpacing: '-0.2px',
              }}
            >
              Login
            </h2>

            {/* Error Alert */}
            {errorMessage && (
              <div
                style={{
                  width: '100%',
                  boxSizing: 'border-box',
                  padding: '10px 14px',
                  borderRadius: '12px',
                  background: '#FDECEC',
                  border: '1px solid #F5C6C6',
                  color: '#D93838',
                  fontSize: '13px',
                  display: 'flex',
                  alignItems: 'center',
                  gap: '8px',
                  marginBottom: '14px',
                }}
              >
                <AlertCircle size={16} style={{ flexShrink: 0 }} />
                <span>{errorMessage}</span>
              </div>
            )}

            {/* Success Alert */}
            {successRole && (
              <div
                style={{
                  width: '100%',
                  boxSizing: 'border-box',
                  padding: '10px 14px',
                  borderRadius: '12px',
                  background: '#EAF6EF',
                  border: '1px solid #C4E7D4',
                  color: '#218358',
                  fontSize: '13px',
                  display: 'flex',
                  alignItems: 'center',
                  gap: '8px',
                  marginBottom: '14px',
                }}
              >
                <CheckCircle2 size={16} style={{ flexShrink: 0 }} />
                <span>Authenticated as <strong>{successRole}</strong>. Redirecting...</span>
              </div>
            )}

            {/* Login Form */}
            <form onSubmit={handleSubmit} style={{ width: '100%', display: 'flex', flexDirection: 'column' }}>
              {/* Email Address */}
              <label
                htmlFor="email"
                style={{
                  display: 'block',
                  fontSize: '13.5px',
                  fontWeight: 600,
                  color: '#1C1C1E',
                  marginBottom: '6px',
                }}
              >
                Email Address
              </label>
              <input
                id="email"
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder=""
                required
                style={{
                  width: '100%',
                  height: '46px',
                  padding: '0 16px',
                  borderRadius: '12px',
                  border: 'none',
                  background: '#D9D9D9',
                  fontSize: '15px',
                  color: '#1C1C1E',
                  boxSizing: 'border-box',
                  outline: 'none',
                  marginBottom: 'clamp(12px, 1.8vh, 16px)',
                  transition: 'box-shadow 0.2s ease',
                }}
                onFocus={(e) => (e.target.style.boxShadow = '0 0 0 2px var(--brand-primary, #612372)')}
                onBlur={(e) => (e.target.style.boxShadow = 'none')}
              />

              {/* Password */}
              <label
                htmlFor="password"
                style={{
                  display: 'block',
                  fontSize: '13.5px',
                  fontWeight: 600,
                  color: '#1C1C1E',
                  marginBottom: '6px',
                }}
              >
                Password
              </label>
              <input
                id="password"
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder=""
                required
                style={{
                  width: '100%',
                  height: '46px',
                  padding: '0 16px',
                  borderRadius: '12px',
                  border: 'none',
                  background: '#D9D9D9',
                  fontSize: '15px',
                  color: '#1C1C1E',
                  boxSizing: 'border-box',
                  outline: 'none',
                  marginBottom: '10px',
                  transition: 'box-shadow 0.2s ease',
                }}
                onFocus={(e) => (e.target.style.boxShadow = '0 0 0 2px var(--brand-primary, #612372)')}
                onBlur={(e) => (e.target.style.boxShadow = 'none')}
              />

              {/* Forget Password */}
              <div style={{ marginBottom: 'clamp(14px, 2.2vh, 20px)' }}>
                <Link
                  href="/forgot-password"
                  style={{
                    fontSize: '13px',
                    fontWeight: 500,
                    color: 'var(--brand-primary, #612372)',
                    textDecoration: 'none',
                    display: 'inline-block',
                    padding: '2px 0',
                  }}
                >
                  Forgot Password?
                </Link>
              </div>

              {/* Single "Sign in" Button */}
              <button
                type="submit"
                disabled={loading || Boolean(successRole)}
                style={{
                  width: '100%',
                  height: '48px',
                  borderRadius: '12px',
                  border: 'none',
                  background: 'var(--brand-primary, #612372)',
                  color: '#ffffff',
                  fontSize: '15px',
                  fontWeight: 600,
                  cursor: loading ? 'not-allowed' : 'pointer',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  transition: 'background 0.2s ease, opacity 0.2s ease, transform 0.1s ease',
                  opacity: loading ? 0.75 : 1,
                  boxShadow: '0 4px 14px rgba(97, 35, 114, 0.25)',
                }}
              >
                {loading ? 'Signing in...' : 'Sign in'}
              </button>
            </form>

            {/* Footer Copyright */}
            <footer
              style={{
                marginTop: 'clamp(18px, 3vh, 32px)',
                fontSize: '11.5px',
                color: '#8E8E93',
                textAlign: 'left',
                width: '100%',
              }}
            >
              © {new Date().getFullYear()} {institute.name || 'LPF Academy'}. All rights reserved.
            </footer>
          </div>
        </div>
      </main>
    </>
  );
}