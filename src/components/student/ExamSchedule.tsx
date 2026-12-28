'use client';

import React from 'react';
import Link from 'next/link';
import {
  ArrowRight, Atom, Building2, CalendarDays, CheckCircle2, Clock, Code, DraftingCompass,
  ExternalLink, Pi, Share2, Zap, type LucideIcon,
} from 'lucide-react';
import { END_SEM_NOTICE, END_SEM_PAPERS, shortDate } from '@/lib/academicCalendar';
import { whatsappShareUrl } from '@/lib/share';
import { TICK_MS, useClockTick } from '@/lib/useClock';

const PAPER_ICON: Record<string, LucideIcon> = {
  MA01: Pi, CE01: Building2, PY01: Atom, CS01: Code, ME01: DraftingCompass, EC01: Zap,
};

// Every paper ends at 1:00 PM India time.
const endsAt = (date: string) => Date.parse(`${date}T13:00:00+05:30`);
const dayNumber = (ms: number) => Math.floor((ms + 5.5 * 3_600_000) / 86_400_000);

/** Takes the place of the daily classes on the dashboard while the final exams are on. */
export function ExamSchedule() {
  const tick = useClockTick();
  if (tick === 0) {
    return <div className="h-72 animate-pulse rounded-3xl border border-line bg-panel/60" />;
  }

  const now = tick * TICK_MS;
  const next = END_SEM_PAPERS.find((p) => endsAt(p.date) > now);
  const daysLeft = next ? dayNumber(endsAt(next.date)) - dayNumber(now) : 0;
  const when = daysLeft === 0 ? 'Today' : daysLeft === 1 ? 'Tomorrow' : `In ${daysLeft} days`;
  const banner = next
    ? `Next paper: ${next.subject}. ${when}, ${shortDate(next.date)}, 10:00 AM.`
    : 'All papers are over. Well done!';
  const shareText = [
    'End Semester Exam Timetable (Group A), 10:00 AM - 01:00 PM',
    ...END_SEM_PAPERS.map((p) => `${shortDate(p.date)}: ${p.code} ${p.subject}`),
  ].join('\n');

  return (
    <section className="sm:rounded-3xl sm:border sm:border-line sm:bg-panel/80 sm:p-5 sm:shadow-[var(--card-shadow)] sm:backdrop-blur-xl">
      <div className="flex items-center gap-3">
        <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-accent/15 text-accent">
          <CalendarDays className="h-5 w-5" aria-hidden="true" />
        </span>
        <h2 className="font-display text-xl font-bold text-ink sm:text-2xl">Exam Timetable</h2>
      </div>

      <p className="mt-3 rounded-2xl bg-panel-alt px-4 py-2.5 text-sm font-semibold text-ink">{banner}</p>

      <div className="mt-3 grid gap-3 md:grid-cols-3">
        {END_SEM_PAPERS.map((paper) => {
          const Icon = PAPER_ICON[paper.code] ?? CalendarDays;
          const done = endsAt(paper.date) <= now;
          const isNext = paper === next;
          return (
            <div
              key={paper.code}
              className={`flex flex-col rounded-2xl border bg-panel-alt p-4 ${isNext ? 'border-2 border-accent' : 'border-line'} ${done ? 'order-last opacity-60 md:order-none' : ''}`}
            >
              <div className="flex items-start justify-between gap-3">
                <div>
                  <p className="text-sm font-bold text-ink">{shortDate(paper.date)}</p>
                  <p className="mt-1 flex items-center gap-1.5 text-sm text-muted">
                    <Clock className="h-4 w-4" aria-hidden="true" />
                    10:00 AM to 1:00 PM
                  </p>
                </div>
                <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-accent/15 text-accent">
                  <Icon className="h-5 w-5" aria-hidden="true" />
                </span>
              </div>
              <p className="mt-3 flex-1 text-lg font-bold leading-snug text-ink">{paper.subject}</p>
              <div className="mt-3 flex items-center justify-between gap-2 text-xs font-semibold">
                <span className="text-muted">{paper.code}</span>
                {done ? (
                  <span className="inline-flex items-center gap-1 text-muted">
                    <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
                    Done
                  </span>
                ) : isNext ? (
                  <span className="rounded-full bg-highlight px-2.5 py-1 text-on-highlight">{when}</span>
                ) : (
                  <span className="text-muted">Upcoming</span>
                )}
              </div>
            </div>
          );
        })}
      </div>

      <div className="mt-3 flex flex-wrap items-center gap-x-5 gap-y-2 text-sm font-semibold">
        <a href={END_SEM_NOTICE.image} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1.5 text-accent hover:underline">
          <ExternalLink className="h-4 w-4" aria-hidden="true" />
          Official notice
        </a>
        <a
          href={whatsappShareUrl(shareText)}
          target="_blank"
          rel="noopener noreferrer"
          className="ml-auto inline-flex items-center gap-1.5 rounded-full border border-line px-3.5 py-1.5 text-ink hover:border-accent"
        >
          <Share2 className="h-4 w-4" aria-hidden="true" />
          Share on WhatsApp
        </a>
        <Link href="/student/timetable" className="inline-flex items-center gap-1 text-accent hover:underline">
          Class timetable
          <ArrowRight className="h-4 w-4" aria-hidden="true" />
        </Link>
      </div>
    </section>
  );
}
