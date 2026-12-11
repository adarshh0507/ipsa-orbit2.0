'use client';

import { WhereItGoes } from '@/components/library/WhereItGoes';
import React, { useMemo, useRef, useState } from 'react';
import { AlertCircle, LoaderCircle, Paperclip, X } from 'lucide-react';
import { Dialog } from '@/components/materials/shared';
import { createAssignment, updateAssignment, type AssignmentFields } from '@/lib/assignments/client';
import type { ClassAssignment } from '@/lib/assignments/config';
import { ACCEPT_ATTR, BRANCHES, SEMESTERS, SUGGESTED_SUBJECTS, formatBytes, validateFileMeta } from '@/lib/materials/config';
import { SECTION_CHOICES, UNITS, buildSubjects } from '@/lib/materials/taxonomy';

const input =
  'w-full rounded-xl border border-line bg-panel-alt px-3.5 py-2.5 text-sm text-ink placeholder:text-muted focus:border-accent focus:outline-none';
const label = 'mb-1.5 block text-xs font-bold uppercase tracking-wide text-ink-soft';

// One file slot: required (questions) or optional (solution, reference).
function FileField({
  title,
  hint,
  required,
  current,
  picked,
  removed,
  onPick,
  onRemove,
  onError,
}: {
  title: string;
  hint: string;
  required?: boolean;
  current: { name: string; size: number | null } | null; // the file already saved (when editing)
  picked: File | null;
  removed: boolean;
  onPick: (f: File | null) => void;
  onRemove?: (removed: boolean) => void;
  onError: (message: string | null) => void;
}) {
  const ref = useRef<HTMLInputElement>(null);
  const name = picked ? picked.name : removed ? null : current?.name ?? null;
  const size = picked ? picked.size : removed ? null : current?.size ?? null;

  const choose = (f: File | null) => {
    if (!f) return;
    const check = validateFileMeta(f.name, f.size);
    if (!check.ok) {
      onError(check.error);
      return;
    }
    onError(null);
    onPick(f);
    onRemove?.(false);
  };

  return (
    <div>
      <span className={label}>
        {title} {required ? <span className="text-accent">*</span> : <span className="font-medium normal-case text-muted">(optional)</span>}
      </span>
      <div className="flex items-center gap-3 rounded-2xl border border-dashed border-line bg-panel-alt p-3">
        <Paperclip className="h-5 w-5 shrink-0 text-accent" aria-hidden="true" />
        <div className="min-w-0 flex-1">
          <p className="truncate text-sm font-semibold text-ink">{name ?? 'No file chosen'}</p>
          <p className="text-xs text-muted">
            {name ? `${size ? formatBytes(size) : ''}${picked && current && !removed ? ' · will replace the current file' : ''}` : hint}
          </p>
        </div>
        {name && !required && (
          <button
            type="button"
            onClick={() => {
              onPick(null);
              onRemove?.(true);
            }}
            aria-label={`Remove ${title}`}
            className="shrink-0 rounded-full p-2 text-ink-soft hover:bg-line"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        )}
        <button type="button" onClick={() => ref.current?.click()} className="shrink-0 rounded-full border border-line px-4 py-2 text-sm font-semibold text-ink hover:border-accent">
          {name ? 'Change' : 'Choose'}
        </button>
        <input
          ref={ref}
          type="file"
          accept={ACCEPT_ATTR}
          className="hidden"
          aria-label={`Choose ${title}`}
          onChange={(e) => {
            choose(e.target.files?.[0] ?? null);
            e.target.value = '';
          }}
        />
      </div>
    </div>
  );
}

