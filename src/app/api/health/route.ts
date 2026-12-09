import { NextResponse } from 'next/server';

import { readMessages, readUsers } from '@/lib/server/store';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

/** Liveness, readiness and a small operational summary. */
export async function GET() {
  const [messages, users] = await Promise.all([readMessages(), readUsers()]);

  return NextResponse.json({
    ok: true,
    status: 'healthy',
    version: '2.0.0',
    startedAt: process.uptime(),
    storage: {
      messages: messages.length,
      users: users.length,
    },
    timestamp: new Date().toISOString(),
  });
}
