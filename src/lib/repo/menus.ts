import 'server-only';
import { db } from '@/db';
import type { Locale, MenuItem } from '../types';

export const listMenu = (locale: Locale, location: MenuItem['location']) =>
  db().prepare('SELECT * FROM menu_items WHERE locale = ? AND location = ? ORDER BY sort, id').all(locale, location) as MenuItem[];

/** Replace a whole menu in one transaction — the editor always submits the full list. */
export function replaceMenu(locale: Locale, location: MenuItem['location'], items: { label: string; href: string; new_tab: boolean }[]) {
  const d = db();
  d.transaction(() => {
    d.prepare('DELETE FROM menu_items WHERE locale = ? AND location = ?').run(locale, location);
    const ins = d.prepare('INSERT INTO menu_items (locale, location, label, href, new_tab, sort) VALUES (?,?,?,?,?,?)');
    items.forEach((it, i) => ins.run(locale, location, it.label, it.href, it.new_tab ? 1 : 0, i));
  })();
}
