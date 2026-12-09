/**
 * Ambient liquid-glass atmosphere: three slow gradient masses, a masked grid and
 * a fine grain layer. Pure CSS transforms on the compositor — no canvas, no
 * requestAnimationFrame loop, no images beyond an inline SVG noise filter.
 */
export function LiquidBackground() {
  return (
    <div
      aria-hidden
      data-ambient
      className="pointer-events-none fixed inset-0 -z-10 overflow-hidden"
    >
      <div className="absolute inset-0 bg-canvas" />

      <div
        className="absolute -left-[18%] -top-[28%] h-[62vmax] w-[62vmax] rounded-full opacity-70 blur-[90px] animate-drift-a"
        style={{
          background: 'radial-gradient(circle at 50% 50%, var(--blob-a), transparent 68%)',
        }}
      />
      <div
        className="absolute -right-[14%] top-[6%] h-[54vmax] w-[54vmax] rounded-full opacity-60 blur-[100px] animate-drift-b"
        style={{
          background: 'radial-gradient(circle at 50% 50%, var(--blob-b), transparent 70%)',
        }}
      />
      <div
        className="absolute bottom-[-24%] left-[22%] h-[46vmax] w-[46vmax] rounded-full opacity-50 blur-[110px] animate-drift-c"
        style={{
          background: 'radial-gradient(circle at 50% 50%, var(--blob-c), transparent 72%)',
        }}
      />

      <div className="mesh-grid absolute inset-0" />
      <div className="grain absolute inset-0" />

      {/* Vignette: keeps the edges of the glass deep and the centre readable */}
      <div className="absolute inset-0 bg-[radial-gradient(ellipse_120%_80%_at_50%_-10%,transparent_35%,rgba(0,0,0,0.55)_100%)] opacity-70" />
    </div>
  );
}
