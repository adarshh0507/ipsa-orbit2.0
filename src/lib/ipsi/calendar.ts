import { eventsOnDate, type AcademicEvent } from '../academicCalendar';
import { BLOCK_TIMES, LUNCH, formatRange, getDaySchedule, type DayName, type PeriodKind } from '../classSchedule';
import { addDaysToKey, dayIndexOfKey, dayNameOfKey, getOffReason, toIst } from '../timetableLogic';
import type { Holiday, Section } from '../../types';

// Everything IPSI knows about dates and classes comes from here. It reuses the same timetable
// (classSchedule.ts) and the same holiday rules (timetableLogic.ts) as the rest of the app, so the
// chatbot can never disagree with the Timetable page. All dates are calendar dates in IST.

// The timetable in classSchedule.ts is effective from this date (W.E.F. 24/08/2026).
export const TIMETABLE_START = '2026-08-24';

const MONTH_NAMES = [
  'January', 'February', 'March', 'April', 'May', 'June',
  'July', 'August', 'September', 'October', 'November', 'December',
];
const MONTH_SHORT = MONTH_NAMES.map((m) => m.slice(0, 3));
const WEEK_ORDER = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];

const pad = (n: number) => String(n).padStart(2, '0');

function splitKey(key: string): [number, number, number] {
  const [y, m, d] = key.split('-').map(Number);
  return [y, m, d];
}

export function makeKey(y: number, m: number, d: number): string | null {
  const dt = new Date(Date.UTC(y, m - 1, d));
  if (dt.getUTCFullYear() !== y || dt.getUTCMonth() !== m - 1 || dt.getUTCDate() !== d) return null;
  return `${y}-${pad(m)}-${pad(d)}`;
}

export function daysBetween(fromKey: string, toKey: string): number {
  const [fy, fm, fd] = splitKey(fromKey);
  const [ty, tm, td] = splitKey(toKey);
  return Math.round((Date.UTC(ty, tm - 1, td) - Date.UTC(fy, fm - 1, fd)) / 86_400_000);
}

export function todayKeyIst(nowMs: number = Date.now()): string {
  return toIst(nowMs).dateKey;
}

// "Saturday, 28 Nov 2026"
export function formatFullDate(key: string): string {
  const [y, m, d] = splitKey(key);
  return `${dayNameOfKey(key)}, ${d} ${MONTH_SHORT[m - 1]} ${y}`;
}

export function relativeLabel(key: string, todayKey: string): string | null {
  const diff = daysBetween(todayKey, key);
  if (diff === 0) return 'today';
  if (diff === 1) return 'tomorrow';
  if (diff === -1) return 'yesterday';
  if (diff === 2) return 'day after tomorrow';
  if (diff === -2) return 'day before yesterday';
  return diff > 0 ? `in ${diff} days` : `${-diff} days ago`;
}

// ---------------------------------------------------------------------------------------------
// One day, described
// ---------------------------------------------------------------------------------------------

export interface PeriodFact {
  title: string;
  kind: PeriodKind;
  faculty?: string;
  room?: string;
}

export interface BlockFact {
  label: string;
  time: string;
  periods: PeriodFact[];
}

export type DayStatus = 'classes' | 'sunday' | 'holiday' | 'before_start';

export interface DateFacts {
  dateKey: string;
  weekday: string;
  label: string; // "Saturday, 28 Nov 2026"
  relative: string | null; // "today", "tomorrow", "in 5 days" ...
  section: Section;
  status: DayStatus;
  reason?: string; // holiday reason
  blocks: BlockFact[];
  activity: string | null;
  lunch: string;
  /** official academic-calendar events (MST, end-sem, semester start) on this date */
  exams?: { label: string; dayNo: number; totalDays: number; kind: AcademicEvent['kind'] }[];
}

const LUNCH_TEXT = formatRange(LUNCH.startMin, LUNCH.endMin);

