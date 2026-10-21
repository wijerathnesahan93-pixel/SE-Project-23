'use client';

import React, { useState } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import Image from 'next/image';
import { fetchAPI } from '../../../lib/api';
import { AlertCircle, CheckCircle2 } from 'lucide-react';

export default function LoginPage() {
  const router = useRouter();

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [errorMessage, setErrorMessage] = useState('');
  const [successRole, setSuccessRole] = useState('');

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMessage('');
    setSuccessRole('');

    if (!email.trim() || !password.trim()) {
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
        body: JSON.stringify({ email, password }),
      });

      if (!response.success || !response.data) {
        setErrorMessage(response.error?.message || 'Invalid email address or password.');
        setLoading(false);
        return;
      }

      const { user, token } = response.data;
      if (typeof window !== 'undefined') {
        localStorage.setItem('lpf_auth_token', token);
        localStorage.setItem('lpf_auth_user', JSON.stringify(user));
      }

      setSuccessRole(user.role);

      // Smart role-based redirection
      setTimeout(() => {
        switch (user.role) {
          case 'ADMIN':
            router.push('/admin');
            break;
          case 'TEACHER':
            router.push('/teacher');
            break;
          case 'STUDENT':
            router.push('/student');
            break;
          case 'PARENT':
            router.push('/parent');
            break;
          default:
            router.push('/');
        }
      }, 600);
    } catch (err: any) {
      setErrorMessage(err.message || 'Failed to connect to the authentication server.');
      setLoading(false);
    }
  };

  return (
    <>
      {/* 60fps Smooth CSS Keyframe Animations for Floating Clouds (No Scrollbars) */}
      <style dangerouslySetInnerHTML={{ __html: `
        html, body {
          margin: 0 !important;
          padding: 0 !important;
          height: 100vh !important;
          max-height: 100vh !important;
          overflow: hidden !important;
          width: 100% !important;
        }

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

        @keyframes gentleBob {
          0%, 100% { transform: translateY(0px); }
          50% { transform: translateY(-8px); }
        }
      `}} />

      <main
        style={{
          height: '100vh',
          maxHeight: '100vh',
          width: '100%',
          background: '#ffffff',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          padding: 'clamp(16px, 2.8vh, 32px) clamp(24px, 4vw, 56px)',
          boxSizing: 'border-box',
          overflow: 'hidden',
          fontFamily: "Inter, -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif",
        }}
      >
        {/* 1440x900 Centered Split Grid (Figma Match) */}
        <div
          style={{
            width: '100%',
            maxWidth: '1360px',
            height: '100%',
            maxHeight: 'calc(100vh - clamp(24px, 5vh, 56px))',
            display: 'grid',
            gridTemplateColumns: 'minmax(420px, 1fr) minmax(460px, 1.1fr)',
            gap: 'clamp(32px, 5vw, 72px)',
            alignItems: 'center',
            boxSizing: 'border-box',
          }}
        >
          {/* ========================================================================= */}
          {/* Left Column: Purple Sky with Floating Clouds Animation (NO UNWANTED TEXT) */}
          {/* ========================================================================= */}
          <div
            style={{
              height: '100%',
              width: '100%',
              borderRadius: '28px',
              position: 'relative',
              overflow: 'hidden',
              background: 'linear-gradient(165deg, #612372 0%, #521c61 40%, #3e124a 100%)',
              boxShadow: '0 20px 48px rgba(97, 35, 114, 0.22), 0 4px 16px rgba(0, 0, 0, 0.08)',
            }}
          >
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

            {/* Floating Cloud 1 (Upper foreground cloud, drifting smoothly) */}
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

            {/* Floating Cloud 2 (Mid-level fluffy cloud) */}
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

            {/* Floating Cloud 3 (Large soft background cloud) */}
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

            {/* Floating Cloud 4 (Lower foreground cloud) */}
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

            {/* Subtle soft puff cloud drifting high altitude */}
            <div
              style={{
                position: 'absolute',
                top: '2%',
                left: '0%',
                width: '210px',
                animation: 'driftCloud2 40s linear infinite -20s',
                opacity: 0.45,
                pointerEvents: 'none',
              }}
            >
              <svg viewBox="0 0 100 50" fill="none" style={{ width: '100%', height: 'auto' }}>
                <path
                  d="M20 38h55c7 0 12-5 12-12s-5-12-11-12c-1-6-6-11-13-11-5 0-9 2-12 7-3-4-7-6-12-6-8 0-14 6-15 14-1 0-2 0-3 0-8 0-14 6-14 14s6 16 13 16z"
                  fill="#f8f0fc"
                  fillOpacity="0.55"
                />
              </svg>
            </div>
          </div>

          {/* ========================================================================= */}
          {/* Right Column: Exact Figma Form (No Scrollbar, Fits Viewport)             */}
          {/* ========================================================================= */}
          <div
            style={{
              display: 'flex',
              flexDirection: 'column',
              justifyContent: 'center',
              alignItems: 'flex-start',
              maxWidth: '430px',
              width: '100%',
              margin: '0 auto',
              boxSizing: 'border-box',
            }}
          >
            {/* LPF Academy Crest Logo */}
            <div style={{ marginBottom: 'clamp(14px, 2.5vh, 24px)', alignSelf: 'center' }}>
              <Image
                src="/logo.jpg"
                alt="LPF Academy Logo"
                width={150}
                height={110}
                priority
                style={{ objectFit: 'contain', width: 'auto', height: 'clamp(85px, 12vh, 110px)' }}
              />
            </div>

            {/* Heading */}
            <h1
              style={{
                margin: '0 0 4px 0',
                fontSize: 'clamp(21px, 2.8vh, 25px)',
                fontWeight: 700,
                color: '#111111',
                letterSpacing: '-0.3px',
                lineHeight: 1.25,
              }}
            >
              Welcome to LPF Academy
            </h1>

            {/* Subtitle */}
            <h2
              style={{
                margin: '0 0 clamp(16px, 2.5vh, 24px) 0',
                fontSize: 'clamp(17px, 2.2vh, 19px)',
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
                  height: '44px',
                  padding: '0 16px',
                  borderRadius: '12px',
                  border: 'none',
                  background: '#D9D9D9',
                  fontSize: '14px',
                  color: '#1C1C1E',
                  boxSizing: 'border-box',
                  outline: 'none',
                  marginBottom: 'clamp(14px, 2vh, 18px)',
                  transition: 'box-shadow 0.2s ease',
                }}
                onFocus={(e) => (e.target.style.boxShadow = '0 0 0 2px #612372')}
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
                  height: '44px',
                  padding: '0 16px',
                  borderRadius: '12px',
                  border: 'none',
                  background: '#D9D9D9',
                  fontSize: '14px',
                  color: '#1C1C1E',
                  boxSizing: 'border-box',
                  outline: 'none',
                  marginBottom: '10px',
                  transition: 'box-shadow 0.2s ease',
                }}
                onFocus={(e) => (e.target.style.boxShadow = '0 0 0 2px #612372')}
                onBlur={(e) => (e.target.style.boxShadow = 'none')}
              />

              {/* Forget Password */}
              <div style={{ marginBottom: 'clamp(16px, 2.5vh, 22px)' }}>
                <Link
                  href="#"
                  onClick={(e) => {
                    e.preventDefault();
                    alert('Password recovery link has been requested. Contact Administrator.');
                  }}
                  style={{
                    fontSize: '13px',
                    fontWeight: 500,
                    color: '#612372',
                    textDecoration: 'none',
                  }}
                >
                  Forget Password
                </Link>
              </div>

              {/* Single "Sign in" Button */}
              <button
                type="submit"
                disabled={loading || Boolean(successRole)}
                style={{
                  width: '100%',
                  height: '46px',
                  borderRadius: '12px',
                  border: 'none',
                  background: '#612372',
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
                marginTop: 'clamp(20px, 3.5vh, 36px)',
                fontSize: '11.5px',
                color: '#8E8E93',
                textAlign: 'left',
                width: '100%',
              }}
            >
              © 2026 LPF Academy. All rights reserved.
            </footer>
          </div>
        </div>
      </main>
    </>
  );
}
