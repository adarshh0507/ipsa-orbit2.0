'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import { useAuth } from '@/context/AuthContext';
import { fetchAssignments } from '@/lib/assignments/client';
import type { ClassAssignment } from '@/lib/assignments/config';
import { ApiError, fetchMaterials } from '@/lib/materials/client';
import { SUGGESTED_SUBJECTS, type StudyMaterial } from '@/lib/materials/config';
import { buildSubjects, subjectKey } from '@/lib/materials/taxonomy';

export type LibraryLoad =
  | { state: 'loading' }
  | { state: 'ready' }
  | { state: 'signin' }
  | { state: 'setup' }
  | { state: 'error'; message: string };

// Loads the published materials and assignments once. Both come from the server, which already
// limits what a student can see to their own section.
export function useLibrary() {
  const { isLoading: authLoading } = useAuth();
  const [materials, setMaterials] = useState<StudyMaterial[]>([]);
  const [assignments, setAssignments] = useState<ClassAssignment[]>([]);
  const [load, setLoad] = useState<LibraryLoad>({ state: 'loading' });

  const [reloadKey, setReloadKey] = useState(0);

  // Wait for the saved login to be restored, then load. "Try again" bumps reloadKey to load again.
  useEffect(() => {
    if (authLoading) return;
    let alive = true;
    Promise.all([
      fetchMaterials('published'),
      // Until the assignment tables exist the notes still have to work.
      fetchAssignments('published').catch((e: unknown) => {
        if (e instanceof ApiError && e.status === 503) return [] as ClassAssignment[];
        throw e;
      }),
    ])
      .then(([m, a]) => {
        if (!alive) return;
        setMaterials(m);
        setAssignments(a);
        setLoad({ state: 'ready' });
      })
      .catch((e: ApiError) => {
        if (!alive) return;
        if (e.status === 401) setLoad({ state: 'signin' });
        else if (e.status === 503) setLoad({ state: 'setup' });
        else setLoad({ state: 'error', message: e.message });
      });
    return () => {
      alive = false;
    };
  }, [authLoading, reloadKey]);

  const refresh = useCallback(() => {
    setLoad({ state: 'loading' });
    setReloadKey((k) => k + 1);
  }, []);

  const subjects = useMemo(
    () => buildSubjects(SUGGESTED_SUBJECTS, [...materials.map((m) => m.subject), ...assignments.map((a) => a.subject)]),
    [materials, assignments]
  );

  return { materials, assignments, load, refresh, subjects };
}

export const materialsOf = (items: StudyMaterial[], subject: string) => items.filter((m) => subjectKey(m.subject) === subjectKey(subject));
export const assignmentsOf = (items: ClassAssignment[], subject: string) => items.filter((a) => subjectKey(a.subject) === subjectKey(subject));

// Finds the subject name for a URL piece, ignoring capital letters. Unknown names still work (empty subject).
export function resolveSubject(subjects: string[], fromUrl: string): string {
  const key = subjectKey(fromUrl);
  return subjects.find((s) => subjectKey(s) === key) ?? fromUrl;
}

export const subjectHref = (subject: string) => `/student/notes/${encodeURIComponent(subject)}`;
export const folderHref = (subject: string, folder: string) => `${subjectHref(subject)}/${folder}`;

// Which colour a subject's folder gets (same subject, same colour everywhere).
export const subjectPalette = (subjects: string[], subject: string) => Math.max(0, subjects.findIndex((s) => subjectKey(s) === subjectKey(subject)));
