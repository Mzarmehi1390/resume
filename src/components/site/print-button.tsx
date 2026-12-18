import { Printer } from 'lucide-react';

/** Prints the page via the small handler for [data-print] in public/site.js. */
export function PrintButton({ label }: { label: string }) {
  return (
    <button type="button" data-print className="neu-btn-primary no-print">
      <Printer size={16} /> {label}
    </button>
  );
}
