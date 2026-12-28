'use client';

import React, { useEffect, useState } from 'react';
import { Loader2, Plus, Sparkles, Trash2, Upload } from 'lucide-react';
import { DashboardLayout } from '@/components/layout/DashboardLayout';
import { BLOCK_TIMES } from '@/lib/classSchedule';
import { shortDate } from '@/lib/academicCalendar';
import { toIst } from '@/lib/timetableLogic';
import {
  activeExam, SECTIONS, WEEK_DAYS,
  type ClassPeriod, type ClassTimetable, type ExamSet, type Published, type WeekDay,
} from '@/lib/timetable/published';

const field =
  'w-full rounded-lg border border-line bg-panel px-3 py-2 text-sm text-ink focus-visible:outline focus-visible:outline-2 focus-visible:outline-accent';
const button =
  'inline-flex items-center justify-center gap-2 rounded-lg border border-line px-4 py-2 text-sm font-semibold text-ink hover:border-accent disabled:opacity-50';
const primary =
  'inline-flex items-center justify-center gap-2 rounded-lg bg-accent px-5 py-2.5 text-sm font-bold text-on-accent disabled:opacity-50';
const card = 'space-y-3 rounded-2xl border border-line bg-panel p-4 sm:p-5';

// Editing state: a class period per line, written as "Subject | Teacher | Room".
type ClassDraft = {
  section: string;
  effectiveFrom: string;
  times: { start: string; end: string }[];
  days: Record<WeekDay, { slots: string[]; activity: string }>;
};

const str = (v: unknown) => (typeof v === 'string' ? v : '');
const rec = (v: unknown) => (v && typeof v === 'object' ? (v as Record<string, unknown>) : {});
const arr = (v: unknown) => (Array.isArray(v) ? v : []);
const clock = (min: number) => `${String(Math.floor(min / 60)).padStart(2, '0')}:${String(min % 60).padStart(2, '0')}`;
const DEFAULT_TIMES = Object.values(BLOCK_TIMES).map((b) => ({ start: clock(b.startMin), end: clock(b.endMin) }));

function toClassDraft(section: string, table: unknown): ClassDraft {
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

function toExamDraft(raw: unknown): ExamSet {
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

const readBase64 = (file: File) =>
  new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result).split(',')[1] ?? '');
    reader.onerror = () => reject(reader.error);
    reader.readAsDataURL(file);
  });

async function call(url: string, body?: unknown) {
  const res = await fetch(url, body ? { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) } : { cache: 'no-store' });
  const json = await res.json().catch(() => ({}));
  if (!res.ok || !json.ok) {
    throw new Error(json.error || (res.status === 413 ? 'The file must be under 3 MB.' : 'Something went wrong. Please try again.'));
  }
  return json;
}

