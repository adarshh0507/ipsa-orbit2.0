'use client';

import React, { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import {
  ChevronLeft,
  Clock,
  Download,
  Mail,
  RefreshCw,
  Search,
  UserCheck,
  UserPlus,
  Users,
} from 'lucide-react';
import { DashboardLayout } from '@/components/layout/DashboardLayout';

type UserRow = {
  id: string;
  email: string;
  name: string;
  avatar: string | null;
  providers: string[];
  section: string | null;
  enrollment_no: string | null;
  created_at: string | null;
  last_sign_in_at: string | null;
  email_confirmed: boolean;
};

type Stats = {
  total: number;
  google: number;
  email: number;
  facebook: number;
  ds1: number;
  ds2: number;
  noSection: number;
  newToday: number;
  new7d: number;
  active24h: number;
  active7d: number;
  active30d: number;
};

type LoginFilter = 'all' | 'google' | 'email' | 'facebook';
type SectionFilter = 'all' | 'DS-1' | 'DS-2' | 'none';

const PROVIDER_LABEL: Record<string, string> = { google: 'Google', email: 'Email', facebook: 'Facebook' };

function GoogleMark() {
  return (
    <svg viewBox="0 0 48 48" className="h-5 w-5" aria-hidden="true">
      <path fill="#EA4335" d="M24 9.5c3.5 0 6.6 1.2 9.1 3.6l6.8-6.8C35.8 2.4 30.3 0 24 0 14.6 0 6.5 5.4 2.6 13.2l7.9 6.1C12.4 13.6 17.7 9.5 24 9.5z" />
      <path fill="#4285F4" d="M46.5 24.5c0-1.6-.1-3.1-.4-4.5H24v9h12.7c-.6 3-2.3 5.5-4.8 7.2l7.6 5.9c4.4-4.1 7-10.1 7-17.6z" />
      <path fill="#FBBC05" d="M10.5 28.7a14.5 14.5 0 0 1 0-9.4l-7.9-6.1a24 24 0 0 0 0 21.6l7.9-6.1z" />
      <path fill="#34A853" d="M24 48c6.5 0 11.9-2.1 15.9-5.8l-7.6-5.9c-2.1 1.4-4.9 2.3-8.3 2.3-6.3 0-11.6-4.1-13.5-9.8l-7.9 6.1C6.5 42.6 14.6 48 24 48z" />
    </svg>
  );
}

function timeAgo(iso: string | null): string {
  if (!iso) return 'Never';
  const diff = Date.now() - new Date(iso).getTime();
  if (diff < 0) return 'Just now';
  const min = Math.floor(diff / 60000);
  if (min < 1) return 'Just now';
  if (min < 60) return `${min} min ago`;
  const hr = Math.floor(min / 60);
  if (hr < 24) return `${hr} hr ago`;
  const day = Math.floor(hr / 24);
  if (day < 30) return `${day} day${day === 1 ? '' : 's'} ago`;
  const mon = Math.floor(day / 30);
  return `${mon} month${mon === 1 ? '' : 's'} ago`;
}

function fullDate(iso: string | null): string {
  if (!iso) return '-';
  return new Date(iso).toLocaleString('en-IN', {
    timeZone: 'Asia/Kolkata',
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

function csvCell(v: string | null | undefined) {
  const s = v ?? '';
  // Stop spreadsheet formulas from running if a name starts with = + - @
  const safe = /^[=+\-@]/.test(s) ? `'${s}` : s;
  return `"${safe.replace(/"/g, '""')}"`;
}

export default function AdminUsersPage() {
  const [users, setUsers] = useState<UserRow[]>([]);
  const [stats, setStats] = useState<Stats | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [fetchedAt, setFetchedAt] = useState<string | null>(null);

  const [query, setQuery] = useState('');
  const [login, setLogin] = useState<LoginFilter>('all');
  const [sectionFilter, setSectionFilter] = useState<SectionFilter>('all');

  const [reloadKey, setReloadKey] = useState(0);

  // Loads the user list. Re-runs whenever Refresh bumps reloadKey.
  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const res = await fetch('/api/admin/users', { cache: 'no-store' });
        const json = await res.json().catch(() => null);
        if (cancelled) return;
        if (!res.ok || !json?.ok) {
          setError(json?.error || 'Could not load users.');
        } else {
          setError('');
          setUsers(json.users as UserRow[]);
          setStats(json.stats as Stats);
          setFetchedAt(json.fetched_at as string);
        }
      } catch {
        if (!cancelled) setError('Network problem. Please try again.');
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [reloadKey]);

  const refresh = () => {
    setLoading(true);
    setReloadKey((k) => k + 1);
  };

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return users.filter((u) => {
      if (login !== 'all' && !u.providers.includes(login)) return false;
      if (sectionFilter === 'none' && u.section) return false;
      if ((sectionFilter === 'DS-1' || sectionFilter === 'DS-2') && u.section !== sectionFilter) return false;
      if (!q) return true;
      return (
        u.name.toLowerCase().includes(q) ||
        u.email.toLowerCase().includes(q) ||
        (u.enrollment_no ?? '').toLowerCase().includes(q)
      );
    });
  }, [users, query, login, sectionFilter]);

  const exportCsv = () => {
    const header = ['Name', 'Email', 'Login method', 'Section', 'Enrollment no', 'Joined', 'Last login'];
    const lines = filtered.map((u) =>
      [
        csvCell(u.name),
        csvCell(u.email),
        csvCell(u.providers.map((p) => PROVIDER_LABEL[p] ?? p).join(' + ')),
        csvCell(u.section ?? ''),
        csvCell(u.enrollment_no ?? ''),
        csvCell(fullDate(u.created_at)),
        csvCell(fullDate(u.last_sign_in_at)),
      ].join(',')
    );
    const blob = new Blob(['﻿' + [header.join(','), ...lines].join('\n')], { type: 'text/csv;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `ipsa-orbit-users-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const cards = stats
    ? [
        { label: 'Total users', value: stats.total, sub: `${stats.new7d} new in 7 days`, icon: Users, tile: 'bg-accent/15 text-accent' },
        { label: 'Google login', value: stats.google, sub: `${stats.email} email · ${stats.facebook} Facebook`, icon: null, tile: 'bg-white' },
        { label: 'Active (24 hours)', value: stats.active24h, sub: `${stats.active7d} in 7 days · ${stats.active30d} in 30 days`, icon: UserCheck, tile: 'bg-emerald-500/15 text-emerald-400' },
        { label: 'New today', value: stats.newToday, sub: `DS-1: ${stats.ds1} · DS-2: ${stats.ds2} · no section: ${stats.noSection}`, icon: UserPlus, tile: 'bg-sky-500/15 text-sky-400' },
      ]
    : [];

  const chip = (active: boolean) =>
    `rounded-full border px-3 py-1.5 text-xs font-semibold transition-colors ${
      active ? 'border-accent bg-accent/15 text-accent' : 'border-line bg-panel text-ink-soft hover:border-accent'
    }`;

  return (
    <DashboardLayout role="admin">
      <div className="mx-auto max-w-5xl space-y-5 animate-fadeIn">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <Link href="/admin" className="inline-flex items-center gap-1 text-sm font-semibold text-accent hover:underline">
              <ChevronLeft className="h-4 w-4" aria-hidden="true" />
              Admin panel
            </Link>
            <h1 className="mt-1 font-display text-2xl font-extrabold text-ink sm:text-3xl">Users &amp; Logins</h1>
            <p className="mt-1 text-sm text-ink-soft">
              Who has signed in to IPSA Orbit, and how. {fetchedAt ? `Updated ${timeAgo(fetchedAt)}.` : ''}
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={refresh}
              disabled={loading}
              className="inline-flex items-center gap-1.5 rounded-full border border-line bg-panel px-4 py-2 text-sm font-semibold text-ink hover:border-accent disabled:opacity-60"
            >
              <RefreshCw className={`h-4 w-4 ${loading ? 'animate-spin' : ''}`} aria-hidden="true" />
              Refresh
            </button>
            <button
              type="button"
              onClick={exportCsv}
              disabled={filtered.length === 0}
              className="inline-flex items-center gap-1.5 rounded-full border border-line bg-panel px-4 py-2 text-sm font-semibold text-ink hover:border-accent disabled:opacity-60"
            >
              <Download className="h-4 w-4" aria-hidden="true" />
              Download CSV
            </button>
          </div>
        </div>

        {error && (
          <div role="alert" className="rounded-2xl border border-red-500/40 bg-red-500/10 p-4 text-sm text-red-400">
            {error}
          </div>
        )}

        {stats && (
          <div className="grid grid-cols-1 gap-3 min-[420px]:grid-cols-2 lg:grid-cols-4">
            {cards.map((c) => {
              const Icon = c.icon;
              return (
                <div key={c.label} className="rounded-2xl border border-line bg-panel p-4 shadow-[var(--card-shadow)]">
                  <span className={`flex h-10 w-10 items-center justify-center rounded-xl ${c.tile}`}>
                    {Icon ? <Icon className="h-5 w-5" aria-hidden="true" /> : <GoogleMark />}
                  </span>
                  <div className="mt-3 font-display text-3xl font-extrabold text-ink">{c.value}</div>
                  <div className="text-sm font-semibold text-ink">{c.label}</div>
                  <div className="mt-0.5 text-xs text-muted">{c.sub}</div>
                </div>
              );
            })}
          </div>
        )}

        <div className="space-y-3 rounded-2xl border border-line bg-panel p-4 shadow-[var(--card-shadow)]">
          <div className="relative">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted" aria-hidden="true" />
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search by name, email or enrollment no"
              aria-label="Search users"
              className="w-full rounded-xl border border-line bg-panel-alt py-2.5 pl-9 pr-3 text-sm text-ink placeholder:text-muted focus-visible:outline focus-visible:outline-2 focus-visible:outline-accent"
            />
          </div>
          <div className="flex flex-wrap gap-2">
            {(['all', 'google', 'email', 'facebook'] as LoginFilter[]).map((f) => (
              <button key={f} type="button" onClick={() => setLogin(f)} className={chip(login === f)}>
                {f === 'all' ? 'All logins' : PROVIDER_LABEL[f]}
              </button>
            ))}
            <span className="mx-1 hidden w-px bg-line sm:block" aria-hidden="true" />
            {(['all', 'DS-1', 'DS-2', 'none'] as SectionFilter[]).map((f) => (
              <button key={f} type="button" onClick={() => setSectionFilter(f)} className={chip(sectionFilter === f)}>
                {f === 'all' ? 'All sections' : f === 'none' ? 'No section yet' : f}
              </button>
            ))}
          </div>
          <div className="text-xs text-muted">
            Showing {filtered.length} of {users.length} users
          </div>
        </div>

        {loading && users.length === 0 ? (
          <div className="rounded-2xl border border-line bg-panel p-8 text-center text-sm text-muted">Loading users...</div>
        ) : filtered.length === 0 && !error ? (
          <div className="rounded-2xl border border-line bg-panel p-8 text-center text-sm text-muted">No users match this filter.</div>
        ) : (
          <ul className="space-y-2">
            {filtered.map((u) => (
              <li
                key={u.id}
                className="flex flex-wrap items-center gap-3 rounded-2xl border border-line bg-panel p-3 shadow-[var(--card-shadow)] sm:flex-nowrap"
              >
                {u.avatar ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={u.avatar} alt="" referrerPolicy="no-referrer" className="h-11 w-11 shrink-0 rounded-full bg-panel-alt object-cover" />
                ) : (
                  <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-accent/15 font-bold text-accent">
                    {u.name.charAt(0).toUpperCase()}
                  </span>
                )}

                <div className="min-w-0 flex-1">
                  <div className="truncate font-semibold text-ink">{u.name}</div>
                  <div className="flex items-center gap-1 truncate text-xs text-muted">
                    <Mail className="h-3 w-3 shrink-0" aria-hidden="true" />
                    <span className="truncate">{u.email || 'No email'}</span>
                  </div>
                  <div className="mt-1.5 flex flex-wrap items-center gap-1.5">
                    {u.providers.map((p) => (
                      <span key={p} className="inline-flex items-center gap-1 rounded-full bg-panel-alt px-2 py-0.5 text-[11px] font-semibold text-ink-soft">
                        {p === 'google' && <span className="scale-75"><GoogleMark /></span>}
                        {PROVIDER_LABEL[p] ?? p}
                      </span>
                    ))}
                    <span className="rounded-full bg-accent/15 px-2 py-0.5 text-[11px] font-semibold text-accent">
                      {u.section ?? 'No section'}
                    </span>
                    {u.enrollment_no && <span className="text-[11px] text-muted">{u.enrollment_no}</span>}
                  </div>
                </div>

                <div className="w-full text-xs sm:w-44 sm:text-right">
                  <div className="flex items-center gap-1 font-semibold text-ink sm:justify-end">
                    <Clock className="h-3 w-3 text-accent" aria-hidden="true" />
                    {timeAgo(u.last_sign_in_at)}
                  </div>
                  <div className="text-muted" title="Last login">{fullDate(u.last_sign_in_at)}</div>
                  <div className="text-muted">Joined {fullDate(u.created_at)}</div>
                </div>
              </li>
            ))}
          </ul>
        )}
      </div>
    </DashboardLayout>
  );
}
