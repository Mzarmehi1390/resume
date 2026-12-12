'use client';
import { useMemo, useState } from 'react';

/** Filters server-rendered project cards by category without a round trip. */
export function ProjectFilter({ categories, allLabel, children }: { categories: string[]; allLabel: string; children: React.ReactNode }) {
  const [active, setActive] = useState<string | null>(null);
  const css = useMemo(
    () => (active ? `[data-project-cat]:not([data-project-cat="${CSS.escape(active)}"]){display:none}` : ''),
    [active],
  );
  return (
    <>
      <div className="mb-12 flex flex-wrap justify-center gap-3" role="toolbar">
        <button type="button" className="neu-btn neu-btn-sm" aria-pressed={!active} onClick={() => setActive(null)}>
          {allLabel}
        </button>
        {categories.map((c) => (
          <button key={c} type="button" className="neu-btn neu-btn-sm" aria-pressed={active === c} onClick={() => setActive(c)}>
            {c}
          </button>
        ))}
      </div>
      {css && <style>{css}</style>}
      {children}
    </>
  );
}
