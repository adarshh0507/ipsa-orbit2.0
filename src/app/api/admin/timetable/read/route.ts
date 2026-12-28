import type { NextRequest } from 'next/server';
import { fail, ok, requireStaff } from '@/lib/materials/server';
import { readTimetable } from '@/lib/timetable/read';
import { toIst } from '@/lib/timetableLogic';

export const dynamic = 'force-dynamic';
export const maxDuration = 60;

const TYPES = ['application/pdf', 'image/jpeg', 'image/png', 'image/webp'];
const MAX_CHARS = 4_200_000; // base64 of about 3 MB, under the host's request limit

// POST { note: string, file?: { mimeType, data } }  ->  a draft. Nothing is saved here.
export async function POST(req: NextRequest) {
  const gate = await requireStaff(req);
  if (!gate.ok) return gate.response;

  let body: { note?: unknown; file?: { mimeType?: unknown; data?: unknown } };
  try {
    body = await req.json();
  } catch {
    return fail(400, 'Invalid request, or the file is too large.');
  }
  const note = typeof body.note === 'string' ? body.note.trim().slice(0, 4000) : '';
  let file: { mimeType: string; data: string } | undefined;
  if (body.file) {
    const { mimeType, data } = body.file;
    if (typeof mimeType !== 'string' || !TYPES.includes(mimeType)) return fail(400, 'Upload a PDF or a photo.');
    if (typeof data !== 'string' || !data || data.length > MAX_CHARS) return fail(413, 'The file must be under 3 MB.');
    file = { mimeType, data };
  }
  if (!note && !file) return fail(400, 'Upload a file or type the timetable.');

  const result = await readTimetable({ note, file, today: toIst(Date.now()).dateKey, signal: req.signal });
  return result.ok ? ok({ draft: result.draft }) : fail(502, result.error);
}
