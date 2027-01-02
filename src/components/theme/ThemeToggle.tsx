'use client';

import React, { useId } from 'react';
import { useTheme } from '@/context/ThemeContext';

const MORPH = 'transition-transform duration-700 ease-[cubic-bezier(0.34,1.56,0.64,1)] motion-reduce:transition-none';
const FROM_CENTRE: React.CSSProperties = { transformBox: 'view-box', transformOrigin: '12px 12px' };

// One icon that is a sun in the light theme and folds into a crescent moon in the dark theme:
// the rays spin away, the disc grows, and a second circle slides in to carve the crescent.
function SunMoon({ isDark }: { isDark: boolean }) {
  const maskId = useId();

  return (
    <svg viewBox="0 0 24 24" className="h-5 w-5" aria-hidden="true">
      <mask id={maskId}>
        <rect width="24" height="24" fill="white" />
        <circle
          cx="17"
          cy="7"
          r="7"
          fill="black"
          className={MORPH}
          style={{ transform: isDark ? 'translate(0, 0)' : 'translate(12px, -12px)' }}
        />
      </mask>
      <g mask={`url(#${maskId})`}>
        <circle
          cx="12"
          cy="12"
          r="5"
          fill="currentColor"
          className={MORPH}
          style={{ ...FROM_CENTRE, transform: isDark ? 'scale(1.8)' : 'scale(1)' }}
        />
      </g>
      <g
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
        className={`${MORPH} transition-[transform,opacity]`}
        style={{ ...FROM_CENTRE, transform: isDark ? 'rotate(-120deg) scale(0.3)' : 'rotate(0deg) scale(1)', opacity: isDark ? 0 : 1 }}
      >
        <path d="M12 1.5v2.5M12 20v2.5M1.5 12H4M20 12h2.5M4.6 4.6l1.8 1.8M17.6 17.6l1.8 1.8M4.6 19.4l1.8-1.8M17.6 6.4l1.8-1.8" />
      </g>
    </svg>
  );
}

export function ThemeToggle({ className = '' }: { className?: string }) {
  const { theme, toggleTheme } = useTheme();
  const isDark = theme === 'dark';

  return (
    <button
      type="button"
      role="switch"
      aria-checked={!isDark}
      aria-label={isDark ? 'Switch to light theme' : 'Switch to dark theme'}
      title={isDark ? 'Switch to light theme' : 'Switch to dark theme'}
      onClick={toggleTheme}
      className={`relative flex h-10 w-[76px] shrink-0 items-center rounded-full border border-line bg-panel p-1 transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent ${className}`}
    >
      <span
        aria-hidden="true"
        className={`absolute top-1/2 -translate-y-1/2 flex h-8 w-8 items-center justify-center rounded-full bg-accent-strong text-on-accent transition-all duration-500 motion-reduce:transition-none ${isDark ? 'left-[40px]' : 'left-1'}`}
      >
        <SunMoon isDark={isDark} />
      </span>
    </button>
  );
}