export function describeDate(
  dateKey: string,
  section: Section,
  holidays: Pick<Holiday, 'date' | 'reason'>[] = [],
  todayKey?: string,
): DateFacts {
  const base = {
    dateKey,
    weekday: dayNameOfKey(dateKey),
    label: formatFullDate(dateKey),
    relative: todayKey ? relativeLabel(dateKey, todayKey) : null,
    section,
    lunch: LUNCH_TEXT,
    exams: eventsOnDate(dateKey).map((x) => ({ label: x.event.label, dayNo: x.dayNo, totalDays: x.totalDays, kind: x.event.kind })),
  };

  const off = getOffReason(dateKey, holidays as Holiday[]);
  if (off?.kind === 'sunday') {
    return { ...base, status: 'sunday', blocks: [], activity: null };
  }
  if (off?.kind === 'holiday') {
    return { ...base, status: 'holiday', reason: off.reason, blocks: [], activity: null };
  }
  if (dateKey < TIMETABLE_START) {
    return { ...base, status: 'before_start', blocks: [], activity: null };
  }

  const schedule = getDaySchedule(section, dayNameOfKey(dateKey) as DayName);
  return {
    ...base,
    status: 'classes',
    activity: schedule.activity,
    blocks: schedule.blocks.map((b) => ({
      label: b.label,
      time: formatRange(b.startMin, b.endMin),
      periods: b.periods.map((p) => ({ title: p.title, kind: p.kind, faculty: p.faculty, room: p.room })),
    })),
  };
}

function periodText(p: PeriodFact): string {
  const kind = p.kind === 'lab' ? ' [LAB]' : p.kind === 'tutorial' ? ' [Tutorial]' : '';
  const who = p.faculty ? ` with ${p.faculty}` : '';
  const where = p.room ? `, room: ${p.room}` : '';
  return `${p.title}${kind}${who}${where}`;
}

// Plain facts for the model (and for debugging). Not shown to the student as-is.
export function factsToText(f: DateFacts): string {
  const out = factsToTextBase(f);
  if (!f.exams?.length) return out;
  const ex = f.exams.map((e) => `${e.label}${e.totalDays > 1 ? ` (day ${e.dayNo} of ${e.totalDays})` : ''}`).join('; ');
  return `${out}\n  OFFICIAL ACADEMIC CALENDAR on this date: ${ex}. (Exam window per notice; subject-wise paper timetable not in ORBIT; do not claim regular lectures are certain on exam days.)`;
}

function factsToTextBase(f: DateFacts): string {
  const head = `${f.label}${f.relative ? ` (${f.relative})` : ''}, section ${f.section}`;
  if (f.status === 'sunday') return `${head}: SUNDAY. No classes (weekly holiday).`;
  if (f.status === 'holiday') return `${head}: HOLIDAY (${f.reason}). No classes.`;
  if (f.status === 'before_start') {
    return `${head}: ${f.weekday}. The current timetable is effective only from ${formatFullDate(TIMETABLE_START)}, so there is no class schedule on file for this date.`;
  }
  const lines = [`${head}: ${f.weekday}, regular working day.`];
  for (const b of f.blocks) {
    lines.push(`  ${b.label} (${b.time}): ${b.periods.map(periodText).join('; then ')}`);
  }
  lines.push(`  Lunch break: ${f.lunch}`);
  if (f.activity) lines.push(`  Activity after Lecture 3: ${f.activity}`);
  return lines.join('\n');
}

// ---------------------------------------------------------------------------------------------
// Reference tables placed in the system prompt
// ---------------------------------------------------------------------------------------------

export function weeklyTimetableText(section: Section): string {
  const days: DayName[] = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
  const times = (['first', 'second', 'third'] as const)
    .map((id) => `${BLOCK_TIMES[id].label} ${formatRange(BLOCK_TIMES[id].startMin, BLOCK_TIMES[id].endMin)}`)
    .join(' | ');
  const out = [`Section ${section} weekly timetable (effective ${formatFullDate(TIMETABLE_START)}). Slots: ${times}. Lunch ${LUNCH_TEXT}.`];
  for (const day of days) {
    const s = getDaySchedule(section, day);
    const blocks = s.blocks.map((b) => `${b.label}: ${b.periods.map(periodText).join('; then ')}`).join(' || ');
    out.push(`- ${day}: ${blocks}${s.activity ? ` || After Lecture 3: ${s.activity}` : ''}`);
  }
  out.push('- Sunday: no classes.');
  return out.join('\n');
}

