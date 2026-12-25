'use client';

import React, { useState } from 'react';
import { motion } from 'framer-motion';
import { Bell, Check, MapPin } from 'lucide-react';
import { alsoInside } from '@/lib/siteContent';
import { EASE_OUT, Reveal } from '@/components/landing/motion';

const assignmentRows = [
  { code: 'LA', progress: 1 },
  { code: 'PPS', progress: 0.62 },
  { code: 'EG', progress: 0.34 },
];

function AssignmentsPreview({ hovered }: { hovered: boolean }) {
  return (
    <div className="flex w-full flex-col gap-3">
      {assignmentRows.map((row, i) => (
        <div key={row.code} className="flex items-center gap-3">
          <span className="w-10 rounded-md border border-line bg-page px-1.5 py-0.5 text-center font-mono text-[11px] text-ink-soft">
            {row.code}
          </span>
          <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-line">
            <motion.div
              className="h-full rounded-full bg-accent"
              style={{ originX: 0 }}
              initial={{ scaleX: 0 }}
              whileInView={{ scaleX: row.progress }}
              animate={hovered ? { scaleX: Math.min(1, row.progress + 0.25) } : undefined}
              viewport={{ once: true }}
              transition={{ duration: 0.9, ease: EASE_OUT, delay: hovered ? 0 : 0.2 + i * 0.12 }}
            />
          </div>
          <span
            className={`flex h-5 w-5 items-center justify-center rounded-full border transition-colors duration-300 ${
              row.progress === 1 || (hovered && i === 1) ? 'border-accent bg-accent text-on-accent' : 'border-line'
            }`}
          >
            {(row.progress === 1 || (hovered && i === 1)) && <Check className="h-3 w-3" strokeWidth={3} />}
          </span>
        </div>
      ))}
    </div>
  );
}

function FacultyPreview({ hovered }: { hovered: boolean }) {
  return (
    <div className="relative h-24 w-full">
      {[2, 1, 0].map((layer) => (
        <motion.div
          key={layer}
          className="absolute inset-x-0 top-0 flex items-center gap-3 rounded-xl border border-line bg-page p-3"
          animate={{
            y: hovered ? layer * 14 : layer * 6,
            scale: 1 - layer * 0.05,
            opacity: 1 - layer * 0.3,
          }}
          transition={{ duration: 0.5, ease: EASE_OUT }}
          style={{ zIndex: 3 - layer }}
        >
          <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-accent-2/15 font-display text-sm font-bold text-accent-2">
            {['LA', 'EG', 'PPS'][layer]}
          </span>
          <div className="flex flex-1 flex-col gap-1.5">
            <span className="h-2 w-3/5 rounded-full bg-ink-soft/40" />
            <span className="flex items-center gap-1.5">
              <MapPin className="h-3 w-3 text-accent" aria-hidden="true" />
              <span className="h-1.5 w-2/5 rounded-full bg-line" />
            </span>
          </div>
        </motion.div>
      ))}
    </div>
  );
}

const notices = ['/notices/exam-schedule-2026-27.jpg', '/notices/mst2-timetable-2026-12.png'];

function NoticesPreview({ hovered }: { hovered: boolean }) {
  return (
    <div className="relative flex h-24 w-full items-center justify-center">
      {notices.map((src, i) => (
        <motion.div
          key={src}
          className="absolute h-24 w-20 overflow-hidden rounded-lg border border-line bg-page shadow-lg shadow-black/30"
          animate={{
            rotate: hovered ? (i === 0 ? -10 : 8) : i === 0 ? -4 : 3,
            x: hovered ? (i === 0 ? -34 : 34) : i === 0 ? -8 : 8,
            y: hovered ? -4 : 0,
          }}
          transition={{ type: 'spring', stiffness: 260, damping: 22 }}
        >
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={src} alt="" className="h-full w-full object-cover object-top" loading="lazy" />
        </motion.div>
      ))}
      <motion.span
        className="absolute -top-1 right-1/2 flex h-7 w-7 translate-x-16 items-center justify-center rounded-full bg-accent text-on-accent shadow-md"
        animate={hovered ? { rotate: [0, -14, 12, -8, 0] } : { rotate: 0 }}
        transition={{ duration: 0.7 }}
      >
        <Bell className="h-3.5 w-3.5" aria-hidden="true" />
      </motion.span>
    </div>
  );
}

const previews = [AssignmentsPreview, FacultyPreview, NoticesPreview];

export function AlsoInside() {
  const [hovered, setHovered] = useState<number | null>(null);

  return (
    <div className="mt-24 border-t border-line/70 pt-14">
      <div className="grid gap-5 sm:grid-cols-3">
        {alsoInside.map((item, i) => {
          const Preview = previews[i];
          return (
            <Reveal key={item.title} delay={i * 0.1}>
              <div
                className="group flex h-full flex-col rounded-2xl border border-line bg-panel/50 p-5 transition-colors duration-300 hover:border-accent/50 hover:bg-panel"
                onPointerEnter={() => setHovered(i)}
                onPointerLeave={() => setHovered(null)}
              >
                <div
                  aria-hidden="true"
                  className="flex h-32 items-center rounded-xl border border-line/70 bg-panel-alt px-5"
                >
                  <Preview hovered={hovered === i} />
                </div>
                <h3 className="font-display mt-5 text-lg font-semibold">{item.title}</h3>
                <p className="mt-1 text-sm leading-relaxed text-muted">{item.body}</p>
              </div>
            </Reveal>
          );
        })}
      </div>
    </div>
  );
}
