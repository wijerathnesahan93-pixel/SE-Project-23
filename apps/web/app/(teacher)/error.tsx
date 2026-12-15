'use client';

import { PortalErrorFallback } from '@/components/shared/PortalErrorFallback';

export default function TeacherErrorBoundary({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return <PortalErrorFallback error={error} reset={reset} portalLabel="Teacher Portal" homeHref="/teacher" />;
}