// A lookup table so the model never has to calculate a weekday: for each month it lists which dates
// fall on which weekday.
export function calendarLookupText(fromKey: string = TIMETABLE_START, months = 11): string {
  const [fy, fm] = splitKey(fromKey);
  const lines: string[] = [];
  for (let i = 0; i < months; i++) {
    const total = fm - 1 + i;
    const y = fy + Math.floor(total / 12);
    const m = (total % 12) + 1;
    const daysInMonth = new Date(Date.UTC(y, m, 0)).getUTCDate();
    const byDay: Record<string, number[]> = {};
    for (let d = 1; d <= daysInMonth; d++) {
      const name = dayNameOfKey(`${y}-${pad(m)}-${pad(d)}`);
      (byDay[name] ??= []).push(d);
    }
    const parts = WEEK_ORDER.map((n) => `${n.slice(0, 3)} ${byDay[n].join(',')}`);
    lines.push(`${MONTH_NAMES[m - 1]} ${y}: ${parts.join(' | ')}`);
  }
  return lines.join('\n');
}

// ---------------------------------------------------------------------------------------------
// Understanding dates in English, Hindi and Hinglish
// ---------------------------------------------------------------------------------------------

export interface ParsedDate {
  key: string;
  phrase: string;
}

const MONTH_WORDS: Record<number, string[]> = {
  1: ['january', 'jan', 'janwari', 'janavari', 'जनवरी'],
  2: ['february', 'feb', 'farwari', 'farvari', 'faravari', 'फरवरी'],
  3: ['march', 'mar', 'मार्च'],
  4: ['april', 'apr', 'aprail', 'अप्रैल'],
  5: ['may', 'मई'],
  6: ['june', 'jun', 'joon', 'जून'],
  7: ['july', 'jul', 'julai', 'जुलाई'],
  8: ['august', 'aug', 'agast', 'agust', 'अगस्त'],
  9: ['september', 'sept', 'sep', 'sitambar', 'sitamber', 'सितंबर', 'सितम्बर'],
  10: ['october', 'oct', 'aktoobar', 'aktubar', 'अक्टूबर', 'अक्तूबर'],
  11: ['november', 'nov', 'navambar', 'navember', 'नवंबर', 'नवम्बर'],
  12: ['december', 'dec', 'disambar', 'disamber', 'दिसंबर', 'दिसम्बर'],
};

const MONTH_LOOKUP = new Map<string, number>();
for (const [num, words] of Object.entries(MONTH_WORDS)) {
  for (const w of words) MONTH_LOOKUP.set(w, Number(num));
}
const MONTH_ALT = Array.from(MONTH_LOOKUP.keys())
  .sort((a, b) => b.length - a.length)
  .join('|');

// Weekday words. Index = JS getUTCDay() (0 = Sunday). Short forms that are also common words
// ("sat", "sun") are left out on purpose.
const WEEKDAY_WORDS: string[][] = [
  ['sunday', 'ravivar', 'raviwar', 'itwar', 'itvaar', 'ravivaar', 'रविवार', 'इतवार'],
  ['monday', 'mon', 'somvar', 'somwar', 'somvaar', 'सोमवार'],
  ['tuesday', 'tues', 'tue', 'mangalvar', 'mangalwar', 'mangalvaar', 'मंगलवार'],
  ['wednesday', 'wed', 'budhvar', 'budhwar', 'budhvaar', 'बुधवार'],
  ['thursday', 'thurs', 'thur', 'thu', 'guruvar', 'guruwar', 'guruvaar', 'brihaspativar', 'veervar', 'virvar', 'वीरवार', 'गुरुवार', 'बृहस्पतिवार'],
  ['friday', 'fri', 'shukravar', 'shukrawar', 'shukravaar', 'शुक्रवार'],
  ['saturday', 'shanivar', 'shaniwar', 'shanivaar', 'शनिवार'],
];
const WEEKDAY_LOOKUP = new Map<string, number>();
WEEKDAY_WORDS.forEach((words, idx) => words.forEach((w) => WEEKDAY_LOOKUP.set(w, idx)));
const WEEKDAY_ALT = Array.from(WEEKDAY_LOOKUP.keys())
  .sort((a, b) => b.length - a.length)
  .join('|');

