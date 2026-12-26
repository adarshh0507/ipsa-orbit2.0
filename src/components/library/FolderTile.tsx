import React from 'react';
import Link from 'next/link';
import { ChevronRight, type LucideIcon } from 'lucide-react';

// A paper folder you can open. Used for subjects and for the folders inside a subject.
// The colours are fixed hex values (a folder is its own coloured object), so it looks right in both themes.

export const FOLDER_PALETTES = [
  { back: '#EA7A1C', from: '#FFE2BD', to: '#FDBA74', ink: '#3B1D06' }, // orange
  { back: '#2F8FD0', from: '#D5ECFB', to: '#8CCBF2', ink: '#0B2A40' }, // sky
  { back: '#25A06B', from: '#D3F5E4', to: '#86DDB3', ink: '#093A25' }, // emerald
  { back: '#D8506E', from: '#FFDCE4', to: '#FCA5B8', ink: '#47101F' }, // rose
  { back: '#D9A11A', from: '#FFF1BF', to: '#FCD34D', ink: '#41300A' }, // amber
  { back: '#7C5CD6', from: '#E6DDFB', to: '#B9A4F3', ink: '#251552' }, // violet
  { back: '#1F9A94', from: '#CDF3F0', to: '#7FD9D3', ink: '#08363A' }, // teal
] as const;

// Fixed colours on purpose: the light theme re-maps the white and stone utility classes.
const PAPER = { background: '#FFFFFF' } as const;
const GLASS = { background: 'rgba(255,255,255,0.62)' } as const;

interface FolderTileProps {
  href: string;
  title: string;
  /** small line under the title */
  subtitle?: string;
  /** number of items inside; 0 shows an empty folder, null means not known yet */
  count: number | null;
  /** word after the number, e.g. "files" */
  unit?: string;
  Icon: LucideIcon;
  palette: number;
}

export function FolderTile({ href, title, subtitle, count, unit = 'items', Icon, palette }: FolderTileProps) {
  const p = FOLDER_PALETTES[((palette % FOLDER_PALETTES.length) + FOLDER_PALETTES.length) % FOLDER_PALETTES.length];
  const empty = count === 0;

  return (
    <Link
      href={href}
      aria-label={count === null ? title : `${title}, ${empty ? 'empty' : `${count} ${unit}`}`}
      className="group block rounded-3xl focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-accent"
    >
      <div
        className={`relative h-44 transition-transform duration-300 group-hover:-translate-y-1 motion-reduce:transition-none motion-reduce:group-hover:translate-y-0 ${
          empty ? '[filter:saturate(0.55)] group-hover:[filter:saturate(1)]' : ''
        }`}
        style={{ perspective: '800px' }}
      >
        {/* the back of the folder with its tab */}
        <span aria-hidden="true" className="absolute left-0 top-0 h-9 w-[46%] rounded-t-2xl" style={{ background: p.back }} />
        <span aria-hidden="true" className="absolute inset-x-0 bottom-0 top-5 rounded-2xl rounded-tl-none" style={{ background: p.back }} />

        {/* papers sticking out of a folder that has something in it */}
        {count !== null && !empty && (
          <>
            <span
              aria-hidden="true"
              className="absolute inset-x-6 bottom-2 top-8 -rotate-2 rounded-lg shadow-sm transition-transform duration-300 group-hover:-translate-y-4 group-hover:-rotate-3 motion-reduce:transition-none motion-reduce:group-hover:translate-y-0"
              style={PAPER}
            >
              <span className="mx-3 mt-3 block h-1.5 w-1/2 rounded-full" style={{ background: '#D6D3D1' }} />
              <span className="mx-3 mt-1.5 block h-1.5 w-2/3 rounded-full" style={{ background: '#E7E5E4' }} />
            </span>
            <span
              aria-hidden="true"
              className="absolute inset-x-8 bottom-2 top-7 rotate-[3deg] rounded-lg shadow-sm transition-transform duration-300 group-hover:-translate-y-2 group-hover:rotate-[5deg] motion-reduce:transition-none motion-reduce:group-hover:translate-y-0"
              style={{ background: '#FFF1DC' }}
            />
          </>
        )}

        {/* the front flap, which tips open on hover */}
        <div
          className="absolute inset-x-0 bottom-0 top-14 flex origin-bottom flex-col justify-between rounded-2xl p-4 shadow-[0_-2px_0_rgba(255,255,255,0.45)_inset,0_10px_24px_rgba(0,0,0,0.28)] transition-transform duration-300 group-hover:[transform:rotateX(-16deg)] motion-reduce:transition-none motion-reduce:group-hover:[transform:none]"
          style={{ background: `linear-gradient(160deg, ${p.from}, ${p.to})`, color: p.ink }}
        >
          <div className="flex items-start gap-3">
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl" style={GLASS}>
              <Icon className="h-5 w-5" aria-hidden="true" />
            </span>
            <div className="min-w-0">
              <h2 className="line-clamp-2 text-[16px] font-extrabold leading-tight">{title}</h2>
              {subtitle && <p className="mt-0.5 line-clamp-1 text-xs font-semibold opacity-75">{subtitle}</p>}
            </div>
          </div>
          <div className="flex items-center justify-between">
            <span className="rounded-full px-3 py-1 text-xs font-extrabold" style={GLASS}>
              {count === null ? 'Loading…' : empty ? 'Empty for now' : `${count} ${count === 1 ? unit.replace(/s$/, '') : unit}`}
            </span>
            <ChevronRight className="h-5 w-5 transition-transform group-hover:translate-x-1 motion-reduce:transition-none" aria-hidden="true" />
          </div>
        </div>
      </div>
    </Link>
  );
}
