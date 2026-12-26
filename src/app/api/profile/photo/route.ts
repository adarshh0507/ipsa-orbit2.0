import type { NextRequest } from 'next/server';
import { fail, getAdminClient, identify, ok, sameOrigin } from '@/lib/materials/server';

export const dynamic = 'force-dynamic';

const BUCKET = 'avatars';
const MAX_CHARS = 700_000; // base64 length, about 500 KB

// POST /api/profile/photo   { image: base64 JPEG }
// Saves the signed-in student's own photo. The file name comes from their account id, never from the
// request, so nobody can overwrite another student's photo.
export async function POST(req: NextRequest) {
  if (!sameOrigin(req)) return fail(403, 'Request blocked.');
  const admin = getAdminClient();
  if (!admin) return fail(503, 'Photo upload is not set up yet.');
  const caller = await identify(req, admin);
  if (!caller || caller.role !== 'student') return fail(401, 'Please sign in with your student account.');

  let image: unknown;
  try {
    ({ image } = await req.json());
  } catch {
    return fail(400, 'Invalid request.');
  }
  if (typeof image !== 'string' || !image || image.length > MAX_CHARS) return fail(400, 'That photo is too large.');
  const bytes = Buffer.from(image, 'base64');
  if (bytes[0] !== 0xff || bytes[1] !== 0xd8 || bytes[2] !== 0xff) return fail(400, 'That file is not a photo.');

  const path = `${caller.userId}.jpg`;
  const upload = () => admin.storage.from(BUCKET).upload(path, bytes, { contentType: 'image/jpeg', upsert: true });
  let { error } = await upload();
  if (error) {
    // First photo ever: the bucket does not exist yet.
    await admin.storage.createBucket(BUCKET, { public: true, fileSizeLimit: 600_000, allowedMimeTypes: ['image/jpeg'] });
    ({ error } = await upload());
  }
  if (error) {
    console.error(`[profile] photo upload failed: ${error.message}`);
    return fail(500, 'The photo could not be saved. Please try again.');
  }
  const { data } = admin.storage.from(BUCKET).getPublicUrl(path);
  return ok({ url: `${data.publicUrl}?v=${Date.now()}` });
}
