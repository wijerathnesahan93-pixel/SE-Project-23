'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { ArrowLeft, KeyRound, Mail, CheckCircle2, AlertCircle } from 'lucide-react';
import { fetchAPI } from '@/lib/api';
import { useInstitute } from '@/context/InstituteContext';

export default function ForgotPasswordPage() {
  const { institute } = useInstitute();
  const [email, setEmail] = useState('');
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [devToken, setDevToken] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!email.trim()) return;
    setLoading(true);
    setError(null);
    setMessage(null);
    setDevToken(null);

    try {
      const res = await fetchAPI<{ message: string; devResetToken?: string }>(
        '/auth/forgot-password',
        {
          method: 'POST',
          body: JSON.stringify({ email: email.trim() }),
        }
      );
      if (res.success && res.data) {
        setMessage(res.data.message);
        if (res.data.devResetToken) {
          setDevToken(res.data.devResetToken);
        }
      } else {
        setError(res.error?.message || 'Unable to process recovery request.');
      }
    } catch {
      setError('Network error connecting to authentication service.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#F7F6FA] flex items-center justify-center p-4">
      <div className="w-full max-w-md bg-white rounded-2xl shadow-lg border border-[#EAE7F0] p-6 sm:p-8 space-y-5">
        <div className="flex items-center gap-3">
          <div className="w-11 h-11 rounded-xl bg-[#F0EBFA] text-[#7655C9] flex items-center justify-center shrink-0">
            <KeyRound size={22} />
          </div>
          <div>
            <h1 className="text-lg font-extrabold text-[#24212D]">Password Recovery</h1>
            <p className="text-xs text-[#777386]">{institute.name || 'LPF IntelliLearn'}</p>
          </div>
        </div>

        <p className="text-xs text-[#4D495A] leading-relaxed">
          Enter the email address registered with your Student, Teacher, Parent, or Administrator
          account to generate a secure 30-minute recovery token.
        </p>

        {error && (
          <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs font-semibold flex items-start gap-2">
            <AlertCircle size={15} className="shrink-0 mt-0.5" />
            <span>{error}</span>
          </div>
        )}

        {message && (
          <div className="p-3.5 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs space-y-2">
            <div className="flex items-start gap-2 font-semibold">
              <CheckCircle2 size={15} className="shrink-0 mt-0.5" />
              <span>{message}</span>
            </div>
            {devToken && (
              <div className="pt-2 border-t border-emerald-200 space-y-2">
                <span className="block text-[11px] text-emerald-900 font-bold">
                  Local Development Reset Link:
                </span>
                <Link
                  href={`/reset-password?token=${encodeURIComponent(devToken)}`}
                  className="inline-block w-full text-center py-2 px-3 rounded-lg bg-[#7655C9] text-white font-bold text-xs hover:bg-[#6344B5] transition-colors"
                >
                  Continue to Reset Password
                </Link>
              </div>
            )}
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="block text-xs font-bold text-[#24212D] mb-1.5">Email Address</label>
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
                placeholder="name@lpf.lk"
                className="w-full pl-10 pr-3.5 py-2.5 rounded-xl border border-[#EAE7F0] bg-[#F7F6FA] text-xs font-medium text-[#24212D] outline-none focus:bg-white focus:border-[#7655C9]"
              />
            </div>
          </div>

          <button
            type="submit"
            disabled={loading}
            className="w-full py-2.5 rounded-xl bg-[#7655C9] hover:bg-[#6344B5] text-white font-bold text-xs transition-colors cursor-pointer disabled:opacity-60"
          >
            {loading ? 'Requesting Recovery Link...' : 'Send Recovery Link'}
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
          <Link href="/reset-password" className="text-[#777386] hover:text-[#24212D] font-medium">
            Have a token?
          </Link>
        </div>
      </div>
    </div>
  );
}
