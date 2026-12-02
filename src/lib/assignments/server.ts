// Server-only helpers for the assignment API (uses the same private storage bucket as Study Materials).

import type { SupabaseClient } from '@supabase/supabase-js';
import { STORAGE_PATH_RE, extOf, validateFileMeta } from '@/lib/materials/config';
import { inspectObject, removeObject } from '@/lib/materials/server';
import type { AssignmentFileKind } from '@/lib/assignments/config';

export const KINDS: AssignmentFileKind[] = ['question', 'solution', 'reference'];
export const KIND_LABEL: Record<AssignmentFileKind, string> = {
  question: 'questions file',
  solution: 'solution file',
  reference: 'reference file',
};

export interface CheckedFile {
  path: string;
  name: string;
  ext: string;
  size: number;
}

// Confirms a file the browser just uploaded with a signed token really is in storage, and is allowed.
// `ref` is { path, file_name } as sent by the browser.
export async function checkUploadedFile(
  admin: SupabaseClient,
  ref: unknown,
  kind: AssignmentFileKind
): Promise<{ ok: true; file: CheckedFile } | { ok: false; error: string }> {
  const label = KIND_LABEL[kind];
  if (!ref || typeof ref !== 'object') return { ok: false, error: `The ${label} is missing.` };
  const r = ref as { path?: unknown; file_name?: unknown };
  const path = typeof r.path === 'string' ? r.path : '';
  const name = typeof r.file_name === 'string' ? r.file_name.slice(0, 200) : '';

  if (!STORAGE_PATH_RE.test(path)) return { ok: false, error: `The ${label} upload reference is invalid.` };
  const meta = validateFileMeta(name, 1);
  if (!meta.ok) return { ok: false, error: meta.error };
  if (extOf(path) !== meta.ext) return { ok: false, error: `The ${label} type does not match the upload.` };

  const object = await inspectObject(admin, path);
  if (!object) return { ok: false, error: `The ${label} was not found in storage. Please upload it again.` };
  const sized = validateFileMeta(name, object.size || 1);
  if (!sized.ok) {
    await removeObject(admin, path);
    return { ok: false, error: sized.error };
  }
  return { ok: true, file: { path, name, ext: meta.ext, size: object.size } };
}

// The database columns for one file.
export function fileColumns(kind: AssignmentFileKind, file: CheckedFile | null): Record<string, unknown> {
  return {
    [`${kind}_path`]: file ? file.path : null,
    [`${kind}_name`]: file ? file.name : null,
    [`${kind}_ext`]: file ? file.ext : null,
    [`${kind}_size`]: file ? file.size : null,
  };
}

export async function removeAll(admin: SupabaseClient, paths: (string | null | undefined)[]) {
  for (const p of paths) if (p) await removeObject(admin, p);
}