export function AssignmentFormDialog({
  open,
  editing,
  knownSubjects,
  nextNumber,
  onClose,
  onSaved,
}: {
  open: boolean;
  editing: ClassAssignment | null; // null = new assignment
  knownSubjects: string[];
  nextNumber: number;
  onClose: () => void;
  onSaved: (a: ClassAssignment, mode: 'created' | 'updated') => void;
}) {
  // The parent mounts this with a new `key` each time it opens, so the fields always start fresh.
  const [fields, setFields] = useState<AssignmentFields>(() => ({
    title: editing?.title ?? '',
    subject: editing?.subject ?? '',
    unit: editing?.unit ?? 1,
    semester: editing?.semester ?? 1,
    branch: editing?.branch ?? 'Data Science',
    section: editing?.section ?? 'Both',
    assignment_number: editing?.assignment_number ?? nextNumber,
    instructions: editing?.instructions ?? '',
    due_date: editing?.due_date ?? '',
    is_published: editing?.is_published ?? true,
    uploaded_by: editing?.uploaded_by ?? '',
  }));
  const [question, setQuestion] = useState<File | null>(null);
  const [solution, setSolution] = useState<File | null>(null);
  const [reference, setReference] = useState<File | null>(null);
  const [removeSolution, setRemoveSolution] = useState(false);
  const [removeReference, setRemoveReference] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const subjects = useMemo(() => buildSubjects(SUGGESTED_SUBJECTS, knownSubjects).sort(), [knownSubjects]);
  const set = (patch: Partial<AssignmentFields>) => setFields((f) => ({ ...f, ...patch }));

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (saving) return;
    if (!editing && !question) {
      setError('Please add the assignment questions file.');
      return;
    }
    setSaving(true);
    setError(null);
    try {
      const files = { question, solution, reference };
      const saved = editing
        ? await updateAssignment(editing.id, fields, files, { solution: removeSolution, reference: removeReference })
        : await createAssignment(fields, files);
      onSaved(saved, editing ? 'updated' : 'created');
    } catch (err) {
      setError((err as Error).message);
      setSaving(false);
    }
  };

  return (
    <Dialog open={open} onClose={onClose} title={editing ? 'Edit assignment' : 'Add assignment'} locked={saving}>
      <form onSubmit={submit} className="flex min-h-0 flex-1 flex-col">
        <div className="space-y-4 overflow-y-auto px-5 py-4">
          <div>
            <label className={label} htmlFor="af-title">Assignment title</label>
            <input id="af-title" className={input} value={fields.title} maxLength={200} required onChange={(e) => set({ title: e.target.value })} placeholder="e.g. Matrices and determinants" />
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label className={label} htmlFor="af-subject">Subject</label>
              <input id="af-subject" list="af-subjects" className={input} value={fields.subject} maxLength={120} required onChange={(e) => set({ subject: e.target.value })} placeholder="Choose or type a subject" />
              <datalist id="af-subjects">
                {subjects.map((s) => (
                  <option key={s} value={s} />
                ))}
              </datalist>
            </div>
            <div className="grid grid-cols-2 gap-4">
              <div>
                <label className={label} htmlFor="af-unit">Unit</label>
                <select id="af-unit" className={input} value={fields.unit} onChange={(e) => set({ unit: Number(e.target.value) })}>
                  {UNITS.map((u) => (
                    <option key={u} value={u}>Unit {u}</option>
                  ))}
                </select>
              </div>
              <div>
                <label className={label} htmlFor="af-number">Number</label>
                <input id="af-number" type="number" min={1} max={99} className={input} value={fields.assignment_number} required onChange={(e) => set({ assignment_number: Number(e.target.value) })} />
              </div>
            </div>
          </div>

          <div className="grid gap-4 sm:grid-cols-3">
            <div>
              <label className={label} htmlFor="af-sem">Semester</label>
              <select id="af-sem" className={input} value={fields.semester} onChange={(e) => set({ semester: Number(e.target.value) })}>
                {SEMESTERS.map((s) => (
                  <option key={s} value={s}>Semester {s}</option>
                ))}
              </select>
            </div>
            <div>
              <label className={label} htmlFor="af-branch">Branch</label>
              <select id="af-branch" className={input} value={fields.branch} onChange={(e) => set({ branch: e.target.value })}>
                {Array.from(new Set<string>([...BRANCHES, fields.branch])).map((b) => (
                  <option key={b} value={b}>{b}</option>
                ))}
              </select>
            </div>
            <div>
              <label className={label} htmlFor="af-section">Section</label>
              <select id="af-section" className={input} value={fields.section} onChange={(e) => set({ section: e.target.value as AssignmentFields['section'] })}>
                {SECTION_CHOICES.map((s) => (
                  <option key={s} value={s}>{s === 'Both' ? 'Both sections' : s}</option>
                ))}
              </select>
            </div>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label className={label} htmlFor="af-due">Due date <span className="font-medium normal-case text-muted">(optional)</span></label>
              <input id="af-due" type="date" className={input} value={fields.due_date} onChange={(e) => set({ due_date: e.target.value })} />
            </div>
            <div>
              <label className={label} htmlFor="af-by">Uploaded by <span className="font-medium normal-case text-muted">(optional)</span></label>
              <input id="af-by" className={input} value={fields.uploaded_by} maxLength={80} onChange={(e) => set({ uploaded_by: e.target.value })} placeholder="Your name" />
            </div>
          </div>

          <div>
            <label className={label} htmlFor="af-instr">Teacher&apos;s instructions <span className="font-medium normal-case text-muted">(optional)</span></label>
            <textarea id="af-instr" className={`${input} min-h-24 resize-y`} value={fields.instructions} maxLength={3000} onChange={(e) => set({ instructions: e.target.value })} placeholder="What did the teacher say about this assignment?" />
          </div>

          <FileField
            title="Questions file"
            hint="PDF, image or document"
            required
            current={editing ? { name: editing.question_name, size: editing.question_size } : null}
            picked={question}
            removed={false}
            onPick={setQuestion}
            onError={setError}
          />
          <FileField
            title="Solved answers"
            hint="You can add this later"
            current={editing?.solution_name ? { name: editing.solution_name, size: editing.solution_size } : null}
            picked={solution}
            removed={removeSolution}
            onPick={setSolution}
            onRemove={setRemoveSolution}
            onError={setError}
          />
          <FileField
            title="Additional reference file"
            hint="Optional extra material"
            current={editing?.reference_name ? { name: editing.reference_name, size: editing.reference_size } : null}
            picked={reference}
            removed={removeReference}
            onPick={setReference}
            onRemove={setRemoveReference}
            onError={setError}
          />

          <WhereItGoes subject={fields.subject} folder="Assignments" unit={fields.unit} />

          <label className="flex cursor-pointer items-start gap-3 rounded-xl border border-line bg-panel-alt p-3">
            <input type="checkbox" className="mt-0.5 h-4 w-4 accent-[var(--accent-strong)]" checked={fields.is_published} onChange={(e) => set({ is_published: e.target.checked })} />
            <span>
              <span className="block text-sm font-bold text-ink">Published</span>
              <span className="block text-xs text-muted">Students can see it. You can publish now and add the solution later.</span>
            </span>
          </label>

          {error && (
            <p role="alert" className="flex items-start gap-2 rounded-xl border border-red-500/30 bg-red-500/10 px-3 py-2.5 text-sm text-red-400">
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
              {error}
            </p>
          )}
        </div>

        <div className="flex items-center justify-end gap-2 border-t border-line px-5 py-3">
          <button type="button" onClick={onClose} disabled={saving} className="rounded-full border border-line px-5 py-2 text-sm font-semibold text-ink-soft hover:border-accent disabled:opacity-50">
            Cancel
          </button>
          <button type="submit" disabled={saving} className="inline-flex items-center gap-2 rounded-full bg-accent-strong px-6 py-2 text-sm font-bold text-on-accent hover:opacity-90 disabled:opacity-60">
            {saving && <LoaderCircle className="h-4 w-4 animate-spin" aria-hidden="true" />}
            {saving ? 'Saving' : editing ? 'Save changes' : 'Add assignment'}
          </button>
        </div>
      </form>
    </Dialog>
  );
}
