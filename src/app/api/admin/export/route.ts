import { NextResponse } from 'next/server';
import { can, currentUser } from '@/lib/auth';
import { allMessages } from '@/lib/repo/messages';
import { exportContent } from '@/lib/repo/tools';

const csvCell = (v: unknown) => {
  let s = String(v ?? '');
  if (/^[=+\-@\t\r]/.test(s)) s = `'${s}`; // spreadsheet formula injection
  return `"${s.replace(/"/g, '""')}"`;
};

export async function GET(req: Request) {
  const user = await currentUser();
  const kind = new URL(req.url).searchParams.get('kind');
  const stamp = new Date().toISOString().slice(0, 10);
  if (kind === 'messages') {
    if (!user || !can(user, 'messages')) return NextResponse.json({ error: 'forbidden' }, { status: 403 });
    const rows = allMessages();
    const head = ['id', 'created_at', 'status', 'starred', 'locale', 'name', 'email', 'subject', 'body'];
    const csv = '\uFEFF' + [head.join(','), ...rows.map((r) => head.map((h) => csvCell((r as unknown as Record<string, unknown>)[h])).join(','))].join('\r\n');
    return new NextResponse(csv, {
      headers: { 'Content-Type': 'text/csv; charset=utf-8', 'Content-Disposition': `attachment; filename="messages-${stamp}.csv"` },
    });
  }
  if (!user || !can(user, 'tools')) return NextResponse.json({ error: 'forbidden' }, { status: 403 });
  return new NextResponse(JSON.stringify(exportContent(), null, 2), {
    headers: { 'Content-Type': 'application/json; charset=utf-8', 'Content-Disposition': `attachment; filename="content-${stamp}.json"` },
  });
}
