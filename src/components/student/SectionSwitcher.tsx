'use client';

import React from 'react';
import { useAuth } from '@/context/AuthContext';
import type { Section } from '@/types';
import { GlidePill } from '@/components/ui/GlidePill';

const OPTIONS: { section: Section; active: string; pill: string }[] = [
  { section: 'DS-1', active: 'text-cyan-200 border-transparent', pill: 'bg-cyan-500/20 border-cyan-400/50' },
  { section: 'DS-2', active: 'text-violet-200 border-transparent', pill: 'bg-violet-500/20 border-violet-400/50' },
];

// Switch between DS-1 and DS-2 without signing out. The choice is saved by AuthContext, so it
// survives navigation and page refreshes.
export function SectionSwitcher() {
  const { section, setSection } = useAuth();

  return (
    <div role="group" aria-label="Choose your section" className="relative isolate inline-flex gap-1 rounded-xl border border-white/10 bg-slate-900/70 p-1">
      <GlidePill id="section-switcher" className={`rounded-lg border ${OPTIONS.find((o) => o.section === section)?.pill ?? ''}`} />
      {OPTIONS.map((opt) => {
        const isActive = section === opt.section;
        return (
          <button
            key={opt.section}
            type="button"
            aria-pressed={isActive}
            data-glide-active={isActive || undefined}
            onClick={() => setSection(opt.section)}
            className={`rounded-lg border px-4 py-1.5 text-xs font-bold transition-colors ${
              isActive ? opt.active : 'border-transparent text-slate-400 hover:text-slate-200'
            }`}
          >
            {opt.section}
          </button>
        );
      })}
    </div>
  );
}
