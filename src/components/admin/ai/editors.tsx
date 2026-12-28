'use client';

import React, { useState } from 'react';
import { Plus, Trash2 } from 'lucide-react';
import { BLOCK_TIMES } from '@/lib/classSchedule';
import {
  SECTIONS, WEEK_DAYS,
  type ClassPeriod, type ClassTimetable, type ExamSet, type WeekDay,
} from '@/lib/timetable/published';

type Save = (body: Record<string, unknown>, done: string) => Promise<boolean>;

export const field =
  'w-full rounded-lg border border-line bg-panel px-3 py-2 text-sm text-ink focus-visible:outline focus-visible:outline-2 focus-visible:outline-accent';
export const button =
  'inline-flex items-center justify-center gap-2 rounded-lg border border-line px-4 py-2 text-sm font-semibold text-ink hover:border-accent disabled:opacity-50';
export const primary =
  'inline-flex items-center justify-center gap-2 rounded-lg bg-accent px-5 py-2.5 text-sm font-bold text-on-accent disabled:opacity-50';
export const card = 'space-y-3 rounded-2xl border border-line bg-panel p-4 sm:p-5';

// Editing state: a class period per line, written as "Subject | Teacher | Room".
export type ClassDraft = {
  section: string;
  effectiveFrom: string;
  times: { start: string; end: string }[];
  days: Record<WeekDay, { slots: string[]; activity: string }>;
};

export const str = (v: unknown) => (typeof v === 'string' ? v : '');
export const rec = (v: unknown) => (v && typeof v === 'object' ? (v as Record<string, unknown>) : {});
const arr = (v: unknown) => (Array.isArray(v) ? v : []);
const clock = (min: number) => `${String(Math.floor(min / 60)).padStart(2, '0')}:${String(min % 60).padStart(2, '0')}`;
const DEFAULT_TIMES = Object.values(BLOCK_TIMES).map((b) => ({ start: clock(b.startMin), end: clock(b.endMin) }));

export function toClassDraft(section: string, table: unknown): ClassDraft {
  const t = rec(table);
  const days = {} as ClassDraft['days'];
  for (const day of WEEK_DAYS) {
    const d = rec(rec(t.days)[day]);
    days[day] = {
      slots: [0, 1, 2].map((i) =>
        arr(arr(d.slots)[i])
          .map((p) => [str(rec(p).title), str(rec(p).faculty), str(rec(p).room)])
          .filter(([title]) => title)
          .map((parts) => parts.join(' | ').replace(/( \|\s*)+$/, ''))
          .join('\n')
      ),
      activity: str(d.activity),
    };
  }
  const times = DEFAULT_TIMES.map((fallback, i) => ({
    start: str(rec(arr(t.times)[i]).start) || fallback.start,
    end: str(rec(arr(t.times)[i]).end) || fallback.end,
  }));
  return { section: SECTIONS.find((s) => s === section) ?? '', effectiveFrom: str(t.effectiveFrom), times, days };
}

function fromClassDraft(d: ClassDraft): ClassTimetable {
  const days = {} as ClassTimetable['days'];
  for (const day of WEEK_DAYS) {
    days[day] = {
      activity: d.days[day].activity,
      slots: d.days[day].slots.map((value) =>
        value.split('\n').filter((l) => l.trim()).map((line): ClassPeriod => {
          const [title = '', faculty = '', room = ''] = line.split('|').map((x) => x.trim());
          return { title, faculty, room };
        })
      ),
    };
  }
  return { effectiveFrom: d.effectiveFrom, times: d.times, days };
}

export function toExamDraft(raw: unknown): ExamSet {
  const e = rec(raw);
  return {
    id: str(e.id),
    kind: e.kind === 'mst' ? 'mst' : 'end_sem',
    title: str(e.title),
    showFrom: str(e.showFrom),
    papers: arr(e.papers).map((p) => ({
      date: str(rec(p).date), day: '', time: str(rec(p).time), code: str(rec(p).code), subject: str(rec(p).subject),
    })),
  };
}

