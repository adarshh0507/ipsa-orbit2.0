// Shared (browser + server) types and checks for the class assignment library.
// This is a sharing library: class admins upload the questions teachers gave in class, and
// the solutions when they have them. Students only read and download. There is no submission.

import { parseSection, parseUnit, type SectionChoice } from '@/lib/materials/taxonomy';

export type AssignmentFileKind = 'question' | 'solution' | 'reference';

// What the API sends to the browser (never includes storage paths).
export interface ClassAssignment {
  id: string;
  title: string;
  subject: string;
  unit: number;
  semester: number;
  branch: string;
  section: SectionChoice;
  assignment_number: number;
  instructions: string | null;
  due_date: string | null; // yyyy-mm-dd
  question_name: string;
  question_ext: string;
  question_size: number;
  solution_name: string | null;
  solution_ext: string | null;
  solution_size: number | null;
  reference_name: string | null;
  reference_ext: string | null;
  reference_size: number | null;
  is_published: boolean;
  uploaded_by: string | null;
  created_at: string;
  updated_at: string;
}

export const ASSIGNMENT_COLUMNS =
  'id,title,subject,unit,semester,branch,section,assignment_number,instructions,due_date,question_name,question_ext,question_size,solution_name,solution_ext,solution_size,reference_name,reference_ext,reference_size,is_published,uploaded_by,created_at,updated_at';

export const ASSIGNMENT_PATH_COLUMNS = 'id,question_path,solution_path,reference_path,is_published,section';

export interface AssignmentInput {
  title: string;
  subject: string;
  unit: number;
  semester: number;
  branch: string;
  section: SectionChoice;
  assignment_number: number;
  instructions: string | null;
  due_date: string | null;
  is_published: boolean;
  uploaded_by: string | null;
}

const clean = (v: unknown, max: number) => (typeof v === 'string' ? v.replace(/[ \t]+/g, ' ').trim().slice(0, max) : '');

export const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

function realDate(value: string): boolean {
  if (!DATE_RE.test(value)) return false;
  const d = new Date(`${value}T00:00:00Z`);
  return !Number.isNaN(d.getTime()) && d.toISOString().slice(0, 10) === value;
}

export function parseAssignmentInput(raw: unknown): { ok: true; value: AssignmentInput } | { ok: false; error: string } {
  if (!raw || typeof raw !== 'object') return { ok: false, error: 'Invalid request.' };
  const r = raw as Record<string, unknown>;

  const title = clean(r.title, 200);
  const subject = clean(r.subject, 120);
  const branch = clean(r.branch, 80);
  const semester = Number(r.semester);
  const unit = parseUnit(r.unit);
  const section = r.section === undefined ? 'Both' : parseSection(r.section);
  const number = Number(r.assignment_number);
  const instructions = clean(r.instructions, 3000);
  const due = clean(r.due_date, 10);
  const uploadedBy = clean(r.uploaded_by, 80);

  if (!title) return { ok: false, error: 'Please enter the assignment title.' };
  if (!subject) return { ok: false, error: 'Please choose a subject.' };
  if (!unit) return { ok: false, error: 'Please choose a unit (1 to 5).' };
  if (!branch) return { ok: false, error: 'Please choose a branch.' };
  if (!Number.isInteger(semester) || semester < 1 || semester > 8) return { ok: false, error: 'Semester must be between 1 and 8.' };
  if (!section) return { ok: false, error: 'Please choose DS-1, DS-2 or both sections.' };
  if (!Number.isInteger(number) || number < 1 || number > 99) return { ok: false, error: 'Assignment number must be between 1 and 99.' };
  if (due && !realDate(due)) return { ok: false, error: 'The due date is not a valid date.' };

  return {
    ok: true,
    value: {
      title,
      subject,
      unit,
      semester,
      branch,
      section,
      assignment_number: number,
      instructions: instructions || null,
      due_date: due || null,
      is_published: r.is_published === undefined ? true : r.is_published === true,
      uploaded_by: uploadedBy || null,
    },
  };
}

// ---------- filters used by the student and admin lists ----------
export type AssignmentSort = 'newest' | 'due' | 'number';

export interface AssignmentFilters {
  q: string;
  semester: number | 'all';
  section: SectionChoice | 'all';
  subject: string;
  unit: number | 'all';
  sort: AssignmentSort;
}

export const EMPTY_ASSIGNMENT_FILTERS: AssignmentFilters = { q: '', semester: 'all', section: 'all', subject: 'all', unit: 'all', sort: 'newest' };

export function assignmentFiltersActive(f: AssignmentFilters) {
  return Boolean(f.q.trim()) || f.semester !== 'all' || f.section !== 'all' || f.subject !== 'all' || f.unit !== 'all';
}

export function applyAssignmentFilters(items: ClassAssignment[], f: AssignmentFilters): ClassAssignment[] {
  const q = f.q.trim().toLowerCase();
  const out = items.filter((a) => {
    if (f.semester !== 'all' && a.semester !== f.semester) return false;
    // choosing DS-1 also shows the assignments made for both sections
    if (f.section !== 'all' && a.section !== 'Both' && a.section !== f.section) return false;
    if (f.subject !== 'all' && a.subject.trim().toLowerCase() !== f.subject.trim().toLowerCase()) return false;
    if (f.unit !== 'all' && a.unit !== f.unit) return false;
    if (q) {
      const hay = `${a.title} ${a.subject} ${a.instructions ?? ''} assignment ${a.assignment_number} unit ${a.unit}`.toLowerCase();
      return q.split(/\s+/).every((w) => hay.includes(w));
    }
    return true;
  });

  const by: Record<AssignmentSort, (a: ClassAssignment, b: ClassAssignment) => number> = {
    newest: (a, b) => +new Date(b.created_at) - +new Date(a.created_at),
    // soonest due date first; assignments with no due date go last
    due: (a, b) => (a.due_date ?? '9999-12-31').localeCompare(b.due_date ?? '9999-12-31') || a.assignment_number - b.assignment_number,
    number: (a, b) => a.subject.localeCompare(b.subject) || a.unit - b.unit || a.assignment_number - b.assignment_number,
  };
  return out.sort(by[f.sort]);
}

export function formatDueDate(value: string | null): string | null {
  if (!value || !DATE_RE.test(value)) return null;
  return new Date(`${value}T00:00:00`).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' });
}

export const hasFile = (a: ClassAssignment, kind: AssignmentFileKind) =>
  kind === 'question' ? true : kind === 'solution' ? Boolean(a.solution_name) : Boolean(a.reference_name);
