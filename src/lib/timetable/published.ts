// What the admin publishes from Admin > AI Timetable, and the rules for what students see on a given day.
// Used by both the browser and the server, so nothing secret belongs here.

import { END_SEM_PAPERS, type MstPaper } from '../academicCalendar';
import type { Section } from '../../types';

export const SECTIONS: Section[] = ['DS-1', 'DS-2'];
export const WEEK_DAYS = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'] as const;
export type WeekDay = (typeof WEEK_DAYS)[number];

export interface ExamSet {
  id: string;
  kind: 'end_sem' | 'mst';
  title: string;
  /** first day the dashboard shows this exam timetable, YYYY-MM-DD */
  showFrom: string;
  papers: MstPaper[];
}

export interface ClassPeriod {
  title: string;
  faculty: string;
  room: string;
}

export interface ClassTimetable {
  /** first day these classes apply, YYYY-MM-DD */
  effectiveFrom: string;
  /** the three lecture slots, "HH:MM" 24 hour */
  times: { start: string; end: string }[];
  /** for every day: the periods of each of the three slots */
  days: Record<WeekDay, { slots: ClassPeriod[][]; activity: string }>;
}

export interface PublishedNotice {
  id: string;
  title: string;
  description: string;
  priority: 'normal' | 'urgent';
  target: 'Both' | Section;
  date: string;
}

export interface PublishedHoliday {
  id: string;
  date: string;
  reason: string;
}

export interface Published {
  notices: PublishedNotice[];
  holidays: PublishedHoliday[];
  /** auto: follow the dates. class / exam: the admin forces one view. */
  mode: 'auto' | 'class' | 'exam';
  exams: ExamSet[];
  classes: Partial<Record<Section, ClassTimetable>>;
}

export const DEFAULT_PUBLISHED: Published = {
  mode: 'auto',
  notices: [],
  holidays: [],
  exams: [
    {
      id: 'end-sem-dec-2026',
      kind: 'end_sem',
      title: 'End Semester Exam, December 2026',
      showFrom: '2026-12-01',
      papers: END_SEM_PAPERS,
    },
  ],
  classes: {},
};

const lastDay = (e: ExamSet) => e.papers.reduce((max, p) => (p.date > max ? p.date : max), '');
export const sortPapers = (papers: MstPaper[]) =>
  [...papers].sort((a, b) => a.date.localeCompare(b.date) || a.time.localeCompare(b.time));

/** The exam timetable to show on `today`, or null when students should see daily classes. */
export function activeExam(data: Published, today: string): ExamSet | null {
  if (data.mode === 'class' || !today) return null;
  const byDate = [...data.exams].sort((a, b) => lastDay(a).localeCompare(lastDay(b)));
  const running = byDate.find((e) => e.showFrom <= today && today <= lastDay(e));
  if (running) return running;
  // Forced to "exam": the next one coming, otherwise the latest one.
  if (data.mode === 'exam') return byDate.find((e) => lastDay(e) >= today) ?? byDate[byDate.length - 1] ?? null;
  return null;
}

// ---------- checking data that arrives from the admin form or from the AI ----------

const DATE = /^\d{4}-\d{2}-\d{2}$/;
const TIME = /^([01]\d|2[0-3]):[0-5]\d$/;
const text = (v: unknown, max = 120) => (typeof v === 'string' ? v.trim().slice(0, max) : '');
const obj = (v: unknown) => (v && typeof v === 'object' ? (v as Record<string, unknown>) : {});
const list = (v: unknown, max: number) => (Array.isArray(v) ? v.slice(0, max) : []);

// A real calendar date ("2026-02-31" is refused).
const validDate = (v: string) => {
  if (!DATE.test(v)) return false;
  const ms = Date.parse(`${v}T00:00:00Z`);
  return !Number.isNaN(ms) && new Date(ms).toISOString().slice(0, 10) === v;
};

export function checkExam(input: unknown): { ok: true; exam: ExamSet } | { ok: false; error: string } {
  const o = obj(input);
  const papers: MstPaper[] = [];
  for (const [i, raw] of list(o.papers, 60).entries()) {
    const p = obj(raw);
    const date = text(p.date, 10);
    const subject = text(p.subject);
    if (!validDate(date)) return { ok: false, error: `Paper ${i + 1}: the date is missing or wrong.` };
    if (!subject) return { ok: false, error: `Paper ${i + 1}: the subject is missing.` };
    const day = new Date(`${date}T00:00:00Z`).toLocaleDateString('en-IN', { weekday: 'long', timeZone: 'UTC' });
    papers.push({ date, day, time: text(p.time, 40), code: text(p.code, 20), subject });
  }
  if (!papers.length) return { ok: false, error: 'Add at least one paper.' };
  const sorted = sortPapers(papers);
  const title = text(o.title);
  if (!title) return { ok: false, error: 'Give this exam a title.' };
  const showFrom = validDate(text(o.showFrom, 10)) ? text(o.showFrom, 10) : sorted[0].date;
  return {
    ok: true,
    exam: {
      id: text(o.id, 60) || `exam-${sorted[0].date}-${Date.now().toString(36)}`,
      kind: o.kind === 'mst' ? 'mst' : 'end_sem',
      title,
      showFrom,
      papers: sorted,
    },
  };
}

