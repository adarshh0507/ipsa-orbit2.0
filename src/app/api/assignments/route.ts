import type { NextRequest } from 'next/server';
import { ASSIGNMENT_COLUMNS, parseAssignmentInput, type AssignmentFileKind } from '@/lib/assignments/config';
import { checkUploadedFile, fileColumns, removeAll, type CheckedFile } from '@/lib/assignments/server';
import { MIGRATION_HINT } from '@/lib/materials/config';
import { fail, needsMigration, ok, requireSignedIn, requireStaff } from '@/lib/materials/server';

export const dynamic = 'force-dynamic';

// GET /api/assignments            -> published assignments for the caller's section (students and staff)
// GET /api/assignments?scope=all  -> everything incl. drafts and both sections (staff only)
export async function GET(req: NextRequest) {
  const gate = await requireSignedIn(req);
  if (!gate.ok) return gate.response;

  const wantAll = req.nextUrl.searchParams.get('scope') === 'all';
  if (wantAll && gate.caller.role !== 'staff') return fail(403, 'Only class admins can see drafts.');

  let query = gate.admin.from('class_assignments').select(ASSIGNMENT_COLUMNS).order('created_at', { ascending: false }).limit(2000);
  if (!wantAll) query = query.eq('is_published', true);
  if (gate.caller.role === 'student') {
    // A student sees their own section plus anything made for both. No known section: only "both".
    query = gate.caller.section ? query.in('section', [gate.caller.section, 'Both']) : query.eq('section', 'Both');
  }

  const { data, error } = await query;
  if (error) return fail(needsMigration(error) ? 503 : 500, needsMigration(error) ? MIGRATION_HINT : 'Could not load assignments.');
  return ok({ assignments: data ?? [], role: gate.caller.role });
}

// POST /api/assignments (staff) - saves an assignment whose files were just uploaded with signed tokens.
// body: the form fields + question: { path, file_name } (required) + solution / reference (optional)
export async function POST(req: NextRequest) {
  const gate = await requireStaff(req);
  if (!gate.ok) return gate.response;

  let body: Record<string, unknown>;
  try {
    body = await req.json();
  } catch {
    return fail(400, 'Invalid request.');
  }

  const uploadedPaths = (['question', 'solution', 'reference'] as const)
    .map((k) => (body[k] as { path?: unknown } | null | undefined)?.path)
    .filter((p): p is string => typeof p === 'string');

  const parsed = parseAssignmentInput(body);
  if (!parsed.ok) {
    await removeAll(gate.admin, uploadedPaths);
    return fail(400, parsed.error);
  }

  const files: Partial<Record<AssignmentFileKind, CheckedFile>> = {};
  for (const kind of ['question', 'solution', 'reference'] as const) {
    if (kind !== 'question' && !body[kind]) continue; // solution and reference are optional
    const checked = await checkUploadedFile(gate.admin, body[kind], kind);
    if (!checked.ok) {
      await removeAll(gate.admin, uploadedPaths);
      return fail(400, checked.error);
    }
    files[kind] = checked.file;
  }

  const { data, error } = await gate.admin
    .from('class_assignments')
    .insert({
      ...parsed.value,
      ...fileColumns('question', files.question ?? null),
      ...(files.solution ? fileColumns('solution', files.solution) : {}),
      ...(files.reference ? fileColumns('reference', files.reference) : {}),
    })
    .select(ASSIGNMENT_COLUMNS)
    .single();

  if (error) {
    await removeAll(gate.admin, uploadedPaths);
    return fail(500, needsMigration(error) ? MIGRATION_HINT : 'Could not save the assignment.');
  }
  return ok({ assignment: data }, 201);
}
