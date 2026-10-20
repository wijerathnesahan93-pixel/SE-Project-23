'use client';

import React, { useState } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { fetchAPI } from '../../../lib/api';
import { Lock, Mail, Eye, EyeOff, LogIn, AlertCircle, ArrowLeft, CheckCircle2 } from 'lucide-react';

export default function LoginPage() {
  const router = useRouter();

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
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
      const response = await fetchAPI<{ token: string; user: { id: string; email: string; role: string; firstName: string } }>('/auth/login', {
        method: 'POST',
        body: JSON.stringify({ email, password }),
      });

      if (!response.success || !response.data) {
        setErrorMessage(response.error?.message || 'Authentication failed. Please verify your credentials.');
        setLoading(false);
        return;
      }

      const { user, token } = response.data;
      if (typeof window !== 'undefined') {
        localStorage.setItem('lpf_auth_token', token);
        localStorage.setItem('lpf_auth_user', JSON.stringify(user));
      }

      setSuccessRole(user.role);

      // Auto-redirect to the user's role-specific portal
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
      }, 800);
    } catch (err: any) {
      setErrorMessage(err.message || 'Network error occurred. Please ensure the backend is running.');
      setLoading(false);
    }
  };

  const fillCredentials = (roleEmail: string, rolePass: string) => {
    setEmail(roleEmail);
    setPassword(rolePass);
    setErrorMessage('');
  };

  return (
    <div style={{ minHeight: '100vh', display: 'flex', flexDirection: 'column', background: 'linear-gradient(145deg, #F7F6FA 0%, #EDE8F7 100%)' }}>
      {/* Top Bar */}
      <header style={{ padding: '20px 32px', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
        <Link href="/" style={{ display: 'inline-flex', alignItems: 'center', gap: '8px', textDecoration: 'none', color: '#615b70', fontSize: '13px', fontWeight: 600 }}>
          <ArrowLeft size={16} />
          <span>Back to Home</span>
        </Link>
        <span style={{ fontSize: '12px', color: '#777386' }}>Academic Session: 2026</span>
      </header>

      {/* Login Card Container */}
      <main style={{ flex: 1, display: 'flex', alignItems: 'center', justifyContent: 'center', padding: '24px' }}>
        <div style={{ width: '100%', maxWidth: '440px', background: '#ffffff', borderRadius: '20px', padding: '40px 36px', boxShadow: '0 20px 50px rgba(40, 29, 71, 0.08), 0 2px 8px rgba(40, 29, 71, 0.04)', border: '1px solid #eae7f0' }}>
          
          {/* Logo & Header */}
          <div style={{ textAlign: 'center', marginBottom: '32px' }}>
            <div style={{ width: '56px', height: '56px', borderRadius: '16px', background: '#7655C9', color: '#ffffff', display: 'grid', placeItems: 'center', margin: '0 auto 16px', fontWeight: 800, fontSize: '24px', boxShadow: '0 8px 20px rgba(118, 85, 201, 0.25)' }}>
              LPF
            </div>
            <h1 style={{ margin: '0 0 6px 0', fontSize: '24px', fontWeight: 800, color: '#282332', letterSpacing: '-0.4px' }}>
              Welcome to IntelliLearn
            </h1>
            <p style={{ margin: 0, fontSize: '13.5px', color: '#777386' }}>
              Sign in with your institute academic account
            </p>
          </div>

          {/* Success Banner */}
          {successRole && (
            <div style={{ marginBottom: '20px', padding: '12px 16px', borderRadius: '10px', background: '#EAF5EE', border: '1px solid #c2e5d1', display: 'flex', alignItems: 'center', gap: '10px', color: '#25855A', fontSize: '13px' }}>
              <CheckCircle2 size={18} />
              <span>Signed in as <strong>{successRole}</strong>. Redirecting to your portal...</span>
            </div>
          )}

          {/* Error Banner */}
          {errorMessage && (
            <div style={{ marginBottom: '20px', padding: '12px 16px', borderRadius: '10px', background: '#FCECEF', border: '1px solid #f6ccd4', display: 'flex', alignItems: 'center', gap: '10px', color: '#D95364', fontSize: '13px' }}>
              <AlertCircle size={18} />
              <span>{errorMessage}</span>
            </div>
          )}

          {/* Single Login Form */}
          <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: '20px' }}>
            {/* Email Field */}
            <div>
              <label style={{ display: 'block', fontSize: '12.5px', fontWeight: 600, color: '#282332', marginBottom: '8px' }}>
                Email Address
              </label>
              <div style={{ position: 'relative', display: 'flex', alignItems: 'center' }}>
                <span style={{ position: 'absolute', left: '14px', color: '#9691a5', display: 'grid', placeItems: 'center' }}>
                  <Mail size={18} />
                </span>
                <input
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="name@lpf.lk"
                  required
                  style={{ width: '100%', height: '46px', padding: '0 14px 0 44px', borderRadius: '10px', border: '1px solid #eae7f0', background: '#F7F6FA', fontSize: '13.5px', color: '#282332', outline: 'none', transition: 'border-color 0.2s' }}
                />
              </div>
            </div>

            {/* Password Field */}
            <div>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '8px' }}>
                <label style={{ fontSize: '12.5px', fontWeight: 600, color: '#282332' }}>
                  Password
                </label>
                <Link href="/" style={{ fontSize: '11.5px', color: '#7655C9', textDecoration: 'none', fontWeight: 600 }}>
                  Forgot password?
                </Link>
              </div>
              <div style={{ position: 'relative', display: 'flex', alignItems: 'center' }}>
                <span style={{ position: 'absolute', left: '14px', color: '#9691a5', display: 'grid', placeItems: 'center' }}>
                  <Lock size={18} />
                </span>
                <input
                  type={showPassword ? 'text' : 'password'}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Enter your password"
                  required
                  style={{ width: '100%', height: '46px', padding: '0 44px 0 44px', borderRadius: '10px', border: '1px solid #eae7f0', background: '#F7F6FA', fontSize: '13.5px', color: '#282332', outline: 'none', transition: 'border-color 0.2s' }}
                />
                <button
                  type="button"
                  onClick={() => setShowPassword(!showPassword)}
                  style={{ position: 'absolute', right: '14px', background: 'transparent', border: 'none', color: '#9691a5', cursor: 'pointer', display: 'grid', placeItems: 'center' }}
                >
                  {showPassword ? <EyeOff size={18} /> : <Eye size={18} />}
                </button>
              </div>
            </div>

            {/* Exactly ONE Primary Login Button */}
            <button
              type="submit"
              disabled={loading || Boolean(successRole)}
              style={{
                marginTop: '8px',
                height: '48px',
                width: '100%',
                borderRadius: '12px',
                background: '#7655C9',
                color: '#ffffff',
                border: 'none',
                fontWeight: 700,
                fontSize: '14px',
                cursor: loading ? 'not-allowed' : 'pointer',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                gap: '8px',
                boxShadow: '0 6px 16px rgba(118, 85, 201, 0.28)',
                transition: 'background 0.2s, transform 0.1s',
                opacity: loading ? 0.7 : 1,
              }}
            >
              <LogIn size={18} />
              <span>{loading ? 'Signing In...' : 'Log In'}</span>
            </button>
          </form>

          {/* Quick Demo Autofill Helpers (for Evaluation / Testing) */}
          <div style={{ marginTop: '32px', paddingTop: '20px', borderTop: '1px solid #f0edf5', textAlign: 'center' }}>
            <span style={{ fontSize: '11px', color: '#9691a5', textTransform: 'uppercase', letterSpacing: '0.8px', fontWeight: 700 }}>
              Quick Demo Fill (Evaluations)
            </span>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: '8px', marginTop: '12px' }}>
              <button
                type="button"
                onClick={() => fillCredentials('admin@lpf.lk', 'Admin@123')}
                style={{ padding: '6px 4px', borderRadius: '8px', border: '1px solid #eae7f0', background: '#F7F6FA', fontSize: '11px', fontWeight: 600, color: '#7655C9', cursor: 'pointer' }}
              >
                Admin
              </button>
              <button
                type="button"
                onClick={() => fillCredentials('teacher@lpf.lk', 'Teacher@123')}
                style={{ padding: '6px 4px', borderRadius: '8px', border: '1px solid #eae7f0', background: '#F7F6FA', fontSize: '11px', fontWeight: 600, color: '#6673CC', cursor: 'pointer' }}
              >
                Teacher
              </button>
              <button
                type="button"
                onClick={() => fillCredentials('student@lpf.lk', 'Student@123')}
                style={{ padding: '6px 4px', borderRadius: '8px', border: '1px solid #eae7f0', background: '#F7F6FA', fontSize: '11px', fontWeight: 600, color: '#7655C9', cursor: 'pointer' }}
              >
                Student
              </button>
              <button
                type="button"
                onClick={() => fillCredentials('parent@lpf.lk', 'Parent@123')}
                style={{ padding: '6px 4px', borderRadius: '8px', border: '1px solid #eae7f0', background: '#F7F6FA', fontSize: '11px', fontWeight: 600, color: '#25855A', cursor: 'pointer' }}
              >
                Parent
              </button>
            </div>
          </div>

        </div>
      </main>
    </div>
  );
}
