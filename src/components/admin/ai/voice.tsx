'use client';

import React, { useEffect, useRef, useState } from 'react';
import { Loader2, Mic, Square, X } from 'lucide-react';

const MAX_SECONDS = 60;
const RATE = 16000;

// Browsers record in different formats, so every recording is turned into a small mono WAV.
async function toWavBase64(recording: Blob) {
  const context = new AudioContext();
  const decoded = await context.decodeAudioData(await recording.arrayBuffer()).finally(() => context.close());
  const offline = new OfflineAudioContext(1, Math.max(1, Math.ceil(Math.min(decoded.duration, MAX_SECONDS) * RATE)), RATE);
  const source = offline.createBufferSource();
  source.buffer = decoded;
  source.connect(offline.destination);
  source.start();
  const samples = (await offline.startRendering()).getChannelData(0);

  const view = new DataView(new ArrayBuffer(44 + samples.length * 2));
  const word = (at: number, value: string) => [...value].forEach((c, i) => view.setUint8(at + i, c.charCodeAt(0)));
  word(0, 'RIFF');
  view.setUint32(4, 36 + samples.length * 2, true);
  word(8, 'WAVEfmt ');
  view.setUint32(16, 16, true);
  view.setUint16(20, 1, true);
  view.setUint16(22, 1, true);
  view.setUint32(24, RATE, true);
  view.setUint32(28, RATE * 2, true);
  view.setUint16(32, 2, true);
  view.setUint16(34, 16, true);
  word(36, 'data');
  view.setUint32(40, samples.length * 2, true);
  samples.forEach((s, i) => view.setInt16(44 + i * 2, Math.max(-1, Math.min(1, s)) * 0x7fff, true));

  return new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result).split(',')[1] ?? '');
    reader.onerror = () => reject(reader.error);
    reader.readAsDataURL(new Blob([view], { type: 'audio/wav' }));
  });
}

export function VoiceButton({ disabled, onText, onError }: { disabled: boolean; onText: (text: string) => void; onError: (message: string) => void }) {
  const [state, setState] = useState<'idle' | 'starting' | 'recording' | 'reading'>('idle');
  const [seconds, setSeconds] = useState(0);
  const recorder = useRef<MediaRecorder | null>(null);
  const cancelled = useRef(false);
  const latest = useRef({ onText, onError });

  useEffect(() => {
    latest.current = { onText, onError };
  });

  // Leaving the chat or the page stops the microphone and throws the recording away.
  useEffect(() => {
    cancelled.current = false;
    return () => {
      cancelled.current = true;
      if (recorder.current?.state === 'recording') recorder.current.stop();
    };
  }, []);

  useEffect(() => {
    if (state !== 'recording') return;
    const timer = setInterval(() => setSeconds((s) => s + 1), 1000);
    const limit = setTimeout(() => recorder.current?.stop(), MAX_SECONDS * 1000);
    return () => {
      clearInterval(timer);
      clearTimeout(limit);
    };
  }, [state]);

  const start = async () => {
    setState('starting');
    let stream: MediaStream;
    try {
      stream = await navigator.mediaDevices.getUserMedia({ audio: true });
    } catch {
      setState('idle');
      latest.current.onError('Mic nahi chala. Browser me microphone ki permission Allow karo.');
      return;
    }
    const stopMic = () => stream.getTracks().forEach((t) => t.stop());
    if (cancelled.current) return stopMic();

    let media: MediaRecorder;
    try {
      media = new MediaRecorder(stream);
    } catch {
      stopMic();
      setState('idle');
      latest.current.onError('Is browser me voice recording nahi chalti.');
      return;
    }
    const chunks: Blob[] = [];
    let thrownAway = false;
    media.ondataavailable = (e) => chunks.push(e.data);
    media.onstop = async () => {
      stopMic();
      if (thrownAway || cancelled.current) return setState('idle');
      setState('reading');
      try {
        const audio = await toWavBase64(new Blob(chunks, { type: media.mimeType }));
        const res = await fetch('/api/admin/ai/voice', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ audio }) });
        const json = await res.json().catch(() => ({}));
        if (cancelled.current) return;
        if (!res.ok || !json.ok) latest.current.onError(json.error || 'Awaaz samajh nahi aayi. Phir se bolo.');
        else if (!json.text) latest.current.onError('Kuchh sunai nahi diya. Phir se bolo.');
        else latest.current.onText(json.text);
      } catch {
        latest.current.onError('Awaaz samajh nahi aayi. Phir se bolo.');
      } finally {
        setState('idle');
      }
    };
    recorder.current = Object.assign(media, { discard: () => { thrownAway = true; media.stop(); } });
    media.start();
    setSeconds(0);
    setState('recording');
  };

  if (state === 'recording') {
    return (
      <div className="flex shrink-0 items-center gap-1">
        <span className="flex items-center gap-1.5 text-xs font-bold text-red-500" role="status">
          <span className="h-2 w-2 animate-pulse rounded-full bg-red-500" aria-hidden="true" />
          0:{String(Math.min(seconds, 59)).padStart(2, '0')}
        </span>
        <button type="button" aria-label="Cancel recording" className="rounded-lg p-2 text-muted hover:text-red-500" onClick={() => (recorder.current as MediaRecorder & { discard: () => void }).discard()}>
          <X className="h-5 w-5" aria-hidden="true" />
        </button>
        <button type="button" aria-label="Stop and send" className="rounded-lg bg-red-500 p-2 text-white" onClick={() => recorder.current?.stop()}>
          <Square className="h-4 w-4 fill-current" aria-hidden="true" />
        </button>
      </div>
    );
  }
  return (
    <button type="button" aria-label="Voice message" title="Bolkar batao" className="rounded-lg p-2 text-ink hover:bg-panel-alt disabled:opacity-40" disabled={disabled || state !== 'idle'} onClick={start}>
      {state === 'reading' ? <Loader2 className="h-5 w-5 animate-spin" aria-hidden="true" /> : <Mic className="h-5 w-5" aria-hidden="true" />}
    </button>
  );
}
