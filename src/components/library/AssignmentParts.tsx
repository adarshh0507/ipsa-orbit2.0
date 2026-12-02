'use client';

import React, { useEffect, useState } from 'react';
import { Download, Eye, FileQuestion, LoaderCircle } from 'lucide-react';
import { Dialog, FileTile, formatDate, isNew } from '@/components/materials/shared';
import { downloadAssignmentFile, fetchAssignmentLink } from '@/lib/assignments/client';
import { formatDueDate, type AssignmentFileKind, type ClassAssignment } from '@/lib/assignments/config';
import { formatBytes, kindOf } from '@/lib/materials/config';

const KIND_TITLE: Record<AssignmentFileKind, string> = { question: 'Questions', solution: 'Solution', reference: 'Reference file' };

// Opens one file of an assignment (questions, solution or reference) in a window.
export function AssignmentPreview({
  target,
  onClose,
}: {
  target: { assignment: ClassAssignment; kind: AssignmentFileKind } | null;
  onClose: () => void;
}) {
  const [state, setState] = useState<{ key: string; url?: string; kind?: 'pdf' | 'image' | null; error?: string } | null>(null);
  const [busy, setBusy] = useState(false);

  const key = target ? `${target.assignment.id}:${target.kind}` : '';
  useEffect(() => {
    if (!target) return;
    let cancelled = false;
    fetchAssignmentLink(target.assignment.id, target.kind, 'view')
      .then((r) => !cancelled && setState({ key, url: r.url, kind: r.preview }))
      .catch((e: Error) => !cancelled && setState({ key, error: e.message }));
    return () => {
      cancelled = true;
    };
  }, [target, key]);

  const current = state && state.key === key ? state : null;
  const download = async () => {
    if (!target) return;
    setBusy(true);
    try {
      await downloadAssignmentFile(target.assignment.id, target.kind);
    } catch (e) {
      setState({ key, error: (e as Error).message });
    } finally {
      setBusy(false);
    }
  };

  return (
    <Dialog
      open={Boolean(target)}
      onClose={onClose}
      wide
      title={target ? `${KIND_TITLE[target.kind]}: ${target.assignment.title}` : 'Preview'}
    >
      <div className="flex min-h-0 flex-1 flex-col">
        <div className="min-h-[50vh] flex-1 overflow-auto bg-panel-alt">
          {!current && (
            <div className="flex h-full min-h-[50vh] items-center justify-center text-ink-soft">
              <LoaderCircle className="h-6 w-6 animate-spin" aria-label="Loading" />
            </div>
          )}
          {current?.error && <p role="alert" className="p-6 text-sm text-red-400">{current.error}</p>}
          {current?.url && current.kind === 'pdf' && <iframe src={current.url} title="Preview" className="h-[70vh] w-full border-0" />}
          {/* eslint-disable-next-line @next/next/no-img-element */}
          {current?.url && current.kind === 'image' && <img src={current.url} alt="Preview" className="mx-auto max-h-[70vh] object-contain" />}
          {current?.url && !current.kind && <p className="p-6 text-sm text-ink-soft">This file type cannot be previewed. Please download it instead.</p>}
        </div>
        <div className="flex justify-end border-t border-line px-5 py-3">
          <button
            type="button"
            onClick={download}
            disabled={busy}
            className="inline-flex items-center gap-2 rounded-full bg-accent-strong px-5 py-2 text-sm font-bold text-on-accent hover:opacity-90 disabled:opacity-60"
          >
            {busy ? <LoaderCircle className="h-4 w-4 animate-spin" aria-hidden="true" /> : <Download className="h-4 w-4" aria-hidden="true" />}
            Download
          </button>
        </div>
      </div>
    </Dialog>
  );
}

const btnLine =
  'inline-flex items-center gap-1.5 rounded-full border border-line px-4 py-2 text-sm font-semibold text-ink hover:border-accent disabled:opacity-60';
const btnFill =
  'inline-flex items-center gap-1.5 rounded-full bg-accent-strong px-4 py-2 text-sm font-bold text-on-accent hover:opacity-90 disabled:opacity-60';

