import { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import type { ReactNode } from 'react';
import type { MockUser } from '../types/loker';

const AUTH_STORAGE_KEY = 'lokercek_mock_user_v1';

const DEMO_GOOGLE_USER: MockUser = {
  id: 'usr-demo-01',
  name: 'Akun Mahasiswa (Demo)',
  email: 'mahasiswa.demo@gmail.com',
  initials: 'AM',
};

interface AuthPromptState {
  open: boolean;
  reason: string;
  onSuccess?: () => void;
}

interface AuthContextValue {
  user: MockUser | null;
  isAuthLoading: boolean;
  loginWithGoogle: () => Promise<void>;
  logout: () => void;
  authPrompt: AuthPromptState;
  requestAuth: (reason: string, onSuccess?: () => void) => void;
  closeAuthPrompt: () => void;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<MockUser | null>(() => {
    try {
      const stored = localStorage.getItem(AUTH_STORAGE_KEY);
      return stored ? (JSON.parse(stored) as MockUser) : null;
    } catch {
      return null;
    }
  });

  const [isAuthLoading, setIsAuthLoading] = useState(false);
  const [authPrompt, setAuthPrompt] = useState<AuthPromptState>({
    open: false,
    reason: '',
  });
  const pendingActionRef = useRef<(() => void) | undefined>(undefined);

  const loginWithGoogle = useCallback(async () => {
    setIsAuthLoading(true);
    await new Promise((resolve) => setTimeout(resolve, 450));
    setUser(DEMO_GOOGLE_USER);
    try {
      localStorage.setItem(AUTH_STORAGE_KEY, JSON.stringify(DEMO_GOOGLE_USER));
    } catch {
      // Ignore storage failures in restricted browsers
    }
    setIsAuthLoading(false);
    setAuthPrompt({ open: false, reason: '' });

    const pending = pendingActionRef.current;
    pendingActionRef.current = undefined;
    if (pending) {
      pending();
    }
  }, []);

  const logout = useCallback(() => {
    setUser(null);
    try {
      localStorage.removeItem(AUTH_STORAGE_KEY);
    } catch {
      // Ignore storage failures
    }
  }, []);

  const requestAuth = useCallback((reason: string, onSuccess?: () => void) => {
    pendingActionRef.current = onSuccess;
    setAuthPrompt({ open: true, reason, onSuccess });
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
