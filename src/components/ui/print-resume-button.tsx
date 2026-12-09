'use client';

import { Printer } from 'lucide-react';

import { Button } from '@/components/ui/button';

/**
 * The site prints as a clean résumé (see the print stylesheet), so "download
 * résumé" opens the browser's own Save as PDF — no static file to keep in sync.
 */
export function PrintResumeButton({ label }: { readonly label: string }) {
  return (
    <Button variant="glass" size="lg" onClick={() => window.print()}>
      <Printer aria-hidden className="h-4 w-4" strokeWidth={1.75} />
      {label}
    </Button>
  );
}
