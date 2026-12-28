'use client';

import { useEffect, useState } from 'react';
import { applyPublishedClasses } from '../classSchedule';
import { toIst } from '../timetableLogic';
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
