'use client';

import React, { useState } from 'react';
import { SECTIONS } from '@/lib/timetable/published';
import { button, card, field, primary, str } from './editors';

type Save = (body: Record<string, unknown>, done: string) => Promise<boolean>;

export function NoticeCard({ initial, busy, save, onClose }: { initial: Record<string, unknown>; busy: boolean; save: Save; onClose: () => void }) {
  const [notice, setNotice] = useState({
    title: str(initial.title),
    description: str(initial.description),
    priority: initial.priority === 'urgent' ? 'urgent' : 'normal',
    target: SECTIONS.find((s) => s === initial.target) ?? 'Both',
  });
  const change = (key: string, value: string) => setNotice((n) => ({ ...n, [key]: value }));
  return (
    <section className={card}>
      <h2 className="font-bold text-ink">Check the notice</h2>
      <input aria-label="Notice title" className={field} value={notice.title} onChange={(e) => change('title', e.target.value)} />
      <textarea aria-label="Notice message" rows={4} className={field} value={notice.description} onChange={(e) => change('description', e.target.value)} />
      <div className="grid gap-3 sm:grid-cols-2">
        <select aria-label="For" className={field} value={notice.target} onChange={(e) => change('target', e.target.value)}>
          <option value="Both">DS-1 and DS-2</option>
          {SECTIONS.map((s) => <option key={s}>{s}</option>)}
        </select>
        <select aria-label="Priority" className={field} value={notice.priority} onChange={(e) => change('priority', e.target.value)}>
          <option value="normal">Normal</option>
          <option value="urgent">Urgent</option>
        </select>
      </div>
      <div className="flex gap-2">
        <button type="button" className={primary} disabled={busy} onClick={async () => (await save({ action: 'notice', notice }, 'Notice published.')) && onClose()}>Publish</button>
        <button type="button" className={button} onClick={onClose}>Discard</button>
      </div>
    </section>
  );
}

export function SimpleCard({ title, text, busy, publish, onClose }: { title: string; text: string; busy: boolean; publish: () => Promise<boolean>; onClose: () => void }) {
  return (
    <section className={card}>
      <h2 className="font-bold text-ink">{title}</h2>
      <p className="text-sm text-muted">{text}</p>
      <div className="flex gap-2">
        <button type="button" className={primary} disabled={busy} onClick={async () => (await publish()) && onClose()}>Publish</button>
        <button type="button" className={button} onClick={onClose}>Discard</button>
      </div>
    </section>
  );
}
