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
    <div
      style={{
        minHeight: '100vh',
        width: '100vw',
        background: '#ffffff',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        padding: '32px 48px',
        boxSizing: 'border-box',
        fontFamily: "Inter, -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif",
      }}
    >
      {/* 1440x900 Centered Container */}
      <div
        style={{
          width: '100%',
          maxWidth: '1360px',
          minHeight: '820px',
          display: 'grid',
          gridTemplateColumns: 'minmax(420px, 1fr) minmax(480px, 1.1fr)',
          gap: '64px',
          alignItems: 'center',
        }}
      >
        {/* Left Column: Solid Purple Rounded Graphic Card (Matching Figma) */}
        <div
          style={{
            height: '100%',
            minHeight: '780px',
            background: '#612372',
            borderRadius: '28px',
            boxShadow: '0 12px 36px rgba(97, 35, 114, 0.16)',
            transition: 'transform 0.3s ease',
          }}
        />

        {/* Right Column: Centered Form & Branding */}
        <div
          style={{
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'flex-start',
            maxWidth: '440px',
            width: '100%',
            margin: '0 auto',
          }}
        >
          {/* LPF Academy Crest Logo */}
          <div style={{ marginBottom: '24px', alignSelf: 'center' }}>
            <Image
              src="/logo.jpg"
              alt="LPF Academy Logo"
              width={160}
              height={120}
              priority
              style={{ objectFit: 'contain' }}
            />
          </div>

          {/* Heading */}
          <h1
            style={{
              margin: '0 0 6px 0',
              fontSize: '24px',
              fontWeight: 700,
              color: '#111111',
              letterSpacing: '-0.3px',
              lineHeight: 1.3,
            }}
          >
            Welcome to LPF Academy
          </h1>

          {/* Subtitle */}
          <h2
            style={{
              margin: '0 0 24px 0',
              fontSize: '19px',
              fontWeight: 500,
              color: '#8E8E93',
              letterSpacing: '-0.2px',
            }}
          >
            Login
          </h2>

          {/* Error Message Alert */}
          {errorMessage && (
            <div
              style={{
                width: '100%',
                boxSizing: 'border-box',
                padding: '12px 14px',
                borderRadius: '12px',
                background: '#FDECEC',
                border: '1px solid #F5C6C6',
                color: '#D93838',
                fontSize: '13px',
                display: 'flex',
                alignItems: 'center',
                gap: '8px',
                marginBottom: '18px',
              }}
            >
              <AlertCircle size={16} style={{ flexShrink: 0 }} />
              <span>{errorMessage}</span>
            </div>
          )}

          {/* Success Message Alert */}
          {successRole && (
            <div
              style={{
                width: '100%',
                boxSizing: 'border-box',
                padding: '12px 14px',
                borderRadius: '12px',
                background: '#EAF6EF',
                border: '1px solid #C4E7D4',
                color: '#218358',
                fontSize: '13px',
                display: 'flex',
                alignItems: 'center',
                gap: '8px',
                marginBottom: '18px',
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
                fontSize: '14px',
                fontWeight: 600,
                color: '#1C1C1E',
                marginBottom: '8px',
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
                fontSize: '14px',
                color: '#1C1C1E',
                boxSizing: 'border-box',
                outline: 'none',
                marginBottom: '20px',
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
                fontSize: '14px',
                fontWeight: 600,
                color: '#1C1C1E',
                marginBottom: '8px',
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
                fontSize: '14px',
                color: '#1C1C1E',
                boxSizing: 'border-box',
                outline: 'none',
                marginBottom: '12px',
                transition: 'box-shadow 0.2s ease',
              }}
              onFocus={(e) => (e.target.style.boxShadow = '0 0 0 2px #612372')}
              onBlur={(e) => (e.target.style.boxShadow = 'none')}
            />

            {/* Forget Password Link */}
            <div style={{ marginBottom: '24px' }}>
              <Link
                href="#"
                onClick={(e) => {
                  e.preventDefault();
                  alert('Password recovery link has been requested. Contact Administrator.');
                }}
                style={{
                  fontSize: '13.5px',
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
                height: '48px',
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
                transition: 'background 0.2s ease, opacity 0.2s ease',
                opacity: loading ? 0.75 : 1,
              }}
            >
              {loading ? 'Signing in...' : 'Sign in'}
            </button>
          </form>

          {/* Footer Copyright */}
          <footer
            style={{
              marginTop: '42px',
              fontSize: '12px',
              color: '#8E8E93',
              textAlign: 'left',
              width: '100%',
            }}
          >
            © 2026 LPF Academy. All rights reserved.
          </footer>
        </div>
      </div>
    </div>
  );
}
