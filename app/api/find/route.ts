import { NextRequest, NextResponse } from 'next/server';
import dns from 'dns/promises';

const GATEWAY_URL = 'https://ai-gateway.vercel.sh/v1/chat/completions';
const MODEL = 'openai/gpt-4o-mini';

export async function POST(req: NextRequest) {
  const { query } = await req.json();
  if (!query || !query.trim()) {
    return NextResponse.json({ error: 'Empty query' }, { status: 400 });
  }

  const apiKey = process.env.AI_GATEWAY_API_KEY;
  if (!apiKey) {
    return NextResponse.json({ error: 'Missing AI_GATEWAY_API_KEY' }, { status: 500 });
  }

  const aiRes = await fetch(GATEWAY_URL, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${apiKey}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      model: MODEL,
      stream: false,
      messages: [
        {
          role: 'system',
          content:
            'You generate likely public contact emails for a domain or company. Return ONLY a JSON array of email strings, e.g. ["info@domain.com","contact@domain.com","sales@domain.com"]. No explanation.',
        },
        { role: 'user', content: query },
      ],
    }),
  });

  if (!aiRes.ok) {
    return NextResponse.json(
      { error: 'AI Gateway request failed', detail: await aiRes.text() },
      { status: 502 }
    );
  }

  const aiData = await aiRes.json();
  const text: string = aiData.choices?.[0]?.message?.content ?? '[]';

  let candidates: string[] = [];
  try {
    const match = text.match(/\[[\s\S]*\]/);
    candidates = match ? JSON.parse(match[0]) : [];
  } catch {
    candidates = [];
  }

  const verified = await Promise.all(
    candidates.map(async (email: string) => {
      const clean = email.trim().toLowerCase();
      const domain = clean.split('@')[1];
      if (!domain) return { email: clean, status: 'Invalid', reason: 'Bad format' };
      try {
        const mx = await dns.resolveMx(domain);
        return mx && mx.length > 0
          ? { email: clean, status: 'Valid', reason: `MX: ${mx[0].exchange}` }
          : { email: clean, status: 'Invalid', reason: 'No MX' };
      } catch {
        return { email: clean, status: 'Invalid', reason: 'Domain unreachable' };
      }
    })
  );

  return NextResponse.json({ results: verified });
}