export function ExamEditor({ initial, busy, save, onClose }: { initial: ExamSet; busy: boolean; save: Save; onClose: () => void }) {
  const [exam, setExam] = useState(initial);
  const setPaper = (i: number, key: 'date' | 'time' | 'code' | 'subject', value: string) =>
    setExam((e) => ({ ...e, papers: e.papers.map((p, n) => (n === i ? { ...p, [key]: value } : p)) }));
  return (
    <section className={card}>
            <h2 className="font-bold text-ink">Check the exam timetable</h2>
            <div className="grid gap-3 sm:grid-cols-3">
              <label className="text-xs font-semibold text-muted">Title
                <input className={field} value={exam.title} onChange={(e) => setExam({ ...exam, title: e.target.value })} />
              </label>
              <label className="text-xs font-semibold text-muted">Type
                <select className={field} value={exam.kind} onChange={(e) => setExam({ ...exam, kind: e.target.value === 'mst' ? 'mst' : 'end_sem' })}>
                  <option value="end_sem">End Sem</option>
                  <option value="mst">MST</option>
                </select>
              </label>
              <label className="text-xs font-semibold text-muted">Show on dashboard from
                <input type="date" className={field} value={exam.showFrom} onChange={(e) => setExam({ ...exam, showFrom: e.target.value })} />
              </label>
            </div>
            <p className="text-xs text-muted">Leave the date empty to start on the day of the first paper. Classes return after the last paper.</p>
            {exam.papers.map((p, i) => (
              <div key={i} className="grid gap-2 rounded-xl border border-line p-3 sm:grid-cols-[10rem_12rem_6rem_1fr_auto]">
                <input type="date" aria-label={`Paper ${i + 1} date`} className={field} value={p.date} onChange={(e) => setPaper(i, 'date', e.target.value)} />
                <input aria-label={`Paper ${i + 1} time`} placeholder="10:00 AM - 01:00 PM" className={field} value={p.time} onChange={(e) => setPaper(i, 'time', e.target.value)} />
                <input aria-label={`Paper ${i + 1} code`} placeholder="Code" className={field} value={p.code} onChange={(e) => setPaper(i, 'code', e.target.value)} />
                <input aria-label={`Paper ${i + 1} subject`} placeholder="Subject" className={field} value={p.subject} onChange={(e) => setPaper(i, 'subject', e.target.value)} />
                <button type="button" aria-label={`Remove paper ${i + 1}`} className={button} onClick={() => setExam({ ...exam, papers: exam.papers.filter((_, n) => n !== i) })}>
                  <Trash2 className="h-4 w-4" aria-hidden="true" />
                </button>
              </div>
            ))}
            <div className="flex flex-wrap gap-2">
              <button type="button" className={button} onClick={() => setExam({ ...exam, papers: [...exam.papers, { date: '', day: '', time: '', code: '', subject: '' }] })}>
                <Plus className="h-4 w-4" aria-hidden="true" /> Add paper
              </button>
              <button type="button" className={primary} disabled={busy} onClick={async () => (await save({ action: 'exam', exam }, 'Exam timetable published.')) && onClose()}>
                Publish
              </button>
              <button type="button" className={button} onClick={onClose}>Discard</button>
            </div>
          </section>
  );
}

export function ClassEditor({ initial, busy, save, onClose }: { initial: ClassDraft; busy: boolean; save: Save; onClose: () => void }) {
  const [classes, setClasses] = useState(initial);
  return (
    <section className={card}>
            <h2 className="font-bold text-ink">Check the class timetable</h2>
            <div className="grid gap-3 sm:grid-cols-2">
              <label className="text-xs font-semibold text-muted">Section
                <select className={field} value={classes.section} onChange={(e) => setClasses({ ...classes, section: e.target.value })}>
                  <option value="">Choose a section</option>
                  {SECTIONS.map((s) => <option key={s}>{s}</option>)}
                </select>
              </label>
              <label className="text-xs font-semibold text-muted">Classes start from
                <input type="date" className={field} value={classes.effectiveFrom} onChange={(e) => setClasses({ ...classes, effectiveFrom: e.target.value })} />
              </label>
            </div>
            <div className="grid gap-3 sm:grid-cols-3">
              {classes.times.map((t, i) => (
                <fieldset key={i} className="text-xs font-semibold text-muted">
                  <legend>Lecture {i + 1}</legend>
                  <div className="flex gap-2">
                    {(['start', 'end'] as const).map((k) => (
                      <input key={k} type="time" aria-label={`Lecture ${i + 1} ${k}`} className={field} value={t[k]}
                        onChange={(e) => setClasses({ ...classes, times: classes.times.map((x, n) => (n === i ? { ...x, [k]: e.target.value } : x)) })} />
                    ))}
                  </div>
                </fieldset>
              ))}
            </div>
            <p className="text-xs text-muted">One class per line, written as: Subject | Teacher | Room</p>
            {WEEK_DAYS.map((day) => {
              const d = classes.days[day];
              const update = (next: typeof d) => setClasses({ ...classes, days: { ...classes.days, [day]: next } });
              return (
                <div key={day} className="rounded-xl border border-line p-3">
                  <h3 className="text-sm font-bold text-ink">{day}</h3>
                  <div className="mt-2 grid gap-2 md:grid-cols-3">
                    {d.slots.map((value, i) => (
                      <textarea key={i} rows={3} aria-label={`${day} lecture ${i + 1}`} className={field} value={value}
                        onChange={(e) => update({ ...d, slots: d.slots.map((x, n) => (n === i ? e.target.value : x)) })} />
                    ))}
                  </div>
                  <input aria-label={`${day} activity after lecture 3`} placeholder="Activity after Lecture 3" className={`${field} mt-2`} value={d.activity}
                    onChange={(e) => update({ ...d, activity: e.target.value })} />
                </div>
              );
            })}
            <div className="flex flex-wrap gap-2">
              <button type="button" className={primary} disabled={busy || !classes.section}
                onClick={async () => (await save({ action: 'classes', section: classes.section, table: fromClassDraft(classes) }, `${classes.section} class timetable published.`)) && onClose()}>
                Publish
              </button>
              <button type="button" className={button} onClick={onClose}>Discard</button>
            </div>
          </section>
  );
}
