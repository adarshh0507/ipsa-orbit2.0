'use client';

import React, { useMemo, useState } from 'react';
import { ClipboardList, Search } from 'lucide-react';
import { DashboardLayout } from '@/components/layout/DashboardLayout';
import { AssignmentCard, AssignmentPreview, useAssignmentActions } from '@/components/library/AssignmentParts';
import { LibraryStates } from '@/components/library/LibraryStates';
import {
  EMPTY_ASSIGNMENT_FILTERS,
  applyAssignmentFilters,
  assignmentFiltersActive,
  type AssignmentFilters,
  type AssignmentSort,
} from '@/lib/assignments/config';
import { SEMESTERS } from '@/lib/materials/config';
import { UNITS, buildSubjects } from '@/lib/materials/taxonomy';
import { useLibrary } from '@/lib/library/useLibrary';

const selectCls = 'w-full rounded-full border border-line bg-panel px-4 py-2 text-sm font-semibold text-ink focus:border-accent focus:outline-none';

export default function StudentAssignmentsPage() {
  const { assignments, load, refresh } = useLibrary();
  const [filters, setFilters] = useState<AssignmentFilters>(EMPTY_ASSIGNMENT_FILTERS);
  const actions = useAssignmentActions();
  const set = (patch: Partial<AssignmentFilters>) => setFilters((f) => ({ ...f, ...patch }));

  const subjects = useMemo(() => buildSubjects([], assignments.map((a) => a.subject)).sort(), [assignments]);
  const shown = useMemo(() => applyAssignmentFilters(assignments, filters), [assignments, filters]);

  return (
    <DashboardLayout role="student">
      <div className="mx-auto max-w-6xl space-y-6">
        <header>
          <div className="flex items-center gap-2.5">
            <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-accent/15 text-accent">
              <ClipboardList className="h-5 w-5" aria-hidden="true" />
            </span>
            <h1 className="font-display text-2xl font-extrabold text-ink sm:text-3xl">Assignments</h1>
          </div>
          <p className="mt-2 text-sm text-ink-soft">
            Assignments your teachers gave in class, shared by your class admins, with solutions when they are available. This is a place to learn from them. There is nothing to submit here.
          </p>
        </header>

        <LibraryStates load={load} refresh={() => void refresh()} />

        {load.state === 'ready' && (
          <>
            {assignments.length === 0 ? (
              <div className="rounded-3xl border border-line bg-panel px-6 py-14 text-center">
                <ClipboardList className="mx-auto h-10 w-10 text-accent" aria-hidden="true" />
                <h2 className="mt-3 font-display text-xl font-extrabold text-ink">No assignments yet</h2>
                <p className="mx-auto mt-1 max-w-sm text-sm text-ink-soft">When your class admins upload an assignment, it will show up here.</p>
              </div>
            ) : (
              <section aria-label="Browse assignments" className="space-y-4">
                <div className="space-y-3">
                  <div className="relative">
                    <Search className="pointer-events-none absolute left-4 top-1/2 h-4 w-4 -translate-y-1/2 text-muted" aria-hidden="true" />
                    <input
                      type="search"
                      value={filters.q}
                      onChange={(e) => set({ q: e.target.value })}
                      placeholder="Search by title, subject or instructions"
                      aria-label="Search assignments"
                      className="w-full rounded-full border border-line bg-panel py-3 pl-11 pr-4 text-sm text-ink placeholder:text-muted focus:border-accent focus:outline-none"
                    />
                  </div>
                  <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-5">
                    <select aria-label="Semester" className={selectCls} value={String(filters.semester)} onChange={(e) => set({ semester: e.target.value === 'all' ? 'all' : Number(e.target.value) })}>
                      <option value="all">All semesters</option>
                      {SEMESTERS.map((s) => (
                        <option key={s} value={s}>Semester {s}</option>
                      ))}
                    </select>
                    <select aria-label="Section" className={selectCls} value={filters.section} onChange={(e) => set({ section: e.target.value as AssignmentFilters['section'] })}>
                      <option value="all">All sections</option>
                      <option value="DS-1">DS-1</option>
                      <option value="DS-2">DS-2</option>
                    </select>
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
                    <select aria-label="Sort" className={selectCls} value={filters.sort} onChange={(e) => set({ sort: e.target.value as AssignmentSort })}>
                      <option value="newest">Newest uploads</option>
                      <option value="due">Due date, soonest first</option>
                      <option value="number">Subject and number</option>
                    </select>
                  </div>
                </div>

                <p className="text-sm text-muted" aria-live="polite">
                  {shown.length} assignment{shown.length === 1 ? '' : 's'}
                  {assignmentFiltersActive(filters) && (
                    <button type="button" onClick={() => setFilters({ ...EMPTY_ASSIGNMENT_FILTERS, sort: filters.sort })} className="ml-3 font-semibold text-accent hover:underline">
                      Clear filters
                    </button>
                  )}
                </p>

                {shown.length === 0 ? (
                  <p className="rounded-2xl border border-dashed border-line px-6 py-10 text-center text-sm text-ink-soft">No assignments match these filters.</p>
                ) : (
                  <ul className="grid gap-3 md:grid-cols-2">
                    {shown.map((a) => (
                      <li key={a.id}>
                        <AssignmentCard
                          a={a}
                          onPreview={(x, kind) => actions.setPreview({ assignment: x, kind })}
                          onDownload={actions.download}
                          busyKey={actions.busyKey}
                        />
                      </li>
                    ))}
                  </ul>
                )}
              </section>
            )}
          </>
        )}
      </div>

      <AssignmentPreview target={actions.preview} onClose={() => actions.setPreview(null)} />
      {actions.toast && (
        <div role="status" className="fixed bottom-6 left-1/2 z-50 -translate-x-1/2 rounded-full border border-line bg-panel px-5 py-2.5 text-sm font-semibold text-ink shadow-[var(--card-shadow)]">
          {actions.toast}
        </div>
      )}
    </DashboardLayout>
  );
}
