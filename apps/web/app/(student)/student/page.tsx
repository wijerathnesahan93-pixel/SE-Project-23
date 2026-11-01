'use client';

import { useEffect } from 'react';
import { useRouter } from 'next/navigation';

export default function StudentRootPage() {
  const router = useRouter();

  useEffect(() => {
    router.replace('/student/home');
  }, [router]);

  return (
    <div className="min-h-screen bg-[#F8F9FC] flex items-center justify-center">
      <div className="w-8 h-8 border-3 border-[#7655C9] border-t-transparent rounded-full animate-spin"></div>
    </div>
  );
}
