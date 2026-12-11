'use client';

import React from 'react';
import Link from 'next/link';
import { ClipboardList, Library } from 'lucide-react';
import { DashboardLayout } from '@/components/layout/DashboardLayout';

// This page used to save demo notes in the browser only. Real uploads now live in Study Materials
// and Assignments, where files are stored securely and shared with every student.
export default function AdminNotesPage() {
  return (
    <DashboardLayout role="admin">
      <div className="mx-auto max-w-3xl space-y-6">
        <header>
          <h1 className="font-display text-2xl font-extrabold text-ink sm:text-3xl">Notes & Resources</h1>
          <p className="mt-2 text-sm text-ink-soft">
            Students open a subject folder and then Notes, Assignments, Previous Year Questions and more. Whatever you upload below appears in the matching folder straight away: you choose the subject, the folder and the unit while uploading, and the form shows the exact path students will follow.
          </p>
        </header>

        <div className="grid gap-4 sm:grid-cols-2">
          <Link href="/admin/materials" className="rounded-3xl border border-line bg-panel p-6 transition hover:border-accent hover:shadow-[var(--card-shadow)]">
            <Library className="h-8 w-8 text-accent" aria-hidden="true" />
            <h2 className="mt-3 text-lg font-bold text-ink">Study Materials</h2>
            <p className="mt-1 text-sm text-ink-soft">Upload notes, lecture slides, previous year papers, important questions and more. Pick the subject and unit they belong to.</p>
          </Link>
          <Link href="/admin/assignments" className="rounded-3xl border border-line bg-panel p-6 transition hover:border-accent hover:shadow-[var(--card-shadow)]">
            <ClipboardList className="h-8 w-8 text-accent" aria-hidden="true" />
            <h2 className="mt-3 text-lg font-bold text-ink">Assignments</h2>
            <p className="mt-1 text-sm text-ink-soft">Share class assignments and, when you have them, the solved answers.</p>
          </Link>
        </div>
      </div>
    </DashboardLayout>
  );
}
