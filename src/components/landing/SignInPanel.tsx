'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { useAuth } from '@/context/AuthContext';
import { isSupabaseConfigured } from '@/lib/supabase';

function GoogleMark() {
  return (
    <svg viewBox="0 0 48 48" className="w-5 h-5" aria-hidden="true">
      <path fill="#EA4335" d="M24 9.5c3.5 0 6.6 1.2 9.1 3.6l6.8-6.8C35.8 2.4 30.3 0 24 0 14.6 0 6.5 5.4 2.6 13.2l7.9 6.1C12.4 13.6 17.7 9.5 24 9.5z" />
      <path fill="#4285F4" d="M46.5 24.5c0-1.6-.1-3.1-.4-4.5H24v9h12.7c-.6 3-2.3 5.5-4.8 7.2l7.6 5.9c4.4-4.1 7-10.1 7-17.6z" />
      <path fill="#FBBC05" d="M10.5 28.7A14.5 14.5 0 0 1 9.5 24c0-1.6.3-3.2.8-4.7l-7.9-6.1A24 24 0 0 0 0 24c0 3.9.9 7.5 2.6 10.8l7.9-6.1z" />
      <path fill="#34A853" d="M24 48c6.5 0 11.9-2.1 15.9-5.8l-7.6-5.9c-2.1 1.4-4.9 2.3-8.3 2.3-6.3 0-11.6-4.1-13.5-9.8l-7.9 6.1C6.5 42.6 14.6 48 24 48z" />
    </svg>
  );
}

interface SignInPanelProps {
  // Kept so existing callers still compile; the panel no longer shows an "other options" link.
  onOtherOptions?: () => void;
  heading?: string;
}

// Only two ways in: Google (students) and the admin username/password page.
export function SignInPanel({ heading = 'Sign in to IPSA ORBIT' }: SignInPanelProps) {
  const { loginWithGoogle } = useAuth();
  const [pending, setPending] = useState(false);
  const [error, setError] = useState('');

  const startGoogle = async () => {
    setError('');
    if (!isSupabaseConfigured) {
      setError('Supabase is not configured for this deployment. Add the Supabase URL and anon key to the Vercel environment variables, then redeploy.');
      return;
    }
    setPending(true);
    try {
      await loginWithGoogle();
    } catch (err) {
      setError(err instanceof Error ? `Google sign-in failed: ${err.message}` : 'Google sign-in failed. Try again.');
      setPending(false);
    }
  };

  return (
    <div className="w-full max-w-md rounded-2xl border border-line bg-panel/80 p-6">
      <h2 className="font-display text-xl font-semibold text-ink">{heading}</h2>
      <p className="mt-1 text-sm text-muted">Students continue with Google. Faculty and admins use the admin login.</p>

      <div className="mt-5 space-y-3">
        <button
          type="button"
          onClick={startGoogle}
          disabled={pending}
          className="flex w-full items-center justify-center gap-3 rounded-xl bg-white px-4 py-3 text-sm font-semibold text-slate-900 transition hover:bg-slate-100 disabled:opacity-60"
        >
          <GoogleMark />
          <span>{pending ? 'Opening Google…' : 'Continue with Google'}</span>
        </button>

        <div className="flex items-center gap-3">
          <span className="h-px flex-1 bg-line" />
          <span className="text-xs text-muted">OR</span>
          <span className="h-px flex-1 bg-line" />
        </div>

        <Link
          href="/admin-login"
          className="block w-full rounded-xl bg-accent px-4 py-3 text-center text-sm font-semibold text-on-accent transition hover:opacity-90"
        >
          Admin login
        </Link>
      </div>

      {error && <p role="alert" className="mt-3 text-sm text-accent-2">{error}</p>}
      {!isSupabaseConfigured && (
        <p role="status" className="mt-3 text-xs text-accent-2">
          Supabase is not configured on this deployment. Google sign-in needs the Vercel Supabase environment variables.
        </p>
      )}
    </div>
  );
}
