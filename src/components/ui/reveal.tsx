'use client';
import { usePathname } from 'next/navigation';
import { useEffect } from 'react';

/**
 * One observer for the whole page: adds .is-visible to every .reveal element,
 * including content that arrives later through client-side navigation.
 */
export function RevealObserver() {
  const pathname = usePathname();
  useEffect(() => {
    let io: IntersectionObserver | null = null;
    const supported = 'IntersectionObserver' in window;
    const show = (els: Iterable<HTMLElement>) => {
      for (const e of els) e.classList.add('is-visible');
    };
    if (supported) {
      io = new IntersectionObserver(
        (entries) =>
          entries.forEach((e) => {
            if (e.isIntersecting) {
              e.target.classList.add('is-visible');
              io?.unobserve(e.target);
            }
          }),
        { rootMargin: '0px 0px -8% 0px', threshold: 0.08 },
      );
    }
    const reveal = (root: ParentNode) => {
      const els = root.querySelectorAll<HTMLElement>('.reveal:not(.is-visible)');
      if (!els.length) return;
      if (io) els.forEach((e) => io!.observe(e));
      else show(els);
    };
    reveal(document);
    // New content rendered after this effect ran (navigation, filters) must be observed too.
    const mo = new MutationObserver((mutations) => {
      for (const m of mutations) {
        m.addedNodes.forEach((n) => {
          if (!(n instanceof HTMLElement)) return;
          if (n.classList.contains('reveal') && !n.classList.contains('is-visible')) {
            if (io) io.observe(n);
            else n.classList.add('is-visible');
          }
          reveal(n);
        });
      }
    });
    mo.observe(document.body, { childList: true, subtree: true });
    return () => {
      mo.disconnect();
      io?.disconnect();
    };
  }, [pathname]);
  return null;
}
