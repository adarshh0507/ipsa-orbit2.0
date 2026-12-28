import React from 'react';
import { formatRange, getDaySchedule } from '@/lib/classSchedule';
import { shortDate } from '@/lib/academicCalendar';
import { WEEK_DAYS } from '@/lib/timetable/published';
import type { Section } from '@/types';

/** The whole week of the class timetable the admin published. */
export function PublishedWeek({ section, effectiveFrom }: { section: Section; effectiveFrom: string }) {
  return (
    <div className="space-y-4">
      <p className="text-sm text-muted">
        {section} classes from {shortDate(effectiveFrom)}
      </p>
      {WEEK_DAYS.map((day) => {
        const schedule = getDaySchedule(section, day);
        return (
          <section key={day} className="rounded-2xl border border-line bg-panel p-4">
            <h3 className="font-bold text-ink">{day}</h3>
            <div className="mt-2 grid gap-3 md:grid-cols-3">
              {schedule.blocks.map((block) => (
                <div key={block.id} className="rounded-xl border border-line p-3">
                  <p className="text-xs font-semibold text-muted">{formatRange(block.startMin, block.endMin)}</p>
                  {block.periods.length === 0 && <p className="mt-1 text-sm text-muted">Free</p>}
                  {block.periods.map((p, i) => (
                    <div key={i} className="mt-1.5">
                      <p className="text-sm font-bold text-ink">{p.title}</p>
                      <p className="text-xs text-muted">{[p.faculty, p.room].filter(Boolean).join(' · ')}</p>
                    </div>
                  ))}
                </div>
              ))}
            </div>
          </section>
        );
      })}
    </div>
  );
}
