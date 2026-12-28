import type { NextRequest } from 'next/server';
import { fail, ok, requireStaff } from '@/lib/materials/server';
import { checkClasses, checkExam, SECTIONS, type Published } from '@/lib/timetable/published';
import { readPublished, writePublished } from '@/lib/timetable/server';

export const dynamic = 'force-dynamic';

// GET returns what is published. POST changes it. Staff only.
// Body of POST: { action: 'mode' | 'exam' | 'removeExam' | 'classes' | 'removeClasses', ... }

export async function GET(req: NextRequest) {
  const gate = await requireStaff(req);
  if (!gate.ok) return gate.response;
  try {
    return ok({ published: await readPublished(gate.admin) });
  } catch {
    return fail(500, 'Could not load the timetable from Supabase. Please try again.');
  }
}

export async function POST(req: NextRequest) {
  const gate = await requireStaff(req);
  if (!gate.ok) return gate.response;

  let body: { action?: string; mode?: string; exam?: unknown; id?: string; section?: string; table?: unknown };
  try {
    body = await req.json();
  } catch {
    return fail(400, 'Invalid request.');
  }

  let current: Published;
  try {
    current = await readPublished(gate.admin);
  } catch {
    return fail(500, 'Could not load the timetable from Supabase, so nothing was changed.');
  }
  const next: Published = { ...current, exams: [...current.exams], classes: { ...current.classes } };
  const section = SECTIONS.find((s) => s === body.section);

  if (body.action === 'mode' && (body.mode === 'auto' || body.mode === 'class' || body.mode === 'exam')) {
    next.mode = body.mode;
  } else if (body.action === 'exam') {
    const r = checkExam(body.exam);
    if (!r.ok) return fail(400, r.error);
    next.exams = [...next.exams.filter((e) => e.id !== r.exam.id), r.exam];
    if (next.exams.length > 20) return fail(400, 'Please remove an old exam first.');
  } else if (body.action === 'removeExam') {
    next.exams = next.exams.filter((e) => e.id !== body.id);
  } else if (body.action === 'classes' && section) {
    const r = checkClasses(body.table);
    if (!r.ok) return fail(400, r.error);
    next.classes[section] = r.table;
  } else if (body.action === 'removeClasses' && section) {
    delete next.classes[section];
  } else {
    return fail(400, 'Invalid request.');
  }

  const error = await writePublished(gate.admin, next);
  if (error) {
    console.error(`[timetable] save failed: ${error}`);
    return fail(500, 'Could not save to Supabase. Please try again.');
  }
  return ok({ published: next });
}
