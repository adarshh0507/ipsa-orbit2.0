'use client';

import React from 'react';
import Link from 'next/link';
import { useParams } from 'next/navigation';
import { ChevronLeft } from 'lucide-react';
import { DashboardLayout } from '@/components/layout/DashboardLayout';
import { FolderTile } from '@/components/library/FolderTile';
import { FOLDERS, subjectIcon } from '@/components/library/folders';
import { LibraryStates } from '@/components/library/LibraryStates';
import { tintAt } from '@/components/library/subjectLook';
import { UNIT_SECTIONS } from '@/lib/materials/taxonomy';
import { assignmentsOf, folderHref, materialsOf, resolveSubject, useLibrary } from '@/lib/library/useLibrary';

export default function SubjectPage() {
  const params = useParams<{ subject: string }>();
  const { materials, assignments, subjects, load, refresh } = useLibrary();

  const subject = resolveSubject(subjects, decodeURIComponent(params.subject ?? ''));
  const tint = tintAt(subjects, subject);
  const Icon = subjectIcon(subject);
  const files = materialsOf(materials, subject);
  const tasks = assignmentsOf(assignments, subject);

  const countOf = (id: string) => {
    if (id === 'assignments') return tasks.length;
    const section = UNIT_SECTIONS.find((s) => s.id === id);
    return section ? files.filter((m) => (section.categories as readonly string[]).includes(m.category)).length : 0;
  };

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
            <p className="text-sm text-ink-soft">
              {load.state !== 'ready'
                ? 'Open a folder to see what is inside.'
                : files.length + tasks.length === 0
                ? 'Nothing uploaded for this subject yet.'
                : `${files.length + tasks.length} ${files.length + tasks.length === 1 ? 'file' : 'files'} in ${FOLDERS.filter((f) => countOf(f.id) > 0).length} folders. Open one to see what is inside.`}
            </p>
          </div>
        </div>

        <LibraryStates load={load} refresh={() => void refresh()} quiet />

        {/* The folders do not wait for the server; only the file counts do. */}
        {(load.state === 'ready' || load.state === 'loading') && (
          <section aria-label="Folders" className="grid gap-x-5 gap-y-7 sm:grid-cols-2 lg:grid-cols-3">
            {FOLDERS.map((f) => (
              <FolderTile
                key={f.id}
                href={folderHref(subject, f.id)}
                title={f.label}
                subtitle={f.blurb}
                count={load.state === 'ready' ? countOf(f.id) : null}
                unit="files"
                Icon={f.Icon}
                palette={f.palette}
              />
            ))}
          </section>
        )}
      </div>
    </DashboardLayout>
  );
}
