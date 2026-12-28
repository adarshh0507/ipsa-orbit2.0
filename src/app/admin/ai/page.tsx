'use client';

import React, { useEffect, useRef, useState } from 'react';
import { Loader2, Paperclip, Send, Sparkles, X } from 'lucide-react';
import { DashboardLayout } from '@/components/layout/DashboardLayout';
import { ClassEditor, ExamEditor, button, card, field, primary, rec, str, toClassDraft, toExamDraft } from '@/components/admin/ai/editors';
import { NoticeCard, SimpleCard } from '@/components/admin/ai/cards';
import { shortDate } from '@/lib/academicCalendar';
import { createMaterial, deleteMaterial } from '@/lib/materials/client';
import { ACCEPT_ATTR, SUGGESTED_SUBJECTS } from '@/lib/materials/config';
import { categoryName, parseSection, parseUnit, STORED_CATEGORIES, subjectKey } from '@/lib/materials/taxonomy';
import { toIst } from '@/lib/timetableLogic';
import { activeExam, SECTIONS, type Published } from '@/lib/timetable/published';

interface Message {
  id: number;
  role: 'user' | 'assistant';
  text: string;
  options?: string[];
  actions?: Record<string, unknown>[];
  uploaded?: { id: string; label: string };
}

const STARTERS = ['File upload karni hai', 'Exam timetable lagana hai', 'Class timetable badalna hai', 'Notice bhejna hai', 'Holiday add karni hai'];
const MODE_TEXT: Record<string, string> = {
  auto: 'Automatic: dates ke hisaab se',
  class: 'Abhi daily classes dikhao',
  exam: 'Abhi exam timetable dikhao',
};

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

