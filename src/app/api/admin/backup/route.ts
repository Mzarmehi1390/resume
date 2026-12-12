import fs from 'node:fs';
import { NextResponse } from 'next/server';
import { can, currentUser } from '@/lib/auth';
import { backupPath } from '@/lib/repo/tools';

export async function GET(req: Request) {
  const user = await currentUser();
  if (!user || !can(user, 'tools')) return NextResponse.json({ error: 'forbidden' }, { status: 403 });
  const name = new URL(req.url).searchParams.get('name') ?? '';
  const p = backupPath(name);
  if (!p) return NextResponse.json({ error: 'notfound' }, { status: 404 });
  return new NextResponse(fs.readFileSync(p), {
    headers: { 'Content-Type': 'application/vnd.sqlite3', 'Content-Disposition': `attachment; filename="${name}"` },
  });
}
