import { ok } from '@/lib/materials/server';
import { publishedOrDefault } from '@/lib/timetable/server';

export const dynamic = 'force-dynamic';

// GET /api/timetable
// What students see. A timetable is not private, so no sign-in is needed to read it.
export async function GET() {
  return ok({ published: await publishedOrDefault() });
}