// \b does not work for Devanagari, so word edges are written out.
const L = '(?<![\\p{L}\\p{N}])';
const R = '(?![\\p{L}\\p{N}])';

const DEVANAGARI_DIGITS = '०१२३४५६७८९';
const normalise = (text: string) =>
  text
    .toLowerCase()
    .replace(/[०-९]/g, (d) => String(DEVANAGARI_DIGITS.indexOf(d)))
    .replace(/\s+/g, ' ');

const PAST_MARKERS = new RegExp(
  // "the" is left out on purpose: it is far more often the English word than Hindi "the" (were).
  `${L}(tha|thi|huyi|hui|hua|gaya|gayi|gaye|yesterday|beeta|beeti|pichla|pichle|pichli|was|were|था|थी|थे|हुआ|हुई|बीता|पिछला|पिछले)${R}`,
  'iu',
);

// Pick the year for a date given without one: the nearest sensible occurrence, allowing dates up to
// two months in the past (people ask "what was on 20 Nov?") before rolling over to next year.
function pickYear(month: number, day: number, todayKey: string): string | null {
  const [ty] = splitKey(todayKey);
  for (const y of [ty, ty + 1]) {
    const key = makeKey(y, month, day);
    if (key && daysBetween(todayKey, key) >= -60) return key;
  }
  return makeKey(ty, month, day);
}

function nextWeekday(todayKey: string, weekday: number, mode: 'upcoming' | 'next' | 'last'): string {
  const todayIdx = dayIndexOfKey(todayKey);
  if (mode === 'last') {
    const back = ((todayIdx - weekday + 7) % 7) || 7;
    return addDaysToKey(todayKey, -back);
  }
  let ahead = (weekday - todayIdx + 7) % 7;
  if (mode === 'next' && ahead === 0) ahead = 7;
  return addDaysToKey(todayKey, ahead);
}

