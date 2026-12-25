'use client';

import React, { useRef } from 'react';
import { motion, useScroll, useTransform } from 'framer-motion';
import { about } from '@/lib/siteContent';
import { EASE_OUT, Eyebrow, Reveal } from '@/components/landing/motion';

export function AboutSection() {
  const photoRef = useRef<HTMLDivElement>(null);
  const { scrollYProgress } = useScroll({ target: photoRef, offset: ['start end', 'end start'] });
  const imageY = useTransform(scrollYProgress, [0, 1], ['-8%', '8%']);

  return (
    <section id="about" className="scroll-mt-20 border-t border-line/70 bg-panel-alt py-24 lg:py-32">
      <div className="mx-auto grid max-w-7xl gap-14 px-4 sm:px-6 lg:grid-cols-2 lg:gap-20 lg:px-8">
        <div className="lg:sticky lg:top-28 lg:self-start">
          <Reveal>
            <Eyebrow>About</Eyebrow>
            <h2 className="font-display mt-5 text-4xl font-bold tracking-tight text-balance sm:text-5xl">
              {about.heading}
            </h2>
          </Reveal>
          <Reveal delay={0.1}>
            <div
              ref={photoRef}
              className="relative mt-10 aspect-[16/10] overflow-hidden rounded-t-[999px] rounded-b-2xl border border-line"
            >
              <motion.img
                src="/hero/ips-building.jpg"
                alt="The IPS Academy Institute of Engineering and Science building in Indore at dusk"
                className="absolute inset-x-0 -top-[10%] h-[120%] w-full object-cover"
                style={{ y: imageY }}
                loading="lazy"
              />
            </div>
          </Reveal>
        </div>

        <div className="lg:pt-16">
          {about.paragraphs.map((p, i) => (
            <Reveal key={p} delay={i * 0.08}>
              <p
                className={`mb-6 max-w-xl leading-relaxed text-pretty ${
                  i === 0 ? 'text-xl text-ink sm:text-2xl sm:leading-relaxed' : 'text-lg text-ink-soft'
                }`}
              >
                {p}
              </p>
            </Reveal>
          ))}
          <dl className="mt-10 border-t border-line">
            {about.facts.map((fact, i) => (
              <motion.div
                key={fact.label}
                className="relative flex justify-between gap-6 py-4 text-sm"
                initial={{ opacity: 0, y: 10 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true, margin: '0px 0px -10% 0px' }}
                transition={{ duration: 0.6, ease: EASE_OUT, delay: i * 0.1 }}
              >
                <dt className="text-muted">{fact.label}</dt>
                <dd className="text-right font-medium">{fact.value}</dd>
                <motion.span
                  aria-hidden="true"
                  className="absolute inset-x-0 bottom-0 h-px bg-line"
                  style={{ originX: 0 }}
                  initial={{ scaleX: 0 }}
                  whileInView={{ scaleX: 1 }}
                  viewport={{ once: true }}
                  transition={{ duration: 1, ease: EASE_OUT, delay: 0.2 + i * 0.1 }}
                />
              </motion.div>
            ))}
          </dl>
        </div>
      </div>
    </section>
  );
}
