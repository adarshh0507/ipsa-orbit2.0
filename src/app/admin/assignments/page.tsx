'use client';

import React, { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { ClipboardList, Eye, EyeOff, FilePlus, LoaderCircle, Pencil, RefreshCw, ShieldCheck, Trash2 } from 'lucide-react';
import { DashboardLayout } from '@/components/layout/DashboardLayout';
import { AssignmentFormDialog } from '@/components/library/AssignmentForm';
import { AssignmentCard, AssignmentPreview, useAssignmentActions } from '@/components/library/AssignmentParts';
import { Dialog, Notice, SkeletonGrid } from '@/components/materials/shared';
import { deleteAssignment, fetchAssignments, setAssignmentPublished } from '@/lib/assignments/client';
import {
  EMPTY_ASSIGNMENT_FILTERS,
  applyAssignmentFilters,
  assignmentFiltersActive,
  type AssignmentFilters,
  type AssignmentSort,
  type ClassAssignment,
} from '@/lib/assignments/config';
import type { ApiError } from '@/lib/materials/client';
import { UNITS, buildSubjects } from '@/lib/materials/taxonomy';

type Load = { state: 'loading' } | { state: 'ready' } | { state: 'login' } | { state: 'setup'; message: string } | { state: 'error'; message: string };

const selectCls = 'w-full rounded-full border border-line bg-panel px-4 py-2 text-sm font-semibold text-ink focus:border-accent focus:outline-none';

export default function AdminAssignmentsPage() {
  const [items, setItems] = useState<ClassAssignment[]>([]);
  const [load, setLoad] = useState<Load>({ state: 'loading' });
  const [filters, setFilters] = useState<AssignmentFilters>(EMPTY_ASSIGNMENT_FILTERS);
  const [status, setStatus] = useState<'all' | 'published' | 'draft'>('all');
  const [form, setForm] = useState<{ key: number; editing: ClassAssignment | null } | null>(null);
  const [toDelete, setToDelete] = useState<ClassAssignment | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [toast, setToast] = useState<string | null>(null);
  const actions = useAssignmentActions();

  const [reloadKey, setReloadKey] = useState(0);

  // Loads (and reloads when "Try again" bumps reloadKey).
  useEffect(() => {
    let alive = true;
    fetchAssignments('all')
      .then((data) => {
        if (!alive) return;
        setItems(data);
        setLoad({ state: 'ready' });
      })
      .catch((e: ApiError) => {
        if (!alive) return;
        if (e.status === 401 || e.status === 403) setLoad({ state: 'login' });
        else if (e.status === 503) setLoad({ state: 'setup', message: e.message });
        else setLoad({ state: 'error', message: e.message });
      });
    return () => {
      alive = false;
    };
  }, [reloadKey]);

  const refresh = () => {
    setLoad({ state: 'loading' });
    setReloadKey((k) => k + 1);
  };

  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(null), 3500);
    return () => clearTimeout(t);
  }, [toast]);

  const set = (patch: Partial<AssignmentFilters>) => setFilters((f) => ({ ...f, ...patch }));
  const subjects = useMemo(() => buildSubjects([], items.map((a) => a.subject)).sort(), [items]);
  const shown = useMemo(
    () => applyAssignmentFilters(items, filters).filter((a) => (status === 'all' ? true : status === 'published' ? a.is_published : !a.is_published)),
    [items, filters, status]
  );
  const stats = useMemo(
    () => ({
      total: items.length,
      published: items.filter((a) => a.is_published).length,
      drafts: items.filter((a) => !a.is_published).length,
      withSolution: items.filter((a) => a.solution_name).length,
    }),
    [items]
  );
  const nextNumber = useMemo(() => (items.length ? Math.min(99, Math.max(...items.map((a) => a.assignment_number)) + 1) : 1), [items]);

  const onSaved = (a: ClassAssignment, mode: 'created' | 'updated') => {
    setItems((all) => (mode === 'created' ? [a, ...all] : all.map((x) => (x.id === a.id ? a : x))));
    setForm(null);
    setToast(mode === 'created' ? 'Assignment added.' : 'Changes saved.');
  };

  const togglePublish = async (a: ClassAssignment) => {
    setBusyId(a.id);
    try {
      const saved = await setAssignmentPublished(a.id, !a.is_published);
      setItems((all) => all.map((x) => (x.id === a.id ? saved : x)));
      setToast(saved.is_published ? 'Published. Students can see it now.' : 'Moved to drafts.');
    } catch (e) {
      setToast((e as Error).message);
    } finally {
      setBusyId(null);
    }
  };

  const confirmDelete = async () => {
    if (!toDelete) return;
    setDeleting(true);
    try {
      await deleteAssignment(toDelete.id);
      setItems((all) => all.filter((x) => x.id !== toDelete.id));
      setToast('Deleted.');
      setToDelete(null);
    } catch (e) {
      setToast((e as Error).message);
    } finally {
      setDeleting(false);
    }
  };

  const small = 'inline-flex items-center gap-1.5 rounded-full border border-line px-3.5 py-1.5 text-sm font-semibold text-ink hover:border-accent disabled:opacity-60';

  return (
    <DashboardLayout role="admin">
      <div className="mx-auto max-w-6xl space-y-6">
        <header className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <div className="flex items-center gap-2.5">
              <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-accent/15 text-accent">
                <ClipboardList className="h-5 w-5" aria-hidden="true" />
              </span>
              <h1 className="font-display text-2xl font-extrabold text-ink sm:text-3xl">Assignments</h1>
            </div>
            <p className="mt-2 max-w-2xl text-sm text-ink-soft">
              Add the assignments your teachers gave in class, and the solved answers when you have them, so everyone can learn from them. Students cannot submit anything here.
            </p>
          </div>
          {load.state === 'ready' && (
            <button
              type="button"
              onClick={() => setForm({ key: Date.now(), editing: null })}
              className="inline-flex items-center gap-2 rounded-full bg-accent-strong px-5 py-2.5 text-sm font-bold text-on-accent hover:opacity-90"
            >
              <FilePlus className="h-4 w-4" aria-hidden="true" />
              Add assignment
            </button>
          )}
        </header>

        {load.state === 'loading' && <SkeletonGrid />}

        {load.state === 'login' && (
          <div className="flex flex-col items-center gap-3 rounded-3xl border border-line bg-panel px-6 py-12 text-center">
            <ShieldCheck className="h-10 w-10 text-accent" aria-hidden="true" />
            <h2 className="font-display text-xl font-extrabold text-ink">Class admin sign-in needed</h2>
            <p className="max-w-md text-sm text-ink-soft">Only class admins can add or change assignments.</p>
            <Link href="/admin-login?next=/admin/assignments" className="rounded-full bg-accent-strong px-5 py-2 text-sm font-bold text-on-accent">
              Sign in as admin
            </Link>
          </div>
        )}

        {load.state === 'setup' && <Notice title="Assignments are not switched on yet">{load.message}</Notice>}

        {load.state === 'error' && (
          <Notice tone="error" title="Could not load assignments">
            <p>{load.message}</p>
            <button type="button" onClick={refresh} className="mt-3 inline-flex items-center gap-1.5 rounded-full border border-line px-4 py-1.5 text-sm font-semibold text-ink hover:border-accent">
              <RefreshCw className="h-4 w-4" aria-hidden="true" />
              Try again
            </button>
          </Notice>
        )}

        {load.state === 'ready' && (
          <>
            <dl className="grid grid-cols-2 gap-3 sm:grid-cols-4">
              {[
                ['Total', stats.total],
                ['Published', stats.published],
                ['Drafts', stats.drafts],
                ['With solution', stats.withSolution],
              ].map(([name, n]) => (
                <div key={name} className="rounded-2xl border border-line bg-panel px-4 py-3">
                  <dt className="text-xs font-bold text-ink-soft">{name}</dt>
                  <dd className="text-2xl font-extrabold text-ink">{n}</dd>
                </div>
              ))}
            </dl>

            {items.length === 0 ? (
              <div className="rounded-3xl border border-line bg-panel px-6 py-14 text-center">
                <ClipboardList className="mx-auto h-10 w-10 text-accent" aria-hidden="true" />
                <h2 className="mt-3 font-display text-xl font-extrabold text-ink">No assignments yet</h2>
                <p className="mx-auto mt-1 max-w-sm text-sm text-ink-soft">Use Add assignment to share the first one with the class.</p>
              </div>
            ) : (
              <section className="space-y-4" aria-label="Manage assignments">
                <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-6">
                  <input
                    type="search"
                    value={filters.q}
                    onChange={(e) => set({ q: e.target.value })}
                    placeholder="Search"
                    aria-label="Search assignments"
                    className={`${selectCls} col-span-2 sm:col-span-1`}
                  />
                  <select aria-label="Subject" className={selectCls} value={filters.subject} onChange={(e) => set({ subject: e.target.value })}>
                    <option value="all">All subjects</option>
                    {subjects.map((s) => (
                      <option key={s} value={s}>{s}</option>
                    ))}
                  </select>
                  <select aria-label="Unit" className={selectCls} value={String(filters.unit)} onChange={(e) => set({ unit: e.target.value === 'all' ? 'all' : Number(e.target.value) })}>
                    <option value="all">All units</option>
                    {UNITS.map((u) => (
                      <option key={u} value={u}>Unit {u}</option>
                    ))}
                  </select>
                  <select aria-label="Section" className={selectCls} value={filters.section} onChange={(e) => set({ section: e.target.value as AssignmentFilters['section'] })}>
                    <option value="all">All sections</option>
                    <option value="DS-1">DS-1</option>
                    <option value="DS-2">DS-2</option>
                  </select>
                  <select aria-label="Status" className={selectCls} value={status} onChange={(e) => setStatus(e.target.value as typeof status)}>
                    <option value="all">Published + drafts</option>
                    <option value="published">Published</option>
                    <option value="draft">Drafts</option>
                  </select>
                  <select aria-label="Sort" className={selectCls} value={filters.sort} onChange={(e) => set({ sort: e.target.value as AssignmentSort })}>
                    <option value="newest">Newest uploads</option>
                    <option value="due">Due date, soonest</option>
                    <option value="number">Subject and number</option>
                  </select>
                </div>

                <p className="text-sm text-muted" aria-live="polite">
                  {shown.length} assignment{shown.length === 1 ? '' : 's'}
                  {(assignmentFiltersActive(filters) || status !== 'all') && (
                    <button
                      type="button"
                      onClick={() => {
                        setFilters({ ...EMPTY_ASSIGNMENT_FILTERS, sort: filters.sort });
                        setStatus('all');
                      }}
                      className="ml-3 font-semibold text-accent hover:underline"
                    >
                      Clear filters
                    </button>
                  )}
                </p>

                {shown.length === 0 ? (
                  <p className="rounded-2xl border border-dashed border-line px-6 py-10 text-center text-sm text-ink-soft">No assignments match these filters.</p>
                ) : (
                  <ul className="grid gap-4 md:grid-cols-2">
                    {shown.map((a) => (
                      <li key={a.id} className="flex flex-col gap-2">
                        <div className="flex-1">
                          <AssignmentCard
                            a={a}
                            onPreview={(x, kind) => actions.setPreview({ assignment: x, kind })}
                            onDownload={actions.download}
                            busyKey={actions.busyKey}
                          />
                        </div>
                        <div className="flex flex-wrap items-center gap-2 rounded-2xl border border-line bg-panel px-3 py-2.5">
                          <button type="button" className={small} onClick={() => setForm({ key: Date.now(), editing: a })}>
                            <Pencil className="h-4 w-4" aria-hidden="true" /> Edit
                          </button>
                          <button type="button" className={small} disabled={busyId === a.id} onClick={() => void togglePublish(a)}>
                            {busyId === a.id ? <LoaderCircle className="h-4 w-4 animate-spin" aria-hidden="true" /> : a.is_published ? <EyeOff className="h-4 w-4" aria-hidden="true" /> : <Eye className="h-4 w-4" aria-hidden="true" />}
                            {a.is_published ? 'Unpublish' : 'Publish'}
                          </button>
                          <button type="button" className={`${small} ml-auto text-red-400`} onClick={() => setToDelete(a)}>
                            <Trash2 className="h-4 w-4" aria-hidden="true" /> Delete
                          </button>
                        </div>
                      </li>
                    ))}
                  </ul>
                )}
              </section>
            )}
          </>
        )}
      </div>

      {form && (
        <AssignmentFormDialog
          key={form.key}
          open
          editing={form.editing}
          knownSubjects={subjects}
          nextNumber={nextNumber}
          onClose={() => setForm(null)}
          onSaved={onSaved}
        />
      )}

      <Dialog open={Boolean(toDelete)} onClose={() => !deleting && setToDelete(null)} title="Delete this assignment?" locked={deleting}>
        <div className="space-y-4 px-5 py-4">
          <p className="text-sm text-ink-soft">
            <span className="font-bold text-ink">{toDelete?.title}</span> and its files will be removed for everyone. This cannot be undone.
          </p>
          <div className="flex justify-end gap-2">
            <button type="button" disabled={deleting} onClick={() => setToDelete(null)} className="rounded-full border border-line px-5 py-2 text-sm font-semibold text-ink-soft hover:border-accent">
              Cancel
            </button>
            <button type="button" disabled={deleting} onClick={() => void confirmDelete()} className="inline-flex items-center gap-2 rounded-full bg-red-500 px-5 py-2 text-sm font-bold text-white hover:opacity-90 disabled:opacity-60">
              {deleting && <LoaderCircle className="h-4 w-4 animate-spin" aria-hidden="true" />}
              Delete
            </button>
          </div>
        </div>
      </Dialog>

      <AssignmentPreview target={actions.preview} onClose={() => actions.setPreview(null)} />
      {(toast || actions.toast) && (
        <div role="status" className="fixed bottom-6 left-1/2 z-50 -translate-x-1/2 rounded-full border border-line bg-panel px-5 py-2.5 text-sm font-semibold text-ink shadow-[var(--card-shadow)]">
          {toast || actions.toast}
        </div>
      )}
    </DashboardLayout>
  );
}
