import { applyPublishedClasses } from '@/lib/classSchedule';
import { publishedText } from '@/lib/timetable/published';
import { publishedOrDefault } from '@/lib/timetable/server';
import { toIst } from '@/lib/timetableLogic';
import { buildDynamicSystem, buildStableSystem } from '@/lib/ipsi/prompt';
import type { IpsiErrorCode } from '@/lib/ipsi/anthropic';
import { startIpsiStream } from '@/lib/ipsi/provider';
import { checkRateLimit, clientKey } from '@/lib/ipsi/rateLimit';
import { IPSI_LIMITS, sanitizeClientData, sanitizeMessages } from '@/lib/ipsi/types';

export const dynamic = 'force-dynamic';
export const maxDuration = 60;

// POST /api/ipsi
// Body: { messages: [{role, content}], data: { section, notices, assignments, ... } }
// Reply: the answer as plain text, streamed while IPSI is "typing".
// On a problem: JSON { error: <code> } with a matching status, so the chat can show a friendly message.

const MESSAGES: Record<IpsiErrorCode | 'too_large' | 'forbidden', string> = {
  not_configured: 'IPSI’s AI brain is not switched on yet.',
  rate_limited: 'IPSI is getting a lot of questions right now. Please try again in a moment.',
  busy: 'IPSI is a little busy right now. Please try again in a moment.',
  bad_request: 'IPSI could not understand that request.',
  failed: 'IPSI could not reach her brain just now.',
  too_large: 'That message or photo is too large.',
  forbidden: 'Request blocked.',
};

function fail(status: number, code: keyof typeof MESSAGES, extra?: HeadersInit) {
  return Response.json({ error: code, message: MESSAGES[code] }, { status, headers: extra });
}

// The chat only ever calls this from the same site. Refuse requests that come from somewhere else.
function sameOrigin(req: Request): boolean {
  const origin = req.headers.get('origin');
  if (!origin) return true;
  const host = req.headers.get('x-forwarded-host') || req.headers.get('host');
  try {
    return new URL(origin).host === host;
  } catch {
    return false;
  }
}

export async function POST(req: Request) {
  if (!sameOrigin(req)) return fail(403, 'forbidden');

  const key = clientKey(req);
  const burst = checkRateLimit(`m:${key}`, 12, 60_000);
  const hourly = burst.ok ? checkRateLimit(`h:${key}`, 150, 60 * 60_000) : burst;
  if (!hourly.ok) return fail(429, 'rate_limited', { 'Retry-After': String(hourly.retryAfterSec) });

  let raw: string;
  try {
    raw = await req.text();
  } catch {
    return fail(400, 'bad_request');
  }
  if (raw.length > IPSI_LIMITS.maxBodyBytes) return fail(413, 'too_large');

  let body: { messages?: unknown; data?: unknown };
  try {
    body = JSON.parse(raw);
  } catch {
    return raw.length > IPSI_LIMITS.maxTextBytes ? fail(413, 'too_large') : fail(400, 'bad_request');
  }

  const messages = sanitizeMessages(body.messages);
  // Only the photo may use the larger body allowance.
  const imageChars = messages?.reduce((n, m) => n + (m.image?.data.length ?? 0), 0) ?? 0;
  if (raw.length - imageChars > IPSI_LIMITS.maxTextBytes) return fail(413, 'too_large');
  if (!messages) return fail(400, 'bad_request');
  const data = sanitizeClientData(body.data);
  const lastUser = messages[messages.length - 1].content;

  const published = await publishedOrDefault();
  applyPublishedClasses(published.classes, toIst(Date.now()).dateKey);

  const result = await startIpsiStream({
    stable: buildStableSystem(),
    dynamic: `${buildDynamicSystem(data, lastUser, Date.now())}\n\n${publishedText(published)}`,
    messages,
    signal: req.signal,
  });

  if (!result.ok) return fail(result.status, result.code);

  return new Response(result.stream, {
    headers: {
      'Content-Type': 'text/plain; charset=utf-8',
      'Cache-Control': 'no-store, no-transform',
      'X-Accel-Buffering': 'no',
    },
  });
}
