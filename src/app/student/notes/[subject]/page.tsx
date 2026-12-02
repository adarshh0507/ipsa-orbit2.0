'use client';

import React from 'react';
import Link from 'next/link';
import { useParams } from 'next/navigation';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { DashboardLayout } from '@/components/layout/DashboardLayout';
import { LibraryStates } from '@/components/library/LibraryStates';
import { FALLBACK_ICON, SUBJECT_ICONS, tintAt } from '@/components/library/subjectLook';
import { UNITS, subjectKey } from '@/lib/materials/taxonomy';
import { assignmentsOf, materialsOf, resolveSubject, unitHref, useLibrary } from '@/lib/library/useLibrary';

export default function SubjectPage() {
  const params = useParams<{ subject: string }>();
  const { materials, assignments, subjects, load, refresh } = useLibrary();

  const subject = resolveSubject(subjects, decodeURIComponent(params.subject ?? ''));
  const tint = tintAt(subjects, subject);
  const Icon = SUBJECT_ICONS[subjectKey(subject)] ?? FALLBACK_ICON;
  const subjectFiles = materialsOf(materials, subject);
  const subjectTasks = assignmentsOf(assignments, subject);
  const unsorted = subjectFiles.filter((m) => m.unit === null).length;

  const tile = 'group relative overflow-hidden rounded-3xl border border-line bg-panel p-5 transition duration-200 hover:-translate-y-1 hover:border-accent hover:shadow-[var(--card-shadow)] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent';

  return (
    <DashboardLayout role="student">
      <div className="mx-auto max-w-5xl space-y-6">
        <nav aria-label="You are here" className="flex flex-wrap items-center gap-2 text-sm">
          <Link href="/student/notes" className="inline-flex items-center gap-1 rounded-full border border-line px-3 py-1.5 font-semibold text-ink hover:border-accent hover:text-accent">
            <ChevronLeft className="h-4 w-4" aria-hidden="true" /> All subjects
          </Link>
        </nav>

        <div className={`flex items-center gap-4 rounded-3xl border p-5 ${tint.ring} ${tint.soft}`}>
          <Icon className={`h-10 w-10 shrink-0 ${tint.text}`} aria-hidden="true" />
          <div>
            <h1 className="text-xl font-bold text-ink sm:text-2xl">{subject}</h1>
            <p className="text-sm text-ink-soft">Choose a unit to see its notes, assignments and papers.</p>
          </div>
        </div>

        <LibraryStates load={load} refresh={() => void refresh()} />

        {load.state === 'ready' && (
          <section aria-label="Units" className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {UNITS.map((unit) => {
              const files = subjectFiles.filter((m) => m.unit === unit).length;
              const tasks = subjectTasks.filter((a) => a.unit === unit).length;
              const total = files + tasks;
              return (
                <Link key={unit} href={unitHref(subject, unit)} className={tile}>
                  <span aria-hidden="true" className={`absolute -right-6 -top-6 h-24 w-24 rounded-full ${tint.soft}`} />
                  <span className={`relative flex h-12 w-12 items-center justify-center rounded-2xl text-xl font-black ${tint.soft} ${tint.text}`}>{unit}</span>
                  <h2 className="relative mt-3 text-lg font-bold text-ink">Unit {unit}</h2>
                  <p className={`relative mt-1 text-sm font-semibold ${total ? tint.text : 'text-ink-soft'}`}>
                    {total === 0 ? 'Nothing uploaded yet' : `${files} ${files === 1 ? 'material' : 'materials'} · ${tasks} ${tasks === 1 ? 'assignment' : 'assignments'}`}
                  </p>
                  <ChevronRight className="absolute right-4 top-1/2 h-5 w-5 -translate-y-1/2 text-ink-soft transition group-hover:translate-x-1 group-hover:text-accent" aria-hidden="true" />
                </Link>
              );
            })}

            {unsorted > 0 && (
              <Link href={unitHref(subject, 'general')} className={tile}>
                <h2 className="text-lg font-bold text-ink">Not unit-specific</h2>
                <p className="mt-1 text-sm font-semibold text-ink-soft">
                  {unsorted} {unsorted === 1 ? 'material' : 'materials'}
                </p>
                <p className="mt-2 text-xs text-muted">Files that are not tied to one unit.</p>
              </Link>
            )}
          </section>
        )}
      </div>
    </DashboardLayout>
  );
}
