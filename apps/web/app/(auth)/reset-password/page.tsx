'use client';

import React, { Suspense, useState, useEffect } from 'react';
import Link from 'next/link';
import { useSearchParams, useRouter } from 'next/navigation';
import { ArrowLeft, Lock, CheckCircle2, AlertCircle } from 'lucide-react';
import { fetchAPI } from '@/lib/api';

function ResetPasswordForm() {
  const searchParams = useSearchParams();
  const router = useRouter();
  const [token, setToken] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const qToken = searchParams.get('token');
    if (qToken) setToken(qToken);
  }, [searchParams]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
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
        body: JSON.stringify({ token: token.trim(), newPassword }),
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
            <h1 className="text-lg font-extrabold text-[#24212D]">Set New Password</h1>
            <p className="text-xs text-[#777386]">Complete your account recovery</p>
          </div>
        </div>

        {error && (
          <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs font-semibold flex items-start gap-2">
            <AlertCircle size={15} className="shrink-0 mt-0.5" />
            <span>{error}</span>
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
            <label className="block text-xs font-bold text-[#24212D] mb-1">Recovery Token</label>
            <input
              type="text"
              required
              value={token}
              onChange={(e) => setToken(e.target.value)}
              placeholder="Paste recovery token..."
              className="w-full px-3.5 py-2.5 rounded-xl border border-[#EAE7F0] bg-[#F7F6FA] text-xs font-mono text-[#24212D] outline-none focus:bg-white focus:border-[#7655C9]"
            />
          </div>

          <div>
            <label className="block text-xs font-bold text-[#24212D] mb-1">
              New Password (min. 8 characters)
            </label>
            <input
              type="password"
              required
              minLength={8}
              value={newPassword}
              onChange={(e) => setNewPassword(e.target.value)}
              placeholder="Enter new password"
              className="w-full px-3.5 py-2.5 rounded-xl border border-[#EAE7F0] bg-[#F7F6FA] text-xs text-[#24212D] outline-none focus:bg-white focus:border-[#7655C9]"
            />
          </div>

          <div>
            <label className="block text-xs font-bold text-[#24212D] mb-1">
              Confirm New Password
            </label>
            <input
              type="password"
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
            {loading ? 'Updating Password...' : 'Reset Password'}
          </button>
        </form>

        <div className="pt-2 border-t border-[#EAE7F0]">
          <Link
            href="/login"
            className="text-xs text-[#7655C9] font-bold hover:underline inline-flex items-center gap-1.5"
          >
            <ArrowLeft size={14} />
            <span>Back to Sign In</span>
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
