'use client';

import React, { useState } from 'react';
import { AnimatePresence, motion, MotionConfig } from 'framer-motion';
import { ArrowLeft, ArrowRight, Check } from 'lucide-react';
import { useAuth } from '@/context/AuthContext';
import { isEmail, ordinal, semestersFor, uploadProfilePhoto, YEARS } from '@/lib/profile';
import type { Section } from '@/types';
import { PhotoPicker } from './PhotoPicker';
import { GlidePill } from '@/components/ui/GlidePill';

// Shown once, right after a student's first sign-in. When it is finished the account is marked as set
// up, and the student is never asked again on any device.

type Step = 'name' | 'year' | 'semester' | 'email' | 'enrollment' | 'code' | 'photo';
const STEPS: Step[] = ['name', 'year', 'semester', 'email', 'enrollment', 'code', 'photo'];
const OPTIONAL: Step[] = ['enrollment', 'code', 'photo'];

const TITLES: Record<Step, [string, string]> = {
  name: ['What is your name?', 'This is how ORBIT and IPSI will greet you.'],
  year: ['Which year are you in?', 'Tap your year.'],
  semester: ['Semester and section', 'Your timetable and notes follow your section.'],
  email: ['Your email address', 'Where the college can reach you.'],
  enrollment: ['Enrollment number', 'Optional. You can add it later from My Profile.'],
  code: ['Computer code', 'Optional. You can add it later from My Profile.'],
  photo: ['Add a profile photo', 'Optional. You can add it later from My Profile.'],
};

const inputClass =
  'w-full rounded-xl border border-line bg-panel-alt px-4 py-3 text-base text-ink outline-none placeholder:text-muted focus:border-accent';
const choiceClass = (on: boolean) =>
  `rounded-2xl border-2 px-4 py-4 text-center font-bold transition-colors ${
    on ? 'border-transparent text-accent' : 'border-line bg-panel-alt text-ink hover:border-accent/60'
  }`;

const PILL = 'rounded-2xl border-2 border-accent bg-accent/15';

