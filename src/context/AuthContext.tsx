'use client';

import React, { createContext, useContext, useState, useEffect } from 'react';
import { UserProfile, UserRole, Section } from '@/types';
import type { User } from '@supabase/supabase-js';
import { isSupabaseConfigured, supabase } from '@/lib/supabase';
import type { StudentDetails } from '@/lib/profile';

interface AuthContextType {
  user: UserProfile | null;
  role: UserRole | null;
  section: Section;
  isLoading: boolean;
  loginAsStudent: (section: Section, name?: string, email?: string) => void;
  loginAsAdmin: (email?: string) => void;
  loginWithGoogle: () => Promise<void>;
  signInWithEmail: (email: string, password: string, section: Section) => Promise<void>;
  signUpWithEmail: (data: { name: string; email: string; password: string; section: Section; enrollmentNo?: string }) => Promise<boolean>;
  loginWithFacebook: () => Promise<void>;
  registerStudent: (data: { name: string; email: string; section: Section; enrollmentNo?: string }) => void;
  logout: () => void;
  setSection: (section: Section) => void;
  needsOnboarding: boolean;
  saveProfile: (details: Partial<StudentDetails> & { section: Section }) => Promise<void>;
  isAuthenticated: boolean;
  isAdmin: boolean;
}

const DEFAULT_DS1_STUDENT: UserProfile = {
  id: 'usr-student-ds1-01',
  email: 'aarav.sharma@orbit.ipsacademy.ac.in',
  full_name: 'Aarav Sharma',
  role: 'student',
  section: 'DS-1',
  enrollment_no: '0808DS251001',
  avatar_url: 'https://images.unsplash.com/photo-1535713875002-d1d0cf377fde?w=150&auto=format&fit=crop&q=80',
  created_at: '2026-08-01T00:00:00Z'
};

const DEFAULT_DS2_STUDENT: UserProfile = {
  id: 'usr-student-ds2-02',
  email: 'priya.patel@orbit.ipsacademy.ac.in',
  full_name: 'Priya Patel',
  role: 'student',
  section: 'DS-2',
  enrollment_no: '0808DS252042',
  avatar_url: 'https://images.unsplash.com/photo-1494790108377-be9c29b29330?w=150&auto=format&fit=crop&q=80',
  created_at: '2026-08-01T00:00:00Z'
};

const DEFAULT_ADMIN: UserProfile = {
  id: 'usr-admin-01',
  email: 'admin@orbit.ipsacademy.ac.in',
  full_name: 'Prof. Rajesh Verma',
  role: 'admin',
  section: 'DS-1', // Default focus
  avatar_url: 'https://images.unsplash.com/photo-1472099645785-5658abf4ff4e?w=150&auto=format&fit=crop&q=80',
  created_at: '2026-07-01T00:00:00Z'
};

const sectionStorageKey = (userId: string) => `ipsa_orbit_section:${userId}`;

// The server decides which section's material a student may open from the section saved in their
// Supabase profile. Best effort: if this fails, the next sign-in or section pick tries again.
const saveSectionToProfile = (section: Section) => {
  void supabase.auth.updateUser({ data: { section } }).catch(() => {});
};

const text = (v: unknown) => (typeof v === 'string' ? v : '');

