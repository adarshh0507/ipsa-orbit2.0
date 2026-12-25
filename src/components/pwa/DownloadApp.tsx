'use client';

import React, { useState, useSyncExternalStore } from 'react';
import { Download } from 'lucide-react';
import { canInstall, promptInstall, subscribeInstall } from '@/lib/installPrompt';

// Put the APK from PWABuilder in /public with this name to enable the APK download.
const APK_URL = '/ipsa-orbit.apk';

const noopSubscribe = () => () => {};
const isStandalone = () => window.matchMedia('(display-mode: standalone)').matches;
const isIos = () => /iphone|ipad|ipod/i.test(navigator.userAgent);

export function DownloadApp() {
  const installable = useSyncExternalStore(subscribeInstall, canInstall, () => false);
  const standalone = useSyncExternalStore(noopSubscribe, isStandalone, () => false);
  const ios = useSyncExternalStore(noopSubscribe, isIos, () => false);
  const [hint, setHint] = useState('');

  if (standalone) return null;

  const onClick = async () => {
    setHint('');
    if (installable) {
      await promptInstall();
      return;
    }
    if (ios) {
      setHint('iPhone: Safari me Share dabao, phir Add to Home Screen chuno.');
      return;
    }
    try {
      const res = await fetch(APK_URL, { method: 'HEAD' });
      if (res.ok) {
        const a = document.createElement('a');
        a.href = APK_URL;
        a.download = 'ipsa-orbit.apk';
        document.body.appendChild(a);
        a.click();
        a.remove();
        return;
      }
    } catch {
      // fall through to the hint
    }
    setHint('Browser menu (⋮) me jao aur "Install app" ya "Add to Home screen" chuno.');
  };

  return (
    <div className="relative">
      <button
        type="button"
        onClick={() => void onClick()}
        className="inline-flex items-center gap-2 whitespace-nowrap rounded-lg bg-accent-strong px-3 py-2 text-sm sm:px-4 font-semibold text-on-accent hover:opacity-90 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
      >
        <Download className="h-4 w-4" aria-hidden="true" />
        Download App
      </button>
      {hint && (
        <p
          role="status"
          className="absolute right-0 top-full z-50 mt-2 w-64 rounded-xl bg-panel-alt p-3 text-xs text-ink-soft shadow-lg"
        >
          {hint}
        </p>
      )}
    </div>
  );
}
