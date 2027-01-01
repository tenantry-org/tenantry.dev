'use client';

import { useEffect } from 'react';
import { track } from '@vercel/analytics';
import { signedUp } from '@/lib/signed-up';

/**
 * Counts a completed sign-up: an address confirmed, or a first sign-in with GitHub. The auth callback marks the first
 * page the new account opens, whichever it is, so this is on every page. It takes the mark off the address, so that a
 * reload or a bookmark counts nothing more.
 */
export function SignUpCount() {
  useEffect(() => {
    // Once the page's other effects have run: Next.js's router follows replaceState only from then on.
    const timer = setTimeout(() => {
      const found = signedUp(window.location.href);
      if (!found) return;
      window.history.replaceState(null, '', found.page);
      // The queue <Analytics /> starts too, if it has not yet: track drops an event that has nowhere to wait.
      window.va ??= (...params) => void (window.vaq ??= []).push(params);
      track('Signed up', found.event);
    });
    return () => clearTimeout(timer);
  }, []);

  return null;
}