export function OnboardingWizard() {
  const { user, saveProfile, logout } = useAuth();
  const [index, setIndex] = useState(0);
  const [firstName, setFirstName] = useState(user?.first_name ?? '');
  const [lastName, setLastName] = useState(user?.last_name ?? '');
  const [year, setYear] = useState(user?.year ?? 0);
  const [semester, setSemester] = useState(user?.semester ?? 0);
  const [section, setSection] = useState<Section | ''>('');
  const [email, setEmail] = useState(user?.contact_email || user?.email || '');
  const [enrollment, setEnrollment] = useState(user?.enrollment_no ?? '');
  const [code, setCode] = useState(user?.computer_code ?? '');
  const [photo, setPhoto] = useState('');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  const step = STEPS[index];
  const last = index === STEPS.length - 1;
  const valid: Record<Step, boolean> = {
    name: Boolean(firstName.trim() && lastName.trim()),
    year: year > 0,
    semester: semester > 0 && section !== '',
    email: isEmail(email),
    enrollment: Boolean(enrollment.trim()),
    code: Boolean(code.trim()),
    photo: Boolean(photo),
  };

  const finish = async (withPhoto: boolean) => {
    if (!section) return;
    setSaving(true);
    setError('');
    try {
      const photo_url = withPhoto && photo ? await uploadProfilePhoto(photo) : undefined;
      await saveProfile({
        first_name: firstName.trim(),
        last_name: lastName.trim(),
        year,
        semester,
        section,
        contact_email: email.trim(),
        enrollment_no: enrollment.trim(),
        computer_code: code.trim(),
        ...(photo_url ? { photo_url } : {}),
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not save. Please try again.');
      setSaving(false);
    }
  };

  const next = () => {
    if (!valid[step] || saving) return;
    if (last) void finish(true);
    else setIndex(index + 1);
  };

  const skip = () => {
    setError('');
    if (step === 'enrollment') setEnrollment('');
    if (step === 'code') setCode('');
    if (last) void finish(false);
    else setIndex(index + 1);
  };

  return (
    <MotionConfig reducedMotion="user">
      <div className="fixed inset-0 z-[70] overflow-y-auto bg-page" role="dialog" aria-modal="true" aria-labelledby="setup-title">
        <div className="mx-auto flex min-h-full w-full max-w-md flex-col justify-center px-5 py-8">
          <div className="mb-6">
            <p className="mb-2 text-xs font-semibold text-muted">
              Step {index + 1} of {STEPS.length}
            </p>
            <div className="h-1.5 overflow-hidden rounded-full bg-line">
              <motion.div
                className="h-full rounded-full bg-gradient-to-r from-accent-strong to-accent-2"
                initial={false}
                animate={{ width: `${((index + 1) / STEPS.length) * 100}%` }}
              />
            </div>
          </div>

          <form
            onSubmit={(e) => {
              e.preventDefault();
              next();
            }}
          >
            <AnimatePresence mode="wait" initial={false}>
              <motion.div key={step} initial={{ opacity: 0, x: 40 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: -40 }} transition={{ duration: 0.2 }}>
                <h2 id="setup-title" className="font-display text-2xl font-extrabold text-ink">{TITLES[step][0]}</h2>
                <p className="mb-6 mt-1 text-sm text-muted">{TITLES[step][1]}</p>

                {step === 'name' && (
                  <div className="space-y-3">
                    <input className={inputClass} aria-label="First name" placeholder="Name" autoComplete="given-name" maxLength={40} value={firstName} onChange={(e) => setFirstName(e.target.value)} />
                    <input className={inputClass} aria-label="Surname" placeholder="Surname" autoComplete="family-name" maxLength={40} value={lastName} onChange={(e) => setLastName(e.target.value)} />
                  </div>
                )}

                {step === 'year' && (
                  <div className="relative isolate grid grid-cols-2 gap-3">
                    <GlidePill id="setup-year" className={PILL} />
                    {YEARS.map((y, i) => (
                      <motion.button
                        key={y}
                        type="button"
                        aria-pressed={year === y}
                        data-glide-active={year === y || undefined}
                        initial={{ opacity: 0, y: 24, scale: 0.9 }}
                        animate={{ opacity: 1, y: 0, scale: year === y ? 1.04 : 1 }}
                        transition={{ type: 'spring', stiffness: 320, damping: 22, delay: year ? 0 : i * 0.08 }}
                        whileTap={{ scale: 0.95 }}
                        onClick={() => {
                          setYear(y);
                          if (!semestersFor(y).includes(semester)) setSemester(0);
                        }}
                        className={`${choiceClass(year === y)} py-7`}
                      >
                        <span className="block text-3xl">{ordinal(y)}</span>
                        <span className="text-sm">Year</span>
                      </motion.button>
                    ))}
                  </div>
                )}

                {step === 'semester' && (
                  <div className="space-y-5">
                    <div className="relative isolate grid grid-cols-2 gap-3">
                      <GlidePill id="setup-semester" className={PILL} />
                      {semestersFor(year).map((s) => (
                        <motion.button key={s} type="button" whileTap={{ scale: 0.95 }} aria-pressed={semester === s} data-glide-active={semester === s || undefined} onClick={() => setSemester(s)} className={choiceClass(semester === s)}>
                          Semester {s}
                        </motion.button>
                      ))}
                    </div>
                    <div className="relative isolate grid grid-cols-2 gap-3">
                      <GlidePill id="setup-section" className={PILL} />
                      {(['DS-1', 'DS-2'] as const).map((s) => (
                        <motion.button key={s} type="button" whileTap={{ scale: 0.95 }} aria-pressed={section === s} data-glide-active={section === s || undefined} onClick={() => setSection(s)} className={choiceClass(section === s)}>
                          Section {s}
                        </motion.button>
                      ))}
                    </div>
                  </div>
                )}

                {step === 'email' && (
                  <input className={inputClass} type="email" aria-label="Email" placeholder="you@example.com" autoComplete="email" maxLength={100} value={email} onChange={(e) => setEmail(e.target.value)} />
                )}
                {step === 'enrollment' && (
                  <input className={inputClass} aria-label="Enrollment number" placeholder="Enrollment number" maxLength={30} value={enrollment} onChange={(e) => setEnrollment(e.target.value)} />
                )}
                {step === 'code' && (
                  <input className={inputClass} aria-label="Computer code" placeholder="Computer code" maxLength={30} value={code} onChange={(e) => setCode(e.target.value)} />
                )}
                {step === 'photo' && <PhotoPicker value={photo} onPick={setPhoto} />}
              </motion.div>
            </AnimatePresence>

            {error && <p role="alert" className="mt-4 text-sm text-accent">{error}</p>}

            <div className="mt-8 flex items-center gap-3">
              {index > 0 && (
                <button type="button" onClick={() => { setError(''); setIndex(index - 1); }} disabled={saving} aria-label="Back" className="rounded-xl border border-line p-3 text-ink hover:border-accent">
                  <ArrowLeft className="h-5 w-5" aria-hidden="true" />
                </button>
              )}
              {OPTIONAL.includes(step) && (
                <button type="button" onClick={skip} disabled={saving} className="rounded-xl px-4 py-3 text-sm font-semibold text-muted hover:text-ink">
                  Skip
                </button>
              )}
              <button type="submit" disabled={!valid[step] || saving} className="ml-auto flex items-center gap-2 rounded-xl bg-gradient-to-r from-accent-strong to-accent-2 px-6 py-3 text-sm font-bold text-on-accent disabled:opacity-40">
                {saving ? 'Saving…' : last ? 'Create account' : 'Next'}
                {last ? <Check className="h-4 w-4" aria-hidden="true" /> : <ArrowRight className="h-4 w-4" aria-hidden="true" />}
              </button>
            </div>
          </form>

          <button type="button" onClick={logout} className="mt-6 self-center text-xs text-muted underline hover:text-ink">
            Sign out
          </button>
        </div>
      </div>
    </MotionConfig>
  );
}
