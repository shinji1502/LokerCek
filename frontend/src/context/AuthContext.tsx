import { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import type { ReactNode } from 'react';
import { App as CapacitorApp } from '@capacitor/app';
import { Capacitor } from '@capacitor/core';
import type { User } from '@supabase/supabase-js';
import {
  CAPACITOR_REDIRECT_URL,
  isSupabaseConfigured,
  supabase,
  supabaseConfigMessage,
} from '../lib/supabase';
import type { AuthUser } from '../types/loker';

interface AuthPromptState {
  open: boolean;
  reason: string;
}

interface AuthContextValue {
  user: AuthUser | null;
  isAuthLoading: boolean;
  isSupabaseConfigured: boolean;
  authError: string | null;
  clearAuthError: () => void;
  loginWithGoogle: () => Promise<void>;
  logout: () => Promise<void>;
  authPrompt: AuthPromptState;
  requestAuth: (reason: string, onSuccess?: () => void) => void;
  closeAuthPrompt: () => void;
}

const AuthContext = createContext<AuthContextValue | null>(null);

function computeInitials(name: string, email: string): string {
  const source = name.trim() || email.trim();
  if (!source) return 'LK';
  const parts = source.split(/\s+/).filter(Boolean);
  if (parts.length >= 2) {
    return `${parts[0][0]}${parts[1][0]}`.toUpperCase();
  }
  return source.slice(0, 2).toUpperCase();
}

function mapSupabaseUser(supaUser: User | null): AuthUser | null {
  if (!supaUser) return null;
  const meta = (supaUser.user_metadata ?? {}) as Record<string, unknown>;
  const rawName =
    (typeof meta.full_name === 'string' && meta.full_name) ||
    (typeof meta.name === 'string' && meta.name) ||
    (supaUser.email ? supaUser.email.split('@')[0] : 'Pengguna LokerCek');
  const email = supaUser.email ?? '';
  const avatarUrl = typeof meta.avatar_url === 'string' ? meta.avatar_url : undefined;

  return {
    id: supaUser.id,
    name: rawName,
    email,
    initials: computeInitials(rawName, email),
    avatarUrl,
  };
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<AuthUser | null>(null);
  const [isAuthLoading, setIsAuthLoading] = useState<boolean>(Boolean(supabase));
  const [authError, setAuthError] = useState<string | null>(null);
  const [authPrompt, setAuthPrompt] = useState<AuthPromptState>({
    open: false,
    reason: '',
  });
  const pendingActionRef = useRef<(() => void) | undefined>(undefined);

  const runPendingAction = useCallback(() => {
    const pending = pendingActionRef.current;
    pendingActionRef.current = undefined;
    if (pending) {
      pending();
    }
  }, []);

  useEffect(() => {
    if (!supabase) {
      setIsAuthLoading(false);
      return;
    }

    let isMounted = true;

    void supabase.auth
      .getSession()
      .then(({ data, error }) => {
        if (!isMounted) return;
        if (error) {
          setAuthError('Gagal memeriksa sesi login Supabase.');
        } else {
          setUser(mapSupabaseUser(data.session?.user ?? null));
        }
      })
      .finally(() => {
        if (isMounted) {
          setIsAuthLoading(false);
        }
      });

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((_event, session) => {
      if (!isMounted) return;
      const mapped = mapSupabaseUser(session?.user ?? null);
      setUser(mapped);
      setIsAuthLoading(false);
      if (mapped) {
        setAuthError(null);
        setAuthPrompt({ open: false, reason: '' });
        runPendingAction();
      }
    });

    return () => {
      isMounted = false;
      subscription.unsubscribe();
    };
  }, [runPendingAction]);

  useEffect(() => {
    if (!supabase || !Capacitor.isNativePlatform()) return;

    const client = supabase;
    const listenerPromise = CapacitorApp.addListener('appUrlOpen', async ({ url }) => {
      if (!url.startsWith(CAPACITOR_REDIRECT_URL)) return;

      try {
        const parsed = new URL(url);
        const code = parsed.searchParams.get('code');
        if (code) {
          const { error } = await client.auth.exchangeCodeForSession(code);
          if (error) {
            setAuthError('Gagal menyelesaikan login Google di aplikasi Android.');
          }
          return;
        }

        const hashParams = new URLSearchParams(parsed.hash.replace(/^#/, ''));
        const accessToken = hashParams.get('access_token');
        const refreshToken = hashParams.get('refresh_token');
        if (accessToken && refreshToken) {
          const { error } = await client.auth.setSession({
            access_token: accessToken,
            refresh_token: refreshToken,
          });
          if (error) {
            setAuthError('Gagal menyimpan sesi login Google di aplikasi Android.');
          }
        }
      } catch {
        setAuthError('Tautan callback login tidak valid.');
      }
    });

    return () => {
      void listenerPromise.then((handle) => handle.remove());
    };
  }, []);

  const loginWithGoogle = useCallback(async () => {
    setAuthError(null);
    if (!supabase) {
      setAuthError(
        supabaseConfigMessage ??
          'Supabase belum dikonfigurasi. Isi VITE_SUPABASE_URL dan VITE_SUPABASE_ANON_KEY di frontend/.env.'
      );
      return;
    }

    setIsAuthLoading(true);
    const redirectTo = Capacitor.isNativePlatform()
      ? CAPACITOR_REDIRECT_URL
      : window.location.origin;

    const { error } = await supabase.auth.signInWithOAuth({
      provider: 'google',
      options: {
        redirectTo,
      },
    });

    if (error) {
      setIsAuthLoading(false);
      setAuthError(`Login Google gagal dimulai: ${error.message}`);
    }
  }, []);

  const logout = useCallback(async () => {
    setAuthError(null);
    pendingActionRef.current = undefined;
    if (!supabase) {
      setUser(null);
      return;
    }
    const { error } = await supabase.auth.signOut();
    if (error) {
      setAuthError(`Gagal keluar dari akun: ${error.message}`);
      return;
    }
    setUser(null);
  }, []);

  const requestAuth = useCallback((reason: string, onSuccess?: () => void) => {
    setAuthError(null);
    pendingActionRef.current = onSuccess;
    setAuthPrompt({ open: true, reason });
  }, []);

  const closeAuthPrompt = useCallback(() => {
    pendingActionRef.current = undefined;
    setAuthPrompt({ open: false, reason: '' });
  }, []);

  useEffect(() => {
    if (!authPrompt.open) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        closeAuthPrompt();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [authPrompt.open, closeAuthPrompt]);

  return (
    <AuthContext.Provider
      value={{
        user,
        isAuthLoading,
        isSupabaseConfigured,
        authError,
        clearAuthError: () => setAuthError(null),
        loginWithGoogle,
        logout,
        authPrompt,
        requestAuth,
        closeAuthPrompt,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth harus dipakai di dalam AuthProvider.');
  }
  return ctx;
}
