import type { NextRequest } from 'next/server';
import { fail, ok, requireStaff } from '@/lib/materials/server';

export const dynamic = 'force-dynamic';

// GET /api/admin/users  (staff only)
// Lists everyone who has an account (Google, email/password, Facebook) with counts for the admin dashboard.
// Reads Supabase Auth with the service-role key, so this must stay server-side and behind requireStaff.

type AuthUser = {
  id: string;
  email?: string;
  created_at?: string;
  last_sign_in_at?: string | null;
  email_confirmed_at?: string | null;
  app_metadata?: { provider?: string; providers?: string[] } | null;
  user_metadata?: Record<string, unknown> | null;
  identities?: { provider?: string }[] | null;
};

const PER_PAGE = 200;
const MAX_PAGES = 25; // up to 5000 accounts

const str = (v: unknown) => (typeof v === 'string' ? v : '');

export async function GET(req: NextRequest) {
  const gate = await requireStaff(req);
  if (!gate.ok) return gate.response;

  const all: AuthUser[] = [];
  for (let page = 1; page <= MAX_PAGES; page++) {
    const { data, error } = await gate.admin.auth.admin.listUsers({ page, perPage: PER_PAGE });
    if (error) return fail(500, 'Could not load users from Supabase.');
    const batch = (data?.users ?? []) as AuthUser[];
    all.push(...batch);
    if (batch.length < PER_PAGE) break;
  }

  const users = all
    .map((u) => {
      const meta = u.user_metadata ?? {};
      const providers = Array.from(
        new Set(
          [
            ...(u.app_metadata?.providers ?? []),
            u.app_metadata?.provider ?? '',
            ...(u.identities ?? []).map((i) => i.provider ?? ''),
          ].filter(Boolean)
        )
      );
      const section = meta.section === 'DS-1' || meta.section === 'DS-2' ? (meta.section as string) : null;
      const email = u.email ?? '';
      return {
        id: u.id,
        email,
        name: [str(meta.first_name), str(meta.last_name)].filter(Boolean).join(' ') || str(meta.full_name) || str(meta.name) || email.split('@')[0] || 'Unknown',
        avatar: str(meta.photo_url) || str(meta.avatar_url) || str(meta.picture) || null,
        providers,
        section,
        enrollment_no: str(meta.enrollment_no) || null,
        created_at: u.created_at ?? null,
        last_sign_in_at: u.last_sign_in_at ?? null,
        email_confirmed: Boolean(u.email_confirmed_at),
      };
    })
    .sort((a, b) => (b.last_sign_in_at ?? b.created_at ?? '').localeCompare(a.last_sign_in_at ?? a.created_at ?? ''));

  const now = Date.now();
  const DAY = 24 * 60 * 60 * 1000;
  const within = (iso: string | null, ms: number) => (iso ? now - new Date(iso).getTime() <= ms : false);

  const stats = {
    total: users.length,
    google: users.filter((u) => u.providers.includes('google')).length,
    email: users.filter((u) => u.providers.includes('email')).length,
    facebook: users.filter((u) => u.providers.includes('facebook')).length,
    ds1: users.filter((u) => u.section === 'DS-1').length,
    ds2: users.filter((u) => u.section === 'DS-2').length,
    noSection: users.filter((u) => !u.section).length,
    newToday: users.filter((u) => within(u.created_at, DAY)).length,
    new7d: users.filter((u) => within(u.created_at, 7 * DAY)).length,
    active24h: users.filter((u) => within(u.last_sign_in_at, DAY)).length,
    active7d: users.filter((u) => within(u.last_sign_in_at, 7 * DAY)).length,
    active30d: users.filter((u) => within(u.last_sign_in_at, 30 * DAY)).length,
  };

  return ok({ users, stats, fetched_at: new Date().toISOString() });
}
