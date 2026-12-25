'use client';

import React, { useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion, useMotionValue, useReducedMotion, useSpring, useTransform } from 'framer-motion';
import { features } from '@/lib/siteContent';
import { EASE_OUT, Eyebrow, Reveal } from '@/components/landing/motion';
import { AlsoInside } from '@/components/landing/AlsoInside';

const tabLabels = ['Notes', 'Timetable', 'ORBIT AI'];

function BrowserFrame({ index, onSelect }: { index: number; onSelect?: (i: number) => void }) {
  const feature = features[index];
  return (
    <div className="overflow-hidden rounded-2xl border border-line bg-panel-alt shadow-2xl shadow-black/40">
      <div className="flex items-center gap-4 border-b border-line px-4 py-3">
        <div className="flex gap-1.5" aria-hidden="true">
          <span className="h-2.5 w-2.5 rounded-full bg-line" />
          <span className="h-2.5 w-2.5 rounded-full bg-line" />
          <span className="h-2.5 w-2.5 rounded-full bg-line" />
        </div>
        {onSelect && (
          <div role="tablist" aria-label="App previews" className="flex flex-1 justify-center gap-1">
            {tabLabels.map((label, i) => (
              <button
                key={label}
                type="button"
                role="tab"
                aria-selected={i === index}
                onClick={() => onSelect(i)}
                className={`relative rounded-md px-3 py-1 text-xs font-medium transition-colors ${
                  i === index ? 'text-ink' : 'text-muted hover:text-ink'
                }`}
              >
                {i === index && (
                  <motion.span
                    layoutId="preview-tab"
                    className="absolute inset-0 -z-10 rounded-md bg-panel"
                    transition={{ type: 'spring', stiffness: 400, damping: 34 }}
                  />
                )}
                {label}
              </button>
            ))}
          </div>
        )}
      </div>
      <div className="relative aspect-[5/3] w-full">
        <AnimatePresence initial={false} mode="popLayout">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <motion.img
            key={feature.image}
            src={feature.image}
            alt={feature.imageAlt}
            loading="lazy"
            className="absolute inset-0 block h-full w-full object-cover"
            initial={{ opacity: 0, scale: 1.04, filter: 'blur(6px)' }}
            animate={{ opacity: 1, scale: 1, filter: 'blur(0px)' }}
            exit={{ opacity: 0, scale: 0.98, filter: 'blur(4px)' }}
            transition={{ duration: 0.6, ease: EASE_OUT }}
          />
        </AnimatePresence>
      </div>
    </div>
  );
}

function TiltPreview({ index, onSelect }: { index: number; onSelect: (i: number) => void }) {
  const reduceMotion = useReducedMotion();
  const px = useMotionValue(0);
  const py = useMotionValue(0);
  const rotateX = useSpring(useTransform(py, [-0.5, 0.5], [4, -4]), { stiffness: 140, damping: 20 });
  const rotateY = useSpring(useTransform(px, [-0.5, 0.5], [-5, 5]), { stiffness: 140, damping: 20 });

  return (
    <div style={{ perspective: 1400 }}>
      <motion.div
        style={{ rotateX, rotateY }}
        onPointerMove={(e) => {
          if (reduceMotion) return;
          const rect = e.currentTarget.getBoundingClientRect();
          px.set((e.clientX - rect.left) / rect.width - 0.5);
          py.set((e.clientY - rect.top) / rect.height - 0.5);
        }}
        onPointerLeave={() => {
          px.set(0);
          py.set(0);
        }}
      >
        <BrowserFrame index={index} onSelect={onSelect} />
      </motion.div>
      <div className="mt-6 flex gap-2" aria-hidden="true">
        {features.map((f, i) => (
          <div key={f.title} className="h-0.5 flex-1 overflow-hidden rounded-full bg-line">
            <motion.div
              className="h-full bg-accent"
              initial={false}
              animate={{ scaleX: i <= index ? 1 : 0 }}
              style={{ originX: 0 }}
              transition={{ duration: 0.6, ease: EASE_OUT }}
            />
          </div>
        ))}
      </div>
    </div>
  );
}

export function FeatureShowcase() {
  const [active, setActive] = useState(0);
  const itemRefs = useRef<(HTMLDivElement | null)[]>([]);

  useEffect(() => {
    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting) setActive(Number((entry.target as HTMLElement).dataset.index));
        }
      },
      { rootMargin: '-45% 0px -45% 0px' },
    );
    itemRefs.current.forEach((el) => el && observer.observe(el));
    return () => observer.disconnect();
  }, []);

  const scrollToFeature = (i: number) => {
    itemRefs.current[i]?.scrollIntoView({ block: 'center' });
    setActive(i);
  };

  return (
    <section id="app" className="scroll-mt-20 border-t border-line/70 py-24 lg:py-32">
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <Reveal>
          <Eyebrow>Inside the app</Eyebrow>
          <h2 className="font-display mt-5 max-w-2xl text-4xl font-bold tracking-tight text-balance sm:text-5xl">
            What the app does
          </h2>
          <p className="mt-4 max-w-xl leading-relaxed text-muted">
            Everything a student checks every day, in one app that works on a phone or a laptop.
          </p>
        </Reveal>

        <div className="mt-16 grid gap-16 lg:mt-8 lg:grid-cols-[0.9fr_1.1fr] lg:gap-20">
          <div>
            {features.map((feature, i) => (
              <div
                key={feature.title}
                ref={(el) => {
                  itemRefs.current[i] = el;
                }}
                data-index={i}
                className="flex flex-col justify-center lg:min-h-[78vh]"
              >
                <motion.div
                  animate={{ opacity: active === i ? 1 : 0.35 }}
                  transition={{ duration: 0.5 }}
                  className="max-lg:opacity-100!"
                >
                  <Reveal>
                    <p className="font-mono text-xs uppercase tracking-[0.2em] text-accent-2">{tabLabels[i]}</p>
                    <h3 className="font-display mt-3 text-2xl font-semibold tracking-tight text-balance sm:text-3xl">
                      {feature.title}
                    </h3>
                    <p className="mt-4 max-w-lg leading-relaxed text-muted">{feature.body}</p>
                    <ul className="mt-7 flex flex-col gap-3.5">
                      {feature.points.map((point, p) => (
                        <motion.li
                          key={point}
                          className="flex gap-3 text-ink"
                          initial={{ opacity: 0, x: -10 }}
                          whileInView={{ opacity: 1, x: 0 }}
                          viewport={{ once: true }}
                          transition={{ duration: 0.5, ease: EASE_OUT, delay: 0.15 + p * 0.08 }}
                        >
                          <span aria-hidden="true" className="mt-3 h-px w-4 shrink-0 bg-accent-2" />
                          <span>{point}</span>
                        </motion.li>
                      ))}
                    </ul>
                  </Reveal>
                </motion.div>

                <Reveal className="mt-10 lg:hidden" delay={0.1}>
                  <BrowserFrame index={i} />
                </Reveal>
              </div>
            ))}
          </div>

          <div className="hidden lg:block">
            <div className="sticky top-[calc(50vh-15rem)]">
              <TiltPreview index={active} onSelect={scrollToFeature} />
            </div>
          </div>
        </div>

        <AlsoInside />
      </div>
    </section>
  );
}
