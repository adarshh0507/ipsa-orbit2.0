import type { NextRequest } from 'next/server';
import { MATERIALS_BUCKET, kindOf } from '@/lib/materials/config';
import { sectionVisible } from '@/lib/materials/taxonomy';
import { UUID_RE, fail, ok, requireSignedIn } from '@/lib/materials/server';

export const dynamic = 'force-dynamic';

type Ctx = { params: Promise<{ id: string }> };
const KINDS = ['question', 'solution', 'reference'] as const;

// GET /api/assignments/:id/file?kind=question|solution|reference&mode=view|download
// Returns a short-lived signed link. Questions, solutions and reference files are separate files.
export async function GET(req: NextRequest, ctx: Ctx) {
  const { id } = await ctx.params;
  if (!UUID_RE.test(id)) return fail(400, 'Invalid id.');

  const kind = req.nextUrl.searchParams.get('kind') ?? '';
  if (!(KINDS as readonly string[]).includes(kind)) return fail(400, 'Choose question, solution or reference.');

  const gate = await requireSignedIn(req);
  if (!gate.ok) return gate.response;

  const { data, error } = await gate.admin
    .from('class_assignments')
    .select(`id,is_published,section,${kind}_path,${kind}_name,${kind}_ext`)
    .eq('id', id)
    .maybeSingle();
  if (error) return fail(500, 'Could not open the file.');

  const row = data as unknown as Record<string, string | boolean | null> | null;
  // Students never learn that a draft, or an assignment for the other section, exists.
  if (!row || (!row.is_published && gate.caller.role !== 'staff')) return fail(404, 'Assignment not found.');
  if (gate.caller.role === 'student' && !sectionVisible(row.section as string, gate.caller.section)) return fail(404, 'Assignment not found.');

  const path = row[`${kind}_path`] as string | null;
  const name = row[`${kind}_name`] as string | null;
  if (!path || !name) return fail(404, kind === 'solution' ? 'The solution has not been uploaded yet.' : 'This file is not available.');

  const download = req.nextUrl.searchParams.get('mode') === 'download';
  const { data: signed, error: signError } = await gate.admin.storage
    .from(MATERIALS_BUCKET)
    .createSignedUrl(path, 300, download ? { download: name } : undefined);
  if (signError || !signed) return fail(404, 'The file is missing from storage.');

  return ok({ url: signed.signedUrl, file_name: name, preview: kindOf(row[`${kind}_ext`] as string)?.previewable ?? null });
}
