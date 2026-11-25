'use client';

import { useEffect } from 'react';

export const PAGE_HYDRATED_EVENT = 'bt:page-hydrated';

let hydrated = false;

export const isPageHydrated = () => hydrated;

/**
 * Signals that the page segment has hydrated. The route `loading.tsx` wraps the
 * page in a Suspense boundary that React hydrates after the layout shell, so
 * Reveal (mounted in the shell) waits for this before it touches page nodes —
 * mutating them earlier diverges from the server HTML and trips React's
 * hydration check.
 */
export default function PageHydrated() {
  useEffect(() => {
    hydrated = true;
    window.dispatchEvent(new Event(PAGE_HYDRATED_EVENT));
  }, []);

  return null;
}