export default function AdminAiPage() {
  const [data, setData] = useState<Published | null>(null);
  const [messages, setMessages] = useState<Message[]>([]);
  const [input, setInput] = useState('');
  const [file, setFile] = useState<File | null>(null);
  const [thinking, setThinking] = useState(false);
  const [busy, setBusy] = useState(false);
  const [status, setStatus] = useState<{ ok: boolean; text: string } | null>(null);
  const [today] = useState(() => toIst(Date.now()).dateKey);
  const nextId = useRef(1);
  const fileInput = useRef<HTMLInputElement>(null);
  const end = useRef<HTMLDivElement>(null);

  const problem = (e: unknown) => setStatus({ ok: false, text: e instanceof Error ? e.message : 'Something went wrong.' });

  useEffect(() => {
    call('/api/admin/timetable').then((j) => setData(j.published)).catch(problem);
  }, []);

  useEffect(() => {
    if (messages.length) end.current?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
  }, [messages, thinking]);

  const add = (text: string, actions?: Record<string, unknown>[], options?: string[], role: Message['role'] = 'assistant', uploaded?: Message['uploaded']) =>
    setMessages((list) => [...list, { id: nextId.current++, role, text, actions, options, uploaded }]);

  const save = async (body: Record<string, unknown>, done: string) => {
    setBusy(true);
    setStatus(null);
    try {
      const json = await call('/api/admin/timetable', body);
      setData(json.published);
      setStatus({ ok: true, text: done });
      return true;
    } catch (e) {
      problem(e);
      return false;
    } finally {
      setBusy(false);
    }
  };

  // Files go straight to the folder the admin named. "Undo" takes them out again.
  const upload = async (raw: unknown, picked: File) => {
    const m = rec(raw);
    const subject = SUGGESTED_SUBJECTS.find((s) => subjectKey(s) === subjectKey(str(m.subject)));
    const category = STORED_CATEGORIES.find((c) => c === m.category);
    if (!subject || !category) {
      add('Kis subject aur kis folder me daalu? Poora naam likh do.', undefined, ['Notes', 'Important Questions', 'Previous Year Paper']);
      return false;
    }
    const section = parseSection(m.section) ?? 'Both';
    const unit = parseUnit(m.unit);
    const title = str(m.title).trim() || picked.name.replace(/\.[^.]+$/, '');
    try {
      const saved = await createMaterial(
        {
          title, description: '', subject, category, unit, section,
          semester: Number(m.semester) >= 1 && Number(m.semester) <= 8 ? Math.floor(Number(m.semester)) : 1,
          branch: 'Data Science', is_published: true, uploaded_by: 'Admin (AI)',
        },
        picked
      );
      const where = `${subject} › ${categoryName(category)}${unit ? ` › Unit ${unit}` : ''} (${section === 'Both' ? 'DS-1 aur DS-2' : section})`;
      add(`✅ Upload ho gaya: ${title}\n${where}`, undefined, undefined, 'assistant', { id: saved.id, label: title });
      return true;
    } catch (e) {
      problem(e);
      return false;
    }
  };

  const undo = async (messageId: number, id: string) => {
    setBusy(true);
    try {
      await deleteMaterial(id);
      setMessages((list) => list.map((m) => (m.id === messageId ? { ...m, uploaded: undefined, text: `${m.text}\nHata diya gaya.` } : m)));
    } catch (e) {
      problem(e);
    } finally {
      setBusy(false);
    }
  };

  const send = async (value: string) => {
    const text = value.trim() || (file ? 'Is file ko padho.' : '');
    if (!text || thinking) return;
    setStatus(null);
    const turns = [...messages.map((m) => ({ role: m.role, text: m.text })), { role: 'user' as const, text }];
    add(file ? `${text}\n📎 ${file.name}` : text, undefined, undefined, 'user');
    setInput('');
    setThinking(true);
    try {
      // The file goes with every message until the AI has turned it into something to publish.
      // Only a PDF or photo small enough for the AI is sent to be read; otherwise it goes by its name.
      const readable = file && /^(application\/pdf|image\/(jpeg|png|webp))$/.test(file.type) && file.size <= 3 * 1024 * 1024;
      const attached = readable ? { mimeType: file.type, data: await readBase64(file) } : undefined;
      if (file) turns[turns.length - 1].text += `\n[Attached file: ${file.name}${attached ? '' : ' (contents not readable, only the name)'}]`;
      const answer = await call('/api/admin/ai', { turns, file: attached });
      const actions: Record<string, unknown>[] = answer.actions ?? [];
      const uploads = actions.filter((a) => a.type === 'material');
      const drafts = actions.filter((a) => a.type !== 'material');
      add(answer.reply || 'Ye check kar lo.', drafts, answer.options);
      let done = drafts.length > 0;
      if (uploads.length) {
        if (!file) add('Pehle 📎 se file lagao, phir batao kahan daalni hai.');
        else done = (await upload(uploads[0].material, file)) || done;
      }
      if (done) {
        setFile(null);
        if (fileInput.current) fileInput.current.value = '';
      }
    } catch (e) {
      problem(e);
    } finally {
      setThinking(false);
    }
  };

  const action = (a: Record<string, unknown>) => {
    if (a.type === 'exam') return { render: (close: () => void) => <ExamEditor initial={toExamDraft(a.exam)} busy={busy} save={save} onClose={close} /> };
    if (a.type === 'classes') return { render: (close: () => void) => <ClassEditor initial={toClassDraft(str(a.section), a.table)} busy={busy} save={save} onClose={close} /> };
    if (a.type === 'notice') return { render: (close: () => void) => <NoticeCard initial={rec(a.notice)} busy={busy} save={save} onClose={close} /> };
    if (a.type === 'holiday') {
      const h = rec(a.holiday);
      const date = str(h.date);
      if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) return null;
      return { render: (close: () => void) => <SimpleCard title={`Holiday: ${shortDate(date)}`} text={str(h.reason) || 'Holiday'} busy={busy} onClose={close} publish={() => save({ action: 'holiday', holiday: h }, 'Holiday published.')} /> };
    }
    if (a.type === 'mode' && MODE_TEXT[str(a.mode)]) {
      return { render: (close: () => void) => <SimpleCard title="Student dashboard" text={MODE_TEXT[str(a.mode)]} busy={busy} onClose={close} publish={() => save({ action: 'mode', mode: a.mode }, 'Saved.')} /> };
    }
    return null;
  };

  const showing = data ? activeExam(data, today) : null;
  const last = messages[messages.length - 1];

  return (
    <DashboardLayout role="admin">
      <div className="space-y-4">
        <div>
          <h1 className="flex items-center gap-2 text-2xl font-black text-ink">
            <Sparkles className="h-6 w-6 text-accent" aria-hidden="true" />
            AI
          </h1>
          <p className="mt-1 text-sm text-muted">
            Students abhi dekh rahe hain: {!data ? '…' : showing ? `Exam timetable (${showing.title})` : 'Daily classes'}
          </p>
        </div>

        <section className={card} aria-label="Chat with AI">
          <p className="rounded-2xl border border-line px-4 py-3 text-sm text-ink">
            Kya update karna hai? Option chuno, likho, ya photo / PDF bhejo. File ke saath batao kahan daalni hai, wahi upload ho jayegi. Baaki cheezein Publish dabane par live hoti hain.
          </p>
          {messages.length === 0 && <Chips items={STARTERS} onPick={send} />}

          {messages.map((m) => (
            <div key={m.id} className="space-y-3">
              <p className={`w-fit max-w-[90%] whitespace-pre-wrap rounded-2xl px-4 py-3 text-sm ${m.role === 'user' ? 'ml-auto bg-accent text-on-accent' : 'border border-line text-ink'}`}>
                {m.text}
              </p>
              {m.actions?.map((a, i) => {
                const found = action(a);
                return found && <Closable key={i}>{found.render}</Closable>;
              })}
              {m.uploaded && (
                <button type="button" className={button} disabled={busy} onClick={() => undo(m.id, m.uploaded!.id)}>
                  Undo upload
                </button>
              )}
            </div>
          ))}

          {last?.role === 'assistant' && last.options && !thinking && <Chips items={last.options} onPick={send} />}
          {thinking && (
            <p className="flex items-center gap-2 text-sm text-muted">
              <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" /> Soch raha hu…
            </p>
          )}
          {status && (
            <p role="status" className={`rounded-xl border px-4 py-2.5 text-sm font-semibold ${status.ok ? 'border-emerald-400/50 text-emerald-500' : 'border-red-400/50 text-red-500'}`}>
              {status.text}
            </p>
          )}

          {file && (
            <p className="flex w-fit items-center gap-2 rounded-full border border-line px-3 py-1.5 text-xs text-ink">
              <Paperclip className="h-3.5 w-3.5" aria-hidden="true" /> {file.name}
              <button type="button" aria-label="Remove file" onClick={() => { setFile(null); if (fileInput.current) fileInput.current.value = ''; }}>
                <X className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
            </p>
          )}
          <form
            className="flex items-center gap-2"
            onSubmit={(e) => {
              e.preventDefault();
              send(input);
            }}
          >
            <input ref={fileInput} type="file" hidden accept={ACCEPT_ATTR} onChange={(e) => setFile(e.target.files?.[0] ?? null)} />
            <button type="button" aria-label="Attach file" className={button} onClick={() => fileInput.current?.click()}>
              <Paperclip className="h-4 w-4" aria-hidden="true" />
            </button>
            <input aria-label="Message" className={field} placeholder="Yahan likho…" value={input} onChange={(e) => setInput(e.target.value)} />
            <button type="submit" aria-label="Send" className={primary} disabled={thinking || (!input.trim() && !file)}>
              <Send className="h-4 w-4" aria-hidden="true" />
            </button>
          </form>
          <div ref={end} />
        </section>

        {data && (
          <section className={card}>
            <h2 className="font-bold text-ink">Live now</h2>
            {data.exams.map((e) => (
              <div key={e.id} className="flex flex-wrap items-center gap-2 rounded-xl border border-line p-3">
                <div className="min-w-0 flex-1">
                  <p className="text-sm font-bold text-ink">{e.title}</p>
                  <p className="text-xs text-muted">
                    {e.papers.length} papers, {shortDate(e.papers[0].date)} to {shortDate(e.papers[e.papers.length - 1].date)}
                  </p>
                </div>
                <button type="button" className={button} onClick={() => add('Edit kar lo, phir Publish dabao.', [{ type: 'exam', exam: e }])}>Edit</button>
                <button type="button" className={button} disabled={busy} onClick={() => confirm(`Remove "${e.title}"?`) && save({ action: 'removeExam', id: e.id }, 'Removed.')}>Remove</button>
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
                      <button type="button" className={button} onClick={() => add('Edit kar lo, phir Publish dabao.', [{ type: 'classes', section: s, table }])}>Edit</button>
                      <button type="button" className={button} disabled={busy} onClick={() => confirm(`Remove the new ${s} timetable?`) && save({ action: 'removeClasses', section: s }, 'Removed.')}>Remove</button>
                    </>
                  )}
                </div>
              );
            })}
            {[
              ...data.notices.map((n) => ({ id: n.id, action: 'removeNotice', label: `Notice: ${n.title}`, sub: `${n.target} · ${shortDate(n.date)}` })),
              ...data.holidays.map((h) => ({ id: h.id, action: 'removeHoliday', label: `Holiday: ${h.reason}`, sub: shortDate(h.date) })),
            ].map((item) => (
              <div key={item.id} className="flex flex-wrap items-center gap-2 rounded-xl border border-line p-3">
                <div className="min-w-0 flex-1">
                  <p className="text-sm font-bold text-ink">{item.label}</p>
                  <p className="text-xs text-muted">{item.sub}</p>
                </div>
                <button type="button" className={button} disabled={busy} onClick={() => confirm(`Remove "${item.label}"?`) && save({ action: item.action, id: item.id }, 'Removed.')}>Remove</button>
              </div>
            ))}
          </section>
        )}
      </div>
    </DashboardLayout>
  );
}

function Chips({ items, onPick }: { items: string[]; onPick: (value: string) => void }) {
  return (
    <div className="flex flex-wrap gap-2">
      {items.map((item) => (
        <button key={item} type="button" className={`${button} rounded-full`} onClick={() => onPick(item)}>
          {item}
        </button>
      ))}
    </div>
  );
}

// A draft card that disappears once it is published or discarded.
function Closable({ children }: { children: (close: () => void) => React.ReactNode }) {
  const [open, setOpen] = useState(true);
  return open ? <>{children(() => setOpen(false))}</> : null;
}
