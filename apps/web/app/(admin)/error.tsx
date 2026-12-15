'use client';

import { PortalErrorFallback } from '@/components/shared/PortalErrorFallback';

export default function AdminErrorBoundary({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return <PortalErrorFallback error={error} reset={reset} portalLabel="Administrator Portal" homeHref="/admin" />;
}
