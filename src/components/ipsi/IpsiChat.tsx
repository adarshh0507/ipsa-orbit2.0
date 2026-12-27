'use client';

import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  ArrowUp,
  Bell,
  BookOpen,
  CalendarDays,
  Camera,
  Check,
  Copy,
  ImagePlus,
  Lightbulb,
  RotateCcw,
  Square,
  SquareCheckBig,
  X,
} from 'lucide-react';
import type { LucideIcon } from 'lucide-react';
import { useAuth } from '@/context/AuthContext';
import { collectIpsiData } from '@/lib/ipsi/clientData';
import { detectLang, localAnswer } from '@/lib/ipsi/localAnswer';
import { prepareImage } from '@/lib/ipsi/image';
import { IpsiAvatar } from './IpsiAvatar';
import { IpsiMarkdown } from './IpsiMarkdown';

// IPSI: the floating campus companion. A round launcher sits at the corner of every student page.
// Tapping it opens the chat: a card on desktop, a full-screen sheet on phones.
//
// Answers come from /api/ipsi (Claude) and arrive word by word. If the AI service cannot be reached,
// IPSI switches to offline mode and still answers dates, classes, notes, assignments and notices.

interface ChatMessage {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  ts: number;
  /** Answered by the built-in offline engine instead of the AI */
  offline?: boolean;
  /** The answer did not arrive completely */
  failed?: boolean;
  /** Photo attached by the student, as a data URL. Kept in memory only, never saved. */
  image?: string;
  /** This message had a photo (remembered after a reload, when the photo itself is gone) */
  hadImage?: boolean;
}

interface Suggestion {
  icon: LucideIcon;
  label: string;
  prompt: string;
}

const MAX_INPUT = 1000;
const PHOTO_PROMPT = 'Solve the question in this photo.';
const STORAGE_PREFIX = 'ipsi:chat:v1:';
const TEASER_FLAG = 'ipsi:teaser-seen';
const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];

const QUICK: { label: string; prompt: string }[] = [
  { label: 'Aaj ki classes', prompt: 'Aaj kaunsi classes hain?' },
  { label: 'Kal ki classes', prompt: 'Kal ka timetable batao' },
  { label: 'Assignments', prompt: 'Mere pending assignments kaun se hain?' },
  { label: 'Notices', prompt: 'Latest announcements kya hain?' },
];

// Six starter questions. One of them uses a date a little way ahead, so the "any date" skill is visible.
function buildSuggestions(nowMs: number): Suggestion[] {
  const ahead = new Date(nowMs + 10 * 86_400_000);
  const istShifted = new Date(ahead.getTime() + 5.5 * 3_600_000);
  const sample = `${istShifted.getUTCDate()} ${MONTHS[istShifted.getUTCMonth()]}`;
  return [
    { icon: CalendarDays, label: 'Aaj ki classes', prompt: 'Aaj kaunsi classes hain?' },
    { icon: CalendarDays, label: 'Kisi bhi date ki class', prompt: `${sample} ko kaun sa din hai aur kaunsi classes hain?` },
    { icon: SquareCheckBig, label: 'Pending assignments', prompt: 'What assignments are pending for me?' },
    { icon: Lightbulb, label: 'Simple me samjhao', prompt: 'Eigenvalues aur eigenvectors simple language me samjhao' },
    { icon: BookOpen, label: 'PPS ke notes', prompt: 'PPS (C programming) ke notes kahan milenge?' },
    { icon: Bell, label: 'Latest notices', prompt: 'Any new announcements for me?' },
  ];
}

function greetingFor(hourIst: number): string {
  if (hourIst < 5) return 'Hello, night owl';
  if (hourIst < 12) return 'Good morning';
  if (hourIst < 17) return 'Good afternoon';
  if (hourIst < 21) return 'Good evening';
  return 'Hello, night owl';
}

const hourInIst = (ms: number) => new Date(ms + 5.5 * 3_600_000).getUTCHours();

const timeLabel = (ms: number) =>
  new Date(ms).toLocaleTimeString('en-IN', { hour: 'numeric', minute: '2-digit', timeZone: 'Asia/Kolkata' });

