'use client';

import React from 'react';
import { GraduationCap, LogIn, RefreshCw } from 'lucide-react';
import { useAuth } from '@/context/AuthContext';
import { Notice, SkeletonGrid } from '@/components/materials/shared';
import type { LibraryLoad } from '@/lib/library/useLibrary';

// The loading / sign-in / not-connected / error screens that every library page shares.
// "quiet": the page draws its own content while loading, so no grey boxes are needed.
export function LibraryStates({ load, refresh, quiet }: { load: LibraryLoad; refresh: () => void; quiet?: boolean }) {
  const { loginWithGoogle } = useAuth();
  const [message, setMessage] = React.useState<string | null>(null);

  if (load.state === 'loading') return quiet ? null : <SkeletonGrid />;

  if (load.state === 'signin') {
    return (
      <div className="flex flex-col items-center gap-4 rounded-3xl border border-line bg-panel px-6 py-12 text-center">
        <span className="flex h-14 w-14 items-center justify-center rounded-2xl bg-accent/15 text-accent">
          <GraduationCap className="h-7 w-7" aria-hidden="true" />
        </span>
        <div>
          <h2 className="font-display text-xl font-extrabold text-ink">Sign in to see your study material</h2>
          <p className="mx-auto mt-1 max-w-md text-sm text-ink-soft">Notes and assignments are only for signed-in IPSA students.</p>
        </div>
        <button
          type="button"
          onClick={() => void loginWithGoogle().catch((e: Error) => setMessage(e.message))}
          className="inline-flex items-center gap-2 rounded-full bg-accent-strong px-6 py-2.5 text-sm font-bold text-on-accent hover:opacity-90"
        >
          <LogIn className="h-4 w-4" aria-hidden="true" />
          Sign in with Google
        </button>
        {message && <p role="alert" className="text-sm text-red-400">{message}</p>}
      </div>
    );
  }

  if (load.state === 'setup') {
    return (
      <Notice title="This is not switched on yet">
        The admin needs to connect Supabase storage first. After that, everything the class admins upload shows up here.
      </Notice>
    );
  }

  if (load.state === 'error') {
    return (
      <Notice tone="error" title="Could not load this">
        <p>{load.message}</p>
        <button
          type="button"
          onClick={refresh}
          className="mt-3 inline-flex items-center gap-1.5 rounded-full border border-line px-4 py-1.5 text-sm font-semibold text-ink hover:border-accent"
        >
          <RefreshCw className="h-4 w-4" aria-hidden="true" />
          Try again
        </button>
      </Notice>
    );
  }

  return null;
}
