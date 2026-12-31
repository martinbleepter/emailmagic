import { NextRequest, NextResponse } from 'next/server';
import dns from 'dns/promises';

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

async function verifyOne(raw: string) {
  const email = raw.trim().toLowerCase();
  if (!EMAIL_RE.test(email)) {
    return { email, status: 'Invalid', reason: 'Syntax error' };
  }
  const domain = email.split('@')[1];
  try {
    const mx = await dns.resolveMx(domain);
    if (mx && mx.length > 0) {
      return { email, status: 'Valid', reason: `MX: ${mx[0].exchange}` };
    }
    return { email, status: 'Invalid', reason: 'No MX records' };
  } catch {
    return { email, status: 'Invalid', reason: 'Domain unreachable' };
  }
}

export async function POST(req: NextRequest) {
  const { emails } = await req.json();
  if (!Array.isArray(emails) || emails.length === 0) {
    return NextResponse.json({ error: 'No emails provided' }, { status: 400 });
  }

  const results = [];
  const CONCURRENCY = 5;
  for (let i = 0; i < emails.length; i += CONCURRENCY) {
    const batch = emails.slice(i, i + CONCURRENCY);
    results.push(...(await Promise.all(batch.map(verifyOne))));
  }

  return NextResponse.json({ results });
}
