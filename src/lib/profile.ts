import { supabase } from '@/lib/supabase';

// The student's own details. They are saved in the user's Supabase account (user_metadata), so they
// follow the student to every device. Google overwrites full_name on each sign-in, which is why the
// typed name is kept in first_name / last_name.

export interface StudentDetails {
  first_name: string;
  last_name: string;
  year: number;
  semester: number;
  contact_email: string;
  enrollment_no: string;
  computer_code: string;
  photo_url: string;
}

export const YEARS = [1, 2, 3, 4] as const;
export const ordinal = (n: number) => `${n}${n === 1 ? 'st' : n === 2 ? 'nd' : n === 3 ? 'rd' : 'th'}`;
export const semestersFor = (year: number) => [year * 2 - 1, year * 2];
export const isEmail = (v: string) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v.trim());

export async function uploadProfilePhoto(dataUrl: string): Promise<string> {
  const { data } = await supabase.auth.getSession();
  if (!data.session) throw new Error('Please sign in again to add a photo.');
  const res = await fetch('/api/profile/photo', {
    method: 'POST',
    headers: { 'content-type': 'application/json', authorization: `Bearer ${data.session.access_token}` },
    body: JSON.stringify({ image: dataUrl.slice(dataUrl.indexOf(',') + 1) }),
  });
  const body = (await res.json().catch(() => ({}))) as { url?: string; error?: string };
  if (!res.ok || !body.url) throw new Error(body.error || 'The photo could not be uploaded.');
  return body.url;
}
