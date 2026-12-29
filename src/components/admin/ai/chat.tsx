'use client';

import React, { useEffect, useState } from 'react';
import { MessageSquare, Plus, Smile, Sparkles, Trash2, X } from 'lucide-react';

export interface Message {
  id: string;
  role: 'user' | 'assistant';
  text: string;
  options?: string[];
  actions?: Record<string, unknown>[];
  closed?: number[]; // draft cards already published or discarded
  uploaded?: { id: string; label: string };
}

export interface Chat {
  id: string;
  title: string;
  messages: Message[];
}

const KEY = 'ipsa-orbit-ai-chats';
const KEEP = 30;

export const newId = () => `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 8)}`;

// Past chats stay in this browser only. A new, empty chat is opened on every visit.
export function useChats() {
  const [chats, setChats] = useState<Chat[]>([]);
  const [loaded, setLoaded] = useState(false);

  useEffect(() => {
    Promise.resolve().then(() => {
      let saved: Chat[] = [];
      try {
        const raw = JSON.parse(localStorage.getItem(KEY) ?? '[]');
        if (Array.isArray(raw)) saved = raw.filter((c) => c && typeof c.id === 'string' && Array.isArray(c.messages));
      } catch {}
      setChats((now) => [...now, ...saved]);
      setLoaded(true);
    });
  }, []);

  useEffect(() => {
    if (!loaded) return;
    try {
      localStorage.setItem(KEY, JSON.stringify(chats.slice(0, KEEP)));
    } catch {}
  }, [chats, loaded]);

  // Adds to the chat it belongs to, even if another one is on screen by then.
  const append = (chatId: string, message: Message) =>
    setChats((list) => {
      const found = list.find((c) => c.id === chatId);
      const chat = found ?? { id: chatId, title: message.text.split('\n')[0].slice(0, 60), messages: [] };
      return [{ ...chat, messages: [...chat.messages, message] }, ...list.filter((c) => c.id !== chatId)];
    });

  const change = (chatId: string, messageId: string, update: (m: Message) => Message) =>
    setChats((list) => list.map((c) => (c.id === chatId ? { ...c, messages: c.messages.map((m) => (m.id === messageId ? update(m) : m)) } : c)));

  const remove = (chatId: string) => setChats((list) => list.filter((c) => c.id !== chatId));

  return { chats, append, change, remove };
}

export function History({ chats, activeId, onNew, onOpen, onDelete, onClose }: {
  chats: Chat[];
  activeId: string;
  onNew: () => void;
  onOpen: (id: string) => void;
  onDelete: (chat: Chat) => void;
  onClose?: () => void;
}) {
  return (
    <div
      className="flex h-full w-full flex-col gap-3 rounded-2xl border border-[#1e2436] bg-[#050816] p-3 text-[#f1f5f9]"
      style={{ backgroundImage: 'linear-gradient(#10162a 1px, transparent 1px), linear-gradient(90deg, #10162a 1px, transparent 1px)', backgroundSize: '40px 40px' }}
    >
      <div className="flex items-center gap-2">
        <button type="button" onClick={onNew} className="flex flex-1 items-center justify-center gap-2 rounded-xl border border-[#475069] bg-[#050816] px-3 py-2.5 text-sm font-bold hover:bg-[#1c2236]">
          <Plus className="h-4 w-4" aria-hidden="true" /> New chat
        </button>
        {onClose && (
          <button type="button" onClick={onClose} aria-label="Close chat list" className="rounded-lg p-2 hover:bg-[#1c2236]">
            <X className="h-5 w-5" aria-hidden="true" />
          </button>
        )}
      </div>
      <ul className="min-h-0 flex-1 space-y-1.5 overflow-y-auto" aria-label="Past chats">
        {chats.length === 0 && <li className="px-2 py-4 text-center text-xs text-[#a5b0c8]">Purani chats yahan dikhengi.</li>}
        {chats.map((c) => (
          <li key={c.id} className={`flex items-center rounded-xl ${c.id === activeId ? 'bg-[#2a3352]' : 'bg-[#10162a] hover:bg-[#1c2236]'}`}>
            <button type="button" onClick={() => onOpen(c.id)} className="flex min-w-0 flex-1 items-center gap-2 px-3 py-2.5 text-left text-sm">
              <MessageSquare className="h-3.5 w-3.5 shrink-0 text-[#a5b0c8]" aria-hidden="true" />
              <span className="truncate">{c.title}</span>
            </button>
            <button type="button" onClick={() => onDelete(c)} aria-label={`Delete chat: ${c.title}`} className="rounded-lg p-2 text-[#a5b0c8] hover:text-red-400">
              <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
          </li>
        ))}
      </ul>
      <div className="rounded-xl bg-[#ffffff] px-3 py-2.5 text-[#0f172a]">
        <p className="text-[11px] text-[#475569]">Welcome back,</p>
        <p className="text-sm font-bold">Admin</p>
      </div>
    </div>
  );
}

export function Bubble({ role, text, tool }: { role: Message['role']; text: string; tool?: { label: string; icon: React.ReactNode; onClick: () => void } }) {
  const mine = role === 'user';
  return (
    <div className={`flex items-end gap-2 ${mine ? 'flex-row-reverse' : ''}`}>
      <span className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-xs font-bold ${mine ? 'bg-accent text-on-accent' : 'border border-line bg-panel text-accent'}`} aria-hidden="true">
        {mine ? 'A' : <Sparkles className="h-4 w-4" />}
      </span>
      <p className={`min-w-0 max-w-[80%] whitespace-pre-wrap break-words rounded-lg border border-line bg-panel px-4 py-3 text-sm text-ink shadow-sm ${mine ? 'border-r-4 border-r-accent' : 'border-l-4 border-l-accent'}`}>
        {text}
      </p>
      {tool && (
        <button type="button" onClick={tool.onClick} aria-label={tool.label} title={tool.label} className="shrink-0 rounded-md p-1 text-muted hover:text-accent">
          {tool.icon}
        </button>
      )}
    </div>
  );
}

const EMOJIS = ['😊', '👍', '🙏', '🎉', '📌', '📚', '📝', '📅', '⏰', '⚠️', '✅', '🔥'];

export function EmojiButton({ onPick }: { onPick: (emoji: string) => void }) {
  const [open, setOpen] = useState(false);
  return (
    <div className="relative">
      <button type="button" aria-label="Emoji" aria-expanded={open} onClick={() => setOpen((o) => !o)} className="rounded-lg p-2 text-ink hover:bg-panel-alt">
        <Smile className="h-5 w-5" aria-hidden="true" />
      </button>
      {open && (
        <div className="absolute bottom-full right-0 z-20 mb-2 grid w-52 grid-cols-4 gap-1 rounded-xl border border-line bg-panel p-2 shadow-lg">
          {EMOJIS.map((e) => (
            <button key={e} type="button" className="rounded-lg p-1.5 text-xl hover:bg-panel-alt" onClick={() => { onPick(e); setOpen(false); }}>
              {e}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
