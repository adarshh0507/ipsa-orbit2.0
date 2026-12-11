import React from 'react';
import { FolderOpen } from 'lucide-react';

// Shown in the admin upload forms: the exact folder path a student will click to find this file.
export function WhereItGoes({ subject, folder, unit }: { subject: string; folder: string; unit?: number | null }) {
  const steps = [subject.trim() || 'Choose a subject', folder, unit ? `Unit ${unit}` : null].filter(Boolean) as string[];
  return (
    <div className="flex items-start gap-3 rounded-xl border border-accent/40 bg-accent/10 p-3" aria-live="polite">
      <FolderOpen className="mt-0.5 h-5 w-5 shrink-0 text-accent" aria-hidden="true" />
      <div className="min-w-0">
        <p className="text-xs font-bold uppercase tracking-wide text-ink-soft">Students will find it in</p>
        <p className="mt-0.5 break-words text-sm font-bold text-ink">
          Notes & Resources › {steps.map((s, i) => (
            <React.Fragment key={i}>
              {i > 0 && ' › '}
              <span className={i === 0 && !subject.trim() ? 'text-muted' : ''}>{s}</span>
            </React.Fragment>
          ))}
        </p>
      </div>
    </div>
  );
}
