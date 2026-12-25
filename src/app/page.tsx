'use client';

import React, { useCallback, useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { MotionConfig } from 'framer-motion';
import { Footer } from '@/components/layout/Footer';
import { AuthModal } from '@/components/auth/AuthModal';
import { SignInModal } from '@/components/landing/SignInModal';
import { LandingHeader } from '@/components/landing/LandingHeader';
import { Hero } from '@/components/landing/Hero';
import { FeatureShowcase } from '@/components/landing/FeatureShowcase';
import { AboutSection } from '@/components/landing/AboutSection';
import { FoundersSection } from '@/components/landing/FoundersSection';
import { ClosingCta } from '@/components/landing/ClosingCta';
import { supabase } from '@/lib/supabase';

export default function LandingPage() {
  const router = useRouter();
  const [authModalOpen, setAuthModalOpen] = useState(false);
  const [signInOpen, setSignInOpen] = useState(false);

  // After Google or Facebook sends the person back here, or when the installed app opens
  // for someone who is already signed in, take them to the student dashboard.
  useEffect(() => {
    const returningFromProvider =
      window.location.hash.includes('access_token') ||
      new URLSearchParams(window.location.search).has('code');
    const openedAsInstalledApp = window.matchMedia('(display-mode: standalone)').matches;
    if (!returningFromProvider && !openedAsInstalledApp) return;

    const { data } = supabase.auth.onAuthStateChange((_event, session) => {
      if (session) router.replace('/student');
    });
    return () => data.subscription.unsubscribe();
  }, [router]);

  const openSignIn = useCallback(() => setSignInOpen(true), []);
  const closeSignIn = useCallback(() => setSignInOpen(false), []);
  const openOtherOptions = useCallback(() => {
    setSignInOpen(false);
    setAuthModalOpen(true);
  }, []);

  return (
    <MotionConfig reducedMotion="user">
      <div className="font-sans min-h-screen bg-page text-ink">
        <LandingHeader onSignIn={openSignIn} />

        <main>
          <Hero onSignIn={openSignIn} />
          <FeatureShowcase />
          <AboutSection />
          <FoundersSection />
          <ClosingCta onSignIn={openSignIn} />
        </main>

        <Footer />

        <SignInModal open={signInOpen} onClose={closeSignIn} onOtherOptions={openOtherOptions} />
        <AuthModal isOpen={authModalOpen} onClose={() => setAuthModalOpen(false)} initialTab="student_login" />
      </div>
    </MotionConfig>
  );
}
