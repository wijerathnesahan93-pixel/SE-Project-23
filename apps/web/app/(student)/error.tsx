'use client';

import { PortalErrorFallback } from '@/components/shared/PortalErrorFallback';

export default function StudentErrorBoundary({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return <PortalErrorFallback error={error} reset={reset} portalLabel="Student Portal" homeHref="/student/home" />;
}
