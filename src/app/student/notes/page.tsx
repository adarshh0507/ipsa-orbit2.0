'use client';

import React from 'react';
import Link from 'next/link';
import { Library } from 'lucide-react';
import { DashboardLayout } from '@/components/layout/DashboardLayout';
import { FolderTile } from '@/components/library/FolderTile';
import { LibraryStates } from '@/components/library/LibraryStates';
import { subjectIcon } from '@/components/library/folders';
import { assignmentsOf, materialsOf, subjectHref, subjectPalette, useLibrary } from '@/lib/library/useLibrary';

export default function NotesPage() {
  const { materials, assignments, subjects, load, refresh } = useLibrary();

  return (
    <DashboardLayout role="student">
      <div className="mx-auto max-w-5xl space-y-6">
        <div>
          <h1 className="text-2xl font-bold text-ink sm:text-3xl">Notes & Resources</h1>
          <p className="mt-1 text-sm text-ink-soft">
            Open a subject folder to find its notes, assignments and previous year papers. To search every file at once, use{' '}
            <Link href="/student/materials" className="font-semibold text-accent hover:underline">
              Study Materials
            </Link>
            .
          </p>
        </div>

        <LibraryStates load={load} refresh={() => void refresh()} quiet />

        {/* The folders do not wait for the server; only the file counts do. */}
        {(load.state === 'ready' || load.state === 'loading') && (
          <section aria-label="Subjects" className="grid gap-x-5 gap-y-7 sm:grid-cols-2 lg:grid-cols-3">
            {subjects.map((subject) => {
              const files = materialsOf(materials, subject).length;
              const tasks = assignmentsOf(assignments, subject).length;
              return (
                <FolderTile
                  key={subject}
                  href={subjectHref(subject)}
                  title={subject}
                  subtitle="Notes · Assignments · Papers"
                  count={load.state === 'ready' ? files + tasks : null}
                  unit="files"
                  Icon={subjectIcon(subject)}
                  palette={subjectPalette(subjects, subject)}
                />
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
