import { db } from '@/db';

export const dynamic = 'force-dynamic';

export function GET() {
  try {
    const n = (k: string) => (db().prepare(`SELECT COUNT(*) n FROM ${k}`).get() as { n: number }).n;
    return Response.json({ status: 'ok', uptime: Math.round(process.uptime()), posts: n('posts'), projects: n('projects'), media: n('media') });
  } catch {
    return Response.json({ status: 'error' }, { status: 500 });
  }
}
