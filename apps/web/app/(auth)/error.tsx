'use client';

import { PortalErrorFallback } from '@/components/shared/PortalErrorFallback';

export default function AuthErrorBoundary({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return <PortalErrorFallback error={error} reset={reset} portalLabel="Authentication Portal" homeHref="/login" />;
}
