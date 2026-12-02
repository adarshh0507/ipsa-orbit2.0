'use client';

import React, { useCallback, useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { useParams } from 'next/navigation';
import { ChevronLeft, FolderOpen } from 'lucide-react';
import { DashboardLayout } from '@/components/layout/DashboardLayout';
import { AssignmentCard, AssignmentPreview, useAssignmentActions } from '@/components/library/AssignmentParts';
import { LibraryStates } from '@/components/library/LibraryStates';
import { FALLBACK_ICON, SUBJECT_ICONS, tintAt } from '@/components/library/subjectLook';
import { MaterialCard, Notice, PreviewDialog } from '@/components/materials/shared';
import { downloadMaterial, fetchFileLink } from '@/lib/materials/client';
import type { StudyMaterial } from '@/lib/materials/config';
import { UNIT_SECTIONS, parseUnit, subjectKey, unitLabel, type UnitSectionId } from '@/lib/materials/taxonomy';
import { assignmentsOf, materialsOf, resolveSubject, subjectHref, useLibrary } from '@/lib/library/useLibrary';

const EMPTY_TEXT: Record<UnitSectionId, string> = {
  notes: 'No notes uploaded for this unit yet.',
  assignments: 'No assignments uploaded for this unit yet.',
  pyq: 'No previous year questions uploaded for this unit yet.',
  important: 'No important questions uploaded for this unit yet.',
  slides: 'No lecture slides uploaded for this unit yet.',
  reference: 'No reference material uploaded for this unit yet.',
};

export default function UnitPage() {
  const params = useParams<{ subject: string; unit: string }>();
  const { materials, assignments, subjects, load, refresh } = useLibrary();
  const [tab, setTab] = useState<UnitSectionId>('notes');
  const [preview, setPreview] = useState<StudyMaterial | null>(null);
  const [downloadingId, setDownloadingId] = useState<string | null>(null);
  const [toast, setToast] = useState<string | null>(null);
  const assignmentActions = useAssignmentActions();

  const subject = resolveSubject(subjects, decodeURIComponent(params.subject ?? ''));
  const general = params.unit === 'general';
  const unit = general ? null : parseUnit(params.unit);
  const validUnit = general || unit !== null;
  const tint = tintAt(subjects, subject);
  const Icon = SUBJECT_ICONS[subjectKey(subject)] ?? FALLBACK_ICON;

  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(null), 3500);
    return () => clearTimeout(t);
  }, [toast]);

  const inUnitFiles = useMemo(() => materialsOf(materials, subject).filter((m) => m.unit === unit), [materials, subject, unit]);
  const inUnitTasks = useMemo(() => (unit ? assignmentsOf(assignments, subject).filter((a) => a.unit === unit) : []), [assignments, subject, unit]);

  const filesFor = (id: UnitSectionId) => {
    const section = UNIT_SECTIONS.find((s) => s.id === id);
    return section ? inUnitFiles.filter((m) => (section.categories as readonly string[]).includes(m.category)) : [];
  };
  const countFor = (id: UnitSectionId) => (id === 'assignments' ? inUnitTasks.length : filesFor(id).length);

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

  const shownFiles = filesFor(tab);
  const sectionLabel = UNIT_SECTIONS.find((s) => s.id === tab)?.label ?? '';

  return (
    <DashboardLayout role="student">
      <div className="mx-auto max-w-5xl space-y-6">
        <nav aria-label="You are here" className="flex flex-wrap items-center gap-2 text-sm">
          <Link href={subjectHref(subject)} className="inline-flex items-center gap-1 rounded-full border border-line px-3 py-1.5 font-semibold text-ink hover:border-accent hover:text-accent">
            <ChevronLeft className="h-4 w-4" aria-hidden="true" /> {subject}
          </Link>
        </nav>

        <div className={`flex items-center gap-4 rounded-3xl border p-5 ${tint.ring} ${tint.soft}`}>
          <Icon className={`h-10 w-10 shrink-0 ${tint.text}`} aria-hidden="true" />
          <div>
            <h1 className="text-xl font-bold text-ink sm:text-2xl">
              {subject}: {validUnit ? unitLabel(unit) : 'Unit not found'}
            </h1>
            <p className="text-sm text-ink-soft">Everything uploaded for this unit.</p>
          </div>
        </div>

        <LibraryStates load={load} refresh={() => void refresh()} />

        {load.state === 'ready' && !validUnit && (
          <Notice tone="error" title="This unit does not exist">
            Every subject has Unit 1 to Unit 5.{' '}
            <Link href={subjectHref(subject)} className="font-semibold text-accent hover:underline">
              Back to the units
            </Link>
          </Notice>
        )}

        {load.state === 'ready' && validUnit && (
          <>
            <div className="-mx-4 overflow-x-auto px-4 sm:mx-0 sm:px-0" role="tablist" aria-label="What to show">
              <div className="flex w-max gap-2">
                {UNIT_SECTIONS.map((s) => {
                  const n = countFor(s.id);
                  const active = tab === s.id;
                  return (
                    <button
                      key={s.id}
                      type="button"
                      role="tab"
                      aria-selected={active}
                      onClick={() => setTab(s.id)}
                      className={`whitespace-nowrap rounded-full border px-4 py-2 text-sm font-semibold transition-colors ${
                        active ? 'border-accent bg-accent-strong text-on-accent' : 'border-line bg-panel text-ink-soft hover:border-accent'
                      }`}
                    >
                      {s.label} <span className={active ? 'opacity-90' : 'text-muted'}>({n})</span>
                    </button>
                  );
                })}
              </div>
            </div>

            <section role="tabpanel" aria-label={sectionLabel}>
              {countFor(tab) === 0 ? (
                <div className="flex flex-col items-center rounded-3xl border border-dashed border-line bg-panel/50 px-6 py-14 text-center">
                  <FolderOpen className="h-10 w-10 text-accent" aria-hidden="true" />
                  <p className="mt-3 text-base font-semibold text-ink">{general && tab === 'assignments' ? 'Assignments always belong to a unit.' : EMPTY_TEXT[tab]}</p>
                  <p className="mt-1 text-sm text-ink-soft">It will show up here as soon as a class admin uploads it.</p>
                </div>
              ) : tab === 'assignments' ? (
                <ul className="grid gap-3 md:grid-cols-2">
                  {inUnitTasks.map((a) => (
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