export function AssignmentCard({
  a,
  onPreview,
  onDownload,
  busyKey,
  showPlace = true,
}: {
  a: ClassAssignment;
  onPreview: (a: ClassAssignment, kind: AssignmentFileKind) => void;
  onDownload: (a: ClassAssignment, kind: AssignmentFileKind) => void;
  busyKey: string | null;
  showPlace?: boolean;
}) {
  const due = formatDueDate(a.due_date);
  const canPreview = (ext: string | null) => Boolean(ext && kindOf(ext)?.previewable);
  const busy = (kind: AssignmentFileKind) => busyKey === `${a.id}:${kind}`;

  return (
    <article className="flex h-full flex-col rounded-2xl border border-line bg-panel p-4 shadow-[var(--card-shadow)] transition-colors hover:border-accent sm:p-5">
      <div className="flex items-start gap-3">
        <FileTile ext={a.question_ext} />
        <div className="min-w-0 flex-1">
          <p className="text-xs font-bold text-accent">Assignment {a.assignment_number}</p>
          <h3 className="text-base font-bold leading-snug text-ink">{a.title}</h3>
          {showPlace && (
            <p className="mt-0.5 text-xs text-muted">
              {a.subject} · Unit {a.unit}
            </p>
          )}
        </div>
        {isNew(a.created_at) && a.is_published && (
          <span className="shrink-0 rounded-full bg-accent/15 px-2 py-0.5 text-[10px] font-extrabold uppercase tracking-wide text-accent">New</span>
        )}
        {!a.is_published && (
          <span className="shrink-0 rounded-full bg-line px-2 py-0.5 text-[10px] font-extrabold uppercase tracking-wide text-muted">Draft</span>
        )}
      </div>

      <div className="mt-3 flex flex-wrap gap-1.5 text-xs">
        <span className="rounded-full bg-panel-alt px-2.5 py-0.5 font-bold text-ink">Unit {a.unit}</span>
        <span className="rounded-full bg-accent/15 px-2.5 py-0.5 font-bold text-accent">Sem {a.semester}</span>
        <span className="rounded-full bg-panel-alt px-2.5 py-0.5 font-semibold text-ink-soft">{a.section === 'Both' ? 'DS-1 and DS-2' : a.section}</span>
        {due && <span className="rounded-full bg-panel-alt px-2.5 py-0.5 font-semibold text-ink-soft">Due {due}</span>}
      </div>

      {a.instructions && (
        <div className="mt-3 rounded-xl bg-panel-alt p-3 text-sm text-ink-soft">
          <p className="mb-0.5 text-xs font-bold text-ink">Teacher&apos;s instructions</p>
          <p className="line-clamp-4 whitespace-pre-line">{a.instructions}</p>
        </div>
      )}

      <p className="mt-3 text-xs text-muted">
        Uploaded {formatDate(a.created_at)} · Questions {a.question_ext.toUpperCase()} · {formatBytes(a.question_size)}
      </p>

      <div className="mt-auto space-y-3 pt-4">
        <div className="flex flex-wrap items-center gap-2">
          {canPreview(a.question_ext) && (
            <button type="button" className={btnLine} onClick={() => onPreview(a, 'question')}>
              <Eye className="h-4 w-4" aria-hidden="true" /> Preview Questions
            </button>
          )}
          <button type="button" className={btnFill} disabled={busy('question')} onClick={() => onDownload(a, 'question')}>
            {busy('question') ? <LoaderCircle className="h-4 w-4 animate-spin" aria-hidden="true" /> : <Download className="h-4 w-4" aria-hidden="true" />}
            Download Questions
          </button>
        </div>

        {a.solution_name ? (
          <div className="flex flex-wrap items-center gap-2">
            {canPreview(a.solution_ext) && (
              <button type="button" className={btnLine} onClick={() => onPreview(a, 'solution')}>
                <Eye className="h-4 w-4" aria-hidden="true" /> Preview Solution
              </button>
            )}
            <button type="button" className={btnLine} disabled={busy('solution')} onClick={() => onDownload(a, 'solution')}>
              {busy('solution') ? <LoaderCircle className="h-4 w-4 animate-spin" aria-hidden="true" /> : <Download className="h-4 w-4" aria-hidden="true" />}
              Download Solution
            </button>
          </div>
        ) : (
          <p className="flex items-center gap-2 rounded-xl border border-dashed border-line px-3 py-2 text-sm text-ink-soft">
            <FileQuestion className="h-4 w-4 shrink-0" aria-hidden="true" />
            Solution not uploaded yet
          </p>
        )}

        {a.reference_name && (
          <button type="button" className={btnLine} disabled={busy('reference')} onClick={() => onDownload(a, 'reference')}>
            <Download className="h-4 w-4" aria-hidden="true" /> Reference file
          </button>
        )}
      </div>
    </article>
  );
}

// The preview + download plumbing the pages share.
export function useAssignmentActions() {
  const [preview, setPreview] = useState<{ assignment: ClassAssignment; kind: AssignmentFileKind } | null>(null);
  const [busyKey, setBusyKey] = useState<string | null>(null);
  const [toast, setToast] = useState<string | null>(null);

  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(null), 3500);
    return () => clearTimeout(t);
  }, [toast]);

  const download = async (a: ClassAssignment, kind: AssignmentFileKind) => {
    setBusyKey(`${a.id}:${kind}`);
    try {
      await downloadAssignmentFile(a.id, kind);
    } catch (e) {
      setToast((e as Error).message);
    } finally {
      setBusyKey(null);
    }
  };

  return { preview, setPreview, busyKey, download, toast };
}