// Turns a Supabase account into the profile the app uses.
function toProfile(authUser: User, savedSection: string | null): UserProfile {
  const metadata = authUser.user_metadata || {};
  const googleName = text(metadata.full_name) || text(metadata.name) || authUser.email?.split('@')[0] || 'Student';
  const [googleFirst, ...googleRest] = text(metadata.full_name || metadata.name).trim().split(/\s+/);
  const firstName = text(metadata.first_name) || googleFirst || '';
  const lastName = text(metadata.last_name) || googleRest.join(' ');
  const fullName = metadata.first_name ? `${firstName} ${lastName}`.trim() : googleName;
  const section: Section = savedSection === 'DS-1' || savedSection === 'DS-2'
    ? savedSection
    : metadata.section === 'DS-2' ? 'DS-2' : 'DS-1';

  return {
    id: authUser.id,
    email: authUser.email || '',
    full_name: fullName,
    role: 'student',
    section,
    enrollment_no: text(metadata.enrollment_no),
    avatar_url:
      text(metadata.photo_url) ||
      text(metadata.avatar_url) ||
      text(metadata.picture) ||
      `https://api.dicebear.com/7.x/initials/svg?seed=${encodeURIComponent(fullName)}`,
    created_at: authUser.created_at || new Date().toISOString(),
    first_name: firstName,
    last_name: lastName,
    year: Number(metadata.year) || undefined,
    semester: Number(metadata.semester) || undefined,
    contact_email: text(metadata.contact_email),
    computer_code: text(metadata.computer_code),
    is_account: true,
    onboarded: metadata.onboarded === true,
  };
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [user, setUser] = useState<UserProfile | null>(null);
  const [section, setSectionState] = useState<Section>('DS-1');
  const [isLoading, setIsLoading] = useState(true);
  // The account that the server has confirmed still needs the first-login setup.
  const [setupFor, setSetupFor] = useState<string | null>(null);

  useEffect(() => {
    let mounted = true;

    let checking: string | null = null;

    // The session saved in this browser can be older than the account (setup finished on another
    // device), so ask the server before showing the setup screens.
    const checkSetup = (authUser: User) => {
      if (authUser.user_metadata?.onboarded === true || checking === authUser.id) return;
      checking = authUser.id;
      // Deferred: Supabase calls must not be made inside its own auth callback.
      setTimeout(async () => {
        const { data } = await supabase.auth.getUser();
        checking = null;
        if (!mounted || !data.user) return;
        if (data.user.user_metadata?.onboarded === true) {
          applySupabaseUser(data.user);
          void supabase.auth.refreshSession();
        } else {
          setSetupFor(data.user.id);
        }
      }, 0);
    };

    const applySupabaseUser = (authUser: User | null | undefined) => {
      if (!authUser) return false;

      // The section this person last picked on this device wins.
      const savedSection = localStorage.getItem(sectionStorageKey(authUser.id));
      const metadataSection = authUser.user_metadata?.section;

      // Students who picked a section before this was saved to their profile: save it once.
      if ((savedSection === 'DS-1' || savedSection === 'DS-2') && metadataSection !== savedSection) {
        saveSectionToProfile(savedSection);
      }

      const profile = toProfile(authUser, savedSection);
      if (mounted) {
        setUser(profile);
        setSectionState(profile.section);
        localStorage.setItem('ipsa_orbit_active_user', JSON.stringify(profile));
        checkSetup(authUser);
      }

      return true;
    };

    // Restore the real Supabase session first. Only explicit demo logins use the local fallback.
    supabase.auth.getSession().then(({ data }) => {
      if (!mounted) return;

      if (data.session?.user) {
        applySupabaseUser(data.session.user);
        setIsLoading(false);
        return;
      }

      // Check local storage for persistent user
      try {
      const savedUser = localStorage.getItem('ipsa_orbit_active_user');
      if (savedUser) {
        const parsed = JSON.parse(savedUser) as UserProfile;
        // Without a session this is only a remembered copy: it cannot be edited.
        setUser({ ...parsed, is_account: false });
        setSectionState(parsed.section || 'DS-1');
      } else {
        setUser(null);
      }
      } catch {
        setUser(null);
      } finally {
        setIsLoading(false);
      }
    });

    const { data: authListener } = supabase.auth.onAuthStateChange((_event, session) => {
      if (!mounted) return;

      if (session?.user) {
        applySupabaseUser(session.user);
      } else if (_event === 'SIGNED_OUT') {
        setUser(null);
        setSetupFor(null);
        localStorage.removeItem('ipsa_orbit_active_user');
      }
    });

    return () => {
      mounted = false;
      authListener.subscription.unsubscribe();
    };
  }, []);

  const loginAsStudent = (sec: Section, name = 'Aarav Sharma', email?: string) => {
    const studentUser: UserProfile = {
      id: `std-${Date.now()}`,
      email: email || `${name.toLowerCase().replace(/\s+/g, '.')}@orbit.ipsacademy.ac.in`,
      full_name: name,
      role: 'student',
      section: sec,
      enrollment_no: `0808DS25${sec === 'DS-1' ? '1' : '2'}${Math.floor(100 + Math.random() * 900)}`,
      avatar_url: sec === 'DS-1' ? DEFAULT_DS1_STUDENT.avatar_url : DEFAULT_DS2_STUDENT.avatar_url,
      created_at: new Date().toISOString()
    };
    setUser(studentUser);
    setSectionState(sec);
    localStorage.setItem('ipsa_orbit_active_user', JSON.stringify(studentUser));
  };

  const loginAsAdmin = (email = 'admin@orbit.ipsacademy.ac.in') => {
    const adminUser: UserProfile = {
      ...DEFAULT_ADMIN,
      email
    };
    setUser(adminUser);
    localStorage.setItem('ipsa_orbit_active_user', JSON.stringify(adminUser));
  };

  const registerStudent = (data: { name: string; email: string; section: Section; enrollmentNo?: string }) => {
    const studentUser: UserProfile = {
      id: `std-${Date.now()}`,
      email: data.email,
      full_name: data.name,
      role: 'student',
      section: data.section,
      enrollment_no: data.enrollmentNo || `0808DS25${data.section === 'DS-1' ? '1' : '2'}${Math.floor(100 + Math.random() * 900)}`,
      avatar_url: `https://api.dicebear.com/7.x/bottts/svg?seed=${encodeURIComponent(data.name)}`,
      created_at: new Date().toISOString()
    };
    setUser(studentUser);
    setSectionState(data.section);
    localStorage.setItem('ipsa_orbit_active_user', JSON.stringify(studentUser));
  };

  const loginWithProvider = async (provider: 'google' | 'facebook') => {
    const redirectTo =
      typeof window !== 'undefined'
        ? window.location.origin
        : 'https://ipsa-orbit2-0.vercel.app';

    const { error } = await supabase.auth.signInWithOAuth({
      provider,
      options: {
        redirectTo
      }
    });

    if (error) {
      throw error;
    }
  };

  const signInWithEmail = async (email: string, password: string, sec: Section) => {
    if (!isSupabaseConfigured) {
      throw new Error('Supabase is not configured. Please check the Vercel environment variables.');
    }
    const { data, error } = await supabase.auth.signInWithPassword({ email: email.trim(), password });
    if (error) throw error;
    if (!data.user) throw new Error('Login could not be completed. Please try again.');
    localStorage.setItem(sectionStorageKey(data.user.id), sec);
    const signedInUser = toProfile(data.user, sec);
    setUser(signedInUser);
    setSectionState(sec);
    localStorage.setItem('ipsa_orbit_active_user', JSON.stringify(signedInUser));
  };

  // Returns true when email confirmation is required before the first sign-in.
  const signUpWithEmail = async (data: {
    name: string; email: string; password: string; section: Section; enrollmentNo?: string
  }): Promise<boolean> => {
    if (!isSupabaseConfigured) {
      throw new Error('Supabase is not configured. Please check the Vercel environment variables.');
    }
    const { data: result, error } = await supabase.auth.signUp({
      email: data.email.trim(),
      password: data.password,
      options: {
        data: {
          full_name: data.name.trim(),
          section: data.section,
          enrollment_no: data.enrollmentNo || '',
          role: 'student'
        }
      }
    });
    if (error) throw error;
    if (result.user && result.session) {
      localStorage.setItem(sectionStorageKey(result.user.id), data.section);
      const profile = toProfile(result.user, data.section);
      setUser(profile);
      setSectionState(data.section);
      localStorage.setItem('ipsa_orbit_active_user', JSON.stringify(profile));
      return false;
    }
    return true;
  };

  const loginWithGoogle = () => loginWithProvider('google');
  const loginWithFacebook = () => loginWithProvider('facebook');

  const logout = async () => {
    await supabase.auth.signOut();
    setUser(null);
    localStorage.removeItem('ipsa_orbit_active_user');
  };

  const saveProfile = async (details: Partial<StudentDetails> & { section: Section }) => {
    const data: Record<string, unknown> = { ...details, onboarded: true };
    if (details.first_name) data.full_name = `${details.first_name} ${details.last_name ?? ''}`.trim();
    const { data: result, error } = await supabase.auth.updateUser({ data });
    if (error || !result.user) throw new Error('Could not save your details. Check your internet and try again.');
    localStorage.setItem(sectionStorageKey(result.user.id), details.section);
    const profile = toProfile(result.user, details.section);
    setUser(profile);
    setSectionState(details.section);
    setSetupFor(null);
    localStorage.setItem('ipsa_orbit_active_user', JSON.stringify(profile));
  };

  const setSection = (newSection: Section) => {
    setSectionState(newSection);
    if (user) {
      localStorage.setItem(sectionStorageKey(user.id), newSection);
      if (user.id !== 'guest' && isSupabaseConfigured) saveSectionToProfile(newSection);
      const updated = { ...user, section: newSection };
      setUser(updated);
      localStorage.setItem('ipsa_orbit_active_user', JSON.stringify(updated));
    }
  };

  return (
    <AuthContext.Provider
      value={{
        user,
        role: user?.role || null,
        section,
        isLoading,
        loginAsStudent,
        loginAsAdmin,
        loginWithGoogle,
        loginWithFacebook,
        signInWithEmail,
        signUpWithEmail,
        registerStudent,
        logout,
        setSection,
        needsOnboarding: Boolean(user?.is_account && !user.onboarded && setupFor === user.id),
        saveProfile,
        isAuthenticated: !!user,
        isAdmin: user?.role === 'admin'
      }}
    >
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = () => {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
};
