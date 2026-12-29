import type { NextRequest } from 'next/server';
import { fail, ok, requireStaff } from '@/lib/materials/server';
import { voiceToText } from '@/lib/timetable/read';

export const dynamic = 'force-dynamic';
export const maxDuration = 60;

const MAX_CHARS = 2_800_000; // base64 of a bit over 60 seconds of 16 kHz mono WAV

// POST { audio: base64 WAV }. Staff only. The recording is not kept.
export async function POST(req: NextRequest) {
  const gate = await requireStaff(req);
  if (!gate.ok) return gate.response;

  const body: { audio?: unknown } = await req.json().catch(() => ({}));
  if (typeof body.audio !== 'string' || !body.audio) return fail(400, 'No recording received.');
  if (body.audio.length > MAX_CHARS) return fail(413, 'Keep the recording under one minute.');

  const result = await voiceToText(body.audio, req.signal);
  return result.ok ? ok({ text: result.text }) : fail(502, result.error);
}
