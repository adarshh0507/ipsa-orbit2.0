import type { NextRequest } from 'next/server';
import { fail, ok, requireStaff } from '@/lib/materials/server';
import { publishedText } from '@/lib/timetable/published';
import { askAi, type AiTurn } from '@/lib/timetable/read';
import { publishedOrDefault } from '@/lib/timetable/server';
import { toIst } from '@/lib/timetableLogic';

export const dynamic = 'force-dynamic';
export const maxDuration = 60;

const TYPES = ['application/pdf', 'image/jpeg', 'image/png', 'image/webp'];
const MAX_CHARS = 4_200_000; // base64 of about 3 MB, under the host's request limit

// POST { turns: [{role, text}], file?: { mimeType, data } }. Staff only. Nothing is saved here.
export async function POST(req: NextRequest) {
  const gate = await requireStaff(req);
  if (!gate.ok) return gate.response;

  let body: { turns?: unknown; file?: { mimeType?: unknown; data?: unknown } };
  try {
    body = await req.json();
  } catch {
    return fail(400, 'Invalid request, or the file is too large.');
  }
  const turns: AiTurn[] = (Array.isArray(body.turns) ? body.turns : []).slice(-12).flatMap((t) => {
    const { role, text } = (t ?? {}) as { role?: unknown; text?: unknown };
    return typeof text === 'string' && text.trim()
      ? [{ role: role === 'assistant' ? ('assistant' as const) : ('user' as const), text: text.slice(0, 4000) }]
      : [];
  });
  if (!turns.length || turns[turns.length - 1].role !== 'user') return fail(400, 'Type a message first.');

  let file: { mimeType: string; data: string } | undefined;
  if (body.file) {
    const { mimeType, data } = body.file;
    if (typeof mimeType !== 'string' || !TYPES.includes(mimeType)) return fail(400, 'Upload a PDF or a photo.');
    if (typeof data !== 'string' || !data || data.length > MAX_CHARS) return fail(413, 'The file must be under 3 MB.');
    file = { mimeType, data };
  }

  const published = await publishedOrDefault();
  const result = await askAi({
    turns,
    file,
    today: toIst(Date.now()).dateKey,
    live: `Mode: ${published.mode}\n${publishedText(published)}`,
    signal: req.signal,
  });
  return result.ok ? ok({ ...result.answer }) : fail(502, result.error);
}
