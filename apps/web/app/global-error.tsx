'use client';

import React, { useEffect } from 'react';

export default function GlobalError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    console.error('[GlobalError] Unhandled root application error:', error);
  }, [error]);

  return (
    <html lang="en">
      <body className="min-h-screen flex items-center justify-center bg-[#F7F6FA] p-6 text-[#24212D] font-sans">
        <div className="max-w-md w-full bg-white border border-[#EAE7F0] rounded-2xl p-8 text-center shadow-sm space-y-4">
          <p className="text-xs font-bold uppercase tracking-wider text-[#7655C9]">
            LPF IntelliLearn
          </p>
          <h1 className="text-lg font-extrabold">Unexpected Application Error</h1>
          <p className="text-xs text-[#777386]">
            A critical rendering error occurred. Please try reloading this view.
          </p>
          <button
            type="button"
            onClick={reset}
            className="inline-flex items-center justify-center px-5 py-2.5 rounded-xl text-xs font-bold text-white bg-[#7655C9] cursor-pointer"
          >
            Reload View
          </button>
        </div>
      </body>
    </html>
  );
}
