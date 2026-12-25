'use client';

import React from 'react';
import { motion } from 'framer-motion';
import { ArrowDown } from 'lucide-react';
import { DayOrbit } from '@/components/landing/DayOrbit';
import { OrbitDiagram } from '@/components/landing/OrbitDiagram';
import { EASE_OUT, Eyebrow } from '@/components/landing/motion';

const headline = [
  { word: 'Your', accent: false },
  { word: 'whole', accent: false },
  { word: 'class,', accent: false },
  { word: 'in', accent: false },
  { word: 'one', accent: true },
  { word: 'place.', accent: true },
];

export function Hero({ onSignIn }: { onSignIn: () => void }) {
  return (
    <section className="relative overflow-hidden">
      <div aria-hidden="true" className="facade-grid pointer-events-none absolute inset-0" />

      <div className="relative mx-auto grid max-w-7xl items-center gap-14 px-4 pb-20 pt-10 sm:px-6 lg:grid-cols-[1.05fr_1fr] lg:gap-8 lg:px-8 lg:pb-28 lg:pt-16">
        <div>
          <motion.div
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.7, ease: EASE_OUT }}
          >
            <Eyebrow>IPS Academy, Indore &middot; B.Tech Data Science</Eyebrow>
          </motion.div>

          <h1 className="font-display mt-7 text-5xl font-bold leading-[1.02] tracking-tight text-balance sm:text-7xl">
            {headline.map(({ word, accent }, i) => (
              <span key={word} className="inline-block overflow-hidden pb-2 align-bottom">
                <motion.span
                  className={`inline-block ${accent ? 'text-accent' : ''}`}
                  initial={{ y: '110%' }}
                  animate={{ y: 0 }}
                  transition={{ duration: 0.9, ease: EASE_OUT, delay: 0.15 + i * 0.07 }}
                >
                  {word}
                </motion.span>
                {i < headline.length - 1 && '\u00a0'}
              </span>
            ))}
          </h1>

          <motion.p
            className="mt-6 max-w-xl text-lg leading-relaxed text-muted text-pretty"
            initial={{ opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.8, ease: EASE_OUT, delay: 0.6 }}
          >
            IPSA ORBIT is a web app for first-year B.Tech Data Science students at IPS Academy Indore. Notes, the weekly
            timetable, assignments, faculty details and official notices all live here, so nobody has to dig through
            WhatsApp groups.
          </motion.p>

          <motion.div
            className="mt-9 flex flex-wrap items-center gap-3"
            initial={{ opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.8, ease: EASE_OUT, delay: 0.75 }}
          >
            <button
              type="button"
              onClick={onSignIn}
              className="rounded-xl bg-accent px-7 py-3.5 text-sm font-bold text-on-accent shadow-lg shadow-accent/20 transition-transform hover:-translate-y-0.5 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
            >
              Sign in
            </button>
            <a
              href="#app"
              className="group inline-flex items-center gap-2 rounded-xl px-5 py-3.5 text-sm font-semibold text-ink-soft transition-colors hover:text-ink"
            >
              What it does
              <ArrowDown className="h-4 w-4 transition-transform group-hover:translate-y-0.5" aria-hidden="true" />
            </a>
          </motion.div>

          <motion.div
            className="mt-12 rounded-2xl border border-line bg-panel/60 p-5 backdrop-blur-sm sm:p-6"
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.9, ease: EASE_OUT, delay: 0.9 }}
          >
            <DayOrbit />
          </motion.div>
        </div>

        <div className="flex justify-center lg:justify-end">
          <OrbitDiagram />
        </div>
      </div>
    </section>
  );
}
