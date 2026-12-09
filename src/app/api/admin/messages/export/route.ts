import { NextResponse } from 'next/server';

import { audit } from '@/lib/server/audit';
import { requireCapability } from '@/lib/server/auth';
import { readMessages } from '@/lib/server/store';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

function csvCell(value: string): string {
  const safe = /^[\s]*[=+\-@]/.test(value) ? `'${value}` : value;
  return `"${safe.replace(/"/g, '""')}"`;
}

export async function GET() {
  const user = await requireCapability('messages:read');
  if (!user) return NextResponse.json({ error: 'Forbidden' }, { status: 403 });

  const messages = await readMessages();
  const rows = [
    ['Name', 'Email', 'Subject', 'Message', 'Status', 'Received at', 'Locale'],
    ...messages.map((message) => [
      message.name,
      message.email,
      message.subject,
      message.message,
      message.status,
      message.createdAt,
      message.locale,
    ]),
  ];
  const csv = `\uFEFF${rows.map((row) => row.map(csvCell).join(',')).join('\r\n')}\r\n`;

  await audit('messages.exported', user.email, String(messages.length));

  return new NextResponse(csv, {
    headers: {
      'Content-Type': 'text/csv; charset=utf-8',
      'Content-Disposition': `attachment; filename="portfolio-messages-${new Date().toISOString().slice(0, 10)}.csv"`,
      'Cache-Control': 'private, no-store',
    },
  });
}
