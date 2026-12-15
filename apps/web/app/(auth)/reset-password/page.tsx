'use client';

import React, { Suspense, useState, useEffect } from 'react';
import Link from 'next/link';
import { useSearchParams, useRouter } from 'next/navigation';
import {
  ArrowLeft,
  Lock,
  Mail,
  CheckCircle2,
  AlertCircle,
  Eye,
  EyeOff,
  RotateCw,
} from 'lucide-react';
import { fetchAPI } from '@/lib/api';

function ResetPasswordForm() {
  const searchParams = useSearchParams();
  const router = useRouter();
  const [email, setEmail] = useState('');
  const [code, setCode] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [resending, setResending] = useState(false);
  const [resendCooldown, setResendCooldown] = useState(0);
  const [infoMsg, setInfoMsg] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const qEmail = searchParams.get('email');
    if (qEmail) setEmail(qEmail);
  }, [searchParams]);

  useEffect(() => {
    if (resendCooldown <= 0) return;
    const timer = setTimeout(() => setResendCooldown((prev) => prev - 1), 1000);
    return () => clearTimeout(timer);
  }, [resendCooldown]);

  const handleResendCode = async () => {
    const cleanEmail = email.trim().toLowerCase();
    if (!cleanEmail) {
      setError('Please enter your email address first to resend the code.');
      return;
    }

    setResending(true);
    setError(null);
    setInfoMsg(null);
    try {
      const res = await fetchAPI<{ message: string }>('/auth/forgot-password', {
        method: 'POST',
        body: JSON.stringify({ email: cleanEmail }),
      });
      if (res.success && res.data) {
        setInfoMsg(res.data.message);
        setResendCooldown(30);
      } else {
        setError(res.error?.message || 'Unable to resend verification code.');
      }
    } catch {
      setError('Network error resending verification code.');
    } finally {
      setResending(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setInfoMsg(null);

    const cleanEmail = email.trim().toLowerCase();
    const cleanCode = code.trim();

    if (!cleanEmail) {
      setError('Please enter your registered email address.');
      return;
    }
    if (!/^\d{6}$/.test(cleanCode)) {
      setError('Please enter the 6-digit verification code sent to your Gmail.');
      return;
    }
    if (newPassword.length < 8) {
      setError('New password must be at least 8 characters long.');
      return;
    }
    if (newPassword !== confirmPassword) {
      setError('Passwords do not match.');
      return;
    }

    setLoading(true);
    try {
      const res = await fetchAPI<{ message: string }>('/auth/reset-password', {
        method: 'POST',
        body: JSON.stringify({
          email: cleanEmail,
          code: cleanCode,
          newPassword,
        }),
      });
      if (res.success && res.data) {
        setSuccessMsg(res.data.message);
        setTimeout(() => router.push('/login'), 1800);
      } else {
        setError(res.error?.message || 'Failed to reset password.');
      }
    } catch {
      setError('Network error resetting password.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#F7F6FA] flex items-center justify-center p-4">
      <div className="w-full max-w-md bg-white rounded-2xl shadow-lg border border-[#EAE7F0] p-6 sm:p-8 space-y-5">
        <div className="flex items-center gap-3">
          <div className="w-11 h-11 rounded-xl bg-[#F0EBFA] text-[#7655C9] flex items-center justify-center shrink-0">
            <Lock size={20} />
          </div>
          <div>
            <h1 className="text-lg font-extrabold text-[#24212D]">Verify Code & Reset Password</h1>
            <p className="text-xs text-[#777386]">Enter the 6-digit OTP sent to your Gmail</p>
          </div>
        </div>

        {error && (
          <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs font-semibold flex items-start gap-2">
            <AlertCircle size={15} className="shrink-0 mt-0.5" />
            <span>{error}</span>
          </div>
        )}

        {infoMsg && !successMsg && (
          <div className="p-3 rounded-xl bg-[#F0EBFA] border border-[#D9CDF3] text-[#5436A3] text-xs font-semibold flex items-start gap-2">
            <Mail size={15} className="shrink-0 mt-0.5" />
            <span>{infoMsg}</span>
          </div>
        )}

        {successMsg && (
          <div className="p-3.5 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs font-semibold flex items-start gap-2">
            <CheckCircle2 size={15} className="shrink-0 mt-0.5" />
            <span>{successMsg} Redirecting to Sign In...</span>
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-3.5">
          <div>
            <label className="block text-xs font-bold text-[#24212D] mb-1">Email Address</label>
            <div className="relative">
              <Mail
                size={15}
                className="absolute left-3.5 top-1/2 -translate-y-1/2 text-[#777386]"
              />
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="name@gmail.com"
                className="w-full pl-10 pr-3.5 py-2.5 rounded-xl border border-[#EAE7F0] bg-[#F7F6FA] text-xs font-medium text-[#24212D] outline-none focus:bg-white focus:border-[#7655C9]"
              />
            </div>
          </div>

          <div>
            <div className="flex items-center justify-between mb-1">
              <label className="block text-xs font-bold text-[#24212D]">
                6-Digit Verification Code
              </label>
              <button
                type="button"
                onClick={handleResendCode}
                disabled={resending || resendCooldown > 0 || Boolean(successMsg)}
                className="inline-flex items-center gap-1 text-[11px] font-bold text-[#7655C9] hover:underline disabled:opacity-50 cursor-pointer disabled:cursor-not-allowed"
              >
                <RotateCw size={11} className={resending ? 'animate-spin' : ''} />
                <span>
                  {resendCooldown > 0
                    ? `Resend in ${resendCooldown}s`
                    : resending
                      ? 'Sending...'
                      : 'Resend Code'}
                </span>
              </button>
            </div>
            <input
              type="text"
              inputMode="numeric"
              autoComplete="one-time-code"
              required
              maxLength={6}
              value={code}
              onChange={(e) => setCode(e.target.value.replace(/\D/g, '').slice(0, 6))}
              placeholder="000000"
              className="w-full px-3.5 py-2.5 rounded-xl border border-[#EAE7F0] bg-[#F7F6FA] text-center text-base font-mono font-bold tracking-[0.4em] text-[#24212D] outline-none focus:bg-white focus:border-[#7655C9]"
            />
          </div>

          <div>
            <label className="block text-xs font-bold text-[#24212D] mb-1">
              New Password (min. 8 characters)
            </label>
            <div className="relative">
              <input
                type={showPassword ? 'text' : 'password'}
                required
                minLength={8}
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                placeholder="Enter new password"
                className="w-full pl-3.5 pr-10 py-2.5 rounded-xl border border-[#EAE7F0] bg-[#F7F6FA] text-xs text-[#24212D] outline-none focus:bg-white focus:border-[#7655C9]"
              />
              <button
                type="button"
                onClick={() => setShowPassword((prev) => !prev)}
                aria-label={showPassword ? 'Hide password' : 'Show password'}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-[#777386] hover:text-[#24212D] cursor-pointer"
              >
                {showPassword ? <EyeOff size={15} /> : <Eye size={15} />}
              </button>
            </div>
          </div>

          <div>
            <label className="block text-xs font-bold text-[#24212D] mb-1">
              Confirm New Password
            </label>
            <input
              type={showPassword ? 'text' : 'password'}
              required
              minLength={8}
              value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)}
              placeholder="Re-enter new password"
              className="w-full px-3.5 py-2.5 rounded-xl border border-[#EAE7F0] bg-[#F7F6FA] text-xs text-[#24212D] outline-none focus:bg-white focus:border-[#7655C9]"
            />
          </div>

          <button
            type="submit"
            disabled={loading || Boolean(successMsg)}
            className="w-full py-2.5 rounded-xl bg-[#7655C9] hover:bg-[#6344B5] text-white font-bold text-xs transition-colors cursor-pointer disabled:opacity-60"
          >
            {loading ? 'Updating Password...' : 'Verify Code & Reset Password'}
          </button>
        </form>

        <div className="pt-2 border-t border-[#EAE7F0] flex items-center justify-between text-xs">
          <Link
            href="/login"
            className="text-[#7655C9] font-bold hover:underline inline-flex items-center gap-1.5"
          >
            <ArrowLeft size={14} />
            <span>Back to Sign In</span>
          </Link>
          <Link
            href="/forgot-password"
            className="text-[#777386] hover:text-[#24212D] font-medium"
          >
            Change email
          </Link>
        </div>
      </div>
    </div>
  );
}

export default function ResetPasswordPage() {
  return (
    <Suspense fallback={<div className="min-h-screen bg-[#F7F6FA]" />}>
      <ResetPasswordForm />
    </Suspense>
  );
}
