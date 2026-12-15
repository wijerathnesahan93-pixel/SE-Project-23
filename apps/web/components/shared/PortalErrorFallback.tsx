'use client';

import React, { useEffect } from 'react';
import Link from 'next/link';
import { AlertTriangle, RefreshCw, Home } from 'lucide-react';

interface PortalErrorFallbackProps {
  error: Error & { digest?: string };
  reset: () => void;
  portalLabel?: string;
  homeHref?: string;
}

export const PortalErrorFallback: React.FC<PortalErrorFallbackProps> = ({
  error,
  reset,
  portalLabel = 'LPF IntelliLearn',
  homeHref = '/',
}) => {
  useEffect(() => {
    console.error(`[${portalLabel}] Unhandled UI boundary error:`, error);
  }, [error, portalLabel]);

  return (
    <div className="min-h-[60vh] flex items-center justify-center p-6 bg-[#F7F6FA]">
      <div className="max-w-md w-full bg-white border border-[#EAE7F0] rounded-2xl p-7 shadow-sm text-center space-y-5">
        <div className="w-12 h-12 mx-auto rounded-2xl bg-rose-50 text-rose-600 flex items-center justify-center">
          <AlertTriangle size={24} />
        </div>

        <div className="space-y-1.5">
          <p className="text-xs font-semibold uppercase tracking-wider text-[#7655C9]">
            {portalLabel}
          </p>
          <h2 className="text-lg font-bold text-[#24212D]">
            Something went wrong while rendering this page
          </h2>
          <p className="text-xs text-[#777386] leading-relaxed">
            An unexpected view error occurred. Your session and data remain safe. Please retry or return to the portal home.
          </p>
        </div>

        {error?.digest && (
          <p className="text-[11px] font-mono text-[#777386] bg-[#F7F6FA] px-3 py-1.5 rounded-lg inline-block">
            Ref: {error.digest}
          </p>
        )}

        <div className="flex flex-col sm:flex-row items-center justify-center gap-2.5 pt-1">
          <button
            type="button"
            onClick={reset}
            className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl text-xs font-bold text-white bg-[#7655C9] hover:opacity-95 transition cursor-pointer"
          >
            <RefreshCw size={14} />
            <span>Try Again</span>
          </button>
          <Link
            href={homeHref}
            className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl text-xs font-semibold text-[#24212D] border border-[#EAE7F0] hover:bg-[#F7F6FA] transition"
          >
            <Home size={14} />
            <span>Portal Home</span>
          </Link>
        </div>
      </div>
    </div>
  );
};

export default PortalErrorFallback;
