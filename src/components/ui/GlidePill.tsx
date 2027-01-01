'use client';

import React, { useLayoutEffect, useRef } from 'react';

// The highlight behind the selected tab. When the selection moves, the edge facing the new tab
// sets off first and the other edge catches up, so the pill stretches and then settles.
//
// Use: put <GlidePill id="..." className="bg-..." /> inside a container with "relative isolate",
// and mark the selected item with data-glide-active.
//
// The glide is for phones only. On wider screens the pill jumps straight to the new tab.

const LEAD = '150ms cubic-bezier(0.3, 0.6, 0.3, 1)';
const TRAIL = '185ms cubic-bezier(0.35, 0.3, 0.3, 1) 15ms';

interface Box {
  left: number;
  top: number;
  right: number;
  bottom: number;
}

// Where each pill was last, so it can still glide when a page change rebuilds the menu
const lastBoxes = new Map<string, Box>();

function put(pill: HTMLElement, box: Box, transition: string) {
  pill.style.transition = transition;
  pill.style.left = `${box.left}px`;
  pill.style.top = `${box.top}px`;
  pill.style.right = `${box.right}px`;
  pill.style.bottom = `${box.bottom}px`;
}

export function GlidePill({ id, className = '' }: { id: string; className?: string }) {
  const ref = useRef<HTMLSpanElement>(null);
  const current = useRef<Box | null>(null);
  const move = useRef<() => void>(() => {});

  useLayoutEffect(() => {
    const pill = ref.current;
    const box = pill?.parentElement;
    if (!pill || !box) return;

    move.current = () => {
      const active = box.querySelector<HTMLElement>('[data-glide-active]');
      // Nothing selected, or the menu is hidden at this screen size
      if (!active || !active.offsetWidth) {
        pill.style.opacity = '0';
        return;
      }

      const outer = box.getBoundingClientRect();
      const inner = active.getBoundingClientRect();
      // Screen pixels to CSS pixels, in case the menu is inside something zoomed or scaled
      const scale = outer.width / box.offsetWidth || 1;
      const left = (inner.left - outer.left) / scale - box.clientLeft + box.scrollLeft;
      const top = (inner.top - outer.top) / scale - box.clientTop + box.scrollTop;
      const next: Box = {
        left,
        top,
        right: box.clientWidth - left - inner.width / scale,
        bottom: box.clientHeight - top - inner.height / scale,
      };

      let from = current.current;
      if (!from) {
        from = lastBoxes.get(id) ?? next;
        put(pill, from, 'none');
        void pill.offsetWidth; // apply the starting place before animating away from it
      }
      current.current = next;
      lastBoxes.set(id, next);
      pill.style.opacity = '1';

      const same = from.left === next.left && from.top === next.top && from.right === next.right && from.bottom === next.bottom;
      if (same) return;

      // Same breakpoint as the md: layout, where the side menu takes over from the bottom bar
      const still = window.matchMedia('(min-width: 768px), (prefers-reduced-motion: reduce)').matches;
      const goingRight = next.left > from.left;
      const goingDown = next.top > from.top;
      put(
        pill,
        next,
        still
          ? 'none'
          : [
              `left ${goingRight ? TRAIL : LEAD}`,
              `right ${goingRight ? LEAD : TRAIL}`,
              `top ${goingDown ? TRAIL : LEAD}`,
              `bottom ${goingDown ? LEAD : TRAIL}`,
              'background-color 300ms',
              'border-color 300ms',
            ].join(', '),
      );
    };

    // Screen size changes, and menus that appear only on some screens
    const resize = new ResizeObserver(() => move.current());
    resize.observe(box);
    return () => resize.disconnect();
  }, [id]);

  // After every render: the selection may have changed
  useLayoutEffect(() => move.current());

  return <span ref={ref} aria-hidden="true" className={`glide-pill pointer-events-none absolute !m-0 -z-10 opacity-0 ${className}`} />;
}