export function checkClasses(input: unknown): { ok: true; table: ClassTimetable } | { ok: false; error: string } {
  const o = obj(input);
  const effectiveFrom = text(o.effectiveFrom, 10);
  if (!validDate(effectiveFrom)) return { ok: false, error: 'Choose the date from which these classes start.' };
  const times = list(o.times, 3).map((t) => ({ start: text(obj(t).start, 5), end: text(obj(t).end, 5) }));
  if (times.length !== 3 || times.some((t) => !TIME.test(t.start) || !TIME.test(t.end) || t.end <= t.start)) {
    return { ok: false, error: 'Check the three lecture timings.' };
  }
  let periods = 0;
  const days = {} as ClassTimetable['days'];
  for (const day of WEEK_DAYS) {
    const d = obj(obj(o.days)[day]);
    const slots = [0, 1, 2].map((i) =>
      list(list(d.slots, 3)[i], 4)
        .map((raw) => ({ title: text(obj(raw).title), faculty: text(obj(raw).faculty, 80), room: text(obj(raw).room, 60) }))
        .filter((p) => p.title)
    );
    periods += slots.flat().length;
    days[day] = { slots, activity: text(d.activity, 80) };
  }
  if (!periods) return { ok: false, error: 'The class timetable is empty.' };
  return { ok: true, table: { effectiveFrom, times, days } };
}

export function checkNotice(input: unknown, today: string): { ok: true; notice: PublishedNotice } | { ok: false; error: string } {
  const o = obj(input);
  const title = text(o.title, 160);
  const description = text(o.description, 2000);
  if (!title || !description) return { ok: false, error: 'A notice needs a title and a message.' };
  return {
    ok: true,
    notice: {
      id: text(o.id, 60) || `ai-notice-${Date.now().toString(36)}`,
      title,
      description,
      priority: o.priority === 'urgent' ? 'urgent' : 'normal',
      target: SECTIONS.find((s) => s === o.target) ?? 'Both',
      date: validDate(text(o.date, 10)) ? text(o.date, 10) : today,
    },
  };
}

export function checkHoliday(input: unknown): { ok: true; holiday: PublishedHoliday } | { ok: false; error: string } {
  const o = obj(input);
  const date = text(o.date, 10);
  if (!validDate(date)) return { ok: false, error: 'Choose the holiday date.' };
  return { ok: true, holiday: { id: `ai-holiday-${date}`, date, reason: text(o.reason) || 'Holiday' } };
}

/** Rebuilds stored data through the same checks, so a damaged file can never break the pages. */
export function cleanPublished(input: unknown): Published {
  const o = obj(input);
  const classes: Published['classes'] = {};
  for (const s of SECTIONS) {
    const r = checkClasses(obj(o.classes)[s]);
    if (r.ok) classes[s] = r.table;
  }
  return {
    mode: o.mode === 'class' || o.mode === 'exam' ? o.mode : 'auto',
    exams: list(o.exams, 20).flatMap((e) => {
      const r = checkExam(e);
      return r.ok ? [r.exam] : [];
    }),
    classes,
    notices: list(o.notices, 50).flatMap((n) => {
      const r = checkNotice(n, '2026-01-01');
      return r.ok ? [r.notice] : [];
    }),
    holidays: list(o.holidays, 100).flatMap((h) => {
      const r = checkHoliday(h);
      return r.ok ? [r.holiday] : [];
    }),
  };
}

/** For IPSI's prompt. */
export function publishedText(data: Published): string {
  const lines = ['LATEST TIMETABLES FROM THE ADMIN. These are newer than any other exam timetable above.'];
  for (const e of data.exams) {
    lines.push(`${e.title}:`, ...e.papers.map((p) => `- ${p.date} (${p.day}) ${p.time}: ${p.code} ${p.subject}`));
  }
  for (const h of data.holidays) lines.push(`Holiday on ${h.date}: ${h.reason}`);
  for (const n of data.notices) lines.push(`Notice ${n.date} (${n.target}): ${n.title}. ${n.description}`);
  return lines.join('\n');
}
