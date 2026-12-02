import type { NextRequest } from 'next/server';
import { ASSIGNMENT_COLUMNS, parseAssignmentInput, type AssignmentFileKind } from '@/lib/assignments/config';
import { checkUploadedFile, fileColumns, removeAll, type CheckedFile } from '@/lib/assignments/server';
import { MIGRATION_HINT } from '@/lib/materials/config';
import { UUID_RE, fail, needsMigration, ok, requireStaff } from '@/lib/materials/server';

export const dynamic = 'force-dynamic';

type Ctx = { params: Promise<{ id: string }> };

const PATHS = 'id,question_path,solution_path,reference_path';

// PATCH /api/assignments/:id (staff)
//  - { is_published: boolean }   -> publish / unpublish only
//  - { ...fields }               -> edit details
//  - question / solution / reference: { path, file_name }  -> replace that file
//  - remove_solution / remove_reference: true               -> delete that optional file
export async function PATCH(req: NextRequest, ctx: Ctx) {
  const { id } = await ctx.params;
  if (!UUID_RE.test(id)) return fail(400, 'Invalid id.');

  const gate = await requireStaff(req);
  if (!gate.ok) return gate.response;

  let body: Record<string, unknown>;
  try {
    body = await req.json();
  } catch {
    return fail(400, 'Invalid request.');
  }

  const newPaths = (['question', 'solution', 'reference'] as const)
    .map((k) => (body[k] as { path?: unknown } | null | undefined)?.path)
    .filter((p): p is string => typeof p === 'string');

  const { data: current, error: loadError } = await gate.admin.from('class_assignments').select(PATHS).eq('id', id).maybeSingle();
  if (loadError) {
    await removeAll(gate.admin, newPaths);
    return fail(500, needsMigration(loadError) ? MIGRATION_HINT : 'Could not load the assignment.');
  }
  if (!current) {
    await removeAll(gate.admin, newPaths);
    return fail(404, 'Assignment not found.');
  }
  const old = current as unknown as Record<string, string | null>;

  let update: Record<string, unknown>;
  const replaced: (string | null)[] = []; // old files to delete once the new data is saved

  const keys = Object.keys(body);
  if (keys.length === 1 && keys[0] === 'is_published') {
    if (typeof body.is_published !== 'boolean') return fail(400, 'Invalid request.');
    update = { is_published: body.is_published };
  } else {
    const parsed = parseAssignmentInput(body);
    if (!parsed.ok) {
      await removeAll(gate.admin, newPaths);
      return fail(400, parsed.error);
    }
    update = { ...parsed.value };

    for (const kind of ['question', 'solution', 'reference'] as const satisfies readonly AssignmentFileKind[]) {
      if (body[kind]) {
        const ref = body[kind] as { path?: string };
        if (ref.path && ref.path === old[`${kind}_path`]) {
          await removeAll(gate.admin, newPaths.filter((p) => p !== old[`${kind}_path`]));
          return fail(400, 'Upload reference is invalid.');
        }
        const checked = await checkUploadedFile(gate.admin, body[kind], kind);
        if (!checked.ok) {
          await removeAll(gate.admin, newPaths);
          return fail(400, checked.error);
        }
        update = { ...update, ...fileColumns(kind, checked.file as CheckedFile) };
        replaced.push(old[`${kind}_path`]);
      } else if ((kind === 'solution' || kind === 'reference') && body[`remove_${kind}`] === true) {
        update = { ...update, ...fileColumns(kind, null) };
        replaced.push(old[`${kind}_path`]);
      }
    }
  }

  const { data, error } = await gate.admin.from('class_assignments').update(update).eq('id', id).select(ASSIGNMENT_COLUMNS).maybeSingle();
  if (error || !data) {
    await removeAll(gate.admin, newPaths);
    return fail(500, needsMigration(error) ? MIGRATION_HINT : 'Could not update the assignment.');
  }

  await removeAll(gate.admin, replaced);
  return ok({ assignment: data });
}

// DELETE /api/assignments/:id (staff) - removes the record and all of its files.
export async function DELETE(req: NextRequest, ctx: Ctx) {
  const { id } = await ctx.params;
  if (!UUID_RE.test(id)) return fail(400, 'Invalid id.');

  const gate = await requireStaff(req);
  if (!gate.ok) return gate.response;

  const { data: row, error: loadError } = await gate.admin.from('class_assignments').select(PATHS).eq('id', id).maybeSingle();
  if (loadError) return fail(500, 'Could not load the assignment.');
  if (!row) return fail(404, 'Assignment not found.');

  const { error } = await gate.admin.from('class_assignments').delete().eq('id', id);
  if (error) return fail(500, 'Could not delete the assignment.');

  const r = row as unknown as Record<string, string | null>;
  await removeAll(gate.admin, [r.question_path, r.solution_path, r.reference_path]);
  return ok();
}
