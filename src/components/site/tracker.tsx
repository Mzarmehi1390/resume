'use client';
import { usePathname } from 'next/navigation';
import { useEffect } from 'react';

/** Privacy-friendly page-view counter: path only, no cookies, no identifiers. */
export function Tracker() {
  const path = usePathname();
  useEffect(() => {
    const body = JSON.stringify({ path });
    if (navigator.sendBeacon) navigator.sendBeacon('/api/track', new Blob([body], { type: 'application/json' }));
    else fetch('/api/track', { method: 'POST', body, keepalive: true, headers: { 'content-type': 'application/json' } });
  }, [path]);
  return null;
}
