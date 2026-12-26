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

  // Someone who is already signed in goes straight to their dashboard: after Google sends them back,
  // and every time they open the site or the installed app later.
  useEffect(() => {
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
