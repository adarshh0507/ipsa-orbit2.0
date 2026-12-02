'use client';

import React from 'react';
import Link from 'next/link';
import { ChevronRight, Library } from 'lucide-react';
import { DashboardLayout } from '@/components/layout/DashboardLayout';
import { LibraryStates } from '@/components/library/LibraryStates';
import { FALLBACK_ICON, SUBJECT_ICONS, tintAt } from '@/components/library/subjectLook';
import { subjectKey } from '@/lib/materials/taxonomy';
import { assignmentsOf, materialsOf, subjectHref, useLibrary } from '@/lib/library/useLibrary';

export default function NotesPage() {
  const { materials, assignments, subjects, load, refresh } = useLibrary();

  return (
    <DashboardLayout role="student">
      <div className="mx-auto max-w-5xl space-y-6">
        <div>
          <h1 className="text-2xl font-bold text-ink sm:text-3xl">Notes & Resources</h1>
          <p className="mt-1 text-sm text-ink-soft">
            Pick a subject to open its five units. To search every uploaded file at once, use{' '}
            <Link href="/student/materials" className="font-semibold text-accent hover:underline">
              Study Materials
            </Link>
            .
          </p>
        </div>

        <LibraryStates load={load} refresh={() => void refresh()} />

        {load.state === 'ready' && (
          <section aria-label="Subjects" className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {subjects.map((subject) => {
              const tint = tintAt(subjects, subject);
              const Icon = SUBJECT_ICONS[subjectKey(subject)] ?? FALLBACK_ICON;
              const files = materialsOf(materials, subject).length;
              const tasks = assignmentsOf(assignments, subject).length;
              return (
                <Link
                  key={subject}
                  href={subjectHref(subject)}
                  className="group relative overflow-hidden rounded-3xl border border-line bg-panel p-5 text-left transition duration-200 hover:-translate-y-1 hover:border-accent hover:shadow-[var(--card-shadow)] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
                >
                  <span aria-hidden="true" className={`absolute -right-8 -top-8 h-32 w-32 rounded-full ${tint.soft}`} />
                  <span aria-hidden="true" className={`absolute -bottom-10 -left-6 h-24 w-24 rounded-full opacity-60 ${tint.soft}`} />
                  <span className={`relative flex h-14 w-14 items-center justify-center rounded-2xl ${tint.soft} ${tint.text}`}>
                    <Icon className="h-7 w-7" aria-hidden="true" />
                  </span>
                  <h2 className="relative mt-4 text-lg font-bold leading-snug text-ink">{subject}</h2>
                  <p className="relative mt-0.5 text-sm text-ink-soft">Unit 1 to Unit 5</p>
                  <div className="relative mt-4 flex flex-wrap gap-2 text-xs font-semibold">
                    <span className={`rounded-full px-2.5 py-1 ${tint.soft} ${tint.text}`}>
                      {files} {files === 1 ? 'material' : 'materials'}
                    </span>
                    <span className={`rounded-full px-2.5 py-1 ${tint.soft} ${tint.text}`}>
                      {tasks} {tasks === 1 ? 'assignment' : 'assignments'}
                    </span>
                  </div>
                  <ChevronRight
                    className="absolute right-4 top-1/2 h-5 w-5 -translate-y-1/2 text-ink-soft transition group-hover:translate-x-1 group-hover:text-accent"
                    aria-hidden="true"
                  />
                </Link>
              );
            })}
            {subjects.length === 0 && (
              <div className="rounded-3xl border border-line bg-panel px-6 py-14 text-center sm:col-span-2 lg:col-span-3">
                <Library className="mx-auto h-10 w-10 text-accent" aria-hidden="true" />
                <h2 className="mt-3 font-display text-xl font-extrabold text-ink">No subjects yet</h2>
              </div>
            )}
          </section>
        )}
      </div>
    </DashboardLayout>
  );
}
