'use client';

import React, { useState } from 'react';
import { Pencil, UserRound } from 'lucide-react';
import { DashboardLayout } from '@/components/layout/DashboardLayout';
import { SignInPanel } from '@/components/landing/SignInPanel';
import { PhotoPicker } from '@/components/profile/PhotoPicker';
import { useAuth } from '@/context/AuthContext';
import { isEmail, ordinal, semestersFor, uploadProfilePhoto, YEARS } from '@/lib/profile';
import type { Section, UserProfile } from '@/types';

const inputClass = 'mt-1 w-full rounded-xl border border-line bg-panel-alt px-3 py-2.5 text-base text-ink outline-none focus:border-accent';

function EditForm({ user, section, onDone }: { user: UserProfile; section: Section; onDone: () => void }) {
  const { saveProfile } = useAuth();
  const [form, setForm] = useState({
    first_name: user.first_name ?? '',
    last_name: user.last_name ?? '',
    year: user.year ?? 1,
    semester: user.semester ?? 1,
    section,
    contact_email: user.contact_email || user.email,
    enrollment_no: user.enrollment_no ?? '',
    computer_code: user.computer_code ?? '',
  });
  const [photo, setPhoto] = useState('');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const set = (change: Partial<typeof form>) => setForm((f) => ({ ...f, ...change }));

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.first_name.trim() || !form.last_name.trim()) return setError('Please enter your name and surname.');
    if (!isEmail(form.contact_email)) return setError('Please enter a valid email address.');
    setSaving(true);
    setError('');
    try {
      const photo_url = photo ? await uploadProfilePhoto(photo) : undefined;
      await saveProfile({
        ...form,
        first_name: form.first_name.trim(),
        last_name: form.last_name.trim(),
        contact_email: form.contact_email.trim(),
        enrollment_no: form.enrollment_no.trim(),
        computer_code: form.computer_code.trim(),
        ...(photo_url ? { photo_url } : {}),
      });
      onDone();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not save. Please try again.');
      setSaving(false);
    }
  };

  const text = (label: string, key: 'first_name' | 'last_name' | 'contact_email' | 'enrollment_no' | 'computer_code', type = 'text') => (
    <label className="block text-xs font-semibold text-muted">
      {label}
      <input className={inputClass} type={type} maxLength={key === 'contact_email' ? 100 : 40} value={form[key]} onChange={(e) => set({ [key]: e.target.value })} />
    </label>
  );

  return (
    <form onSubmit={submit} noValidate className="space-y-5 rounded-3xl border border-line bg-panel p-5 sm:p-7">
      <PhotoPicker value={photo || user.avatar_url || ''} onPick={setPhoto} />
      <div className="grid gap-4 sm:grid-cols-2">
        {text('Name', 'first_name')}
        {text('Surname', 'last_name')}
        <label className="block text-xs font-semibold text-muted">
          Year
          <select className={inputClass} value={form.year} onChange={(e) => set({ year: Number(e.target.value), semester: semestersFor(Number(e.target.value))[0] })}>
            {YEARS.map((y) => <option key={y} value={y}>{ordinal(y)} Year</option>)}
          </select>
        </label>
        <label className="block text-xs font-semibold text-muted">
          Semester
          <select className={inputClass} value={form.semester} onChange={(e) => set({ semester: Number(e.target.value) })}>
            {semestersFor(form.year).map((s) => <option key={s} value={s}>Semester {s}</option>)}
          </select>
        </label>
        <label className="block text-xs font-semibold text-muted">
          Section
          <select className={inputClass} value={form.section} onChange={(e) => set({ section: e.target.value as Section })}>
            <option value="DS-1">DS-1</option>
            <option value="DS-2">DS-2</option>
          </select>
        </label>
        {text('Email', 'contact_email', 'email')}
        {text('Enrollment number', 'enrollment_no')}
        {text('Computer code', 'computer_code')}
      </div>
      {error && <p role="alert" className="text-sm text-accent">{error}</p>}
      <div className="flex justify-end gap-3">
        <button type="button" onClick={onDone} disabled={saving} className="rounded-xl border border-line px-5 py-2.5 text-sm font-semibold text-ink hover:border-accent">
          Cancel
        </button>
        <button type="submit" disabled={saving} className="rounded-xl bg-gradient-to-r from-accent-strong to-accent-2 px-6 py-2.5 text-sm font-bold text-on-accent disabled:opacity-50">
          {saving ? 'Saving…' : 'Save'}
        </button>
      </div>
    </form>
  );
}

export default function StudentProfilePage() {
  const { user, section, isLoading } = useAuth();
  const [editing, setEditing] = useState(false);

  const details: [string, string | undefined][] = user
    ? [
        ['Name', user.first_name],
        ['Surname', user.last_name],
        ['Year', user.year ? `${ordinal(user.year)} Year` : undefined],
        ['Semester', user.semester ? `Semester ${user.semester}` : undefined],
        ['Section', section],
        ['Email', user.contact_email || user.email],
        ['Enrollment number', user.enrollment_no],
        ['Computer code', user.computer_code],
      ]
    : [];

  return (
    <DashboardLayout role="student">
      <div className="mx-auto max-w-3xl space-y-5 pb-24 md:pb-0">
        <div className="flex items-center justify-between gap-3">
          <h1 className="font-display text-2xl font-extrabold text-ink">My Profile</h1>
          {user?.is_account && !editing && (
            <button type="button" onClick={() => setEditing(true)} className="flex items-center gap-2 rounded-xl border border-line bg-panel px-4 py-2 text-sm font-semibold text-ink hover:border-accent">
              <Pencil className="h-4 w-4" aria-hidden="true" /> Edit
            </button>
          )}
        </div>

        {isLoading ? (
          <p className="text-sm text-muted">Loading…</p>
        ) : !user?.is_account ? (
          <div className="flex justify-center">
            <SignInPanel heading="Sign in to see your profile" />
          </div>
        ) : editing ? (
          <EditForm user={user} section={section} onDone={() => setEditing(false)} />
        ) : (
          <div className="overflow-hidden rounded-3xl border border-line bg-panel">
            <div className="flex flex-col items-center gap-3 border-b border-line bg-panel-alt px-5 py-7 text-center">
              {user.avatar_url ? (
                <img src={user.avatar_url} alt="Your profile photo" referrerPolicy="no-referrer" className="h-28 w-28 rounded-full border-2 border-accent object-cover" />
              ) : (
                <span className="flex h-28 w-28 items-center justify-center rounded-full border-2 border-accent">
                  <UserRound className="h-12 w-12 text-muted" aria-hidden="true" />
                </span>
              )}
              <h2 className="break-words text-2xl font-extrabold text-ink">{user.full_name}</h2>
              <p className="text-sm text-muted">
                {[user.year && `${ordinal(user.year)} Year`, user.semester && `Semester ${user.semester}`, section].filter(Boolean).join(' • ')}
              </p>
            </div>
            <dl className="grid sm:grid-cols-2">
              {details.map(([label, value]) => (
                <div key={label} className="border-b border-line px-5 py-4">
                  <dt className="text-[11px] font-semibold uppercase tracking-wide text-muted">{label}</dt>
                  <dd className="mt-1 break-words text-base font-semibold text-ink">
                    {value || (
                      <button type="button" onClick={() => setEditing(true)} className="text-sm font-semibold text-accent hover:underline">
                        + Add
                      </button>
                    )}
                  </dd>
                </div>
              ))}
            </dl>
          </div>
        )}
      </div>
    </DashboardLayout>
  );
}
