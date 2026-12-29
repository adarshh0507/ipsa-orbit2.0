'use client';

import React, { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { Copy, CornerUpLeft, History as HistoryIcon, ListChecks, Loader2, Paperclip, Send, Sparkles, SquarePen, X } from 'lucide-react';
import { DashboardLayout } from '@/components/layout/DashboardLayout';
import { ClassEditor, ExamEditor, button, card, rec, str, toClassDraft, toExamDraft } from '@/components/admin/ai/editors';
import { NoticeCard, SimpleCard } from '@/components/admin/ai/cards';
import { Bubble, EmojiButton, History, newId, useChats, type Chat, type Message } from '@/components/admin/ai/chat';
import { VoiceButton } from '@/components/admin/ai/voice';
import { shortDate } from '@/lib/academicCalendar';
import { createMaterial, deleteMaterial } from '@/lib/materials/client';
import { ACCEPT_ATTR, SUGGESTED_SUBJECTS } from '@/lib/materials/config';
import { categoryName, parseSection, parseUnit, STORED_CATEGORIES, subjectKey, UNIT_SECTIONS } from '@/lib/materials/taxonomy';
import { folderHref, subjectHref } from '@/lib/library/useLibrary';
import { toIst } from '@/lib/timetableLogic';
import { activeExam, SECTIONS, type Published } from '@/lib/timetable/published';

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

// "Both sections" sometimes comes back as one upload for DS-1 and one for DS-2. That is one file for both.
function mergeSections(list: Record<string, unknown>[]) {
  const places = new Map<string, Record<string, unknown>>();
  for (const m of list) {
    const key = `${subjectKey(str(m.subject))}|${str(m.category)}|${parseUnit(m.unit)}`;
    const same = places.get(key);
    places.set(key, same && same.section !== m.section ? { ...same, section: 'Both' } : m);
  }
  return [...places.values()];
}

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
  const { chats, append, change, remove } = useChats();
  const [activeId, setActiveId] = useState(newId);
  const [drawer, setDrawer] = useState(false);
  const [live, setLive] = useState(false);
  const [input, setInput] = useState('');
  const [file, setFile] = useState<File | null>(null);
  const [thinkingIn, setThinkingIn] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [status, setStatus] = useState<{ ok: boolean; text: string } | null>(null);
  const [today] = useState(() => toIst(Date.now()).dateKey);
  const fileInput = useRef<HTMLInputElement>(null);
  const scroller = useRef<HTMLDivElement>(null);
  const textBox = useRef<HTMLInputElement>(null);
  const messages = chats.find((c) => c.id === activeId)?.messages ?? [];
  const thinking = thinkingIn !== null;

  const problem = (e: unknown) => setStatus({ ok: false, text: e instanceof Error ? e.message : 'Something went wrong.' });

  useEffect(() => {
    call('/api/admin/timetable').then((j) => setData(j.published)).catch(problem);
  }, []);

  useEffect(() => {
    const box = scroller.current;
    if (box) box.scrollTo({ top: box.scrollHeight, behavior: 'smooth' });
  }, [activeId, messages.length, thinkingIn]);

  const add = (chatId: string, text: string, extra: Partial<Message> = {}) => append(chatId, { id: newId(), role: 'assistant', text, ...extra });

  const clearFile = () => {
    setFile(null);
    if (fileInput.current) fileInput.current.value = '';
  };

  const open = (chatId: string) => {
    setActiveId(chatId);
    setInput('');
    clearFile();
    setStatus(null);
    setDrawer(false);
    setLive(false);
  };

  const removeChat = (chat: Chat) => {
    if (!confirm(`Delete chat "${chat.title}"?`)) return;
    remove(chat.id);
    if (chat.id === activeId) open(newId());
  };

  // Opens something already published as a draft card in the current chat.
  const edit = (a: Record<string, unknown>) => {
    add(activeId, 'Edit kar lo, phir Publish dabao.', { actions: [a] });
    setLive(false);
  };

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
  const upload = async (chatId: string, raw: unknown, picked: File) => {
    const m = rec(raw);
    const subject = SUGGESTED_SUBJECTS.find((s) => subjectKey(s) === subjectKey(str(m.subject)));
    const category = STORED_CATEGORIES.find((c) => c === m.category);
    if (!subject || !category) {
      add(chatId, 'Kis subject aur kis folder me daalu? Poora naam likh do.', { options: ['Notes', 'Important Questions', 'Previous Year Paper'] });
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
      const folder = UNIT_SECTIONS.find((u) => (u.categories as readonly string[]).includes(category))?.id;
      const href = folder ? `${folderHref(subject, folder)}` : subjectHref(subject);
      add(chatId, `✅ Upload ho gaya: ${title}\n${where}`, { uploaded: { id: saved.id, label: title, href } });
      return true;
    } catch (e) {
      // Said in the chat itself, so a failed upload is never mistaken for a finished one.
      add(chatId, `❌ Upload nahi hua: ${title}\n${e instanceof Error ? e.message : 'Something went wrong.'}\nDobara bhejo.`);
      return false;
    }
  };

  const undo = async (chatId: string, messageId: string, id: string) => {
    setBusy(true);
    try {
      await deleteMaterial(id);
      change(chatId, messageId, (m) => ({ ...m, uploaded: undefined, text: `${m.text}\nHata diya gaya.` }));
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
    const chatId = activeId;
    const turns = [...messages.map((m) => ({ role: m.role, text: m.text })), { role: 'user' as const, text }];
    add(chatId, file ? `${text}\n📎 ${file.name}` : text, { role: 'user' });
    setInput('');
    setThinkingIn(chatId);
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
      add(chatId, answer.reply || 'Ye check kar lo.', { actions: drafts, options: answer.options });
      let done = drafts.length > 0;
      if (uploads.length) {
        if (!file) add(chatId, 'Pehle 📎 se file lagao, phir batao kahan daalni hai.');
        else for (const material of mergeSections(uploads.map((u) => rec(u.material)))) done = (await upload(chatId, material, file)) || done;
      } else if (file && !drafts.length) {
        add(chatId, '⚠️ Ye file abhi upload nahi hui hai. Subject aur folder likhkar bhejo, jaise "OMP important question me daal do".');
      }
      if (done) clearFile();
    } catch (e) {
      problem(e);
    } finally {
      setThinkingIn(null);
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

  const history = (onClose?: () => void) => (
    <History chats={chats} activeId={activeId} onNew={() => open(newId())} onOpen={open} onDelete={removeChat} onClose={onClose} />
  );
  const iconButton = 'rounded-lg p-2 text-ink hover:bg-panel-alt';

  return (
    <DashboardLayout role="admin">
      <div className="flex h-[calc(100dvh-14rem)] min-h-[30rem] gap-4 md:h-[calc(100dvh-8rem)]">
        <aside className="hidden w-60 shrink-0 lg:block">{history()}</aside>
        {drawer && (
          <div className="fixed inset-0 z-50 flex bg-black/60 lg:hidden">
            <div className="h-full w-72 max-w-[85%] p-2">{history(() => setDrawer(false))}</div>
            <button type="button" className="flex-1" aria-label="Close chat list" onClick={() => setDrawer(false)} />
          </div>
        )}

        <div className="flex min-w-0 flex-1 flex-col gap-3">
          <div className="flex items-center gap-2">
            <button type="button" className={`${iconButton} lg:hidden`} aria-label="Past chats" onClick={() => setDrawer(true)}>
              <HistoryIcon className="h-5 w-5" aria-hidden="true" />
            </button>
            <div className="min-w-0 flex-1">
              <h1 className="flex items-center gap-2 text-xl font-black text-ink">
                <Sparkles className="h-5 w-5 text-accent" aria-hidden="true" />
                AI
              </h1>
              <p className="truncate text-xs text-muted">
                Students abhi dekh rahe hain: {!data ? '…' : showing ? `Exam timetable (${showing.title})` : 'Daily classes'}
              </p>
            </div>
            <button type="button" className={`${button} flex items-center gap-1.5`} aria-pressed={live} onClick={() => setLive((v) => !v)}>
              <ListChecks className="h-4 w-4" aria-hidden="true" /> {live ? 'Chat' : 'Live now'}
            </button>
            <button type="button" className={iconButton} aria-label="New chat" title="New chat" onClick={() => open(newId())}>
              <SquarePen className="h-5 w-5" aria-hidden="true" />
            </button>
          </div>

          {status && (
            <p role="status" className={`rounded-xl border px-4 py-2.5 text-sm font-semibold ${status.ok ? 'border-emerald-400/50 text-emerald-500' : 'border-red-400/50 text-red-500'}`}>
              {status.text}
            </p>
          )}

        {live && data ? (
          <div className="min-h-0 flex-1 overflow-y-auto">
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
                <button type="button" className={button} onClick={() => edit({ type: 'exam', exam: e })}>Edit</button>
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
                      <button type="button" className={button} onClick={() => edit({ type: 'classes', section: s, table })}>Edit</button>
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
          </div>
        ) : (
          <section className="flex min-h-0 flex-1 flex-col gap-3" aria-label="Chat with AI">
            <div ref={scroller} className="min-h-0 flex-1 overflow-y-auto">
              <div className="flex min-h-full flex-col justify-end gap-4 py-1">
                {messages.length === 0 && (
                  <div className="my-auto space-y-4 text-center">
                    <Sparkles className="mx-auto h-9 w-9 text-accent" aria-hidden="true" />
                    <h2 className="text-lg font-black text-ink">Kya update karna hai?</h2>
                    <p className="mx-auto max-w-md text-sm text-muted">
                      Likho, ya photo / PDF bhejo. File ke saath batao kahan daalni hai, wahi upload ho jayegi. Baaki cheezein Publish dabane par live hoti hain.
                    </p>
                    <div className="flex justify-center">
                      <Chips items={STARTERS} onPick={send} />
                    </div>
                  </div>
                )}

                {messages.map((m) => (
                  <div key={`${activeId}-${m.id}`} className="space-y-3">
                    <Bubble
                      role={m.role}
                      text={m.text}
                      tool={
                        m.role === 'user'
                          ? { label: 'Dobara likho', icon: <CornerUpLeft className="h-4 w-4" />, onClick: () => { setInput(m.text.split('\n📎')[0]); textBox.current?.focus(); } }
                          : { label: 'Copy', icon: <Copy className="h-4 w-4" />, onClick: () => { navigator.clipboard?.writeText(m.text).catch(() => {}); } }
                      }
                    />
                    {m.actions?.map((a, i) => {
                      const found = !m.closed?.includes(i) && action(a);
                      return found ? <div key={i}>{found.render(() => change(activeId, m.id, (x) => ({ ...x, closed: [...(x.closed ?? []), i] })))}</div> : null;
                    })}
                    {m.uploaded && (
                      <div className="flex flex-wrap gap-2">
                        {m.uploaded.href && (
                          <Link href={m.uploaded.href} className={button}>
                            Student page par dekho
                          </Link>
                        )}
                        <button type="button" className={button} disabled={busy} onClick={() => undo(activeId, m.id, m.uploaded!.id)}>
                          Undo upload
                        </button>
                      </div>
                    )}
                  </div>
                ))}

                {last?.role === 'assistant' && last.options && !thinking && <Chips items={last.options} onPick={send} />}
                {thinkingIn === activeId && (
                  <p className="flex items-center gap-2 text-sm text-muted">
                    <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" /> Soch raha hu…
                  </p>
                )}
              </div>
            </div>

            <form
              className="rounded-xl border-2 border-ink bg-panel p-1.5"
              onSubmit={(e) => {
                e.preventDefault();
                send(input);
              }}
            >
              {file && (
                <p className="m-1 flex w-fit max-w-full items-center gap-2 rounded-full border border-line px-3 py-1.5 text-xs text-ink">
                  <Paperclip className="h-3.5 w-3.5 shrink-0" aria-hidden="true" /> <span className="truncate">{file.name}</span>
                  <button type="button" aria-label="Remove file" onClick={clearFile}>
                    <X className="h-3.5 w-3.5" aria-hidden="true" />
                  </button>
                </p>
              )}
              <div className="flex items-center gap-1">
                <input ref={textBox} aria-label="Message" className="min-w-0 flex-1 bg-transparent px-3 py-2.5 text-sm text-ink outline-none placeholder:text-muted" placeholder="Type a new message here" value={input} onChange={(e) => setInput(e.target.value)} />
                <input ref={fileInput} type="file" hidden accept={ACCEPT_ATTR} onChange={(e) => setFile(e.target.files?.[0] ?? null)} />
                <button type="button" aria-label="Attach file" className={iconButton} onClick={() => fileInput.current?.click()}>
                  <Paperclip className="h-5 w-5" aria-hidden="true" />
                </button>
                <VoiceButton
                  key={activeId}
                  disabled={thinking}
                  onText={(heard) => send(`${input} ${heard}`.trim())}
                  onError={(text) => setStatus({ ok: false, text })}
                />
                <EmojiButton onPick={(emoji) => setInput((v) => v + emoji)} />
                <button type="submit" aria-label="Send" className={`${iconButton} disabled:opacity-40`} disabled={thinking || (!input.trim() && !file)}>
                  <Send className="h-5 w-5" aria-hidden="true" />
                </button>
              </div>
            </form>
          </section>
        )}
        </div>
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
