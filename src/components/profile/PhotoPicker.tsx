'use client';

import React, { useRef, useState } from 'react';
import { Camera, UserRound } from 'lucide-react';
import { prepareImage } from '@/lib/ipsi/image';

// A round photo button. Gives back a small JPEG data URL; uploading happens when the form is saved.
export function PhotoPicker({ value, onPick }: { value: string; onPick: (dataUrl: string) => void }) {
  const ref = useRef<HTMLInputElement>(null);
  const [error, setError] = useState('');

  const onChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setError('');
    try {
      onPick(await prepareImage(file, 512, 600_000));
    } catch (err) {
      setError(err instanceof Error ? err.message : 'That photo could not be opened.');
    }
  };

  return (
    <div className="flex flex-col items-center gap-2">
      <input ref={ref} type="file" accept="image/*" onChange={onChange} className="hidden" />
      <button
        type="button"
        onClick={() => ref.current?.click()}
        aria-label={value ? 'Change profile photo' : 'Add profile photo'}
        className="group relative h-28 w-28 rounded-full border-2 border-dashed border-line bg-panel-alt transition hover:border-accent"
      >
        {value ? (
          <img src={value} alt="Your profile photo" className="h-full w-full rounded-full object-cover" />
        ) : (
          <UserRound className="mx-auto h-12 w-12 text-muted" aria-hidden="true" />
        )}
        <span className="absolute bottom-0 right-0 flex h-9 w-9 items-center justify-center rounded-full bg-accent text-on-accent">
          <Camera className="h-4 w-4" aria-hidden="true" />
        </span>
      </button>
      {error && <p role="alert" className="text-center text-xs text-accent">{error}</p>}
    </div>
  );
}
