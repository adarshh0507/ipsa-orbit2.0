'use client';

// Browser-side helpers for /api/assignments. Class admins are recognised by their login cookie,
// students by their Supabase access token. Files go straight to private storage with signed tokens.

import { call, uploadFile, type FileLink } from '@/lib/materials/client';
import type { AssignmentFileKind, ClassAssignment } from '@/lib/assignments/config';
import type { SectionChoice } from '@/lib/materials/taxonomy';

export async function fetchAssignments(scope: 'published' | 'all' = 'published'): Promise<ClassAssignment[]> {
  const json = await call<{ assignments: ClassAssignment[] }>(`/api/assignments${scope === 'all' ? '?scope=all' : ''}`);
  return json.assignments;
}

export function fetchAssignmentLink(id: string, kind: AssignmentFileKind, mode: 'view' | 'download'): Promise<FileLink> {
  return call<FileLink & { ok: true }>(`/api/assignments/${id}/file?kind=${kind}&mode=${mode}`);
}

// Starts the browser download without leaving the page.
export async function downloadAssignmentFile(id: string, kind: AssignmentFileKind): Promise<void> {
  const link = await fetchAssignmentLink(id, kind, 'download');
  const a = document.createElement('a');
  a.href = link.url;
  a.rel = 'noopener';
  document.body.appendChild(a);
  a.click();
  a.remove();
}

// ----- class admins only (the server rejects anyone else) -----

export interface AssignmentFields {
  title: string;
  subject: string;
  unit: number;
  semester: number;
  branch: string;
  section: SectionChoice;
  assignment_number: number;
  instructions: string;
  due_date: string; // '' when there is none
  is_published: boolean;
  uploaded_by: string;
}

export interface AssignmentFiles {
  question?: File | null;
  solution?: File | null;
  reference?: File | null;
}

async function toRef(file: File | null | undefined, semester: number) {
  if (!file) return undefined;
  return { path: await uploadFile(file, semester), file_name: file.name };
}

export async function createAssignment(fields: AssignmentFields, files: AssignmentFiles): Promise<ClassAssignment> {
  if (!files.question) throw new Error('Please add the assignment questions file.');
  const question = await toRef(files.question, fields.semester);
  const solution = await toRef(files.solution, fields.semester);
  const reference = await toRef(files.reference, fields.semester);
  const json = await call<{ assignment: ClassAssignment }>('/api/assignments', {
    method: 'POST',
    body: JSON.stringify({ ...fields, question, solution, reference }),
  });
  return json.assignment;
}

export async function updateAssignment(
  id: string,
  fields: AssignmentFields,
  files: AssignmentFiles,
  remove: { solution?: boolean; reference?: boolean } = {}
): Promise<ClassAssignment> {
  const question = await toRef(files.question, fields.semester);
  const solution = await toRef(files.solution, fields.semester);
  const reference = await toRef(files.reference, fields.semester);
  const json = await call<{ assignment: ClassAssignment }>(`/api/assignments/${id}`, {
    method: 'PATCH',
    body: JSON.stringify({
      ...fields,
      question,
      solution,
      reference,
      remove_solution: !files.solution && remove.solution ? true : undefined,
      remove_reference: !files.reference && remove.reference ? true : undefined,
    }),
  });
  return json.assignment;
}

export async function setAssignmentPublished(id: string, is_published: boolean): Promise<ClassAssignment> {
  const json = await call<{ assignment: ClassAssignment }>(`/api/assignments/${id}`, {
    method: 'PATCH',
    body: JSON.stringify({ is_published }),
  });
  return json.assignment;
}

export async function deleteAssignment(id: string): Promise<void> {
  await call(`/api/assignments/${id}`, { method: 'DELETE' });
}
