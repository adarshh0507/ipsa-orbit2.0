'use client';

import React, { useSyncExternalStore } from 'react';
import { CalendarClock, Clock, ExternalLink, FileText } from 'lucide-react';
import { GlassCard } from '@/components/brand/GlassCard';
import { shortDate, type MstPaper } from '@/lib/academicCalendar';

interface ExamTimetableProps {
  title: string;
  intro?: string;
  papers: MstPaper[];
  noticeImage?: string;
  /** Shown when there are no papers yet. */
  emptyTitle: string;
  emptyText: string;
}

const noopSubscribe = () => () => {};
const istDateKey = () =>
  new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Kolkata' }).format(new Date());

/** Today's date in India as YYYY-MM-DD ('' while rendering on the server). */
export const useTodayKey = () => useSyncExternalStore(noopSubscribe, istDateKey, () => '');

export function ExamTimetable({ title, intro, papers, noticeImage, emptyTitle, emptyText }: ExamTimetableProps) {
  const today = useTodayKey();

  if (papers.length === 0) {
    return (
      <div className="p-10 text-center rounded-2xl border border-white/5 bg-slate-950/40">
        <CalendarClock className="w-8 h-8 text-cyan-400 mx-auto mb-3" aria-hidden="true" />
        <h2 className="text-lg font-bold text-white">{emptyTitle}</h2>
        <p className="text-slate-400 text-sm mt-1 max-w-md mx-auto">{emptyText}</p>
      </div>
    );
  }

  const dates = Array.from(new Set(papers.map((p) => p.date)));

  return (
    <div className="space-y-5">
      <div className="p-4 rounded-2xl bg-slate-950/70 border border-cyan-500/20 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs">
        <div className="flex items-start gap-2">
          <FileText className="w-4 h-4 text-cyan-400 mt-0.5 shrink-0" aria-hidden="true" />
          <div>
            <p className="text-white font-bold">{title}</p>
            {intro && <p className="text-slate-400 mt-0.5">{intro}</p>}
          </div>
        </div>
        {noticeImage && (
          <a
            href={noticeImage}
            target="_blank"
            rel="noreferrer"
            className="inline-flex items-center gap-1.5 text-cyan-300 font-semibold hover:text-cyan-200"
          >
            <ExternalLink className="w-3.5 h-3.5" aria-hidden="true" />
            View official notice
          </a>
        )}
      </div>

      {dates.map((date) => {
        const day = papers.filter((p) => p.date === date);
        const badge = date === today ? 'Today' : '';
        return (
          <section key={date} className="space-y-3">
            <div className="flex items-center gap-2">
              <h3 className="text-sm font-bold text-white">{shortDate(date)}</h3>
              {badge && (
                <span className="text-[10px] px-2 py-0.5 rounded-full bg-amber-500/20 text-amber-300 border border-amber-500/40 font-bold">
                  {badge}
                </span>
              )}
            </div>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {day.map((p) => (
                <GlassCard key={p.date + p.code} glow="none" className="p-5 border border-white/5 hover:border-cyan-500/40">
                  <div className="flex items-center gap-1.5 font-mono text-xs font-bold text-cyan-400 mb-3">
                    <Clock className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>{p.time}</span>
                  </div>
                  <h4 className="text-base font-bold text-white">{p.subject}</h4>
                  <p className="text-xs text-cyan-300 font-semibold mt-1">{p.code}</p>
                </GlassCard>
              ))}
            </div>
          </section>
        );
      })}
    </div>
  );
}
