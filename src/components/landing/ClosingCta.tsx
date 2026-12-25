'use client';

import React from 'react';
import { motion, useMotionValue, useReducedMotion, useSpring } from 'framer-motion';
import { ArrowRight } from 'lucide-react';
import { Reveal } from '@/components/landing/motion';

function MagneticButton({ onClick }: { onClick: () => void }) {
  const reduceMotion = useReducedMotion();
  const x = useSpring(useMotionValue(0), { stiffness: 220, damping: 16 });
  const y = useSpring(useMotionValue(0), { stiffness: 220, damping: 16 });

  return (
    <motion.button
      type="button"
      onClick={onClick}
      style={{ x, y }}
      onPointerMove={(e) => {
        if (reduceMotion) return;
        const rect = e.currentTarget.getBoundingClientRect();
        x.set((e.clientX - rect.left - rect.width / 2) * 0.25);
        y.set((e.clientY - rect.top - rect.height / 2) * 0.35);
      }}
      onPointerLeave={() => {
        x.set(0);
        y.set(0);
      }}
      className="group inline-flex items-center gap-2 rounded-xl bg-accent px-8 py-4 text-sm font-bold text-on-accent shadow-lg shadow-accent/25 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
    >
      Sign in
      <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-1" aria-hidden="true" />
    </motion.button>
  );
}

export function ClosingCta({ onSignIn }: { onSignIn: () => void }) {
  return (
    <section className="border-t border-line/70 py-20 lg:py-28">
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <Reveal>
          <div className="relative overflow-hidden rounded-3xl border border-line bg-panel-alt px-6 py-14 sm:px-12 lg:px-16 lg:py-20">
            <svg
              aria-hidden="true"
              viewBox="0 0 400 400"
              className="orbit-dial-slow pointer-events-none absolute -right-28 top-1/2 h-[520px] w-[520px] -translate-y-1/2 opacity-60"
            >
              <circle cx="200" cy="200" r="90" fill="none" stroke="var(--accent)" strokeOpacity="0.35" />
              <circle cx="200" cy="200" r="140" fill="none" stroke="var(--accent)" strokeOpacity="0.2" />
              <circle cx="200" cy="200" r="190" fill="none" stroke="var(--line)" strokeDasharray="2 8" />
              <circle cx="290" cy="200" r="6" fill="var(--accent)" />
              <circle cx="200" cy="60" r="4" fill="var(--accent-2)" />
              <circle cx="66" cy="266" r="3" fill="var(--muted)" />
            </svg>

            <div className="relative flex flex-col items-start gap-10 lg:flex-row lg:items-center lg:justify-between">
              <div className="max-w-lg">
                <h2 className="font-display text-4xl font-bold tracking-tight text-balance sm:text-5xl">
                  Open your section’s orbit
                </h2>
                <p className="mt-4 leading-relaxed text-muted">
                  Sign in with Google or Facebook and see your timetable, notes and notices right away.
                </p>
              </div>
              <MagneticButton onClick={onSignIn} />
            </div>
          </div>
        </Reveal>
      </div>
    </section>
  );
}
