'use client';

import React from 'react';
import { motion } from 'framer-motion';
import { founders } from '@/lib/siteContent';
import { EASE_OUT, Reveal } from '@/components/landing/motion';

export function FoundersSection() {
  return (
    <section id="founders" className="scroll-mt-20 border-t border-line/70 py-24 lg:py-32">
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <Reveal className="flex flex-col items-center text-center">
          <h2 className="font-display text-4xl font-bold tracking-tight text-balance sm:text-5xl">Meet the founders</h2>
          <p className="mx-auto mt-4 max-w-xl text-muted">The two people building IPSA ORBIT.</p>
        </Reveal>

        <div className="mt-16 flex flex-wrap justify-center gap-10 sm:gap-16">
          {founders.map((founder, i) => (
            <motion.figure
              key={founder.name}
              className="group w-full max-w-[280px]"
              initial={{ opacity: 0, y: 40 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true, margin: '0px 0px -10% 0px' }}
              transition={{ duration: 0.9, ease: EASE_OUT, delay: i * 0.15 }}
            >
              <div className="relative overflow-hidden rounded-t-[999px] rounded-b-2xl border border-line bg-panel p-2 transition-colors duration-500 group-hover:border-accent/60">
                <div className="overflow-hidden rounded-t-[999px] rounded-b-xl">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={founder.image}
                    alt={founder.imageAlt}
                    className="block aspect-[4/5] w-full object-cover object-top grayscale-[35%] transition-[transform,filter] duration-700 ease-out group-hover:scale-105 group-hover:grayscale-0"
                    loading="lazy"
                  />
                </div>
              </div>
              <figcaption className="mt-6 text-center">
                <p className="font-display text-2xl font-semibold">{founder.name}</p>
                <p className="mt-1 text-sm font-medium text-accent-2">{founder.role}</p>
                <p className="mx-auto mt-3 max-w-xs leading-relaxed text-muted">{founder.bio}</p>
              </figcaption>
            </motion.figure>
          ))}
        </div>
      </div>
    </section>
  );
}
