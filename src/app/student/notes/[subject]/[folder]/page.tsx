'use client';

import React, { useCallback, useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { useParams, useRouter } from 'next/navigation';
import { ChevronLeft, FolderOpen } from 'lucide-react';
import { DashboardLayout } from '@/components/layout/DashboardLayout';
import { AssignmentCard, AssignmentPreview, useAssignmentActions } from '@/components/library/AssignmentParts';
import { folderInfo } from '@/components/library/folders';
import { LibraryStates } from '@/components/library/LibraryStates';
import { MaterialCard, Notice, PreviewDialog } from '@/components/materials/shared';
import { downloadMaterial, fetchFileLink } from '@/lib/materials/client';
import type { StudyMaterial } from '@/lib/materials/config';
import { UNITS, UNIT_SECTIONS } from '@/lib/materials/taxonomy';
import { assignmentsOf, materialsOf, resolveSubject, subjectHref, useLibrary } from '@/lib/library/useLibrary';
import { FOLDER_PALETTES } from '@/components/library/FolderTile';
import { GlidePill } from '@/components/ui/GlidePill';

type UnitFilter = 'all' | 'general' | number;

export default function FolderPage() {
  const params = useParams<{ subject: string; folder: string }>();
  const router = useRouter();
  const { materials, assignments, subjects, load, refresh } = useLibrary();
  const [unit, setUnit] = useState<UnitFilter>('all');
  const [preview, setPreview] = useState<StudyMaterial | null>(null);
  const [downloadingId, setDownloadingId] = useState<string | null>(null);
  const [toast, setToast] = useState<string | null>(null);
  const assignmentActions = useAssignmentActions();

  const subject = resolveSubject(subjects, decodeURIComponent(params.subject ?? ''));
  const folder = folderInfo(params.folder ?? '');
  const isAssignments = folder?.id === 'assignments';
  const palette = FOLDER_PALETTES[(folder?.palette ?? 0) % FOLDER_PALETTES.length];

  // Links from the old "subject > unit" pages (a number or "general") now go back to the subject's folders.
  useEffect(() => {
    if (!folder && /^(\d+|general)$/.test(params.folder ?? '')) router.replace(subjectHref(subject));
  }, [folder, params.folder, router, subject]);

  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(null), 3500);
    return () => clearTimeout(t);
  }, [toast]);

  const folderFiles = useMemo(() => {
    const section = UNIT_SECTIONS.find((s) => s.id === folder?.id);
    if (!section || isAssignments) return [];
    return materialsOf(materials, subject).filter((m) => (section.categories as readonly string[]).includes(m.category));
  }, [materials, subject, folder, isAssignments]);
  const folderTasks = useMemo(() => (isAssignments ? assignmentsOf(assignments, subject) : []), [assignments, subject, isAssignments]);

  const unitOf = (x: { unit: number | null }) => x.unit;
  const matches = (x: { unit: number | null }) => unit === 'all' || (unit === 'general' ? unitOf(x) === null : unitOf(x) === unit);
  const shownFiles = folderFiles.filter(matches);
  const shownTasks = folderTasks.filter(matches);
  const total = isAssignments ? folderTasks.length : folderFiles.length;
  const shown = isAssignments ? shownTasks.length : shownFiles.length;
  const hasGeneral = folderFiles.some((m) => m.unit === null);

  const countFor = (u: UnitFilter) => {
    const pick = (x: { unit: number | null }) => u === 'all' || (u === 'general' ? x.unit === null : x.unit === u);
    return (isAssignments ? folderTasks : folderFiles).filter(pick).length;
  };

  const download = useCallback(async (m: StudyMaterial) => {
    setDownloadingId(m.id);
    try {
      await downloadMaterial(m.id);
    } catch (e) {
      setToast((e as Error).message);
    } finally {
      setDownloadingId(null);
    }
  }, []);
  const loadPreview = useCallback((id: string) => fetchFileLink(id, 'view'), []);

  const chips: { id: UnitFilter; label: string }[] = [
    { id: 'all', label: 'All units' },
    ...UNITS.map((u) => ({ id: u as UnitFilter, label: `Unit ${u}` })),
    ...(hasGeneral ? [{ id: 'general' as UnitFilter, label: 'Not unit-specific' }] : []),
  ];

  return (
    <DashboardLayout role="student">
      <div className="mx-auto max-w-5xl space-y-6">
        <nav aria-label="You are here" className="flex flex-wrap items-center gap-2 text-sm">
          <Link href={subjectHref(subject)} className="inline-flex items-center gap-1 rounded-full border border-line px-3 py-1.5 font-semibold text-ink hover:border-accent hover:text-accent">
            <ChevronLeft className="h-4 w-4" aria-hidden="true" /> {subject}
          </Link>
        </nav>

        {folder ? (
          <div className="flex items-center gap-4 rounded-3xl border border-line p-5" style={{ background: `linear-gradient(120deg, ${palette.back}33, transparent)` }}>
            <span className="flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl" style={{ background: `linear-gradient(160deg, ${palette.from}, ${palette.to})`, color: palette.ink }}>
              <folder.Icon className="h-7 w-7" aria-hidden="true" />
            </span>
            <div className="min-w-0">
              <h1 className="text-xl font-bold text-ink sm:text-2xl">{folder.label}</h1>
              <p className="truncate text-sm text-ink-soft">{subject}</p>
            </div>
          </div>
        ) : (
          load.state === 'ready' && (
            <Notice tone="error" title="This folder does not exist">
              <Link href={subjectHref(subject)} className="font-semibold text-accent hover:underline">
                Back to {subject}
              </Link>
            </Notice>
          )
        )}

        <LibraryStates load={load} refresh={() => void refresh()} />

        {load.state === 'ready' && folder && (
          <>
            {total > 0 && (
              <div className="-mx-4 overflow-x-auto px-4 sm:mx-0 sm:px-0" role="group" aria-label="Filter by unit">
                <div className="relative isolate flex w-max gap-2">
                  <GlidePill id="unit-chips" className="rounded-full border border-accent bg-accent-strong" />
                  {chips.map((c) => {
                    const active = unit === c.id;
                    const n = countFor(c.id);
                    return (
                      <button
                        key={String(c.id)}
                        type="button"
                        aria-pressed={active}
                        data-glide-active={active || undefined}
                        onClick={() => setUnit(c.id)}
                        className={`whitespace-nowrap rounded-full border px-4 py-2 text-sm font-semibold transition-colors ${
                          active ? 'border-transparent text-on-accent' : 'border-line bg-panel text-ink-soft hover:border-accent'
                        }`}
                      >
                        {c.label} <span className={active ? 'opacity-90' : 'text-muted'}>({n})</span>
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            <section aria-label={folder.label}>
              {shown === 0 ? (
                <div className="flex flex-col items-center rounded-3xl border border-dashed border-line bg-panel/50 px-6 py-14 text-center">
                  <FolderOpen className="h-10 w-10 text-accent" aria-hidden="true" />
                  <p className="mt-3 text-base font-semibold text-ink">
                    {total === 0 ? folder.empty : `Nothing for ${unit === 'general' ? 'this filter' : `Unit ${unit}`} in this folder.`}
                  </p>
                  <p className="mt-1 text-sm text-ink-soft">
                    {total === 0 ? 'It will show up here as soon as a class admin uploads it.' : 'Try another unit.'}
                  </p>
                </div>
              ) : isAssignments ? (
                <ul className="grid gap-3 md:grid-cols-2">
                  {shownTasks.map((a) => (
                    <li key={a.id}>
                      <AssignmentCard
                        a={a}
                        showPlace={false}
                        onPreview={(x, kind) => assignmentActions.setPreview({ assignment: x, kind })}
                        onDownload={assignmentActions.download}
                        busyKey={assignmentActions.busyKey}
                      />
                    </li>
                  ))}
                </ul>
              ) : (
                <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                  {shownFiles.map((m) => (
                    <li key={m.id}>
                      <MaterialCard m={m} onPreview={setPreview} onDownload={download} downloading={downloadingId === m.id} />
                    </li>
                  ))}
                </ul>
              )}
            </section>
          </>
        )}
      </div>

      <PreviewDialog material={preview} onClose={() => setPreview(null)} load={loadPreview} onDownload={download} />
      <AssignmentPreview target={assignmentActions.preview} onClose={() => assignmentActions.setPreview(null)} />

      {(toast || assignmentActions.toast) && (
        <div role="status" className="fixed bottom-6 left-1/2 z-50 -translate-x-1/2 rounded-full border border-line bg-panel px-5 py-2.5 text-sm font-semibold text-ink shadow-[var(--card-shadow)]">
          {toast || assignmentActions.toast}
        </div>
      )}
    </DashboardLayout>
  );
}
