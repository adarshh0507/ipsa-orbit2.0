'use client';

import { useEffect, useState } from 'react';
import { applyPublishedClasses } from '../classSchedule';
import { toIst } from '../timetableLogic';
import { orbitStore } from '../store';
import { cleanPublished, DEFAULT_PUBLISHED, type Published } from './published';

const KEY = 'ipsa_published_timetable';
let memory: Published | null = null;

/** The published timetable. null until it is known, so pages do not flash an outdated one. */
export function usePublished(): Published | null {
  const [data, setData] = useState<Published | null>(memory);

  useEffect(() => {
    let alive = true;
    const use = (value: Published) => {
      memory = value;
      orbitStore.setShared(
        value.notices.map((n) => ({
          id: n.id,
          title: n.title,
          category: 'general' as const,
          description: n.description,
          date: n.date,
          target_section: n.target,
          priority: n.priority,
          is_pinned: n.priority === 'urgent',
          created_at: `${n.date}T09:00:00+05:30`,
        })),
        value.holidays.map((h) => ({ id: h.id, date: h.date, reason: h.reason, created_at: `${h.date}T00:00:00+05:30` }))
      );
      applyPublishedClasses(value.classes, toIst(Date.now()).dateKey);
      if (alive) setData(value);
    };
    fetch('/api/timetable', { cache: 'no-store' })
      .then(async (res) => {
        const json = await res.json();
        if (!res.ok || !json.published) throw new Error('unavailable');
        const value = cleanPublished(json.published);
        try {
          localStorage.setItem(KEY, JSON.stringify(value));
        } catch {}
        use(value);
      })
      .catch(() => {
        // Offline: the last copy this device saw, else the built-in timetable.
        let saved: Published = DEFAULT_PUBLISHED;
        try {
          const raw = localStorage.getItem(KEY);
          if (raw) saved = cleanPublished(JSON.parse(raw));
        } catch {}
        use(saved);
      });
    return () => {
      alive = false;
    };
  }, []);

  return data;
}
