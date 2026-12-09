'use client';

import { useEffect, useRef } from 'react';

/**
 * Dynamic reflection.
 *
 * iOS glass lights up where the light is. One pointer listener for the whole
 * document writes the pointer's position into the glass pane under it, and the
 * material paints a soft specular highlight there (see `--spot-*` in the
 * `.glass` rule). One write per animation frame, never on touch input, never
 * under prefers-reduced-motion, and no second compositing layer.
 */
export function GlassLight() {
  const active = useRef<HTMLElement | null>(null);

  useEffect(() => {
    const finePointer = window.matchMedia('(hover: hover) and (pointer: fine)');
    const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');

    if (!finePointer.matches || reducedMotion.matches) return;

    let frame = 0;
    let lastEvent: PointerEvent | null = null;

    const paint = () => {
      frame = 0;
      const event = lastEvent;
      if (!event) return;

      const pane = (event.target as Element | null)?.closest?.('.glass') as HTMLElement | null;

      if (active.current && active.current !== pane) {
        active.current.style.setProperty('--spot-o', '0');
      }

      if (!pane) {
        active.current = null;
        return;
      }

      const rect = pane.getBoundingClientRect();
      pane.style.setProperty('--spot-x', `${Math.round(event.clientX - rect.left)}px`);
      pane.style.setProperty('--spot-y', `${Math.round(event.clientY - rect.top)}px`);
      pane.style.setProperty('--spot-o', '1');
      active.current = pane;
    };

    const onPointerMove = (event: PointerEvent) => {
      lastEvent = event;
      if (frame) return;
      frame = window.requestAnimationFrame(paint);
    };

    const release = () => {
      active.current?.style.setProperty('--spot-o', '0');
      active.current = null;
    };

    document.addEventListener('pointermove', onPointerMove, { passive: true });
    document.addEventListener('pointerdown', onPointerMove, { passive: true });
    document.addEventListener('mouseleave', release);
    window.addEventListener('blur', release);

    return () => {
      document.removeEventListener('pointermove', onPointerMove);
      document.removeEventListener('pointerdown', onPointerMove);
      document.removeEventListener('mouseleave', release);
      window.removeEventListener('blur', release);
      if (frame) window.cancelAnimationFrame(frame);
      release();
    };
  }, []);

  return null;
}
