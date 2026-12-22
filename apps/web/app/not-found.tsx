import Link from 'next/link';

export default function NotFoundPage() {
  return (
    <div className="min-h-screen flex items-center justify-center bg-[#F7F6FA] p-6">
      <div className="max-w-md w-full bg-white border border-[#EAE7F0] rounded-2xl p-8 text-center shadow-sm space-y-4">
        <p className="text-xs font-bold uppercase tracking-widest text-[#7655C9]">404</p>
        <h1 className="text-xl font-extrabold text-[#24212D]">Page Not Found</h1>
        <p className="text-xs text-[#777386]">
          The requested portal page could not be found or may have moved.
        </p>
        <Link
          href="/"
          className="inline-flex items-center justify-center px-5 py-2.5 rounded-xl text-xs font-bold text-white bg-[#7655C9] hover:opacity-95 transition"
        >
          Return Home
        </Link>
      </div>
    </div>
  );
}
