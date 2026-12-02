import { Atom, BookOpen, Building2, Code2, Cpu, PencilRuler, Sigma, Zap, type LucideIcon } from 'lucide-react';
import { subjectKey } from '@/lib/materials/taxonomy';

// Icons for the known subjects; any other subject gets the book icon.
export const SUBJECT_ICONS: Record<string, LucideIcon> = {
  'linear algebra': Sigma,
  'optics & modern physics': Atom,
  'engineering graphics': PencilRuler,
  'basic civil engineering': Building2,
  'basic electronics engineering': Zap,
  'programming for problem solving': Code2,
  'electronics & computer workshop': Cpu,
};

export const FALLBACK_ICON: LucideIcon = BookOpen;

// Soft colours, written out in full so Tailwind keeps the classes. They follow the light and dark theme.
export const TINTS = [
  { soft: 'bg-orange-400/15', text: 'text-orange-300', ring: 'border-orange-400/40' },
  { soft: 'bg-sky-400/15', text: 'text-sky-300', ring: 'border-sky-400/40' },
  { soft: 'bg-emerald-400/15', text: 'text-emerald-300', ring: 'border-emerald-400/40' },
  { soft: 'bg-rose-400/15', text: 'text-rose-300', ring: 'border-rose-400/40' },
  { soft: 'bg-amber-400/15', text: 'text-amber-300', ring: 'border-amber-400/40' },
  { soft: 'bg-violet-400/15', text: 'text-violet-300', ring: 'border-violet-400/40' },
  { soft: 'bg-teal-400/15', text: 'text-teal-300', ring: 'border-teal-400/40' },
] as const;

export const tintAt = (subjects: string[], subject: string) =>
  TINTS[Math.max(0, subjects.findIndex((s) => subjectKey(s) === subjectKey(subject))) % TINTS.length];