// Cut a string without splitting an emoji in half.
function safeSlice(text: string, end: number): string {
  if (end >= text.length) return text;
  const code = text.charCodeAt(end);
  return text.slice(0, code >= 0xdc00 && code <= 0xdfff ? end + 1 : end);
}

async function typewriter(full: string, signal: AbortSignal, onText: (t: string) => void): Promise<boolean> {
  const step = Math.max(2, Math.ceil(full.length / 80));
  for (let i = step; i < full.length + step; i += step) {
    if (signal.aborted) return false;
    onText(safeSlice(full, i));
    await new Promise((r) => setTimeout(r, 16));
  }
  return true;
}

const RATE_LIMIT_TEXT = {
  en: 'IPSI is getting a lot of questions right now. Please try again in a minute. 🚀',
  hinglish: 'IPSI ko abhi bahut saare sawal mil rahe hain. Ek minute baad dobara try karo. 🚀',
  hi: 'IPSI को अभी बहुत सारे सवाल मिल रहे हैं। एक मिनट बाद फिर कोशिश करो। 🚀',
} as const;

const PHOTO_FAILED_TEXT = {
  en: 'I could not read your photo just now. Please try again in a moment.',
  hinglish: 'Abhi main tumhari photo read nahi kar payi. Thodi der me dobara try karo.',
  hi: 'अभी मैं आपकी फ़ोटो पढ़ नहीं पाई। थोड़ी देर में फिर कोशिश करें।',
} as const;

const CUT_OFF_TEXT = {
  en: '*(The connection dropped before I finished.)*',
  hinglish: '*(Connection beech me toot gaya, main bol hi rahi thi.)*',
  hi: '*(कनेक्शन बीच में टूट गया।)*',
} as const;

let idCounter = 0;
const nextId = () => `m${Date.now().toString(36)}${(idCounter++).toString(36)}`;

class HttpFailure extends Error {
  constructor(public status: number, public code: string) {
    super(code);
  }
}

