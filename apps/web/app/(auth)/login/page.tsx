'use client';

import React, { useState } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import Image from 'next/image';
import { fetchAPI } from '../../../lib/api';
import { AlertCircle, CheckCircle2, Sparkles, BookOpen, GraduationCap, Award } from 'lucide-react';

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
      {/* Scoped CSS Keyframe Animations for Smooth 60fps Motion Graphics */}
      <style dangerouslySetInnerHTML={{ __html: `
        html, body {
          margin: 0;
          padding: 0;
          height: 100%;
          overflow: hidden !important;
        }

        @keyframes orbFloat1 {
          0%, 100% { transform: translate(0px, 0px) scale(1); }
          50% { transform: translate(35px, -45px) scale(1.15); }
        }

        @keyframes orbFloat2 {
          0%, 100% { transform: translate(0px, 0px) scale(1); }
          50% { transform: translate(-40px, 35px) scale(1.2); }
        }

        @keyframes orbFloat3 {
          0%, 100% { transform: translate(0px, 0px) scale(1); opacity: 0.45; }
          50% { transform: translate(25px, 30px) scale(0.9); opacity: 0.75; }
        }

        @keyframes slowRotate {
          0% { transform: rotate(0deg); }
          100% { transform: rotate(360deg); }
        }

        @keyframes floatGentle {
          0%, 100% { transform: translateY(0px) rotate(0deg); }
          50% { transform: translateY(-12px) rotate(3deg); }
        }

        @keyframes floatOpposite {
          0%, 100% { transform: translateY(0px) rotate(0deg); }
          50% { transform: translateY(10px) rotate(-3deg); }
        }

        @keyframes pulseGlow {
          0%, 100% { opacity: 0.35; transform: scale(1); }
          50% { opacity: 0.65; transform: scale(1.05); }
        }
      `}} />

      <main
        style={{
          height: '100vh',
          maxHeight: '100vh',
          width: '100%',
          maxWidth: '100vw',
          background: '#ffffff',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          padding: 'clamp(16px, 2.5vh, 32px) clamp(24px, 4vw, 56px)',
          boxSizing: 'border-box',
          overflow: 'hidden',
          fontFamily: "Inter, -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif",
          position: 'relative',
        }}
      >
        {/* Main 1440x900 Split Container (Figma Dimension Match) */}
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
          {/* Left Column: Motion Graphic Animated Purple Canvas                       */}
          {/* ========================================================================= */}
          <div
            style={{
              height: '100%',
              width: '100%',
              borderRadius: '28px',
              position: 'relative',
              overflow: 'hidden',
              background: 'linear-gradient(145deg, #612372 0%, #4a1558 50%, #2f0b38 100%)',
              boxShadow: '0 20px 48px rgba(97, 35, 114, 0.22), 0 4px 16px rgba(0, 0, 0, 0.08)',
              display: 'flex',
              flexDirection: 'column',
              justifyContent: 'space-between',
              padding: 'clamp(28px, 4vh, 48px)',
              boxSizing: 'border-box',
            }}
          >
            {/* Animated Ambient Light Orbs (Mesh Gradient Animation) */}
            <div
              style={{
                position: 'absolute',
                top: '-15%',
                left: '-15%',
                width: '420px',
                height: '420px',
                borderRadius: '50%',
                background: 'radial-gradient(circle, #9d3cb5 0%, rgba(157, 60, 181, 0) 70%)',
                filter: 'blur(50px)',
                opacity: 0.6,
                animation: 'orbFloat1 14s ease-in-out infinite',
                pointerEvents: 'none',
              }}
            />

            <div
              style={{
                position: 'absolute',
                bottom: '-20%',
                right: '-15%',
                width: '480px',
                height: '480px',
                borderRadius: '50%',
                background: 'radial-gradient(circle, #b148cc 0%, rgba(177, 72, 204, 0) 70%)',
                filter: 'blur(60px)',
                opacity: 0.45,
                animation: 'orbFloat2 18s ease-in-out infinite',
                pointerEvents: 'none',
              }}
            />

            <div
              style={{
                position: 'absolute',
                top: '40%',
                left: '30%',
                width: '320px',
                height: '320px',
                borderRadius: '50%',
                background: 'radial-gradient(circle, #7e2b94 0%, rgba(126, 43, 148, 0) 70%)',
                filter: 'blur(45px)',
                opacity: 0.5,
                animation: 'orbFloat3 12s ease-in-out infinite',
                pointerEvents: 'none',
              }}
            />

            {/* Rotating Geometric Astrolabe / Orbit Graphic */}
            <div
              style={{
                position: 'absolute',
                top: '50%',
                left: '50%',
                width: '540px',
                height: '540px',
                marginTop: '-270px',
                marginLeft: '-270px',
                borderRadius: '50%',
                border: '1px dashed rgba(255, 255, 255, 0.12)',
                animation: 'slowRotate 75s linear infinite',
                pointerEvents: 'none',
              }}
            >
              <div
                style={{
                  position: 'absolute',
                  top: '15px',
                  left: '50%',
                  width: '8px',
                  height: '8px',
                  borderRadius: '50%',
                  background: '#ffffff',
                  boxShadow: '0 0 14px #ffffff',
                }}
              />
            </div>

            <div
              style={{
                position: 'absolute',
                top: '50%',
                left: '50%',
                width: '380px',
                height: '380px',
                marginTop: '-190px',
                marginLeft: '-190px',
                borderRadius: '50%',
                border: '1px solid rgba(255, 255, 255, 0.08)',
                animation: 'slowRotate 50s linear infinite reverse',
                pointerEvents: 'none',
              }}
            />

            {/* Top Brand Tag inside Purple Canvas */}
            <div
              style={{
                position: 'relative',
                zIndex: 2,
                display: 'inline-flex',
                alignItems: 'center',
                gap: '8px',
                padding: '6px 14px',
                borderRadius: '30px',
                background: 'rgba(255, 255, 255, 0.12)',
                backdropFilter: 'blur(10px)',
                border: '1px solid rgba(255, 255, 255, 0.2)',
                width: 'fit-content',
              }}
            >
              <Sparkles size={14} color="#f0d5fa" />
              <span style={{ fontSize: '12px', fontWeight: 600, color: '#f0d5fa', letterSpacing: '0.4px' }}>
                LPF IntelliLearn Platform
              </span>
            </div>

            {/* Center Floating Glassmorphic Academic Highlights */}
            <div
              style={{
                position: 'relative',
                zIndex: 2,
                display: 'flex',
                flexDirection: 'column',
                gap: '16px',
                margin: 'auto 0',
              }}
            >
              {/* Floating Feature Card 1 */}
              <div
                style={{
                  background: 'rgba(255, 255, 255, 0.08)',
                  backdropFilter: 'blur(14px)',
                  border: '1px solid rgba(255, 255, 255, 0.16)',
                  borderRadius: '18px',
                  padding: '18px 20px',
                  color: '#ffffff',
                  display: 'flex',
                  alignItems: 'center',
                  gap: '16px',
                  boxShadow: '0 12px 30px rgba(0, 0, 0, 0.15)',
                  animation: 'floatGentle 6s ease-in-out infinite',
                  maxWidth: '360px',
                }}
              >
                <div
                  style={{
                    width: '42px',
                    height: '42px',
                    borderRadius: '12px',
                    background: 'rgba(255, 255, 255, 0.16)',
                    display: 'grid',
                    placeItems: 'center',
                    flexShrink: 0,
                  }}
                >
                  <GraduationCap size={22} color="#ffffff" />
                </div>
                <div>
                  <div style={{ fontWeight: 700, fontSize: '14px', letterSpacing: '-0.2px' }}>Centralized Academics</div>
                  <div style={{ fontSize: '11.5px', opacity: 0.75, marginTop: '2px' }}>
                    Seamless workflow for Students, Teachers & Parents
                  </div>
                </div>
              </div>

              {/* Floating Feature Card 2 */}
              <div
                style={{
                  background: 'rgba(255, 255, 255, 0.08)',
                  backdropFilter: 'blur(14px)',
                  border: '1px solid rgba(255, 255, 255, 0.16)',
                  borderRadius: '18px',
                  padding: '18px 20px',
                  color: '#ffffff',
                  display: 'flex',
                  alignItems: 'center',
                  gap: '16px',
                  boxShadow: '0 12px 30px rgba(0, 0, 0, 0.15)',
                  animation: 'floatOpposite 7s ease-in-out infinite',
                  maxWidth: '360px',
                  alignSelf: 'flex-end',
                }}
              >
                <div
                  style={{
                    width: '42px',
                    height: '42px',
                    borderRadius: '12px',
                    background: 'rgba(255, 255, 255, 0.16)',
                    display: 'grid',
                    placeItems: 'center',
                    flexShrink: 0,
                  }}
                >
                  <BookOpen size={20} color="#ffffff" />
                </div>
                <div>
                  <div style={{ fontWeight: 700, fontSize: '14px', letterSpacing: '-0.2px' }}>Smart Learning Library</div>
                  <div style={{ fontSize: '11.5px', opacity: 0.75, marginTop: '2px' }}>
                    Subject → Topic → Subtopics → Materials
                  </div>
                </div>
              </div>
            </div>

            {/* Bottom Motto inside Purple Canvas */}
            <div style={{ position: 'relative', zIndex: 2 }}>
              <div style={{ fontSize: '13px', fontWeight: 600, color: '#ffffff', opacity: 0.9 }}>
                "Education is an aid to life"
              </div>
              <div style={{ fontSize: '11px', color: '#f0d5fa', opacity: 0.7, marginTop: '2px' }}>
                La Petite Fleur Academy • Est. 1992
              </div>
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