export default function AdminAiTimetablePage() {
  const [data, setData] = useState<Published | null>(null);
  const [note, setNote] = useState('');
  const [file, setFile] = useState<File | null>(null);
  const [exam, setExam] = useState<ExamSet | null>(null);
  const [classes, setClasses] = useState<ClassDraft | null>(null);
  const [busy, setBusy] = useState('');
  const [message, setMessage] = useState<{ ok: boolean; text: string } | null>(null);
  const [today] = useState(() => toIst(Date.now()).dateKey);

  const fail = (e: unknown) => setMessage({ ok: false, text: e instanceof Error ? e.message : 'Something went wrong.' });

  useEffect(() => {
    call('/api/admin/timetable').then((j) => setData(j.published)).catch(fail);
  }, []);

  const save = async (body: Record<string, unknown>, done: string) => {
    setBusy('save');
    setMessage(null);
    try {
      const json = await call('/api/admin/timetable', body);
      setData(json.published);
      setMessage({ ok: true, text: done });
      return true;
    } catch (e) {
      fail(e);
      return false;
    } finally {
      setBusy('');
    }
  };

  const read = async () => {
    setMessage(null);
    if (file && file.size > 3 * 1024 * 1024) return setMessage({ ok: false, text: 'The file must be under 3 MB.' });
    setBusy('read');
    try {
      const payload = file ? { mimeType: file.type, data: await readBase64(file) } : undefined;
      const { draft } = await call('/api/admin/timetable/read', { note, file: payload });
      setExam(draft.type === 'exam' ? toExamDraft(draft.exam) : null);
      setClasses(draft.type === 'classes' ? toClassDraft(str(draft.section), draft.table) : null);
      setMessage({ ok: true, text: 'Read it. Check every date and subject below, then publish. Nothing is live yet.' });
    } catch (e) {
      fail(e);
    } finally {
      setBusy('');
    }
  };

  const showing = data ? activeExam(data, today) : null;
  const setPaper = (i: number, key: 'date' | 'time' | 'code' | 'subject', value: string) =>
    setExam((e) => e && { ...e, papers: e.papers.map((p, n) => (n === i ? { ...p, [key]: value } : p)) });

  return (
    <DashboardLayout role="admin">
      <div className="space-y-5">
        <div>
          <h1 className="flex items-center gap-2 text-2xl font-black text-ink">
            <Sparkles className="h-6 w-6 text-accent" aria-hidden="true" />
            AI Timetable
          </h1>
          <p className="mt-1 text-sm text-muted">Upload or type a timetable, check what the AI read, then publish it to students.</p>
        </div>

        {message && (
          <p role="status" className={`rounded-xl border px-4 py-3 text-sm font-semibold ${message.ok ? 'border-emerald-400/50 text-emerald-500' : 'border-red-400/50 text-red-500'}`}>
            {message.text}
          </p>
        )}

        <section className={card}>
          <h2 className="font-bold text-ink">What students see now</h2>
          <p className="text-sm text-muted">{!data ? 'Loading…' : showing ? `Exam timetable: ${showing.title}` : 'Daily classes'}</p>
          <div className="flex flex-wrap gap-2" role="group" aria-label="What to show">
            {([['auto', 'Automatic (by date)'], ['class', 'Show classes'], ['exam', 'Show exam']] as const).map(([mode, label]) => (
              <button
                key={mode}
                type="button"
                disabled={!data || Boolean(busy)}
                aria-pressed={data?.mode === mode}
                onClick={() => save({ action: 'mode', mode }, 'Saved.')}
                className={data?.mode === mode ? primary : button}
              >
                {label}
              </button>
            ))}
          </div>
        </section>

        <section className={card}>
          <h2 className="font-bold text-ink">New timetable</h2>
          <label className="block text-sm font-semibold text-ink">
            PDF or photo (under 3 MB)
            <input
              type="file"
              accept="application/pdf,image/jpeg,image/png,image/webp"
              onChange={(e) => setFile(e.target.files?.[0] ?? null)}
              className={`${field} mt-1`}
            />
          </label>
          <label className="block text-sm font-semibold text-ink">
            Note for the AI, or type the whole timetable
            <textarea
              value={note}
              onChange={(e) => setNote(e.target.value)}
              rows={3}
              placeholder="Example: Only Group A. These are DS-1 classes from 18 January."
              className={`${field} mt-1`}
            />
          </label>
          <button type="button" onClick={read} disabled={Boolean(busy) || (!file && !note.trim())} className={primary}>
            {busy === 'read' ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" /> : <Upload className="h-4 w-4" aria-hidden="true" />}
            {busy === 'read' ? 'Reading…' : 'Read with AI'}
          </button>
        </section>

        {exam && (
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
              <button type="button" className={primary} disabled={Boolean(busy)} onClick={async () => (await save({ action: 'exam', exam }, 'Exam timetable published.')) && setExam(null)}>
                Publish
              </button>
              <button type="button" className={button} onClick={() => setExam(null)}>Discard</button>
            </div>
          </section>
        )}

        {classes && (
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
              <button type="button" className={primary} disabled={Boolean(busy) || !classes.section}
                onClick={async () => (await save({ action: 'classes', section: classes.section, table: fromClassDraft(classes) }, `${classes.section} class timetable published.`)) && setClasses(null)}>
                Publish
              </button>
              <button type="button" className={button} onClick={() => setClasses(null)}>Discard</button>
            </div>
          </section>
        )}

        {data && (
          <section className={card}>
            <h2 className="font-bold text-ink">Published</h2>
            {data.exams.map((e) => (
              <div key={e.id} className="flex flex-wrap items-center gap-2 rounded-xl border border-line p-3">
                <div className="min-w-0 flex-1">
                  <p className="text-sm font-bold text-ink">{e.title}</p>
                  <p className="text-xs text-muted">
                    {e.papers.length} papers, {shortDate(e.papers[0].date)} to {shortDate(e.papers[e.papers.length - 1].date)}
                  </p>
                </div>
                <button type="button" className={button} onClick={() => { setClasses(null); setExam(toExamDraft(e)); }}>Edit</button>
                <button type="button" className={button} disabled={Boolean(busy)} onClick={() => confirm(`Remove "${e.title}"?`) && save({ action: 'removeExam', id: e.id }, 'Removed.')}>Remove</button>
              </div>
            ))}
            {SECTIONS.map((s) => {
              const table = data.classes[s];
              return (
                <div key={s} className="flex flex-wrap items-center gap-2 rounded-xl border border-line p-3">
                  <div className="min-w-0 flex-1">
                    <p className="text-sm font-bold text-ink">{s} classes</p>
                    <p className="text-xs text-muted">{table ? `New timetable from ${shortDate(table.effectiveFrom)}` : 'Using the built-in timetable'}</p>
                  </div>
                  {table && (
                    <>
                      <button type="button" className={button} onClick={() => { setExam(null); setClasses(toClassDraft(s, table)); }}>Edit</button>
                      <button type="button" className={button} disabled={Boolean(busy)} onClick={() => confirm(`Remove the new ${s} timetable?`) && save({ action: 'removeClasses', section: s }, 'Removed.')}>Remove</button>
                    </>
                  )}
                </div>
              );
            })}
          </section>
        )}
      </div>
    </DashboardLayout>
  );
}