export const IpsiChat: React.FC = () => {
  const { user, section } = useAuth();
  const storageKey = `${STORAGE_PREFIX}${user?.id ?? 'guest'}`;
  const firstName = user?.full_name?.trim().split(/\s+/)[0] || 'Explorer';

  const [open, setOpen] = useState(false);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [loadedKey, setLoadedKey] = useState<string | null>(null);
  const [input, setInput] = useState('');
  const [phase, setPhase] = useState<'idle' | 'thinking' | 'streaming'>('idle');
  const [teaser, setTeaser] = useState(false);
  const [welcome, setWelcome] = useState<{ hour: number; suggestions: Suggestion[] }>({
    hour: 12,
    suggestions: buildSuggestions(0),
  });
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [photo, setPhoto] = useState<string | null>(null);
  const [photoError, setPhotoError] = useState('');
  const [preparing, setPreparing] = useState(false);

  const abortRef = useRef<AbortController | null>(null);
  const listRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLTextAreaElement>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  const cameraRef = useRef<HTMLInputElement>(null);
  // Goes up whenever a waiting photo is thrown away, so a slow resize cannot bring it back.
  const photoRun = useRef(0);
  const stickRef = useRef(true);

  const busy = phase !== 'idle';

  // A different person signed in on this device: start from their own history.
  if (loadedKey !== null && loadedKey !== storageKey) {
    setLoadedKey(null);
    setMessages([]);
    setOpen(false);
    setPhoto(null);
    setPhotoError('');
  }

  const openChat = useCallback(() => {
    const now = Date.now();
    setWelcome({ hour: hourInIst(now), suggestions: buildSuggestions(now) });
    if (loadedKey !== storageKey) {
      let restored: ChatMessage[] = [];
      try {
        const parsed = JSON.parse(localStorage.getItem(storageKey) ?? '[]');
        if (Array.isArray(parsed)) {
          restored = parsed
            .filter((m) => m && (m.role === 'user' || m.role === 'assistant') && typeof m.content === 'string' && m.content)
            .slice(-30)
            .map((m, i) => ({
              id: `r${i}`,
              role: m.role,
              content: String(m.content).slice(0, 6000),
              ts: typeof m.ts === 'number' ? m.ts : now,
              offline: m.offline === true,
              hadImage: m.hadImage === true,
            }));
        }
      } catch {
        /* a broken saved chat is simply ignored */
      }
      setMessages(restored);
      setLoadedKey(storageKey);
    }
    stickRef.current = true;
    setTeaser(false);
    setOpen(true);
  }, [loadedKey, storageKey]);

  const closeChat = useCallback(() => setOpen(false), []);

  // The little "Hi, I'm IPSI" speech bubble: once per browser session, a few seconds after the page loads.
  useEffect(() => {
    let seen = true;
    try {
      seen = Boolean(sessionStorage.getItem(TEASER_FLAG));
    } catch {
      /* storage blocked: stay quiet */
    }
    if (seen) return;
    let hideTimer: ReturnType<typeof setTimeout> | undefined;
    const showTimer = setTimeout(() => {
      try {
        sessionStorage.setItem(TEASER_FLAG, '1');
      } catch {
        /* ignore */
      }
      setTeaser(true);
      hideTimer = setTimeout(() => setTeaser(false), 9000);
    }, 3000);
    return () => {
      clearTimeout(showTimer);
      if (hideTimer) clearTimeout(hideTimer);
    };
  }, []);

  // Save the conversation once an answer has finished (not on every word).
  useEffect(() => {
    if (loadedKey !== storageKey || phase !== 'idle') return;
    try {
      const keep = messages.filter((m) => m.content).slice(-30).map(({ role, content, ts, offline, image, hadImage }) => ({ role, content, ts, offline, hadImage: hadImage || Boolean(image) }));
      localStorage.setItem(storageKey, JSON.stringify(keep));
    } catch {
      /* storage can be full or blocked */
    }
  }, [messages, phase, loadedKey, storageKey]);

  // Keep the newest words in view, unless the student has scrolled up to read.
  useEffect(() => {
    const el = listRef.current;
    if (open && el && stickRef.current) el.scrollTo({ top: el.scrollHeight });
  }, [messages, phase, open]);

  // Phones: the sheet fills the screen, so the page behind it should not scroll. Esc closes the chat.
  useEffect(() => {
    if (!open) return;
    const small = window.matchMedia('(max-width: 767px)').matches;
    const previous = document.body.style.overflow;
    if (small) document.body.style.overflow = 'hidden';
    else window.setTimeout(() => inputRef.current?.focus(), 80);
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false);
    };
    document.addEventListener('keydown', onKey);
    return () => {
      document.body.style.overflow = previous;
      document.removeEventListener('keydown', onKey);
    };
  }, [open]);

  // Leaving the page cancels any answer still on its way.
  useEffect(() => () => abortRef.current?.abort(), []);

  const send = useCallback(
    async (raw: string, base?: ChatMessage[], image?: string) => {
      const text = raw.trim().slice(0, MAX_INPUT) || (image ? PHOTO_PROMPT : '');
      if (!text || busy) return;

      const history = (base ?? messages).filter((m) => !m.failed);
      const userMsg: ChatMessage = { id: nextId(), role: 'user', content: text, ts: Date.now(), image };
      const replyId = nextId();
      setMessages([...history, userMsg, { id: replyId, role: 'assistant', content: '', ts: Date.now() }]);
      // A retry or a quick question must not wipe what is waiting in the box.
      if (!base) setInput('');
      if (inputRef.current) inputRef.current.style.height = 'auto';
      setPhase('thinking');
      stickRef.current = true;

      const controller = new AbortController();
      abortRef.current = controller;
      const patch = (change: Partial<ChatMessage>) =>
        setMessages((prev) => prev.map((m) => (m.id === replyId ? { ...m, ...change } : m)));

      const data = collectIpsiData(section, firstName === 'Explorer' ? '' : firstName, user?.id);
      const lang = detectLang(text);
      let received = '';

      try {
        // Only the newest photo goes along, so follow-up questions about it still work.
        const sent = [...history, userMsg];
        const photoId = [...sent].reverse().find((m) => m.image)?.id;

        const res = await fetch('/api/ipsi', {
          method: 'POST',
          headers: { 'content-type': 'application/json' },
          body: JSON.stringify({
            messages: sent.map(({ id, role, content, image: url }) => ({
              role,
              content,
              ...(url && id === photoId
                ? { image: { mimeType: 'image/jpeg', data: url.slice(url.indexOf(',') + 1) } }
                : {}),
            })),
            data,
          }),
          signal: controller.signal,
        });

        if (!res.ok || !res.body) {
          const body = (await res.json().catch(() => ({}))) as { error?: string };
          throw new HttpFailure(res.status, body.error ?? 'failed');
        }

        const reader = res.body.getReader();
        const decoder = new TextDecoder();
        for (;;) {
          const { done, value } = await reader.read();
          if (done) break;
          received += decoder.decode(value, { stream: true });
          setPhase('streaming');
          patch({ content: received });
        }
        received += decoder.decode();
        if (!received.trim()) throw new HttpFailure(502, 'empty');
        patch({ content: received, ts: Date.now() });
      } catch (err) {
        if (controller.signal.aborted) {
          // The student pressed Stop: keep what was said so far, or drop the empty bubble.
          if (received.trim()) patch({ content: received });
          else setMessages((prev) => prev.filter((m) => m.id !== replyId));
        } else if (received.trim()) {
          patch({ content: `${received}\n\n${CUT_OFF_TEXT[lang]}`, failed: true });
        } else if (err instanceof HttpFailure && err.code === 'rate_limited') {
          patch({ content: RATE_LIMIT_TEXT[lang], failed: true });
        } else if (image) {
          // The offline engine cannot see pictures; say so and offer "Try again".
          patch({ content: PHOTO_FAILED_TEXT[lang], failed: true });
        } else {
          // The AI is not reachable: answer what can be answered without it.
          const reply = localAnswer(text, { section, holidays: data.holidays });
          setPhase('streaming');
          await typewriter(reply.text, controller.signal, (t) => patch({ content: t }));
          patch({ content: reply.text, offline: true, ts: Date.now() });
        }
      } finally {
        abortRef.current = null;
        setPhase('idle');
      }
    },
    [busy, messages, section, firstName, user?.id],
  );

  const stop = () => abortRef.current?.abort();

  const clearPhoto = () => {
    photoRun.current++;
    setPhoto(null);
    setPhotoError('');
    setPreparing(false);
  };

  const onPickPhoto = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = ''; // so the same file can be picked again
    if (!file) return;
    clearPhoto();
    const run = photoRun.current;
    setPreparing(true);
    try {
      const url = await prepareImage(file);
      if (run === photoRun.current) setPhoto(url);
    } catch (err) {
      if (run === photoRun.current) setPhotoError(err instanceof Error ? err.message : 'That photo could not be opened.');
    } finally {
      if (run === photoRun.current) setPreparing(false);
    }
  };

  const submit = () => {
    if (busy || preparing || (!input.trim() && !photo)) return;
    void send(input, undefined, photo ?? undefined);
    clearPhoto();
  };

  const newChat = () => {
    abortRef.current?.abort();
    setMessages([]);
    setInput('');
    clearPhoto();
    setPhase('idle');
    stickRef.current = true;
  };

  const retry = (replyId: string) => {
    const idx = messages.findIndex((m) => m.id === replyId);
    const question = idx > 0 ? messages[idx - 1] : null;
    if (!question || question.role !== 'user') return;
    void send(question.content, messages.slice(0, idx - 1), question.image);
  };

  const copyMessage = async (m: ChatMessage) => {
    try {
      await navigator.clipboard.writeText(m.content);
      setCopiedId(m.id);
      setTimeout(() => setCopiedId((cur) => (cur === m.id ? null : cur)), 1500);
    } catch {
      /* clipboard can be blocked */
    }
  };

  const onScroll = () => {
    const el = listRef.current;
    if (el) stickRef.current = el.scrollHeight - el.scrollTop - el.clientHeight < 90;
  };

  const onInput = (e: React.ChangeEvent<HTMLTextAreaElement>) => {
    setInput(e.target.value.slice(0, MAX_INPUT));
    e.target.style.height = 'auto';
    e.target.style.height = `${Math.min(e.target.scrollHeight, 120)}px`;
  };

  const onKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing) {
      e.preventDefault();
      submit();
    }
  };

  const lastId = messages.length ? messages[messages.length - 1].id : null;

  return (
    <>
      {/* ---------------------------------------------------------------- floating launcher */}
      {!open && (
        <div className="pointer-events-none fixed bottom-[calc(5.25rem+env(safe-area-inset-bottom))] right-4 z-40 flex flex-col items-end gap-3 md:bottom-6 md:right-6">
          {teaser && (
            <div
              role="status"
              className="ipsi-pop pointer-events-auto relative max-w-[230px] rounded-2xl rounded-br-md border border-line bg-panel py-2.5 pl-3.5 pr-8 text-[13px] leading-snug text-ink-soft shadow-[var(--card-shadow)]"
            >
              <p>
                <span className="font-semibold text-ink">Hi, main IPSI hu! 🚀</span>
                <br />
                Classes, notes ya doubts, kuch bhi poocho.
              </p>
              <button
                type="button"
                onClick={() => setTeaser(false)}
                aria-label="Dismiss"
                className="absolute right-1.5 top-1.5 rounded-full p-1 text-muted hover:text-ink"
              >
                <X className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
            </div>
          )}

          <button
            type="button"
            onClick={openChat}
            aria-label="Chat with IPSI, your campus companion"
            className="ipsi-launch-in pointer-events-auto group relative h-[72px] w-[72px] rounded-full outline-none focus-visible:ring-4 focus-visible:ring-accent/40"
          >
            <span aria-hidden="true" className="ipsi-ring absolute inset-0 rounded-full bg-accent/40" />
            <span className="ipsi-bob ipsi-launcher relative block h-full w-full rounded-full bg-gradient-to-br from-accent-2 via-accent to-accent-strong p-[3px] shadow-[0_10px_28px_rgba(69,97,168,0.45)] transition-transform duration-200 group-hover:scale-105 group-active:scale-95">
              <span className="block h-full w-full ipsi-face overflow-hidden rounded-full bg-gradient-to-b from-[#d9e5ff] to-[#93abe6]">
                <img
                  src="/ipsi/ipsi-avatar.webp"
                  alt=""
                  width={256}
                  height={256}
                  draggable={false}
                  className="h-full w-full scale-[1.12] select-none object-cover"
                />
              </span>
              <span
                aria-hidden="true"
                className="absolute bottom-0.5 right-0.5 h-4 w-4 rounded-full border-2 border-panel bg-emerald-400"
              />
            </span>
          </button>
        </div>
      )}

      {/* ---------------------------------------------------------------- chat window */}
      {open && (
        <div
          role="dialog"
          aria-label="IPSI, your campus companion"
          className="ipsi-sheet fixed inset-x-0 top-0 z-50 flex h-[100dvh] flex-col overflow-hidden bg-panel text-ink md:inset-x-auto md:bottom-6 md:right-6 md:top-auto md:h-[min(680px,calc(100dvh-3rem))] md:w-[410px] md:rounded-[28px] md:border md:border-line md:shadow-[0_24px_70px_rgba(0,0,0,0.5)]"
        >
          {/* header */}
          <header className="relative shrink-0 overflow-hidden bg-gradient-to-r from-accent-strong to-accent-2 px-4 pb-3.5 pt-[max(0.9rem,env(safe-area-inset-top))] text-on-accent">
            <span aria-hidden="true" className="ipsi-twinkle absolute right-24 top-3 text-sm">✦</span>
            <span aria-hidden="true" style={{ animationDelay: '1.1s' }} className="ipsi-twinkle absolute right-40 top-9 text-[10px]">✦</span>
            <span aria-hidden="true" style={{ animationDelay: '2s' }} className="ipsi-twinkle absolute left-1/2 top-2 text-[11px]">✦</span>
            <div className="relative flex items-center gap-3">
              <div className="relative">
                <IpsiAvatar size={46} ring={false} className="border-2 border-on-accent/30" />
                <span aria-hidden="true" className="absolute -bottom-0.5 -right-0.5 h-3.5 w-3.5 rounded-full border-2 border-accent-strong bg-emerald-400" />
              </div>
              <div className="min-w-0 flex-1">
                <h2 className="font-display text-lg font-bold leading-tight">IPSI</h2>
                <p className="truncate text-[12px] font-medium opacity-80">Your campus companion · {section}</p>
              </div>
              <button
                type="button"
                onClick={newChat}
                disabled={messages.length === 0 && !busy}
                aria-label="Start a new chat"
                title="New chat"
                className="flex h-10 w-10 items-center justify-center rounded-full bg-on-accent/10 transition hover:bg-on-accent/20 disabled:opacity-40"
              >
                <RotateCcw className="h-4 w-4" aria-hidden="true" />
              </button>
              <button
                type="button"
                onClick={closeChat}
                aria-label="Close chat"
                className="flex h-10 w-10 items-center justify-center rounded-full bg-on-accent/10 transition hover:bg-on-accent/20"
              >
                <X className="h-[18px] w-[18px]" aria-hidden="true" />
              </button>
            </div>
          </header>

          {/* conversation */}
          <div
            ref={listRef}
            onScroll={onScroll}
            role="log"
            aria-live="polite"
            aria-label="Conversation with IPSI"
            className="ipsi-scroll min-h-0 flex-1 overflow-y-auto bg-page/60 px-4 py-4"
          >
            {messages.length === 0 ? (
              <div className="flex flex-col items-center text-center">
                <div className="relative mt-1 h-[176px] w-[190px]">
                  <div aria-hidden="true" className="absolute inset-x-6 bottom-1 top-10 rounded-full bg-accent/25 blur-3xl" />
                  <div
                    aria-hidden="true"
                    className="ipsi-orbit absolute left-1/2 top-1/2 h-[168px] w-[168px] -translate-x-1/2 -translate-y-1/2 rounded-full border border-dashed border-accent/45"
                  >
                    <span className="absolute -top-1.5 left-1/2 h-3 w-3 -translate-x-1/2 rounded-full bg-accent shadow-[0_0_12px_var(--accent)]" />
                  </div>
                  <span aria-hidden="true" className="ipsi-twinkle absolute left-1 top-8 text-lg text-accent-2">✦</span>
                  <span aria-hidden="true" style={{ animationDelay: '1.2s' }} className="ipsi-twinkle absolute right-0 top-4 text-sm text-accent">✦</span>
                  <span aria-hidden="true" style={{ animationDelay: '2.1s' }} className="ipsi-twinkle absolute bottom-6 right-2 text-xs text-accent-2">✦</span>
                  <img
                    src="/ipsi/ipsi-full.webp"
                    alt="IPSI, an astronaut girl in a white and orange spacesuit, saluting with a toy space shuttle in her hand"
                    width={400}
                    height={560}
                    draggable={false}
                    className="ipsi-float relative mx-auto h-full w-auto select-none drop-shadow-[0_14px_16px_rgba(0,0,0,0.35)]"
                  />
                </div>

                <h3 className="mt-2 font-display text-[22px] font-bold leading-tight text-ink">
                  {greetingFor(welcome.hour)}, {firstName}! <span className="ipsi-wave">👋</span>
                </h3>
                <p className="mt-1.5 max-w-[300px] text-[13.5px] leading-relaxed text-muted">
                  Main <b className="text-ink">IPSI</b> hu, tumhari campus companion. Classes, notes, assignments ya koi bhi doubt
                  poocho: English, हिंदी ya Hinglish me.
                </p>

                <div className="mt-4 grid w-full grid-cols-2 gap-2">
                  {welcome.suggestions.map((s, i) => {
                    const Icon = s.icon;
                    return (
                      <button
                        key={s.label}
                        type="button"
                        onClick={() => void send(s.prompt, [])}
                        style={{ animationDelay: `${120 + i * 70}ms` }}
                        className="ipsi-pop group flex items-center gap-2.5 rounded-2xl border border-line bg-panel px-3 py-2.5 text-left text-[12.5px] font-semibold leading-snug text-ink-soft transition hover:-translate-y-0.5 hover:border-accent/60 hover:bg-accent/10 hover:text-ink"
                      >
                        <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-accent/15 text-accent transition group-hover:bg-accent group-hover:text-on-accent">
                          <Icon className="h-4 w-4" aria-hidden="true" />
                        </span>
                        <span>{s.label}</span>
                      </button>
                    );
                  })}
                </div>
              </div>
            ) : (
              <ul className="space-y-4">
                {messages.map((m) => {
                  const isLast = m.id === lastId;
                  const typingNow = m.role === 'assistant' && isLast && phase === 'thinking' && !m.content;
                  const streamingNow = m.role === 'assistant' && isLast && phase === 'streaming';

                  if (m.role === 'user') {
                    return (
                      <li key={m.id} className="ipsi-pop flex justify-end">
                        <div className="max-w-[85%]">
                          {m.image ? (
                            <img src={m.image} alt="Photo you sent" className="mb-1.5 ml-auto max-h-48 rounded-2xl border border-line object-contain" />
                          ) : (
                            m.hadImage && <p className="mb-1 pr-1 text-right text-[11px] text-muted">📷 Photo (not saved)</p>
                          )}
                          <p className="whitespace-pre-wrap break-words rounded-2xl rounded-tr-md bg-gradient-to-br from-accent-strong to-accent-2 px-4 py-2.5 text-[14.5px] leading-relaxed text-on-accent shadow-sm">
                            {m.content}
                          </p>
                          <p className="mt-1 pr-1 text-right text-[10.5px] text-muted">{timeLabel(m.ts)}</p>
                        </div>
                      </li>
                    );
                  }

                  return (
                    <li key={m.id} className="ipsi-pop flex items-start gap-2.5">
                      <IpsiAvatar size={30} className="mt-0.5" />
                      <div className="min-w-0 max-w-[88%]">
                        <div className="rounded-2xl rounded-tl-md border border-line bg-panel px-4 py-3 shadow-sm">
                          {typingNow ? (
                            <div className="flex h-5 items-center gap-1.5" aria-label="IPSI is typing">
                              {[0, 1, 2].map((d) => (
                                <span
                                  key={d}
                                  style={{ animationDelay: `${d * 0.16}s` }}
                                  className="ipsi-dot h-2 w-2 rounded-full bg-accent"
                                />
                              ))}
                            </div>
                          ) : (
                            <IpsiMarkdown text={m.content} caret={streamingNow} />
                          )}
                        </div>

                        {!typingNow && !streamingNow && (
                          <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 pl-1 text-[10.5px] text-muted">
                            <span>{timeLabel(m.ts)}</span>
                            {m.offline && (
                              <span className="rounded-full border border-line px-2 py-0.5 font-semibold" title="The AI could not be reached, so this answer came from IPSI's built-in offline brain.">
                                Offline mode
                              </span>
                            )}
                            <button
                              type="button"
                              onClick={() => void copyMessage(m)}
                              className="flex items-center gap-1 rounded-md hover:text-ink"
                              aria-label="Copy answer"
                            >
                              {copiedId === m.id ? <Check className="h-3 w-3 text-accent" aria-hidden="true" /> : <Copy className="h-3 w-3" aria-hidden="true" />}
                              {copiedId === m.id ? 'Copied' : 'Copy'}
                            </button>
                            {m.failed && !busy && (
                              <button
                                type="button"
                                onClick={() => retry(m.id)}
                                className="flex items-center gap-1 rounded-md font-semibold text-accent hover:underline"
                              >
                                <RotateCcw className="h-3 w-3" aria-hidden="true" />
                                Try again
                              </button>
                            )}
                          </div>
                        )}
                      </div>
                    </li>
                  );
                })}
              </ul>
            )}
          </div>

          {/* composer */}
          <div className="shrink-0 border-t border-line bg-panel px-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] pt-2.5">
            {messages.length > 0 && !busy && (
              <div className="ipsi-scroll -mx-1 mb-2 flex gap-2 overflow-x-auto px-1 pb-1">
                {QUICK.map((q) => (
                  <button
                    key={q.label}
                    type="button"
                    onClick={() => void send(q.prompt, messages)}
                    className="shrink-0 rounded-full border border-line bg-panel-alt px-3 py-1.5 text-[12px] font-semibold text-ink-soft transition hover:border-accent/60 hover:text-accent"
                  >
                    {q.label}
                  </button>
                ))}
              </div>
            )}

            {(photo || preparing) && (
              <div className="mb-2 flex items-center gap-2.5 text-[12px] text-muted">
                {photo && <img src={photo} alt="Photo ready to send" className="h-16 w-16 rounded-xl border border-line object-cover" />}
                <span>{preparing ? 'Preparing photo…' : 'Photo ready. Add a note, or just press send.'}</span>
                <button type="button" onClick={clearPhoto} aria-label="Remove photo" className="ml-auto rounded-full p-2 hover:text-ink">
                  <X className="h-4 w-4" aria-hidden="true" />
                </button>
              </div>
            )}
            {photoError && (
              <p role="alert" className="mb-2 text-[12px] font-semibold text-accent">
                {photoError}
              </p>
            )}

            <form
              onSubmit={(e: React.FormEvent) => {
                e.preventDefault();
                submit();
              }}
              className="flex items-end gap-2 rounded-[22px] border border-line bg-panel-alt py-1.5 pl-1.5 pr-1.5 transition focus-within:border-accent/70 focus-within:ring-2 focus-within:ring-accent/20"
            >
              <input ref={fileRef} type="file" accept="image/*" onChange={onPickPhoto} className="hidden" />
              <button
                type="button"
                onClick={() => fileRef.current?.click()}
                aria-label="Upload a photo of your question"
                title="Upload photo"
                className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full text-muted transition hover:bg-accent/10 hover:text-accent"
              >
                <ImagePlus className="h-5 w-5" aria-hidden="true" />
              </button>
              {/* "capture" opens the back camera on phones. Computers ignore it, so the button is only shown on touch screens. */}
              <input ref={cameraRef} type="file" accept="image/*" capture="environment" onChange={onPickPhoto} className="hidden" />
              <button
                type="button"
                onClick={() => cameraRef.current?.click()}
                aria-label="Take a photo of your question"
                title="Take photo"
                className="-ml-2 hidden h-10 w-10 shrink-0 items-center justify-center rounded-full text-muted transition hover:bg-accent/10 hover:text-accent pointer-coarse:flex"
              >
                <Camera className="h-5 w-5" aria-hidden="true" />
              </button>
              <label htmlFor="ipsi-input" className="sr-only">
                Message IPSI
              </label>
              <textarea
                id="ipsi-input"
                ref={inputRef}
                value={input}
                onChange={onInput}
                onKeyDown={onKeyDown}
                rows={1}
                maxLength={MAX_INPUT}
                placeholder={photo ? 'Add a note (optional)' : 'Ask IPSI… / poocho'}
                className="max-h-[120px] min-h-[36px] flex-1 resize-none bg-transparent py-2 text-base leading-snug text-ink outline-none placeholder:text-muted md:text-[14.5px]"
              />
              {busy ? (
                <button
                  type="button"
                  onClick={stop}
                  aria-label="Stop answering"
                  className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-ink text-page transition hover:opacity-85"
                >
                  <Square className="h-3.5 w-3.5 fill-current" aria-hidden="true" />
                </button>
              ) : (
                <button
                  type="submit"
                  disabled={preparing || (!input.trim() && !photo)}
                  aria-label="Send message"
                  className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-accent-strong to-accent-2 text-on-accent shadow-sm transition enabled:hover:scale-105 enabled:active:scale-95 disabled:opacity-40"
                >
                  <ArrowUp className="h-[18px] w-[18px]" strokeWidth={2.6} aria-hidden="true" />
                </button>
              )}
            </form>
            <p className="mt-1.5 text-center text-[10.5px] text-muted">
              IPSI can make mistakes. Check important dates on the Timetable page.
            </p>
          </div>
        </div>
      )}
    </>
  );
};
