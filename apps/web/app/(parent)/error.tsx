'use client';

import { PortalErrorFallback } from '@/components/shared/PortalErrorFallback';

export default function ParentErrorBoundary({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return <PortalErrorFallback error={error} reset={reset} portalLabel="Parent Portal" homeHref="/parent/dashboard" />;
}