export function parseDatesFromText(rawText: string, todayKey: string): ParsedDate[] {
  let text = normalise(rawText);
  const found: ParsedDate[] = [];
  const add = (key: string | null, phrase: string) => {
    if (key && !found.some((f) => f.key === key)) found.push({ key, phrase: phrase.trim() });
  };
  // Blank out what has been used so the same words are not read twice.
  const consume = (re: RegExp, handle: (m: RegExpExecArray) => void) => {
    text = text.replace(re, (...args) => {
      const groups = args.slice(0, -2) as string[];
      const m = groups as unknown as RegExpExecArray;
      handle(m);
      return ' '.repeat(String(args[0]).length);
    });
  };

  // 2026-12-15
  consume(/(?<!\d)(\d{4})-(\d{2})-(\d{2})(?!\d)/gu, (m) =>
    add(makeKey(Number(m[1]), Number(m[2]), Number(m[3])), m[0]),
  );

  // 15 december 2026 / 15th dec / 15 of december
  consume(
    new RegExp(`${L}(\\d{1,2})(?!\\d)\\s*(?:st|nd|rd|th)?\\s*(?:of\\s+)?(${MONTH_ALT})${R}(?:\\s*,?\\s*(\\d{4})(?!\\d))?`, 'giu'),
    (m) => {
      const month = MONTH_LOOKUP.get(m[2]);
      if (!month) return;
      const day = Number(m[1]);
      add(m[3] ? makeKey(Number(m[3]), month, day) : pickYear(month, day, todayKey), m[0]);
    },
  );

  // december 15 / dec 15th, 2026
  consume(
    new RegExp(`${L}(${MONTH_ALT})\\s*(\\d{1,2})(?!\\d)\\s*(?:st|nd|rd|th)?(?:\\s*,?\\s*(\\d{4})(?!\\d))?`, 'giu'),
    (m) => {
      const month = MONTH_LOOKUP.get(m[1]);
      if (!month) return;
      const day = Number(m[2]);
      add(m[3] ? makeKey(Number(m[3]), month, day) : pickYear(month, day, todayKey), m[0]);
    },
  );

  // 15/12/2026, 15-12-26, 15.12.2026 (day first, as in India), and short 15/12
  consume(/(?<![\d/.-])(\d{1,2})([/.-])(\d{1,2})(?:\2(\d{2,4}))?(?![\d/])(?!\s*(?:am|pm|baje))/giu, (m) => {
    const sep = m[2];
    const hasYear = Boolean(m[4]);
    // "9.45" is a time and "unit 5-6" is a range; without a year only 15/12 is read as a date.
    if (sep !== '/' && !hasYear) return;
    const day = Number(m[1]);
    const month = Number(m[3]);
    if (month < 1 || month > 12) return;
    if (hasYear) {
      const y = m[4].length === 2 ? 2000 + Number(m[4]) : Number(m[4]);
      add(makeKey(y, month, day), m[0]);
    } else {
      add(pickYear(month, day, todayKey), m[0]);
    }
  });

  // "20 tarikh", "20 tareekh ko", "20 date ko"  (this month, or next month if it has passed)
  consume(new RegExp(`${L}(\\d{1,2})(?!\\d)\\s*(?:st|nd|rd|th)?\\s*(?:tarikh|tareekh|tarik|date|तारीख|तारीक)${R}`, 'giu'), (m) => {
    const day = Number(m[1]);
    const [ty, tm] = splitKey(todayKey);
    const thisMonth = makeKey(ty, tm, day);
    if (thisMonth && thisMonth >= todayKey) return add(thisMonth, m[0]);
    const ny = tm === 12 ? ty + 1 : ty;
    const nm = tm === 12 ? 1 : tm + 1;
    add(makeKey(ny, nm, day) ?? thisMonth, m[0]);
  });

  // day after tomorrow / day before yesterday
  consume(new RegExp(`${L}day\\s+after\\s+(?:tomorrow|tmrw|tmr)${R}`, 'giu'), (m) => add(addDaysToKey(todayKey, 2), m[0]));
  consume(new RegExp(`${L}day\\s+before\\s+yesterday${R}`, 'giu'), (m) => add(addDaysToKey(todayKey, -2), m[0]));

  // next monday / agle somvar / last friday / pichle shukravar / plain "monday"
  const modifiers =
    '(?:(next|agle|agla|agli|aane\\s+wale|aane\\s+wala|अगले|अगला|अगली)|(last|previous|prev|pichle|pichla|pichli|पिछले|पिछला|पिछली))?';
  consume(new RegExp(`${L}${modifiers}\\s*(?:this\\s+|is\\s+|इस\\s+)?(${WEEKDAY_ALT})${R}`, 'giu'), (m) => {
    const weekday = WEEKDAY_LOOKUP.get(m[3]);
    if (weekday === undefined) return;
    const mode = m[1] ? 'next' : m[2] ? 'last' : 'upcoming';
    add(nextWeekday(todayKey, weekday, mode), m[0]);
  });

  // parso / narso (2 days, ambiguous like kal), kal (tomorrow or yesterday), tomorrow, yesterday, aaj, today
  const past = PAST_MARKERS.test(text);
  consume(new RegExp(`${L}(?:parso|parson|narso|परसों|परसो)${R}`, 'giu'), (m) =>
    add(addDaysToKey(todayKey, past ? -2 : 2), m[0]),
  );
  consume(new RegExp(`${L}(?:tomorrow|tomorow|tmrw|tmr|2morrow)${R}`, 'giu'), (m) => add(addDaysToKey(todayKey, 1), m[0]));
  consume(new RegExp(`${L}yesterday${R}`, 'giu'), (m) => add(addDaysToKey(todayKey, -1), m[0]));
  consume(new RegExp(`${L}(?:kal|कल)${R}`, 'giu'), (m) => add(addDaysToKey(todayKey, past ? -1 : 1), m[0]));
  consume(new RegExp(`${L}(?:today|todays|aaj|aj|आज)${R}`, 'giu'), (m) => add(todayKey, m[0]));

  return found.slice(0, 6);
}
