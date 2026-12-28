import type { NextRequest } from 'next/server';
import { fail, ok, requireStaff } from '@/lib/materials/server';
import { checkClasses, checkExam, checkHoliday, checkNotice, SECTIONS, type Published } from '@/lib/timetable/published';
import { toIst } from '@/lib/timetableLogic';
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

  let body: { action?: string; mode?: string; exam?: unknown; id?: string; section?: string; table?: unknown; notice?: unknown; holiday?: unknown };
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
  } else if (body.action === 'notice') {
    const n = checkNotice(body.notice, toIst(Date.now()).dateKey);
    if (!n.ok) return fail(400, n.error);
    next.notices = [n.notice, ...next.notices.filter((x) => x.id !== n.notice.id)].slice(0, 50);
  } else if (body.action === 'removeNotice') {
    next.notices = next.notices.filter((x) => x.id !== body.id);
  } else if (body.action === 'holiday') {
    const h = checkHoliday(body.holiday);
    if (!h.ok) return fail(400, h.error);
    next.holidays = [...next.holidays.filter((x) => x.id !== h.holiday.id), h.holiday].slice(-100);
  } else if (body.action === 'removeHoliday') {
    next.holidays = next.holidays.filter((x) => x.id !== body.id);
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
