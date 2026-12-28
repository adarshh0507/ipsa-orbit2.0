// Server-only: keeps the published timetable in a private Supabase Storage file, so no database
// setup is needed. Writing needs the service-role key and happens only behind requireStaff.

import type { SupabaseClient } from '@supabase/supabase-js';
import { getAdminClient } from '@/lib/materials/server';
import { cleanPublished, DEFAULT_PUBLISHED, type Published } from './published';

const BUCKET = 'app-config';
const FILE = 'timetable.json';

/** Throws when storage cannot be read, so a save never overwrites data it failed to load. */
export async function readPublished(admin: SupabaseClient): Promise<Published> {
  const { data, error } = await admin.storage.from(BUCKET).download(FILE);
  if (error || !data) {
    // Nothing published yet is normal. Anything else is a real failure.
    const files = await admin.storage.from(BUCKET).list('', { limit: 100 });
    if (!files.error && !files.data?.some((f) => f.name === FILE)) return DEFAULT_PUBLISHED;
    if (files.error && /not found/i.test(files.error.message)) return DEFAULT_PUBLISHED;
    throw new Error(error?.message || 'timetable could not be read');
  }
  return cleanPublished(JSON.parse(await data.text()));
}

export async function writePublished(admin: SupabaseClient, value: Published): Promise<string | null> {
  const body = new Blob([JSON.stringify(value)], { type: 'application/json' });
  const upload = () =>
    admin.storage.from(BUCKET).upload(FILE, body, { contentType: 'application/json', upsert: true, cacheControl: '0' });
  let { error } = await upload();
  if (error) {
    // First publish: the bucket does not exist yet.
    await admin.storage.createBucket(BUCKET, { public: false });
    ({ error } = await upload());
  }
  return error ? error.message : null;
}

/** For pages and IPSI: never fails, falls back to the built-in data. */
export async function publishedOrDefault(): Promise<Published> {
  const admin = getAdminClient();
  if (!admin) return DEFAULT_PUBLISHED;
  try {
    return await readPublished(admin);
  } catch (err) {
    console.error(`[timetable] ${err instanceof Error ? err.message : 'read failed'}`);
    return DEFAULT_PUBLISHED;
  }
}
