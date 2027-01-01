'use client';

import { useEffect } from 'react';

const DEFAULT_WARNING_MESSAGE =
  'You have unsaved changes. Are you sure you want to leave this page and discard them?';

/**
 * Protects authoring and settings pages against accidental loss of unsaved edits
 * via browser refresh/tab close (`beforeunload`) and in-app link navigation clicks.
 */
export function useUnsavedChangesGuard(
  isDirty: boolean,
  options?: { message?: string; interceptLinks?: boolean }
): void {
  const message = options?.message || DEFAULT_WARNING_MESSAGE;
  const interceptLinks = options?.interceptLinks ?? true;

  useEffect(() => {
    if (!isDirty) return;

    const handleBeforeUnload = (event: BeforeUnloadEvent) => {
      event.preventDefault();
      event.returnValue = message;
      return message;
    };

    const handleDocumentClick = (event: MouseEvent) => {
      if (!interceptLinks || event.defaultPrevented) return;
      if (event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) {
        return;
      }

      const target = event.target as HTMLElement | null;
      const anchor = target?.closest('a[href]') as HTMLAnchorElement | null;
      if (!anchor) return;

      const href = anchor.getAttribute('href');
      if (!href || href.startsWith('#') || anchor.target === '_blank' || anchor.hasAttribute('download')) {
        return;
      }

      const currentUrl = new URL(window.location.href);
      const nextUrl = new URL(href, window.location.href);
      if (nextUrl.pathname === currentUrl.pathname && nextUrl.search === currentUrl.search) {
        return;
      }

      const confirmed = window.confirm(message);
      if (!confirmed) {
        event.preventDefault();
        event.stopPropagation();
      }
    };

    window.addEventListener('beforeunload', handleBeforeUnload);
    if (interceptLinks) {
      document.addEventListener('click', handleDocumentClick, true);
    }

    return () => {
      window.removeEventListener('beforeunload', handleBeforeUnload);
      if (interceptLinks) {
        document.removeEventListener('click', handleDocumentClick, true);
      }
    };
  }, [isDirty, message, interceptLinks]);
}
